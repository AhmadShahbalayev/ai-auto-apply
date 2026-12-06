import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, cpSync, rmSync, readFileSync, existsSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { dryRun } from "./batch-dry-run.mjs";
import { digest, readJSON, atomicJSON, privatePath, profileFolder, approvalDigest, validateQueue, readMaster, makeIndex, snapshotState, checkItem, recordResult, urlKey, reviewFingerprint } from "./batch-workflow.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
function fixture(run) {
  const temp = mkdtempSync(join(root, ".batch-dry-run-"));
  try {
    const folder = join(temp, "users", "fixture"); mkdirSync(folder, { recursive: true });
    cpSync(join(root, "templates/user/applications.json"), join(folder, "applications.json"));
    const queue = readJSON(join(root, "scripts/fixtures/batch.json"));
    const item = queue.items[0];
    const approve = () => { item.approval = { approvedAt: "2026-12-06T09:10:00Z", via: "Dot", reference: "FAKE USER APPROVAL", contentDigest: approvalDigest(item) }; };
    approve();
    const result = () => ({ schemaVersion: 1, batchId: queue.batchId, itemId: item.id, expectedSourceVersion: readMaster(folder).version, event: "submission-confirmed", observedAt: "2026-12-06T09:12:00Z", submittedAt: "2026-12-06T09:11:59Z", evidence: "FAKE visible receipt", nextAction: "Await fictional reply", cv: item.cv, answers: [{ question: "Private answer", answer: "Do not export this" }] });
    run({ temp, folder, queue, item, approve, result });
  } finally { rmSync(temp, { recursive: true, force: true }); }
}
const usage = { live: true, remaining5h: 80, remainingWeekly: 60 };

test("confirmed no-Submit continuation remains bound to exact live history, approval and evidence", () => fixture(({folder, queue, item, result}) => {
  const r = result();
  recordResult(folder, "fixture", queue, { ...r, event: "blocked", submittedAt: undefined, cv: undefined, answers: [], observedAt: "2026-12-06T09:09:00Z", evidence: "Submit not clicked; no submission attempted.", nextAction: "Resolve missing answer" });
  let master = readMaster(folder);
  const a = master.apps.applications[0];
  item.applicationId = a.id;
  item.continuation = { applicationId: a.id, priorRecordDigest: digest(a), priorNoSendEvidence: a.confirmation, reviewedAt: "2026-12-06T09:10:00Z", submitClicked: false, approvalReference: "FAKE FRESH APPROVAL" };
  item.approval = { via: "Dot", approvedAt: "2026-12-06T09:11:00Z", reference: "FAKE FRESH APPROVAL", contentDigest: approvalDigest(item) };
  const context = () => ({ master, pendingSync: false, approvalReference: "FAKE FRESH APPROVAL", observedAt: "2026-12-06T09:12:00Z", now: "2026-12-06T09:12:01Z", submitClicked: false, formOpen: true, sameVacancy: true, sourceUrl: item.sourceUrl, applicationUrl: item.applicationUrl, evidence: "FAKE fresh open matching form; no submit click" });
  const ready = (overrides = {}) => checkItem(item, makeIndex(master, "fixture"), { ...usage, continuationContext: {...context(), ...overrides} }).readyForHumanPreflight;
  assert.equal(ready(), true);
  assert.equal(checkItem(item, makeIndex(master, "fixture"), usage).readyForHumanPreflight, false);
  for (const override of [{pendingSync:true}, {submitClicked:null}, {submitClicked:true}, {approvalReference:"OLD"}, {sameVacancy:false}, {now:"2026-12-06T10:12:00Z"}]) assert.equal(ready(override), false);
  assert.equal(checkItem(item, makeIndex(master, "fixture"), {...usage, remaining5h:10, continuationContext:context()}).readyForHumanPreflight, false);
  const saved = structuredClone(master);
  for (const change of [{status:"Applied"}, {submittedAt:"2026-12-06T09:08:00Z"}, {notes:a.notes + "\n[uncertain] Submit may have been clicked"}, {notes:a.notes + "\n[submission-confirmed] Prior receipt"}, {notes:a.notes + "\nPrevious confirmation preserved: submission-confirmed: official success"}, {confirmation:"blocked: Missing answer only"}]) {
    master = structuredClone(saved); Object.assign(master.apps.applications[0], change);
    // Even rebinding the record digest cannot turn uncertain/sent history into no-send.
    item.continuation.priorRecordDigest = digest(master.apps.applications[0]);
    item.continuation.priorNoSendEvidence = master.apps.applications[0].confirmation;
    item.approval.contentDigest = approvalDigest(item);
    assert.equal(ready(), false);
  }
  master = structuredClone(saved); item.continuation.priorRecordDigest = digest(a); item.continuation.priorNoSendEvidence = a.confirmation; item.approval.contentDigest = approvalDigest(item);
  master.apps.applications.push({...a, id:"another-real-attempt"});
  assert.equal(ready(), false);
  master = structuredClone(saved); master.apps.applications[0].nextAction = "Changed evidence";
  assert.equal(ready(), false);
  master = structuredClone(saved);
  assert.equal(ready(), true);
  recordResult(folder, "fixture", queue, result());
  master = readMaster(folder);
  assert.equal(master.apps.applications.length, 1);
  assert.equal(master.apps.applications[0].id, item.applicationId);
  assert.equal(master.apps.applications[0].status, "Applied");
  assert.match(master.apps.applications[0].notes, /no submission attempted/);
  assert.equal(ready(), false);
}));

