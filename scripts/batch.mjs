import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { profileFolder, privatePath, readJSON, readMaster, validateQueue, makeIndex, snapshotState, checkItem, exportIndex, recordResult, recoverHandoff } from "./batch-workflow.mjs";
import { dryRun } from "./batch-dry-run.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const [command, id, ...args] = process.argv.slice(2);
function option(name) {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return undefined;
  if (!args[i + 1] || args[i + 1].startsWith("--")) throw new Error(`Missing --${name} value`);
  return args[i + 1];
}
try {
  let output;
  if (command === "dry-run") output = dryRun(root);
  else {
    const folder = profileFolder(root, id);
    if (command === "snapshot") {
      if (existsSync(privatePath(folder, "handoff/pending-sync.json"))) throw new Error("Interrupted result: reconcile master and latest receipt before recovery export");
      const index = exportIndex(folder, id);
      output = { file: `users/${id}/handoff/status-index.json`, generatedAt: index.generatedAt, sourceVersion: index.sourceVersion, delivery: "Local only; approved private transfer to Dot is manual/unverified" };
    } else if (command === "recover") {
      output = recoverHandoff(folder, id);
    } else if (command === "status") {
      const index = makeIndex(readMaster(folder), id);
      const company = option("company");
      output = { ...index, applications: index.applications.filter(a => !company || a.company.toLowerCase().includes(company.toLowerCase())), pendingSync: existsSync(privatePath(folder, "handoff/pending-sync.json")) };
      delete output.outreach;
    } else if (command === "check") {
      const q = validateQueue(readJSON(privatePath(folder, "queue.json")), id);
      const item = q.items.find(i => i.id === args[0]);
      if (!item) throw new Error("Unknown queue item");
      const snapshot = option("snapshot");
      const master = existsSync(join(folder, "applications.json")) ? readMaster(folder) : null;
      if (!snapshot && !master) throw new Error("Live master unavailable; use snapshot only for offline prep");
      const index = snapshot ? readJSON(privatePath(folder, snapshot)) : makeIndex(master, id);
      const freshness = snapshotState(index, id, new Date().toISOString(), master?.version, existsSync(privatePath(folder, "handoff/pending-sync.json")));
      output = { profileId: id, batchId: q.batchId, sourceVersion: index.sourceVersion, freshness, ...checkItem(item, index, { live: !snapshot, remaining5h: option("remaining5h") === undefined ? undefined : Number(option("remaining5h")), remainingWeekly: option("remainingWeekly") === undefined ? undefined : Number(option("remainingWeekly")) }) };
      if (freshness.stale) { output.blockers.push(...freshness.reasons); output.readyForHumanPreflight = false; }
      if (!output.readyForHumanPreflight) process.exitCode = 2;
    } else if (command === "record") {
      const q = validateQueue(readJSON(privatePath(folder, "queue.json")), id);
      output = recordResult(folder, id, q, readJSON(privatePath(folder, args[0] ?? "")));
    } else {
      throw new Error("Use: npm run batch -- snapshot|recover|status <profile> [--company Name]; check <profile> <item> [--snapshot handoff/status-index.json | --remaining5h N --remainingWeekly N]; record <profile> <private-result.json>; dry-run");
    }
  }
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
