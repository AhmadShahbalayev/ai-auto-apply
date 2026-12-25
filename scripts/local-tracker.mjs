// Local data only. No network, browser, mailbox, server or execution transport.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, mkdirSync, openSync, writeFileSync, fsyncSync, closeSync, renameSync, unlinkSync } from "node:fs";
import { join, resolve, relative, dirname, isAbsolute } from "node:path";
import { isProfileName } from "./profile-name.mjs";
import { validDate, validateApplicationData } from "./application-validation.mjs";

const assert = (ok, message) => { if (!ok) throw new Error(message); };
const nonempty = (v) => typeof v === "string" && !!v.trim();
export const digest = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const readJSON = (path) => JSON.parse(readFileSync(path, "utf8"));
export function atomicJSON(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const text = JSON.stringify(value, null, 2) + "\n";
  JSON.parse(text);
  const temp = `${path}.${process.pid}.tmp`;
  let fd;
  let created = false;
  try {
    fd = openSync(temp, "wx", 0o600); created = true;
    writeFileSync(fd, text); fsyncSync(fd); closeSync(fd); fd = undefined;
    renameSync(temp, path);
  } finally {
    if (fd !== undefined) closeSync(fd);
    if (created && existsSync(temp)) unlinkSync(temp);
  }
}
export function profileFolder(root, id) {
  assert(isProfileName(id), "Invalid profile folder name");
  const users = realpathSync(join(root, "users"));
  const folder = realpathSync(join(users, id));
  assert(dirname(folder) === users, "Profile must be a real folder inside users/");
  return folder;
}
export function privatePath(folder, path) {
  const target = resolve(folder, path);
  const rel = relative(folder, target);
  assert(rel && !rel.startsWith("..") && !isAbsolute(rel), "Path must stay inside the selected private profile");
  // Reject symlink escape, including existing parent directories for new files.
  let parent = target;
  while (!existsSync(parent)) parent = dirname(parent);
  const actual = relative(realpathSync(folder), realpathSync(parent));
  assert(!actual.startsWith("..") && !isAbsolute(actual), "Private path escapes through a symlink");
  return target;
}
export function readMaster(folder) {
  const apps = readJSON(privatePath(folder, "applications.json"));
  validateApplicationData(apps);
  const outreach = existsSync(privatePath(folder, "outreach.json")) ? readJSON(privatePath(folder, "outreach.json")) : { messages: [] };
  assert(Array.isArray(outreach.messages), "Invalid outreach master");
  return { apps, outreach, version: digest({ apps, outreach }) };
}
const key = (v) => (v ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function urlKey(value) {
  if (!value) return "";
  try {
    const u = new URL(value);
    assert(["http:", "https:"].includes(u.protocol) && !u.username && !u.password, "Only public HTTP(S) URLs allowed");
    // Indeed uses vjk in search results and jk on the job itself.
    if (/(^|\.)indeed\.com$/i.test(u.hostname)) {
      const id = u.searchParams.get("jk") || u.searchParams.get("vjk");
      if (id && /^[a-z0-9_-]+$/i.test(id)) return "https://indeed.com/viewjob?jk=" + id;
    }
    // Keep only known route query identifiers; token/auth URLs
    // are excluded from the comparison rather than copied blindly.
    for (const k of [...u.searchParams.keys()]) {
      if (/^(utm_|trk$|tracking|ref$|source$)/i.test(k)) u.searchParams.delete(k);
      else if (/(token|auth|code|secret|password|email|session|key)/i.test(k)) return "";
      else if (!/^(job|jobid|currentjobid|gh_jid|position|role|requisitionid)$/i.test(k)) u.searchParams.delete(k);
    }
    u.hash = ""; u.hostname = u.hostname.replace(/^www\./, "");
    u.pathname = u.pathname.replace(/\/$/, ""); u.searchParams.sort();
    return u.toString();
  } catch { return ""; }
}

export function matchingApplications(item, master) {
  const routes = [item.jobUrl, item.applicationUrl].map(urlKey).filter(Boolean);
  return master.apps.applications.filter(app => {
    const sameEmployer = key(app.company) === key(item.company);
    const sameVacancy = [app.jobUrl, app.applicationUrl].map(urlKey).some(url => routes.includes(url));
    return sameEmployer || sameVacancy;
  });
}

// Advisory only. Verify aliases, clients and live history in the selected channel.
export function nextStep({ item, master, stopped, remaining5h, remainingWeekly }) {
  if (stopped || (remaining5h ?? Infinity) <= 10 || (remainingWeekly ?? Infinity) <= 3) return "stop";
  if (!item) return "outreach";
  if (!item.open || !item.eligible || !item.routeVerified) return "screen-next";
  return matchingApplications(item, master).length ? "review-history" : "review-form";
}

export async function countdown(tick, wait, isStopped) {
  for (const number of [3, 2, 1]) {
    if (isStopped()) return false;
    await tick(number);
    await wait();
  }
  return !isStopped();
}

// Save one observed event. This function never authorizes or repeats an action.
export function recordApplication(folder, result) {
  const lock = privatePath(folder, ".tracker.lock");
  let fd;
  try {
    fd = openSync(lock, "wx", 0o600);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error("Tracker is busy; check for a running writer before removing a stale .tracker.lock");
    throw error;
  }
  try {
    return recordApplicationLocked(folder, result);
  } finally {
    try { closeSync(fd); } finally { unlinkSync(lock); }
  }
}

function recordApplicationLocked(folder, result) {
  const { application, event, observedAt, evidence, nextAction, expectedVersion } = result;
  const events = ["blocked", "uncertain", "submission-confirmed", "manual-applied", "receipt", "bounce", "recruiter-reply", "interview-invite", "rejected", "ignored"];
  assert(application?.id && nonempty(application.company) && nonempty(application.role) && events.includes(event) && validDate(observedAt) && nonempty(evidence) && nonempty(nextAction), "Application ID and dated evidence are required");
  const master = readMaster(folder);
  assert(master.version === expectedVersion, "Local history changed; reconcile before saving");
  const original = master.apps.applications.find(app => app.id === application.id);
  const matches = matchingApplications(application, master).filter(app => app.id !== application.id);
  if (!original && matches.length) {
    const reviewed = result.distinctVacancy;
    assert(reviewed?.matchesVersion === digest(matches) && nonempty(reviewed.evidence), "Overlapping vacancy needs review of current matches");
    const routes = [application.jobUrl, application.applicationUrl].map(urlKey).filter(Boolean);
    const source = urlKey(application.jobUrl);
    const destination = urlKey(application.applicationUrl);
    for (const match of matches) {
      const previousSource = urlKey(match.jobUrl);
      const previousDestination = urlKey(match.applicationUrl);
      assert(!routes.includes(previousSource) && source !== previousDestination &&
        !(key(match.company) === key(application.company) && key(match.role) === key(application.role)),
        "Exact vacancy match must use the existing record");
      if (routes.includes(previousDestination)) {
        assert(source && previousSource && source !== previousSource && destination === previousDestination &&
          /^(?:\/(?:careers?|jobs?|apply|applications|recruitment|join-us|vacancies|contact)(?:\/apply)?)?\/?$/i.test(new URL(destination).pathname) &&
          !new URL(destination).search && nonempty(reviewed.requisitionEvidence),
          "Shared destination requires a generic landing page and distinct requisition evidence");
      }
    }
  }
  if (original) {
    assert(key(original.company) === key(application.company) && key(original.role) === key(application.role), "Mapped record must match employer and role");
    assert(Date.parse(observedAt) >= Date.parse(original.updatedAt), "Record older evidence using a current observation timestamp");
  }
  const terminal = ["Rejected", "Ignored"].includes(original?.status);
  const completed = ["submission-confirmed", "manual-applied"].includes(event) || event === "receipt" && result.initialComplete === true;
  assert(!terminal || !completed, "Terminal record requires explicit reconciliation");
  assert(!original?.submittedAt || !application.submittedAt || original.submittedAt === application.submittedAt, "Preserve original submission time");
  assert(result.answers === undefined || Array.isArray(result.answers), "Answers must be an array");
  assert(!original?.cv || !application.cv || original.cv === application.cv, "Preserve original CV evidence");
  const followup = terminal && event === "interview-invite";
  const correspondence = ["receipt", "recruiter-reply", "interview-invite"].includes(event);
  const app = {
    locationEligibility: "", contract: "", pay: "", fit: "", cv: "",
    ...application,
    ...original,
    cv: original?.cv || application.cv || "",
    updatedAt: observedAt,
    submittedAt: original?.submittedAt ?? application.submittedAt ?? null,
    status: terminal ? original.status : completed ? "Applied" :
      event === "rejected" ? "Rejected" : event === "ignored" ? "Ignored" :
      correspondence ? (original?.status ?? "Skipped") : "Skipped",
    confirmation: terminal && !followup ? original.confirmation : `${event}: ${evidence}`,
    nextAction: followup ? `Human reconciliation required: ${nextAction}` : terminal ? original.nextAction : nextAction,
    notes: [original?.notes, original?.confirmation && `Previous confirmation: ${original.confirmation}`,
      original?.nextAction && followup && `Previous next action: ${original.nextAction}`,
      !original && result.distinctVacancy?.evidence,
      `${observedAt} [${event}] ${evidence}`].filter(Boolean).join("\n"),
    answers: [...(original?.answers ?? []), ...(result.answers ?? [])],
  };
  if (!original) master.apps.applications.push(app);
  else master.apps.applications[master.apps.applications.indexOf(original)] = app;
  validateApplicationData(master.apps);
  assert(readMaster(folder).version === expectedVersion, "Local history changed before save");
  atomicJSON(privatePath(folder, "applications.json"), master.apps);
  return { id: app.id, event, status: app.status, observedAt, actionNeeded: app.status === "Skipped" || event === "interview-invite" || (!terminal && result.requiresAction === true) };
}