test("no-send end-to-end dry run covers required recovery and reserve cases", () => {
  const r = dryRun(root);
  assert.equal(r.externalActions, 0); assert.equal(r.realProfilesTouched, false);
  assert.equal(r.cases.length, 6);
});

test("changed email content/destination/CV cannot retain previous approval", () => {
  fixture(({ queue, item, approve }) => {
    item.channel = "email_application";
    item.draft = { recipient: "careers@example.com", subject: "Engineer", body: "Fictional draft" }; approve();
    validateQueue(queue, "fixture");
    for (const field of ["recipient", "subject", "body"]) {
      const old = item.draft[field]; item.draft[field] += "changed";
      assert.throws(() => validateQueue(queue, "fixture")); item.draft[field] = old;
    }
    item.cv = "documents/different.pdf";
    assert.throws(() => validateQueue(queue, "fixture"), /Approved content changed/);
  });
});

test("prep-only, manual LinkedIn, missing usage, unknowns and wind-down cannot pass preflight", () => {
  fixture(({ folder, item }) => {
    const index = makeIndex(readMaster(folder), "fixture");
    assert.equal(checkItem(item, index, usage).readyForHumanPreflight, true);
    assert.equal(checkItem({ ...item, approval: null }, index, usage).readyForHumanPreflight, false);
    assert.equal(checkItem({ ...item, channel: "manual_linkedin" }, index, usage).readyForHumanPreflight, false);
    assert.equal(checkItem(item, index, { live: true }).readyForHumanPreflight, false);
    assert.equal(checkItem({ ...item, unknowns: ["Work permit unknown"] }, index, usage).readyForHumanPreflight, false);
    for (const remaining5h of [10, 7, 5, 3]) assert.equal(checkItem(item, index, { ...usage, remaining5h }).readyForHumanPreflight, false);
    assert.equal(checkItem(item, index, { ...usage, remainingWeekly: 3 }).readyForHumanPreflight, false);
    assert.equal(checkItem(item, index, { ...usage, remaining5h: -1 }).readyForHumanPreflight, false);
    assert.equal(checkItem(item, index, { ...usage, live: false }).readyForHumanPreflight, false);
  });
});

test("snapshot allowlist omits answers, CV, notes, full conversations and authentication URLs", () => {
  fixture(({ folder, item, result, queue }) => {
    recordResult(folder, "fixture", queue, result());
    const m = readMaster(folder);
    m.apps.applications[0].notes += " SECRET NOTES";
    m.apps.applications[0].applicationUrl = "https://example.com/apply?token=SECRET";
    m.outreach.messages.push({ name: "Example Recruiter", profileUrl: "https://linkedin.com/in/example", sentAt: null, message: "SECRET CONVERSATION", cv: "CV SECRET", notes: "SECRET NOTES" });
    const index = makeIndex(m, "fixture"); const output = JSON.stringify(index);
    for (const secret of ["SECRET", "Do not export this", "Example_CV.pdf"]) assert.equal(output.includes(secret), false);
    assert.equal(index.outreach[0].outcome, "unconfirmed");
    assert.equal(urlKey("https://user:password@example.com/jobs/1"), "");
  });
});

