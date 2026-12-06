# ai-auto-apply

A private local job-application tracker with a small Dot → Codex batch workflow. React/TypeScript/Vite displays saved history; it does not apply, send messages or run a background service. You can ask about a role or its saved answers without starting the dashboard.

[AGENTS.md](AGENTS.md) is the only active Dot + Codex execution guide (workflow v1, 6 December 2026). [CLAUDE.md](CLAUDE.md) is a standalone **pre-Dot legacy reference** for friends using a different assistant. It is not part of current runs or permission to send anything.

## Setup and privacy

Use Node LTS and npm. Python 3 is only needed for optional LinkedIn archive review and its tests. From the checkout:

```sh
npm ci --cache node_modules/.cache/npm
npm run user -- "Your folder" "Your name"
```

Add your CV to `users/Your folder/documents/`. Review sourced background in USER.md, drafts in ANSWERS.md and current preferences in applications.json. Do not invent unknown legal eligibility, skill years or salary facts. Existing profiles and older cv/ folders remain compatible; never overwrite history to onboard again.

Setup request to Dot: “Set up my local ai-auto-apply checkout at [path]. Follow AGENTS.md, preserve existing profiles, ask only for missing facts, and do not apply, sign in or start the dashboard.” Setup approval is not batch approval. During first-time setup, choose your supported browser and identify the permitted window/tabs; your choices are not inherited from another user. You sign into the intended accounts yourself when a specific approved item needs them. A no-send local readiness check can validate profile files, CV references and status lookup without a server or live browser. It does not test sign-in, extension control or upload capability; those remain a separately authorized live preflight.

Personal folders are Git-ignored, including the queue and handoff files. A Git clone is **not** a private backup. Back up users/ separately. Never publish a dashboard build: it embeds private records. Share generic source only, excluding users/ (except .gitkeep), node_modules/, dist/, secrets and private Git history. Check staged files before any authorized push; ignoring a previously committed file does not remove it from history.

## Prepare, approve, run

Tell Dot **“Prepare my next batch”** for research/drafts only. Dot prioritizes direct employer pages and real recent hiring posts, using credible boards and existing sources as leads. It ranks 3–5 or fewer good matches, with verified URLs, fit, eligibility/pay if known, current CV reference, proposed answers and unknowns. No padding or unnecessary personal-data sharing. Queue states are Ready, Needs sign-in/answer, and Messages for Ahmad to send.

For Ahmad the search targets senior React/TypeScript/Next.js, frontend-heavy Product Engineer roles, Dubai/Baku-eligible remote and good UAE hybrid/on-site work. Actual preferences and personal facts remain in his ignored profile, not the shared template. LinkedIn messages and connection requests are **manual by Ahmad**. Dot can prepare contextual drafts using available private history/export; it cannot infer no recent contact from missing export rows. A hiring-post email draft needs approval for the exact recipient, text and CV before send.

**“Run this batch in Codex”** through Dot authorizes only the identified items/channels. It does not authorize side searches, other outreach, registration, subscriptions, automated LinkedIn activity or resume after a reset. Codex rechecks live JSON/manual activity, vacancy, CV, form and destination immediately before external actions. Unknown required facts, login/verification, new accounts, missing permission or unreliable browser become explicit blockers; Ahmad handles them and Codex moves to another approved item. A batch stops when exhausted, stopped, blocked throughout or at wind-down.

Real five-hour usage near 10% remaining means start no new item. Save the current outcome or unfinished state safely, validate, hand off, then clean up owned resources. A safe exit below 10% is fine; 3% is emergency headroom. Weekly reserve is 3%. Three-second safe-stop gaps between active items need no repetitive countdown posts. No automatic dashboard startup, sleep inhibitor or system-setting changes. Mailbox review is bounded and read-only by default; no default cleanup or automatic replies.

## Local queue and handoff commands

The masters remain `users/<profile>/applications.json` and optional `outreach.json`. Preparation uses optional `queue.json`; it is not another history store. Create it privately using the fictional [format example](scripts/fixtures/batch.json), changing profileId/batchId/items. Never treat the example as a real job or approval. At most five items; empty queue is valid. An optional item.applicationId links an existing real record for reconciliation.

Each item includes company, role, source, sourceUrl, applicationUrl (empty for email-only), channel (`web_application`, `email_application`, `manual_linkedin`), state, fit, locationEligibility, pay, contract, profile-relative cv, answers and unknowns. Optional contact has name/profileUrl/email. Email items also require draft `{recipient, subject, body}`. Before approval all items use `approval: null`.

After actual user approval relayed by Dot, save `{approvedAt, via: "Dot", reference, contentDigest}` in that item's approval. `contentDigest` comes from the local `approvalDigest(item)` export in scripts/batch-workflow.mjs, covering every proposed field except approval. It detects edits, **does not authenticate approval**, and must never be generated to pretend a user approved. Editing a destination, CV or draft requires fresh approval. Codex must verify the actual relay and site/tool rules, not just a JSON flag.

```sh
# No server, browser, mailbox or network actions in these commands:
npm run batch -- snapshot "Your folder"
npm run batch -- status "Your folder" --company "Example Employer"
npm run batch -- check "Your folder" example-frontend --remaining5h 70 --remainingWeekly 60
# Offline prep only, never permission to submit:
npm run batch -- check "Your folder" example-frontend --snapshot handoff/status-index.json
# After a verified action or blocker, save supplied evidence locally:
npm run batch -- record "Your folder" result.json
# Recover a handoff interrupted AFTER its master save (no external action):
npm run batch -- recover "Your folder"
```

