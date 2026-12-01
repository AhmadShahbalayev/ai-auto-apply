"""Read-only comparison of a supplied LinkedIn export with a local profile."""
import argparse
import csv
import io
import json
from pathlib import Path
import re
import sys
import zipfile

ROOT = Path(__file__).resolve().parent.parent
APPLICATION_FILE = re.compile(r"Job Applications(?:_\d+)?\.csv\Z")
MAX_FILE_BYTES = 32 * 1024 * 1024


def job_id(value):
    from urllib.parse import urlparse, parse_qs
    try:
        url = urlparse(value or "")
        host = (url.hostname or "").lower()
        if host != "linkedin.com" and not host.endswith(".linkedin.com"):
            return None
        match = re.search(r"/jobs/view/(?:[^/]*-)?(\d+)/?$", url.path)
        if match:
            return match.group(1)
        return next((x for x in parse_qs(url.query).get("currentJobId", []) if x.isdigit()), None)
    except ValueError:
        return None


def person_key(value):
    from urllib.parse import urlparse, unquote
    try:
        url = urlparse(value or "")
        host = (url.hostname or "").lower()
        if host != "linkedin.com" and not host.endswith(".linkedin.com"):
            return None
        match = re.fullmatch(r"/in/([^/]+)/?", url.path)
        return unquote(match.group(1)).casefold() if match else None
    except ValueError:
        return None


def company_key(value):
    # Candidate matches only: aliases, agency clients and distinct roles need review.
    return " ".join(re.findall(r"\w+", value.casefold()))


def rows(text, header):
    parsed = list(csv.reader(io.StringIO(text.lstrip("\ufeff")), strict=True))
    start = next((i for i, row in enumerate(parsed) if header in row), None)
    if start is None:
        raise ValueError(f"Missing CSV header: {header}")
    fields = parsed[start]
    if len(fields) != len(set(fields)):
        raise ValueError("Duplicate CSV column names")
    result = []
    for row in parsed[start + 1:]:
        if not row:
            continue
        if len(row) != len(fields):
            raise ValueError("CSV row has a different number of fields than its header")
        result.append(dict(zip(fields, row)))
    return result


def read_export(path, include_messages=False):
    def wanted(name):
        return bool(APPLICATION_FILE.fullmatch(name)) or name == "Connections.csv" or (include_messages and name == "messages.csv")

    selected = {}
    def add(name, size, read):
        if name in selected:
            raise ValueError(f"Ambiguous duplicate export file: {name}")
        if size > MAX_FILE_BYTES:
            raise ValueError(f"Export file exceeds 32 MiB: {name}")
        selected[name] = read().decode("utf-8-sig")

    if path.is_dir():
        for entry in path.iterdir():
            if entry.is_file() and wanted(entry.name):
                add(entry.name, entry.stat().st_size, entry.read_bytes)
    else:
        with zipfile.ZipFile(path) as archive:
            for info in archive.infolist():
                if info.is_dir() or "__MACOSX" in Path(info.filename).parts:
                    continue
                name = Path(info.filename).name
                if wanted(name):
                    add(name, info.file_size, lambda info=info: archive.read(info))
    if not any(APPLICATION_FILE.fullmatch(name) for name in selected):
        raise ValueError("No Job Applications CSV found; application coverage cannot be checked")
    return selected


def review(profile, files, company=None, person=None):
    local = json.loads((profile / "applications.json").read_text())
    applications = local["applications"]
    tracked = {}
    for app in applications:
        for field in ("jobUrl", "applicationUrl"):
            key = job_id(app.get(field))
            if key:
                tracked.setdefault(key, set()).add(app["id"])
    historical = []
    for name in sorted(files):
        if APPLICATION_FILE.fullmatch(name):
            for index, row in enumerate(rows(files[name], "Job Url"), 1):
                key = job_id(row["Job Url"])
                historical.append({"file": name, "record": index,
                    "company": row["Company Name"], "role": row["Job Title"],
                    "jobId": key, "applicationDateWithoutTimezone": row["Application Date"],
                    "trackerIds": sorted(tracked.get(key, [])) if key else []})
    result = {"archiveApplicationRows": len(historical),
        "distinctJobIds": len({a["jobId"] for a in historical if a["jobId"]}),
        "exactMatchedArchiveRows": sum(bool(a["trackerIds"]) for a in historical),
        "unmatchedArchiveRows": sum(not a["trackerIds"] for a in historical),
        "applicationFiles": sorted(name for name in files if APPLICATION_FILE.fullmatch(name)),
        "warnings": ["Read-only snapshot: missing matches do not establish no previous contact/application.",
            "Export dates without timezone are not submission timestamps. Outcomes are unknown.",
            "Different job IDs may be reposts. Compare employer aliases, client and actual duties; verify live before acting."]}
    if "Connections.csv" in files:
        connections = rows(files["Connections.csv"], "First Name")
        result["connections"] = {"rows": len(connections), "withoutProfileUrl": sum(not r.get("URL", "").strip() for r in connections)}
    if company:
        key = company_key(company)
        if not key:
            raise ValueError("Company query must contain letters or numbers")
        def matches(name):
            normalized = company_key(name)
            return key in normalized or (bool(normalized) and normalized in key)
        result["possibleCompanyMatches"] = [a for a in historical if matches(a["company"])]
        result["localCompanyMatches"] = [{k: a.get(k) for k in ("id", "company", "role", "status", "nextAction")} for a in applications if matches(a["company"])]
    if person:
        key = person_key(person)
        if not key:
            raise ValueError("Person query requires a LinkedIn /in/ profile URL")
        outreach_path = profile / "outreach.json"
        outreach = json.loads(outreach_path.read_text())["messages"] if outreach_path.exists() else []
        result["recordedOutreach"] = [m for m in outreach if person_key(m.get("profileUrl")) == key]
        if "messages.csv" not in files:
            result["warnings"].append("messages.csv absent; conversation coverage unavailable.")
        else:
            messages = rows(files["messages.csv"], "CONVERSATION ID")
            def participants(m):
                urls = [m.get("SENDER PROFILE URL", "")] + re.split(r"[,;\s]+", m.get("RECIPIENT PROFILE URLS", ""))
                return any(person_key(url) == key for url in urls)
            conversations = {m["CONVERSATION ID"] for m in messages if participants(m)}
            result["conversationMessages"] = [{k: m.get(k) for k in ("CONVERSATION ID", "FROM", "TO", "DATE", "SUBJECT", "CONTENT")} for m in messages if m["CONVERSATION ID"] in conversations]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", help="Existing profile folder name under users/")
    parser.add_argument("archive", type=Path, help="ZIP or extracted CSV directory; never modified")
    parser.add_argument("--company", help="Possible employer matches; review aliases separately")
    parser.add_argument("--person", help="LinkedIn profile URL; includes private matching conversation text")
    args = parser.parse_args()
    profile = ROOT / "users" / args.profile
    if not args.profile or Path(args.profile).name != args.profile or args.profile in (".", "..") or not (profile / "applications.json").is_file():
        parser.error("Choose an existing profile folder directly under users/")
    try:
        result = review(profile, read_export(args.archive, bool(args.person)), args.company, args.person)
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except (OSError, ValueError, KeyError, csv.Error, zipfile.BadZipFile, RuntimeError) as error:
        parser.exit(1, f"Review failed: {error}\n")


if __name__ == "__main__":
    main()