test("duplicate matching checks all statuses, same employer and tracked URL despite tracking tags", () => {
  fixture(({ folder, item, queue, result }) => {
    recordResult(folder, "fixture", queue, result());
    const index = makeIndex(readMaster(folder), "fixture");
    for (const status of ["Applied", "Skipped", "Rejected", "Ignored"]) {
      index.applications[0].status = status;
      assert.equal(checkItem(item, index, usage).readyForHumanPreflight, false);
    }
    assert.equal(checkItem({ ...item, company: "DIFFERENT", sourceUrl: item.sourceUrl + "?utm_source=board" }, index, usage).readyForHumanPreflight, false);
    assert.equal(checkItem({ ...item, role: "Different role" }, index, usage).readyForHumanPreflight, false);
    assert.equal(checkItem({ ...item, company: "Unmatched", sourceUrl: "https://new.example/jobs", applicationUrl: "", contact: { profileUrl: "https://linkedin.com/in/contact" } }, { ...index, outreach: [{ name: "Recruiter", profileUrl: "https://linkedin.com/in/contact/", sentAt: null }] }, usage).readyForHumanPreflight, false);
  });
});

test("stale, future, interrupted and changed snapshots are marked; fresh offline snapshot is still not authority", () => {
  fixture(({ folder }) => {
    const index = makeIndex(readMaster(folder), "fixture", "2026-12-06T09:00:00Z");
    assert.equal(snapshotState(index, "fixture", "2026-12-06T10:00:00Z").stale, false);
    assert.equal(snapshotState(index, "fixture", "2026-12-08T09:00:00Z").stale, true);
    assert.equal(snapshotState(index, "fixture", "2026-12-05T09:00:00Z").stale, true);
    assert.equal(snapshotState(index, "fixture", "2026-12-06T10:00:00Z", "changed").stale, true);
    assert.equal(snapshotState(index, "fixture", "2026-12-06T10:00:00Z", undefined, true).stale, true);
    assert.throws(() => snapshotState(index, "other-profile"));
  });
});

test("later outcome preserves exact earlier answers/time; stale result cannot overwrite manual edit", () => {
  fixture(({ folder, queue, item, result, approve }) => {
    recordResult(folder, "fixture", queue, result());
    item.applicationId = `${queue.batchId}-${item.id}`; approve();
    const before = readMaster(folder).apps.applications[0];
    const later = { ...result(), event: "interview-invite", submittedAt: null, observedAt: "2026-12-07T09:00:00Z", answers: [{ question: "Interview stage", answer: "Human action required" }] };
    recordResult(folder, "fixture", queue, later);
    const after = readMaster(folder).apps.applications[0];
    assert.equal(after.submittedAt, before.submittedAt); assert.equal(after.status, "Skipped");
    assert.deepEqual(after.answers.slice(0, before.answers.length), before.answers);
    const stale = result();
    const changed = readJSON(join(folder, "applications.json")); changed.applications[0].nextAction = "User manually edited";
    atomicJSON(join(folder, "applications.json"), changed);
    assert.throws(() => recordResult(folder, "fixture", queue, stale), /Master changed/);
    assert.equal(readMaster(folder).apps.applications[0].nextAction, "User manually edited");
  });
});

test("receipt with required step and bounce remain Skipped; manual confirmation has unknown time", () => {
  for (const event of ["receipt", "bounce", "uncertain", "blocked", "manual-applied"]) fixture(({ folder, queue, item, result }) => {
    item.approval = null;
    const r = { ...result(), event, submittedAt: null };
    recordResult(folder, "fixture", queue, r);
    const app = readMaster(folder).apps.applications[0];
    assert.equal(app.status, event === "manual-applied" ? "Applied" : "Skipped");
    assert.equal(app.submittedAt, null);
  });
});

test("private path boundaries reject traversal and symlink escape", () => {
  fixture(({ temp, folder }) => {
    assert.throws(() => privatePath(folder, "../../public.json"));
    const elsewhere = join(temp, "elsewhere"); mkdirSync(elsewhere);
    symlinkSync(elsewhere, join(folder, "escape"), "dir");
    assert.throws(() => privatePath(folder, "escape/index.json"));
    symlinkSync(elsewhere, join(temp, "users", "escaped-profile"), "dir");
    assert.throws(() => profileFolder(temp, "escaped-profile"));
  });
});

