# AI Auto Apply

A private local application tracker and a direct workflow for assistants with authorized browser access. Start with [AGENTS.md](AGENTS.md).

Use the same guide across agents. Keep all candidate handoffs in the ignored profile directory.

## Setup

Open the checkout in your assistant and say:

> Follow the first-time setup in AGENTS.md. Help me configure a private profile, my search preferences, my CV, and my chosen browser and dedicated window or profile. Reuse my existing local tracker if present.

Use Node.js 22.15 or newer and npm. Python 3 is needed for the full test suite and the optional archive review; see AGENTS.md for interpreter selection. If needed and authorized, install dependencies with `npm ci`. A new profile can be created with `npm run user -- "Alex Morgan" "Alex Morgan"`; restore an existing ignored profile from a private backup instead. Choose the browser yourself, sign in yourself, and give the assistant access to the intended surface. Once configured, say **Start applying**. Follow the checkpoint and capability fallback in AGENTS.md. A browser connection is necessary for work on live forms. The dashboard is optional.

## Local commands

| Command                                         | Purpose                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `npm run validate`                              | Validate candidate JSON and templates                                   |
| `npm test`                                      | Run repository tests                                                    |
| `npm run dry-run`                               | Run the synthetic direct-workflow checks without network or submissions |
| `npm run build`                                 | Build the local dashboard                                               |
| `npm run dev`                                   | Open the dashboard manually at the printed local address                |
| `npm run run:tracker`                           | Manual compatibility command for the local dashboard                    |
| `npm run tracker -- status <profile> [company]` | Read live application status without a server                           |

For an optional read-only LinkedIn archive comparison, use `python3 -B scripts/linkedin-review.py <profile> "<archive-or-CSV-directory>"` (on Windows, use `py -3` or `python` in place of `python3`). Add `--company "Employer"` or `--person "https://www.linkedin.com/in/slug/"` to narrow the review. Archive results are historical and may contain private conversations. Check the live channel before acting.

### Local application updates

`npm run tracker -- check <profile> <item.json>` accepts `company`, `role`, `jobUrl`, and `applicationUrl` and returns local overlaps and the current version. The assistant still checks aliases, clients, uncertain sends and recent manual activity. `npm run tracker -- record <profile> <result.json>` takes `application` (with `id` and the same fields), `expectedVersion`, `event`, `observedAt`, `evidence`, `nextAction`, and optional `answers` with exact question/answer pairs. Add confirmed `submittedAt` and `cv` under `application` where available. Use the existing ID for later events. See [the synthetic tests](scripts/direct-workflow.test.mjs) for examples. These commands only read or update local files. For a justified distinct vacancy, pass `distinctVacancy` with the current `matchesVersion` and concrete `evidence`, plus `requisitionEvidence` when the destination is a shared generic page.

A receipt alone does not establish completion. Set `initialComplete: true` for a receipt that confirms completion. Later receipts, recruiter replies and interviews preserve the existing application status. Set `requiresAction: true` for follow-up and record the next step.

Keep profile files, CVs, exports, history and any generated dashboard build private. Git ignores the contents of `users/` by default. Existing private records remain in place, including older evidence and attachments.

`record` uses a per-profile `.tracker.lock` to serialize cooperating tracker writes. It cannot lock manual edits or other tools; avoid concurrent writers and re-read history before saving. If a lock remains after a crash, verify no tracker writer is running before removing only the stale lock, then re-read and reconcile before retrying.
