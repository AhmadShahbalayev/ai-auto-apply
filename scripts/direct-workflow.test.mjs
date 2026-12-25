import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { atomicJSON, countdown, digest, nextStep, readMaster, recordApplication } from "./local-tracker.mjs";

const template = JSON.parse(readFileSync(new URL("../templates/user/applications.json", import.meta.url)));
const vacancy = {
  id: "example-1", company: "Example Engineering", role: "Frontend Engineer",
  jobUrl: "https://example.com/jobs/1", applicationUrl: "https://example.com/apply/1",
};
const open = { ...vacancy, open: true, eligible: true, routeVerified: true };

function workspace(t) {
  const folder = mkdtempSync(join(tmpdir(), "local-tracker-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  atomicJSON(join(folder, "applications.json"), template);
  atomicJSON(join(folder, "outreach.json"), { messages: [{ id: "fixture-message" }] });
  return folder;
}

function record(folder, fields = {}) {
  return recordApplication(folder, {
    application: vacancy, event: "uncertain", expectedVersion: readMaster(folder).version,
    observedAt: "2026-12-13T10:15:00Z", evidence: "Mock browser lost confirmation after one click.",
    nextAction: "Check portal before retry.", ...fields,
  });
}

test("Start applying decisions use live vacancy facts and fallback to outreach", t => {
  const folder = workspace(t);
  const master = readMaster(folder);
  assert.equal(nextStep({ item: open, master }), "review-form");
  for (const field of ["open", "eligible", "routeVerified"]) {
    assert.equal(nextStep({ item: { ...open, [field]: false }, master }), "screen-next");
  }
  assert.equal(nextStep({ master }), "outreach");
  record(folder);
  const repost = { ...open, jobUrl: vacancy.jobUrl + "?utm_source=mirror" };
  assert.equal(nextStep({ item: repost, master: readMaster(folder) }), "review-history");
  assert.equal(nextStep({ item: open, master, remaining5h: 10 }), "stop");
  assert.equal(nextStep({ item: open, master, stopped: true }), "stop");
});

test("visible countdown stops between ticks and completes all three otherwise", async () => {
  const ticks = [];
  assert.equal(await countdown(n => ticks.push(n), async () => {}, () => ticks.length === 2), false);
  assert.deepEqual(ticks, [3, 2]);
  ticks.length = 0;
  assert.equal(await countdown(n => ticks.push(n), async () => {}, () => false), true);
  assert.deepEqual(ticks, [3, 2, 1]);
});

test("uncertain result is not Applied and later evidence preserves local history", t => {
  const folder = workspace(t);
  const before = readMaster(folder);
  record(folder, { answers: [{ question: "Stack?", answer: "React" }] });
  assert.equal(readMaster(folder).apps.applications[0].status, "Skipped");
  assert.throws(() => record(folder, { expectedVersion: before.version }), /history changed/);
  assert.throws(() => record(folder, { application: { ...vacancy, id: "copy" } }), /Overlapping vacancy/);
  record(folder, {
    application: { ...vacancy, submittedAt: "2026-12-13T10:14:00Z" },
    event: "submission-confirmed", observedAt: "2026-12-13T10:17:00Z", evidence: "Mock portal confirmed initial submission.",
  });
  const after = readMaster(folder);
  assert.equal(after.apps.applications.length, 1);
  assert.equal(after.apps.applications[0].status, "Applied");
  assert.equal(after.apps.applications[0].answers[0].answer, "React");
  assert.match(after.apps.applications[0].notes, /lost confirmation/);
  assert.deepEqual(after.outreach, before.outreach);
});

test("reviewed distinct vacancy preserves prior terminal history", t => {
  const folder = workspace(t);
  record(folder, { event: "rejected", nextAction: "Archive" });
  record(folder, { event: "bounce", nextAction: "Retry" });
  let rows = readMaster(folder).apps.applications;
  assert.equal(rows[0].nextAction, "Archive");
  record(folder, { event: "interview-invite", nextAction: "Confirm requisition" });
  rows = readMaster(folder).apps.applications;
  assert.equal(rows[0].status, "Rejected");
  assert.match(rows[0].nextAction, /Human reconciliation/);
  const distinctVacancy = { matchesVersion: digest(rows), evidence: "Separate product, team and current requisition." };
  assert.throws(() => record(folder, { application: { ...vacancy, id: "copy" }, distinctVacancy }), /Exact vacancy/);
  record(folder, { application: { ...vacancy, id: "example-2", role: "Design Systems Engineer", jobUrl: "https://example.com/jobs/2", applicationUrl: "https://example.com/apply/2" }, distinctVacancy });
  assert.equal(readMaster(folder).apps.applications.length, 2);
});

test("CLI status reads a synthetic isolated checkout without a dashboard", t => {
  const root = workspace(t);
  const scripts = join(root, "scripts");
  const profile = join(root, "users", "synthetic");
  mkdirSync(scripts);
  mkdirSync(profile, { recursive: true });
  for (const name of ["tracker.mjs", "local-tracker.mjs", "application-validation.mjs", "profile-name.mjs"]) {
    const bytes = readFileSync(new URL(name, import.meta.url));
    writeFileSync(join(scripts, name), bytes);
  }
  atomicJSON(join(profile, "applications.json"), template);
  const tracker = (...args) => JSON.parse(execFileSync(process.execPath, [join(scripts, "tracker.mjs"), ...args], { encoding: "utf8" }));
  assert.deepEqual(tracker("status", "synthetic").applications, []);
  const plan = join(profile, "item.json");
  atomicJSON(plan, vacancy);
  const check = tracker("check", "synthetic", plan);
  assert.deepEqual(check.matches, []);
  atomicJSON(plan, {
    application: vacancy, expectedVersion: check.version, event: "uncertain",
    observedAt: "2026-12-13T10:15:00Z", evidence: "Mock response interrupted.",
    nextAction: "Reconcile in portal.",
  });
  assert.equal(tracker("record", "synthetic", plan).status, "Skipped");
  assert.equal(tracker("status", "synthetic", vacancy.company).applications[0].status, "Skipped");
});

test("record lock blocks another writer and is released on failure", t => {
  const folder = workspace(t);
  const lock = join(folder, ".tracker.lock");
  const before = readMaster(folder);
  writeFileSync(lock, "");
  assert.throws(() => record(folder), /Tracker is busy/);
  assert.equal(readMaster(folder).version, before.version);
  rmSync(lock);
  assert.throws(() => record(folder, { event: "invalid" }));
  record(folder);
  assert.equal(readMaster(folder).apps.applications.length, 1);
});

test("Indeed results and detail links match by vacancy, not the shared path", t => {
  const folder = workspace(t);
  record(folder, { application: { ...vacancy, jobUrl: "https://ae.indeed.com/viewjob?jk=aa111" } });
  const master = readMaster(folder);
  const check = jobUrl => nextStep({ item: { ...open, company: "Agency", applicationUrl: "", jobUrl }, master });
  assert.equal(check("https://ae.indeed.com/viewjob?jk=bb222"), "review-form");
  assert.equal(check("https://ae.indeed.com/jobs?q=react&vjk=aa111"), "review-history");
});

test("post-submission correspondence preserves Applied and flags required follow-up", t => {
  const folder = workspace(t);
  record(folder, { event: "manual-applied", evidence: "User confirmed submission" });
  for (const event of ["receipt", "recruiter-reply", "interview-invite"]) {
    const outcome = record(folder, { event, evidence: "Mock " + event, requiresAction: event === "recruiter-reply" });
    assert.equal(outcome.status, "Applied");
    assert.equal(outcome.actionNeeded, event !== "receipt");
  }
  assert.equal(record(folder, { event: "bounce" }).status, "Skipped");
  assert.equal(record(folder, { event: "receipt" }).status, "Skipped");
});

test("missing allowance is different from a reported zero", () => {
  assert.equal(nextStep({ remaining5h: null, remainingWeekly: null }), "outreach");
  assert.equal(nextStep({ remaining5h: 0 }), "stop");
  assert.equal(nextStep({ remainingWeekly: 0 }), "stop");
});