test("CLI reads an existing role without starting the app, and offline check cannot execute", () => {
  fixture(({ temp, folder, queue, result }) => {
    recordResult(folder, "fixture", queue, result());
    // Copy the local helper into the fictional checkout so it cannot see users/.
    mkdirSync(join(temp, "scripts"));
    for (const name of ["batch.mjs", "batch-workflow.mjs", "application-validation.mjs", "profile-name.mjs", "batch-dry-run.mjs"])
      cpSync(join(root, "scripts", name), join(temp, "scripts", name));
    atomicJSON(join(folder, "queue.json"), queue);
    const cli = (...args) => spawnSync(process.execPath, [join(temp, "scripts/batch.mjs"), ...args], { encoding: "utf8" });
    const status = cli("status", "fixture", "--company", "Example");
    assert.equal(status.status, 0, status.stderr);
    assert.equal(JSON.parse(status.stdout).applications[0].role, "Frontend Engineer");
    assert.equal(status.stdout.includes("Do not export this"), false);
    const offline = cli("check", "fixture", queue.items[0].id, "--snapshot", "handoff/status-index.json");
    assert.equal(offline.status, 2);
    assert.equal(JSON.parse(offline.stdout).readyForHumanPreflight, false);
    atomicJSON(join(folder, "handoff/pending-sync.json"), {});
    assert.equal(cli("snapshot", "fixture").status, 1);
  });
});

test("interrupted handoff recovers after verified master commit, without replaying results", async () => {
  const { recoverHandoff } = await import("./batch-workflow.mjs");
  fixture(({ folder, queue, result }) => {
    const receipt = recordResult(folder, "fixture", queue, result());
    const version = readMaster(folder).version;
    atomicJSON(join(folder, "handoff/pending-sync.json"), { expectedAfterVersion: version, receipt });
    const before = readFileSync(join(folder, "applications.json"), "utf8");
    const recovered = recoverHandoff(folder, "fixture");
    assert.equal(recovered.sourceVersion, version);
    assert.equal(readFileSync(join(folder, "applications.json"), "utf8"), before);
    assert.equal(existsSync(join(folder, "handoff/pending-sync.json")), false);
    atomicJSON(join(folder, "handoff/pending-sync.json"), { expectedAfterVersion: "interrupted-before-master", receipt });
    assert.throws(() => recoverHandoff(folder, "fixture"), /reconcile original result locally/);
    assert.equal(existsSync(join(folder, "handoff/pending-sync.json")), true);
    assert.throws(() => recordResult(folder, "fixture", queue, result()), /Pending interrupted save/);
  });
});

test("older receipt does not undo rejection or erase prior confirmation", () => {
  fixture(({ folder, queue, item, result, approve }) => {
    recordResult(folder, "fixture", queue, result());
    item.applicationId = `${queue.batchId}-${item.id}`; approve();
    recordResult(folder, "fixture", queue, { ...result(), event: "rejected", observedAt: "2026-12-07T10:00:00Z", submittedAt: null, evidence: "FAKE later rejection", answers: [] });
    recordResult(folder, "fixture", queue, { ...result(), event: "receipt", initialComplete: true, observedAt: "2026-12-08T10:00:00Z", submittedAt: null, evidence: "FAKE old acknowledgement reconciled later", answers: [] });
    const app = readMaster(folder).apps.applications[0];
    assert.equal(app.status, "Rejected");
    assert.match(app.notes, /FAKE later rejection/);
    assert.throws(() => recordResult(folder, "fixture", queue, { ...result(), event: "submission-confirmed", observedAt: "2026-12-09T10:00:00Z" }), /Terminal history/);
    assert.throws(() => recordResult(folder, "fixture", queue, { ...result(), event: "receipt", observedAt: "2026-12-01T10:00:00Z" }), /activity backwards/);
  });
});

test("manual LinkedIn messages cannot become application rows and wrong mapped ID is rejected", () => {
  fixture(({ folder, queue, item, result, approve }) => {
    item.channel = "manual_linkedin"; item.approval = null;
    assert.throws(() => recordResult(folder, "fixture", queue, { ...result(), event: "manual-applied" }), /belongs in outreach/);
    assert.equal(readMaster(folder).apps.applications.length, 0);
    item.channel = "web_application"; approve();
    recordResult(folder, "fixture", queue, result());
    item.applicationId = `${queue.batchId}-${item.id}`;
    item.company = "Unrelated employer"; item.role = "Unrelated role";
    item.sourceUrl = "https://elsewhere.example/jobs/1"; item.applicationUrl = ""; approve();
    assert.throws(() => recordResult(folder, "fixture", queue, { ...result(), event: "receipt" }), /does not match employer/);
  });
});

