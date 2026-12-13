// Local file operations only.
import { fileURLToPath } from "node:url";
import { digest, matchingApplications, profileFolder, readJSON, readMaster, recordApplication } from "./local-tracker.mjs";

try {
  const [command, profile, input] = process.argv.slice(2);
  const root = fileURLToPath(new URL("../", import.meta.url));
  const folder = profileFolder(root, profile);
  const master = readMaster(folder);
  if (command === "status") {
    const query = input?.trim().toLowerCase();
    const rows = master.apps.applications.filter(app => !query || app.company.toLowerCase().includes(query));
    console.log(JSON.stringify({ version: master.version, applications: rows.map(({ id, company, role, status, updatedAt }) => ({ id, company, role, status, updatedAt })) }, null, 2));
  } else if (command === "check" && input) {
    const matches = matchingApplications(readJSON(input), master);
    console.log(JSON.stringify({ version: master.version, matchesVersion: digest(matches), matches: matches.map(({ id, company, role, status, jobUrl, applicationUrl }) => ({ id, company, role, status, jobUrl, applicationUrl })) }, null, 2));
  } else if (command === "record" && input) {
    console.log(JSON.stringify(recordApplication(folder, readJSON(input)), null, 2));
  } else {
    throw new Error("Use tracker -- status <profile> [company], check <profile> <item.json>, or record <profile> <result.json>");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
