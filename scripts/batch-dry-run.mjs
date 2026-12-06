// Entire dry run uses fictional files in an isolated, removed fixture folder.
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, cpSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { readJSON, atomicJSON, approvalDigest, profileFolder, validateQueue, readMaster, exportIndex, makeIndex, checkItem, snapshotState, recordResult } from "./batch-workflow.mjs";

export function dryRun(root) {
  const temp = mkdtempSync(join(root, ".batch-dry-run-"));
  try {
    const folder = join(temp, "users", "fixture"); mkdirSync(folder, { recursive: true });
    cpSync(join(root, "templates/user/applications.json"), join(folder, "applications.json"));
    const q = readJSON(join(root, "scripts/fixtures/batch.json"));
    // Fake user approval, never copied into a real candidate queue.
    q.items[0].approval = { approvedAt: "2026-12-06T09:10:00Z", via: "Dot", reference: "FAKE TEST APPROVAL", contentDigest: approvalDigest(q.items[0]) };
    validateQueue(q, "fixture"); atomicJSON(join(folder, "queue.json"), q);
    const master = readMaster(folder); const item = q.items[0];
    const first = checkItem(item, makeIndex(master, "fixture"), { live: true, remaining5h: 80, remainingWeekly: 60 });
    assert.equal(first.readyForHumanPreflight, true);
    const result = { schemaVersion: 1, batchId: q.batchId, itemId: item.id, expectedSourceVersion: master.version, event: "submission-confirmed", observedAt: "2026-12-06T09:12:00Z", submittedAt: "2026-12-06T09:11:59Z", evidence: "FAKE official success screen receipt TEST-1", nextAction: "Await fictional reply", cv: item.cv, answers: [{ question: "Example question", answer: "FAKE private answer never exported" }] };
    const receipt = recordResult(folder, "fixture", q, result);
    assert.equal(receipt.status, "Applied");
    const after = readMaster(folder); const index = readJSON(join(folder, "handoff/status-index.json"));
    assert.equal(checkItem(item, index, { live: true, remaining5h: 80, remainingWeekly: 60 }).readyForHumanPreflight, false);
    assert.equal(snapshotState(index, "fixture", "2026-12-08T09:12:01Z").stale, true);
    assert.equal(checkItem(item, index, { live: true, remaining5h: 10, remainingWeekly: 60 }).blockers.some(b => b.startsWith("Wind-down")), true);
    // Interrupted attempt to a different employer: saved unconfirmed, never Applied.
    const unfinished = { ...item, id: "interrupted", company: "Other Example", sourceUrl: "https://other.example/jobs/2", applicationUrl: "https://other.example/apply/2", approval: null };
    const q2 = { ...q, items: [unfinished] };
    recordResult(folder, "fixture", q2, { ...result, itemId: unfinished.id, expectedSourceVersion: after.version, event: "uncertain", evidence: "FAKE interrupted browser; may have submitted", cv: "", submittedAt: null, answers: [] });
    const saved = readMaster(folder).apps.applications.at(-1);
    assert.equal(saved.status, "Skipped"); assert.equal(saved.submittedAt, null);
    atomicJSON(join(folder, "handoff/pending-sync.json"), { itemId: unfinished.id });
    assert.equal(snapshotState(index, "fixture", "2026-12-06T10:00:00Z", readMaster(folder).version, true).stale, true);
    assert.equal(JSON.stringify(index).includes("FAKE private answer"), false);
    assert.equal(JSON.stringify(index).includes("Example_CV.pdf"), false);
    assert.equal(existsSync(join(folder, "handoff/latest-receipt.json")), true);
    assert.equal(profileFolder(temp, "fixture"), folder);
    return { schemaVersion: 1, mode: "FAKE DATA — NO SEND", cases: ["approved queue → live duplicate check → saved outcome → minimal index/receipt", "duplicate blocks retry", "stale offline snapshot", "interrupted/unconfirmed stays Skipped", "pending handoff flags stale", "10% wind-down blocks new work"], externalActions: 0, realProfilesTouched: false, transport: "Local generation verified; Dot transfer manual/unverified" };
  } finally { rmSync(temp, { recursive: true, force: true }); }
}