test("failed atomic write does not remove a pre-existing temporary file", () => {
  fixture(({ folder }) => {
    const target = join(folder, "example.json");
    const temp = `${target}.${process.pid}.tmp`;
    // Use ordinary fs write for this deliberately colliding filename.
    cpSync(join(folder, "applications.json"), temp);
    const before = readFileSync(temp, "utf8");
    assert.throws(() => atomicJSON(target, {}));
    assert.equal(readFileSync(temp, "utf8"), before);
    assert.equal(existsSync(target), false);
  });
});

test("evidence-bound distinct-vacancy review clears only current soft employer overlap", () => {
  fixture(({ folder, queue, item, result }) => {
    recordResult(folder, "fixture", queue, result());
    const master = readMaster(folder); const index = makeIndex(master, "fixture");
    const next = { ...item, id: "another-role", role: "Frontend Product Engineer", sourceUrl: "https://example.com/careers/product-frontend", applicationUrl: "https://example.com/apply/product-frontend", approval: null };
    assert.equal(checkItem(next, index, usage).readyForHumanPreflight, false);
    next.duplicateReview = { matchesDigest: reviewFingerprint(next, index), reviewedAt: "2026-12-06T09:13:00Z", evidence: "FAKE review: different product team and customer editor duties; original role is internal dashboard delivery; distinct live requisition verified", distinctApplicationIds: [index.applications[0].id] };
    const approveNext = () => { next.approval = { approvedAt: "2026-12-06T09:14:00Z", via: "Dot", reference: "FAKE DISTINCT ROLE APPROVAL", contentDigest: approvalDigest(next) }; };
    approveNext(); validateQueue({ ...queue, items: [next] }, "fixture");
    assert.equal(checkItem(next, index, usage).readyForHumanPreflight, true);
    for (const hard of [{ ...next, role: item.role }, { ...next, sourceUrl: item.sourceUrl }, { ...next, applicationId: index.applications[0].id }]) assert.equal(checkItem(hard, index, usage).readyForHumanPreflight, false);
    const stale = structuredClone(next); stale.duplicateReview.matchesDigest = "0".repeat(64);
    assert.equal(checkItem(stale, index, usage).readyForHumanPreflight, false);
    assert.equal(checkItem(next, { ...index, outreach: [{ name: "Recruiter", profileUrl: "https://linkedin.com/in/recruiter", sentAt: null }] }, usage).readyForHumanPreflight, true);
    assert.equal(checkItem({ ...next, contact: { profileUrl: "https://linkedin.com/in/recruiter" } }, { ...index, outreach: [{ name: "Recruiter", profileUrl: "https://linkedin.com/in/recruiter", sentAt: null }] }, usage).readyForHumanPreflight, false);
    const unrelated = { ...index, sourceVersion: "1".repeat(64), applications: [...index.applications, { ...index.applications[0], id: "other-employer", company: "Unrelated", jobUrl: "https://unrelated.example/jobs/3", applicationUrl: "https://unrelated.example/apply/3" }] };
    assert.equal(checkItem(next, unrelated, usage).readyForHumanPreflight, true);
    const relevantChanged = structuredClone(index); relevantChanged.applications[0].updatedAt = "2026-12-07T10:00:00Z";
    assert.equal(checkItem(next, relevantChanged, usage).readyForHumanPreflight, false);
    const genericIndex = structuredClone(index); genericIndex.applications[0].applicationUrl = "https://example.com/apply";
    const genericItem = { ...next, applicationUrl: "https://example.com/apply", duplicateReview: null };
    genericItem.duplicateReview = { ...next.duplicateReview, matchesDigest: reviewFingerprint(genericItem, genericIndex) };
    assert.equal(checkItem(genericItem, genericIndex, usage).readyForHumanPreflight, false);
    genericItem.duplicateReview.distinctRequisitionEvidence = "FAKE live requisitions FE-1 and PRODUCT-2 are different teams/duties, shared general apply page verified";
    genericItem.approval = { ...next.approval, contentDigest: approvalDigest(genericItem) };
    validateQueue({ ...queue, items: [genericItem] }, "fixture");
    assert.equal(checkItem(genericItem, genericIndex, usage).readyForHumanPreflight, true);
    const unrelatedItem = { ...item, id: "unrelated-save", company: "Unrelated Employer", sourceUrl: "https://unrelated.example/jobs/1", applicationUrl: "https://unrelated.example/apply/1", approval: null };
    recordResult(folder, "fixture", { ...queue, items: [unrelatedItem] }, { ...result(), itemId: unrelatedItem.id, expectedSourceVersion: master.version, event: "blocked", observedAt: "2026-12-06T09:14:00Z", submittedAt: null, cv: "", answers: [] });
    const afterUnrelated = readMaster(folder);
    assert.notEqual(afterUnrelated.version, master.version);
    assert.equal(checkItem(next, makeIndex(afterUnrelated, "fixture"), usage).readyForHumanPreflight, true);
    validateQueue({ ...queue, items: [next] }, "fixture");
    const receipt = recordResult(folder, "fixture", { ...queue, items: [next] }, { ...result(), itemId: next.id, observedAt: "2026-12-06T09:15:00Z", expectedSourceVersion: afterUnrelated.version });
    assert.equal(receipt.status, "Applied"); assert.equal(readMaster(folder).apps.applications.length, 3);
    assert.match(readMaster(folder).apps.applications[2].notes, /Distinct-vacancy review/);
  });
});