Usage arguments are **actual provider remaining percentages**, not estimated context tokens. Check output gives a current sourceVersion, possible duplicate/contact matches and blockers. `readyForHumanPreflight` is not an auto-send permit. Hard application ID/URL/employer-role matches and prior contact matches remain blockers. For a genuinely different vacancy at the same employer, an item may contain `duplicateReview: {matchesDigest, reviewedAt, evidence, distinctApplicationIds}`: current relevant-history `matchesDigest` returned by check, ISO review time, concrete different-team/duties evidence and reviewed overlapping application IDs. The item’s approval digest covers this review. An unrelated preceding save does not invalidate the review; a relevant matched-history change does. The live sourceVersion still guards writes. Shared generic application landing pages need additional `distinctRequisitionEvidence` describing verified different requisitions. A new title/job ID alone is not enough; stale reviews and hard/contact matches cannot be waived. Do not map a different vacancy to an old applicationId merely to bypass overlap. Exit codes: 0 command succeeded, 2 check not ready, 1 invalid input/error. No command sends or approves anything.

A private result.json has this shape (fictional; evidence must be observed, not copied):

```json
{
  "schemaVersion": 1,
  "batchId": "example-batch",
  "itemId": "example-frontend",
  "expectedSourceVersion": "COPY FROM CURRENT LIVE CHECK",
  "event": "blocked",
  "observedAt": "2026-12-06T09:12:00Z",
  "evidence": "Required answer is not confirmed; no submission",
  "nextAction": "Ask through Dot; move to another approved item",
  "answers": []
}
```

Events: submission-confirmed, manual-applied, receipt, recruiter-reply, interview-invite, bounce, uncertain, blocked, rejected. Optional submittedAt must be an actual known ISO timestamp (otherwise null); optional cv must match the queue reference and mean it was actually used; answers append exact final or later-stage questions/answers. `receipt` marks Applied only with `initialComplete: true`; recruiter-reply requires attention unless `requiresAction: false`. Old submitted answers/times are preserved. Rejected/ignored history is not automatically reopened by later events; a contradictory interview sets actionNeeded and humanReconciliationRequired for Ahmad to reconcile. Routine later blockers/bounces preserve the terminal record’s existing next action. Confirmed Codex submissions require an approved non-LinkedIn item. Local recording of manually confirmed facts/recovery does not need send approval and never grants it. Manual LinkedIn message items cannot create application rows; reconcile their known outcomes in outreach.json, then export the minimal index. No new schema/status migration is required for existing histories.

Generated files are private and local:

| File under users/<profile>/handoff/ | Purpose |
| --- | --- |
| status-index.json | Timestamped minimal employer/role/URLs/outcome/timing and contact matches; no answers, CV or full conversations |
| latest-receipt.json | Compact last result delta and source fingerprint; action-needed flag, no private answer dump |
| pending-sync.json | Recovery flag if master/result handoff was interrupted |

**Transport is not automated.** Dot can fetch on an awake, online, connected Mac only through a separately available authorized local connection. Otherwise approve a private transfer of the reviewed index/receipt. Local generation proves no cloud delivery. generatedAt records the actual export time; historical observation/submission dates remain separate. Do not upload private output to GitHub. Offline prep must state snapshot age; >24h, changed source, future timestamp or pending-sync means stale. Even a fresh snapshot cannot authorize submission. Online status questions use live JSON; exact answers require the requested actual record, not the minimal index.

If save detects a changed master, re-read and reconcile without repeating the external action. If pending-sync exists, inspect local master and observed result first. `recover <profile>` regenerates the index **and** receipt and removes the marker only when the master fingerprint exactly matches the intended saved result. If interrupted before the master save or subsequently changed, recovery refuses: reconcile the original result against current history manually, preserve evidence, then rebuild the handoff. Never remove a marker blindly or repeat an external send. Normal snapshot and record commands refuse to bypass this recovery. Retain ambiguous sends as unconfirmed/Skipped, never retry blindly.

## Manual dashboard and maintenance

Only when you want to view the UI:

```sh
npm run dev
```

Open its printed localhost URL; Ctrl+C stops it. `npm run run:tracker` is a manual compatibility alias without sleep prevention. No dashboard is needed for prep, status questions, execution or interview answers. The UI shows Applied, Skipped, Rejected, Ignored; open Details for saved answers and next steps. Queue states are separate and not displayed as application outcomes. Static builds are saved snapshots, not live synchronization.

```sh
npm run validate   # Existing profiles/template, optional queue and outreach
npm test           # Regression tests; fictional fixtures, Python 3 for archive tests
npm run build      # Validation, TypeScript and Vite; remove private dist/ after checking
npm run dry-run    # Fake queue → check → save → minimal index/receipt; zero external actions
```

Optional private read-only archive check:

```sh
python3 -B scripts/linkedin-review.py "Your folder" "/private/path/export.zip" --company "Employer"
```

`--person` accepts a LinkedIn /in/ URL to inspect prior private conversation evidence. Output can contain full messages; keep it local and never relay wholesale. Security/billing exports are not used. An export does not prove current vacancy or absence of later contact.

If validation fails, preserve the records and fix the reported issue. If browser access fails during an approved batch, record the precise blocker; do not change security settings or switch surfaces to bypass it. Implementation tests use fake data without starting the app, contacting sites or modifying real history. A build test is not proof live application execution or Dot transport works.
