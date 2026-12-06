// Local data only. No network, browser, mailbox, server or execution transport.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, mkdirSync, openSync, writeFileSync, fsyncSync, closeSync, renameSync, unlinkSync } from "node:fs";
import { join, resolve, relative, dirname, isAbsolute } from "node:path";
import { isProfileName } from "./profile-name.mjs";
import { validDate, validUrl, validateApplicationData } from "./application-validation.mjs";

export const queueStates = ["Ready", "Needs sign-in/answer", "Messages for Ahmad to send"];
const channels = ["web_application", "email_application", "manual_linkedin"];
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
export function validateQueue(q, profileId) {
  assert(q?.schemaVersion === 1 && q.profileId === profileId && nonempty(q.batchId) && validDate(q.preparedAt), "Queue needs version 1, matching profileId, batchId and preparedAt");
  assert(Array.isArray(q.items) && q.items.length <= 5, "Queue must have at most five ranked items");
  const ids = new Set();
  for (const item of q.items) {
    assert(nonempty(item.id) && !ids.has(item.id), "Queue item IDs must be unique"); ids.add(item.id);
    for (const key of ["company", "role", "source", "fit", "locationEligibility", "pay", "contract", "cv"])
      assert(typeof item[key] === "string", `Queue item ${item.id}: missing ${key}`);
    assert(nonempty(item.company) && nonempty(item.role), "Queue item needs employer and role");
    assert(nonempty(item.sourceUrl) && validUrl(item.sourceUrl) && typeof item.applicationUrl === "string" && validUrl(item.applicationUrl), "Queue needs HTTP(S) source and optional destination URLs");
    assert(urlKey(item.sourceUrl) && (!item.applicationUrl || urlKey(item.applicationUrl)), "Queue URLs must not contain credentials or authentication parameters");
    assert(queueStates.includes(item.state) && channels.includes(item.channel), "Invalid queue state or channel");
    assert(Array.isArray(item.unknowns) && item.unknowns.every(nonempty), "Queue unknowns must be a list of descriptions");
    assert(Array.isArray(item.answers) && item.answers.every(a => nonempty(a.question) && typeof a.answer === "string"), "Queue answers must contain question and answer strings");
    assert(item.cv === "" || /^(documents|cv)\/[^/\\]+$/.test(item.cv), "Queue CV must be a profile-relative document filename");
    if (item.contact) {
      assert(typeof item.contact === "object" && !Array.isArray(item.contact), "Invalid contact");
      for (const k of ["name", "profileUrl", "email"]) if (item.contact[k] !== undefined) assert(typeof item.contact[k] === "string", "Invalid contact match field");
      if (item.contact.profileUrl) assert(validUrl(item.contact.profileUrl), "Invalid contact profile URL");
    }
    if (item.channel === "email_application") {
      assert(item.draft && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.draft.recipient) && nonempty(item.draft.subject) && nonempty(item.draft.body), "Email item needs exact recipient, subject and body draft");
    }
    if (item.duplicateReview != null) {
      const review = item.duplicateReview;
      assert(validDate(review.reviewedAt) && nonempty(review.evidence) && /^[a-f0-9]{64}$/.test(review.matchesDigest) && Array.isArray(review.distinctApplicationIds) && review.distinctApplicationIds.length > 0 && review.distinctApplicationIds.every(nonempty) && new Set(review.distinctApplicationIds).size === review.distinctApplicationIds.length, "Distinct-vacancy review needs timestamp, evidence, relevant matchesDigest and unique reviewed application IDs");
    }
    if (item.approval != null) {
      assert(validDate(item.approval.approvedAt) && item.approval.via === "Dot" && nonempty(item.approval.reference), "Approval needs date, Dot relay and user approval reference");
      assert(item.approval.contentDigest === approvalDigest(item), "Approved content changed; obtain fresh approval through Dot");
    }
  }
  return q;
}
// Bind approval to the whole proposed action (including draft, CV and destination).
export function approvalDigest(item) {
  const { approval, ...content } = item;
  return digest(content);
}
export function readMaster(folder) {
  const apps = readJSON(privatePath(folder, "applications.json"));
  validateApplicationData(apps);
  const outreach = existsSync(join(folder, "outreach.json")) ? readJSON(privatePath(folder, "outreach.json")) : { messages: [] };
  assert(Array.isArray(outreach.messages), "Invalid outreach master");
  return { apps, outreach, version: digest({ apps, outreach }) };
}
const key = (v) => (v ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function urlKey(value) {
  if (!value) return "";
  try {
    const u = new URL(value);
    assert(["http:", "https:"].includes(u.protocol) && !u.username && !u.password, "Only public HTTP(S) URLs allowed");
    // Keep only known route query identifiers; token/auth URLs
    // are excluded from the minimal handoff rather than copied blindly.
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
function safeContacts(app) {
  // No answer dump: only an explicitly labeled recruiting recipient.
  const contacts = [];
  for (const a of app.answers ?? []) {
    if (/^(recipient|application recipient|recruiter email)$/i.test(a.question.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.answer.trim())) contacts.push(a.answer.trim().toLowerCase());
  }
  return [...new Set(contacts)];
}
export function makeIndex(master, profileId, now = new Date().toISOString()) {
  return {
    schemaVersion: 1, profileId, generatedAt: now, sourceVersion: master.version,
    purpose: "Offline preparation only; recheck live local masters before any external action",
    applications: master.apps.applications.map(a => ({ id: a.id, company: a.company, role: a.role, jobUrl: urlKey(a.jobUrl), applicationUrl: urlKey(a.applicationUrl), status: a.status, updatedAt: a.updatedAt, submittedAt: a.submittedAt, actionNeeded: a.status === "Skipped" || a.nextAction.startsWith("Human reconciliation required:"), contacts: safeContacts(a) })),
    outreach: master.outreach.messages.map(m => ({ name: m.name, profileUrl: urlKey(m.profileUrl), sentAt: m.sentAt, outcome: m.sentAt ? "confirmed" : "unconfirmed" })),
  };
}
export function snapshotState(index, profileId, now = new Date().toISOString(), liveVersion, pending = false) {
  assert(index?.schemaVersion === 1 && index.profileId === profileId && validDate(index.generatedAt) && nonempty(index.sourceVersion) && Array.isArray(index.applications) && Array.isArray(index.outreach), "Invalid or wrong-profile snapshot");
  const ageHours = (Date.parse(now) - Date.parse(index.generatedAt)) / 3600000;
  const reasons = [];
  if (!Number.isFinite(ageHours) || ageHours < 0) reasons.push("Snapshot timestamp is invalid or in the future");
  if (ageHours > 24) reasons.push("Snapshot is older than 24 hours");
  if (liveVersion && index.sourceVersion !== liveVersion) reasons.push("Local master changed since export");
  if (pending) reasons.push("Local result was interrupted before handoff; regenerate from master");
  return { ageHours, stale: reasons.length > 0, reasons, authority: "Offline preparation only; even a fresh snapshot cannot authorize submission" };
}
export function duplicates(item, index) {
  const applications = index.applications.flatMap(a => {
    const idMatch = a.id === item.applicationId;
    const source = urlKey(item.sourceUrl);
    const destination = urlKey(item.applicationUrl);
    const oldSource = urlKey(a.jobUrl);
    const oldDestination = urlKey(a.applicationUrl);
    const sourceMatch = source && [oldSource, oldDestination].includes(source);
    const destinationMatch = destination && [oldSource, oldDestination].includes(destination);
    const genericLanding = destinationMatch && destination !== oldSource && source !== oldSource && isGenericLanding(destination);
    const employerMatch = key(a.company) === key(item.company);
    const sameRole = employerMatch && key(a.role) === key(item.role);
    if (!idMatch && !sourceMatch && !destinationMatch && !employerMatch) return [];
    const hardMatch = !!(idMatch || sourceMatch || destinationMatch && !genericLanding || sameRole);
    return [{ id: a.id, company: a.company, role: a.role, status: a.status,
      hardMatch, sharedGenericLanding: !!genericLanding,
      reason: hardMatch ? "Same application ID, vacancy URL or employer/role" : "Employer or generic landing-page overlap; distinct-vacancy evidence review required" }];
  });
  const contactUrl = urlKey(item.contact?.profileUrl);
  const contactEmail = item.contact?.email?.toLowerCase() || item.draft?.recipient?.toLowerCase();
  const contacts = index.outreach.filter(m => contactUrl && urlKey(m.profileUrl) === contactUrl);
  const emailMatches = contactEmail ? index.applications.filter(a => a.contacts.includes(contactEmail)).map(a => a.id) : [];
  return { applications, contacts, emailMatches };
}
function isGenericLanding(value) {
  if (!value) return false;
  const u = new URL(value);
  return !u.search && /^(?:\/(?:careers|jobs|apply|applications|recruitment|join-us)(?:\/apply)?)?\/?$/i.test(u.pathname);
}
// Bind review only to relevant history. An unrelated prior batch result must
// not invalidate an otherwise unchanged, approved distinct-vacancy review.
export function reviewFingerprint(item, index) {
  const matches = duplicates(item, index);
  const ids = new Set(matches.applications.map(m => m.id));
  return digest({
    applications: index.applications.filter(a => ids.has(a.id)).map(a => ({ id: a.id, company: a.company, role: a.role, status: a.status, updatedAt: a.updatedAt, submittedAt: a.submittedAt, jobUrl: urlKey(a.jobUrl), applicationUrl: urlKey(a.applicationUrl), contacts: a.contacts ?? [] })).sort((a, b) => a.id.localeCompare(b.id)),
    contacts: matches.contacts, emailMatches: matches.emailMatches,
  });
}
// A documented review clears only soft overlap. Hard matches, existing contact
// history, action approval and the separate live write fingerprint still apply.
export function unresolvedApplications(item, index) {
  const matches = duplicates(item, index).applications;
  const review = item.duplicateReview;
  const reviewed = new Set(review?.distinctApplicationIds ?? []);
  const valid = review && validDate(review.reviewedAt) && nonempty(review.evidence) &&
    review.matchesDigest === reviewFingerprint(item, index) &&
    reviewed.size > 0 && [...reviewed].every(id => matches.some(m => m.id === id && !m.hardMatch)) &&
    (!matches.some(m => m.sharedGenericLanding) || nonempty(review.distinctRequisitionEvidence));
  return matches.filter(m => m.hardMatch || !valid || !reviewed.has(m.id));
}
// A continuation is not a duplicate waiver. It resumes exactly one documented
// attempt that never reached Submit. The caller must supply fresh observed UI
// evidence and the independently verified current approval reference. Neither a
// queue digest nor a blank form proves permission or an earlier no-send.
export function confirmedUnsubmittedContinuation(item, index, context) {
  const c = item.continuation;
  const a = context?.master?.apps?.applications?.find(a => a.id === item.applicationId);
  if (!c || !a || context.pendingSync !== false || context.master.version !== index.sourceVersion) return false;
  if (a.status !== "Skipped" || a.submittedAt || a.id !== c.applicationId || digest(a) !== c.priorRecordDigest) return false;
  if (key(a.company) !== key(item.company) || key(a.role) !== key(item.role) ||
      urlKey(a.jobUrl) !== urlKey(item.sourceUrl) || urlKey(a.applicationUrl) !== urlKey(item.applicationUrl)) return false;
  const history = `${a.notes ?? ""}\n${a.confirmation ?? ""}`;
  if (/\[(uncertain|submission-confirmed|manual-applied|receipt|interview-invite|recruiter-reply)\]/i.test(history) ||
      /\b(uncertain|submission-confirmed|manual-applied|receipt|interview-invite|recruiter-reply):/i.test(history)) return false;
  // Exact old evidence is retained and bound, not synthesized from null time.
  if (c.priorNoSendEvidence !== a.confirmation || !/\[blocked\]/i.test(a.notes ?? "") ||
      !/(Submit not clicked|no submission attempted|without[^.]*Submit|stopped before[^.]*submitting)/i.test(a.confirmation ?? "")) return false;
  if (!item.approval || item.approval.contentDigest !== approvalDigest(item) ||
      c.approvalReference !== item.approval.reference || context.approvalReference !== item.approval.reference) return false;
  if (![c.reviewedAt, item.approval.approvedAt, context.observedAt, context.now].every(validDate)) return false;
  const times = [a.updatedAt, c.reviewedAt, item.approval.approvedAt, context.observedAt, context.now].map(Date.parse);
  if (times.some((t, i) => i && t < times[i - 1]) || times[4] - times[3] > 300000) return false;
  return c.submitClicked === false && context.submitClicked === false && context.formOpen === true &&
    context.sameVacancy === true && nonempty(context.evidence) &&
    urlKey(context.sourceUrl) === urlKey(item.sourceUrl) && urlKey(context.applicationUrl) === urlKey(item.applicationUrl);
}
export function checkItem(item, index, { live = false, remaining5h, remainingWeekly, continuationContext } = {}) {
  const matches = duplicates(item, index);
  const blockers = [];
  if (!live) blockers.push("Snapshot only; execution requires current local JSON");
  if (!item.approval) blockers.push("No item-specific user run approval relayed by Dot");
  if (item.channel === "manual_linkedin") blockers.push("LinkedIn messaging/connection actions are manual by Ahmad");
  if (item.state !== "Ready" || item.unknowns.length) blockers.push("Resolve queue state/required unknowns before execution");
  const continuation = live && confirmedUnsubmittedContinuation(item, index, continuationContext);
  if (unresolvedApplications(item, index).some(a => !continuation || a.id !== item.applicationId) || matches.contacts.length || matches.emailMatches.length) blockers.push("Possible duplicate or prior contact; reconcile with history, no automatic retry");
  if (item.continuation && !continuation) blockers.push("Continuation requires unchanged documented no-Submit history, fresh live evidence and current exact approval");
  if (live && (!Number.isFinite(remaining5h) || !Number.isFinite(remainingWeekly))) blockers.push("Current provider usage readings required");
  if ([remaining5h, remainingWeekly].some(v => v !== undefined && (!Number.isFinite(v) || v < 0 || v > 100))) blockers.push("Usage readings must be remaining percentages from 0 to 100");
  if (remaining5h <= 10 || remainingWeekly <= 3) blockers.push("Wind-down: start no new item; save current evidence first");
  return { itemId: item.id, matchesDigest: reviewFingerprint(item, index), matches, blockers, readyForHumanPreflight: blockers.length === 0, automationAuthorized: false };
}
export function exportIndex(folder, profileId, now) {
  const master = readMaster(folder);
  const index = makeIndex(master, profileId, now);
  atomicJSON(privatePath(folder, "handoff/status-index.json"), index);
  return index;
}
export function recoverHandoff(folder, profileId) {
  const path = privatePath(folder, "handoff/pending-sync.json");
  const pending = readJSON(path);
  const master = readMaster(folder);
  assert(pending.expectedAfterVersion === master.version && pending.receipt?.profileId === profileId, "Interrupted before master save or master changed: reconcile original result locally; do not repeat external action or discard marker blindly");
  const index = exportIndex(folder, profileId);
  const receipt = { ...pending.receipt, generatedAt: index.generatedAt, sourceVersion: index.sourceVersion };
  atomicJSON(privatePath(folder, "handoff/latest-receipt.json"), receipt);
  unlinkSync(path);
  return receipt;
}
export function recordResult(folder, profileId, queue, result) {
  validateQueue(queue, profileId);
  assert(!existsSync(privatePath(folder, "handoff/pending-sync.json")), "Pending interrupted save: inspect master and recover handoff before recording another result");
  const item = queue.items.find(i => i.id === result.itemId);
  assert(item?.channel !== "manual_linkedin", "Manual LinkedIn message history belongs in outreach.json, not application rows");
  const events = ["submission-confirmed", "manual-applied", "receipt", "recruiter-reply", "interview-invite", "bounce", "uncertain", "blocked", "rejected"];
  assert(result.schemaVersion === 1 && result.batchId === queue.batchId && item && events.includes(result.event) && validDate(result.observedAt) && nonempty(result.evidence) && nonempty(result.nextAction), "Result needs matching batch/item, supported event, timestamp, evidence and next action");
  assert(result.event !== "submission-confirmed" || (item.approval && item.state === "Ready" && item.unknowns.length === 0 && item.channel !== "manual_linkedin"), "Confirmed Codex submission needs approved non-LinkedIn item");
  const master = readMaster(folder);
  assert(result.expectedSourceVersion === master.version, "Master changed: reconcile live JSON before saving; do not retry external action");
  const id = item.applicationId || `${queue.batchId}-${item.id}`;
  let app = master.apps.applications.find(a => a.id === id);
  const existingMatches = unresolvedApplications(item, makeIndex(master, profileId)).filter(a => a.id !== id);
  assert(!existingMatches.length, "Unresolved duplicate: map an existing application correctly or review a genuinely different same-employer vacancy against current master");
  if (app) {
    const sameUrl = [item.sourceUrl, item.applicationUrl].map(urlKey).filter(Boolean).some(u => [app.jobUrl, app.applicationUrl].map(urlKey).includes(u));
    assert(sameUrl || key(app.company) === key(item.company) && key(app.role) === key(item.role), "Mapped application does not match employer/role or URL; reconcile manually");
    assert(Date.parse(result.observedAt) >= Date.parse(app.updatedAt), "Do not move record activity backwards; reconcile older evidence at current observation time");
    assert(!["Rejected", "Ignored"].includes(app.status) || !sentEventsForReopen(result.event), "Terminal history needs explicit human reconciliation before reopening; do not infer retry approval");
  }
  if (!app) {
    app = { id, company: item.company, role: item.role, source: item.source, jobUrl: item.sourceUrl, applicationUrl: item.applicationUrl, locationEligibility: item.locationEligibility, contract: item.contract, pay: item.pay, fit: item.fit, status: "Skipped", updatedAt: result.observedAt, submittedAt: null, cv: "", confirmation: "", notes: "", nextAction: "", answers: [] };
    master.apps.applications.push(app);
  }
  const terminal = ["Rejected", "Ignored"].includes(app.status);
  const oldConfirmation = app.confirmation;
  const oldNextAction = app.nextAction;
  const sentEvents = ["submission-confirmed", "manual-applied"];
  const conflictingInterview = terminal && result.event === "interview-invite";
  if (terminal) { /* Preserve rejected/ignored history; contradictory events need human reconciliation. */ }
  else if (sentEvents.includes(result.event) || result.event === "receipt" && result.initialComplete === true) app.status = "Applied";
  else if (result.event === "rejected") app.status = "Rejected";
  else if (result.event !== "recruiter-reply" || result.requiresAction !== false) app.status = "Skipped";
  if (result.submittedAt != null) {
    assert(validDate(result.submittedAt), "Invalid submission timestamp");
    assert(!app.submittedAt || app.submittedAt === result.submittedAt, "Preserve original submission timestamp");
    app.submittedAt = result.submittedAt;
  }
  assert(!result.cv || result.cv === item.cv, "Result attachment differs from reviewed queue CV");
  if (result.cv) app.cv = result.cv;
  assert(result.answers === undefined || Array.isArray(result.answers), "Result answers must be an array");
  // Append later-stage answers, never replace historical exact answers.
  app.answers = [...(app.answers ?? []), ...(result.answers ?? [])];
  if (oldConfirmation) app.notes += `${app.notes ? "\n" : ""}Previous confirmation preserved: ${oldConfirmation}`;
  app.notes += `${app.notes ? "\n" : ""}${result.observedAt} [${result.event}] ${result.evidence}`;
  app.confirmation = `${result.event}: ${result.evidence}`;
  if (item.duplicateReview && !item.applicationId) app.notes += `\nDistinct-vacancy review ${item.duplicateReview.reviewedAt}: ${item.duplicateReview.evidence}; compared ${item.duplicateReview.distinctApplicationIds.join(", ")}.`;
  if (conflictingInterview && oldNextAction) app.notes += `\nPrevious terminal next action preserved: ${oldNextAction}`;
  app.nextAction = conflictingInterview ? `Human reconciliation required: interview invitation conflicts with ${app.status} history. ${result.nextAction}` : terminal ? oldNextAction : result.nextAction;
  app.updatedAt = result.observedAt;
  validateApplicationData(master.apps);
  // Recovery marker comes first. If later writes fail, local history is still the
  // master; stale snapshot must not be used to repeat an external action.
  const pending = privatePath(folder, "handoff/pending-sync.json");
  const afterVersion = digest({ apps: master.apps, outreach: master.outreach });
  const generatedAt = new Date().toISOString();
  const receipt = { schemaVersion: 1, profileId, batchId: queue.batchId, itemId: item.id, applicationId: id, observedAt: result.observedAt, generatedAt, sourceVersion: afterVersion, event: result.event, status: app.status, actionNeeded: app.status === "Skipped" || app.nextAction.startsWith("Human reconciliation required:"), humanReconciliationRequired: app.nextAction.startsWith("Human reconciliation required:"), delivery: "Local files only; Dot transport not performed" };
  assert(readMaster(folder).version === result.expectedSourceVersion, "Master changed before save; reconcile without repeating external action");
  atomicJSON(pending, { schemaVersion: 1, expectedAfterVersion: afterVersion, receipt });
  atomicJSON(join(folder, "applications.json"), master.apps);
  exportIndex(folder, profileId, generatedAt);
  atomicJSON(privatePath(folder, "handoff/latest-receipt.json"), receipt);
  unlinkSync(pending);
  return receipt;
}
function sentEventsForReopen(event) {
  return ["submission-confirmed", "manual-applied"].includes(event);
}