test("conflicting interview preserves rejected or ignored history and requires human reconciliation", () => {
  for (const status of ["Rejected", "Ignored"]) fixture(({ folder, queue, item, result, approve }) => {
    recordResult(folder, "fixture", queue, result());
    const master = readJSON(join(folder, "applications.json"));
    master.applications[0].status = status;
    atomicJSON(join(folder, "applications.json"), master);
    item.applicationId = `${queue.batchId}-${item.id}`; approve();
    const terminalBefore = readMaster(folder).apps.applications[0].nextAction;
    for (const event of ["blocked", "bounce"]) {
      recordResult(folder, "fixture", queue, { ...result(), event, observedAt: "2026-12-07T09:00:00Z", submittedAt: null, nextAction: "Must not replace terminal action", answers: [] });
      assert.equal(readMaster(folder).apps.applications[0].nextAction, terminalBefore);
    }
    const before = readMaster(folder).apps.applications[0];
    const receipt = recordResult(folder, "fixture", queue, { ...result(), event: "interview-invite", observedAt: "2026-12-07T10:00:00Z", submittedAt: null, evidence: "FAKE later invite contradicts recorded terminal outcome", nextAction: "Ahmad to check the employer conversation", answers: [] });
    const after = readMaster(folder).apps.applications[0];
    assert.equal(after.status, status); assert.equal(after.submittedAt, before.submittedAt);
    assert.deepEqual(after.answers, before.answers);
    assert.equal(receipt.actionNeeded, true); assert.equal(receipt.humanReconciliationRequired, true);
    assert.match(after.nextAction, /Human reconciliation required/);
    assert.equal(makeIndex(readMaster(folder), "fixture").applications[0].actionNeeded, true);
    const laterBounce = recordResult(folder, "fixture", queue, { ...result(), event: "bounce", observedAt: "2026-12-08T10:00:00Z", submittedAt: null, evidence: "FAKE later unrelated bounce", nextAction: "Must not erase pending reconciliation", answers: [] });
    assert.equal(readMaster(folder).apps.applications[0].nextAction, after.nextAction);
    assert.equal(laterBounce.humanReconciliationRequired, true);
  });
});

test("snapshot and receipt generation time is current while observation time remains historical", () => {
  fixture(({ folder, queue, result }) => {
    const start = Date.now(); const historical = result();
    historical.observedAt = "2020-01-01T09:00:00Z"; historical.submittedAt = "2020-01-01T08:59:59Z";
    const receipt = recordResult(folder, "fixture", queue, historical);
    const index = readJSON(join(folder, "handoff/status-index.json")); const end = Date.now();
    assert.equal(receipt.observedAt, historical.observedAt);
    assert.equal(index.generatedAt, receipt.generatedAt);
    assert.ok(Date.parse(index.generatedAt) >= start && Date.parse(index.generatedAt) <= end);
    assert.equal(index.applications[0].updatedAt, historical.observedAt);
    assert.equal(index.applications[0].submittedAt, historical.submittedAt);
  });
});
