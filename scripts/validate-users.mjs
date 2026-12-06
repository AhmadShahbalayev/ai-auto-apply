import { validateApplicationData, validDate, validUrl } from "./application-validation.mjs";
import { validateQueue } from "./batch-workflow.mjs";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { isProfileName } from "./profile-name.mjs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const outreachPaths = [];
const paths = [join(root, "templates/user/applications.json")];
if (existsSync(join(root, "users"))) {
  const names = new Set();
  for (const entry of readdirSync(join(root, "users"), {
    withFileTypes: true,
  })) {
    if (!entry.isDirectory()) continue;
    if (!isProfileName(entry.name))
      throw new Error(
        `users/${entry.name}: invalid or reserved profile folder name`,
      );
    const normalizedName = entry.name.normalize("NFC").toLowerCase();
    if (names.has(normalizedName))
      throw new Error(
        `users/${entry.name}: profile folder names must be unique ignoring case`,
      );
    names.add(normalizedName);
    const folder = join(root, "users", entry.name);
    for (const file of ["USER.md", "ANSWERS.md", "applications.json"]) {
      if (!existsSync(join(folder, file)))
        throw new Error(`users/${entry.name}: missing ${file}`);
    }
    // Older profiles may retain cv/ until their documents are moved explicitly.
    const documentsFolder = existsSync(join(folder, "documents"))
      ? "documents"
      : "cv";
    if (!existsSync(join(folder, documentsFolder)))
      throw new Error(`users/${entry.name}: missing documents folder`);
    if (!statSync(join(folder, documentsFolder)).isDirectory())
      throw new Error(`users/${entry.name}: ${documentsFolder} must be a folder`);
    paths.push(join(folder, "applications.json"));
    if (existsSync(join(folder, "queue.json")))
      validateQueue(JSON.parse(readFileSync(join(folder, "queue.json"), "utf8")), entry.name);
    if (existsSync(join(folder, "outreach.json")))
      outreachPaths.push(join(folder, "outreach.json"));
  }
}
for (const path of paths) {
  validateApplicationData(JSON.parse(readFileSync(path, "utf8")), path);
}
for (const path of outreachPaths) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  if (!data || !Array.isArray(data.messages))
    throw new Error(`${path}: outreach needs a messages array`);
  for (const [index, message] of data.messages.entries()) {
    for (const field of ["name", "profileUrl", "headline", "message", "cv", "notes"]) {
      if (!message || typeof message[field] !== "string")
        throw new Error(`${path}: message ${index}: invalid ${field}`);
    }
    if (!message.name.trim() || !message.profileUrl || !validUrl(message.profileUrl))
      throw new Error(`${path}: message ${index}: name and HTTP(S) profile URL required`);
    if (message.sentAt !== null && !validDate(message.sentAt))
      throw new Error(`${path}: message ${index}: invalid sentAt`);
    // Multiple messages to one recipient are valid historical follow-ups.
  }
}
console.log(
  `Validated ${paths.length - 1} personal profile(s) and the blank template.`,
);
