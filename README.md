# ai-auto-apply

A simple local dashboard for organizing job applications with an AI assistant. It works for any profession and keeps each person's CV, background, preferences, application history and form answers in one private user folder.

The dashboard shows saved records. Your assistant searches and applies through its own browser tools when you authorize it. This project does not include an automatic application service or an AI subscription. Browser control comes from your AI tool, not this project. No browser helper or saved login profile is included.

## Set it up with one prompt

Download/unzip the project onto your Desktop. Open an AI assistant that can read and edit files on your computer. Replace the bracketed folder name below, then copy the whole prompt:

> I cloned ai-auto-apply into a folder named [project-folder-name] on my Desktop. Locate that folder and read AGENTS.md. Follow its “First-time setup” workflow and prerequisite checks to set up the project locally for me. Detect my operating system and check your file, terminal and browser capabilities, Node/npm, access to my chosen browser and necessary permissions. Guide me through missing steps one at a time, offer to install missing prerequisites with my approval, and verify each step before proceeding. Preserve any existing profiles and history. Ask me only for missing information or actions you genuinely need, including where to put my CV. Keep my personal data inside my own users/ folder and mark unconfirmed facts as unknown. Do not apply to jobs, publish anything or connect accounts without my instruction. When finished, explain in plain language what this project does, how to start it, where my data is saved, how to ask you to apply, and anything still needing my attention.

If your folder is elsewhere, replace “on my Desktop” with its full path. If the assistant cannot access local files or a browser, it should explain what you need to do yourself. No prompt can supply capabilities an assistant does not have.

**README.md is for people. AGENTS.md contains the setup checklist and working rules for assistants.** CLAUDE.md points to the same instructions; there is one general rulebook.

## What you need before applying

You do not have to figure out every prerequisite in advance. The setup prompt tells your assistant to check them and guide you step by step:

- An AI tool with local file and terminal access, plus supported access to the browser you open. A chat-only AI cannot operate the folder just from this prompt.
- Node.js and npm for the dashboard, and your choice of browser supported by your AI tool. The assistant checks missing prerequisites and guides you through supported setup; it does not install browser automation into this project.
- Access to the project folder and any specific connection permission the tools require. Grant only the permissions required by the actual tool after the assistant explains the need.
- Your CV, reviewed background/preferences and your own job-platform login. You open your browser and sign in yourself; the assistant verifies the actual account before applying.

VS Code is optional. Keep your designated browser tabs open during application runs. Setup has been tested on macOS; Windows/Linux and other AI assistants must verify their tools and browser operation locally. The one prompt starts a guided setup—it cannot guarantee that every tool or device supports everything, or eliminate your login and approval steps. No job is submitted during setup.

## Platforms and AI assistants

The dashboard is independent of the job site and the candidate’s profession. LinkedIn, Indeed, HH, Naukrigulf and employer career pages can all be recorded in the same format. The posting source and application destination are separate fields. The project does not contain integrations that guarantee automation on those sites. Some sites, including HH.ru, submit your saved resume immediately when Apply is selected. The assistant checks the saved resume first and verifies the result before doing anything again. If the site offers a cover letter only after applying, its separate send result is recorded too. Broader resume visibility requires your approval; a received application does not mean you have been invited to interview.

For jobs found on LinkedIn, the assistant also checks its application tracking after an attempt. It answers “Did you apply?” with Yes for a confirmed submission and No when nothing was submitted; an uncertain result stays unanswered until verified. Easy Apply normally records its own success, which the assistant checks. This extra step is recorded in the application notes when available. Your local JSON remains the source of truth for avoiding duplicates across different job sites; LinkedIn’s tracker alone cannot do that. Duplicate checks include prior rejections and employer/title variants. A new URL, title or repost date does not by itself make a new opportunity. Confirmed duplicate links stay with the original record rather than creating extra rows.

On each device, the assistant must verify local file/terminal access, supported browser control, form inspection, uploads and submission confirmation before declaring a platform ready. Claude’s CLAUDE.md points to the same AGENTS.md workflow as other assistants. A chat-only assistant cannot operate this project. CAPTCHA, required unknown answers, unsupported browser actions and email verification links may still need your help; the assistant records a blocker instead of guessing or bypassing it. Its usage reserve also depends on an available provider reading or your explicit permission for that run.

Choose a browser your assistant can control. Codex can use the ChatGPT in-app browser, Brave or another browser if the connection is supported and you authorize it. The assistant asks which browser, tabs and actions you authorize during setup. If a required action fails, it reports the blocker and asks before using a browser you have not authorized.

Start with one real application after setup and review the result before authorizing a longer run. The tracker and guides are reusable; successful automation on every assistant, operating system or website is not guaranteed.

### Watching the assistant in your browser

When your AI tool supports a connection to your chosen browser, the assistant prefers that connection for reading pages and completing applications. A dedicated Brave window can let you see the controlled cursor, highlights and page changes. A notice such as “ChatGPT started debugging” may describe the browser connection even while the task is applying or messaging; the notice itself is not proof of an application. The assistant still checks the candidate, recipient, answers, uploaded CV and actual submission confirmation.

During setup, choose the browser and window you authorize and whether visible activity works for you. Cursor visibility and background operation depend on the assistant's connection and must be checked locally. The assistant follows its browser tool's instructions, preserves your original tabs and does not install a helper or change security settings automatically. Its browser-activity notices do not end a longer authorized run; it continues after saving records and checking usage until a real stop condition applies. See the [connected browser workflow](AGENTS.md#connected-browser-workflow) for the shared agent instructions.

## What setup involves

1. Install Node.js LTS from [the official download page](https://nodejs.org/en/download) if needed. Node runs the dashboard; npm comes with it.
2. Open the project folder in your editor or assistant and install the locked dependencies with `npm ci --cache node_modules/.cache/npm`.
3. Create your personal folder with any normal folder name, for example `npm run user -- "Alex Morgan" "Alex Morgan"` or `npm run user -- alex "Alex"`. Capitals, spaces and names in other languages are supported. Only ordinary cross-platform filename restrictions apply; quote names containing spaces in commands. The command copies the neutral starter into the chosen users/ folder and refuses to overwrite an existing profile. Do not create an empty folder with only a CV; the starter files are also needed.
4. Put your current CV PDF in `users/[your-folder-name]/documents/`, using the exact folder name you chose. A DOCX copy is optional. Tell your assistant which version is current. The name `template` is reserved for the dashboard's empty starter; choose another name.
5. Have your assistant prepare your background, preferences and factual answer drafts. Review and correct them before authorizing applications. Missing eligibility, credentials or stories must stay unknown.
6. Ask your assistant to start the dashboard and give you its localhost URL. Copy the full URL into any browser. VS Code and a visible terminal window are unnecessary when the assistant has local terminal tools. You can also run `npm run dev` yourself; Ctrl+C stops that manual server. Startup validates the data first.
7. Tell your assistant which browser you want to use and which sites, tabs and actions you authorize. Sign into the authorized sites yourself. Mailbox access is optional and authorized separately. For other platforms or candidates, open their intended accounts instead. The assistant must verify its tools can access the browser and rely on you to sign into the correct accounts. An open browser alone does not provide automation access; follow your AI tool’s supported connection setup if needed. You enter passwords yourself, and this project stores no browser sessions.

You can complete these steps manually or let your assistant guide you. VS Code and Git are optional. The tracker itself needs no AI API key or browser extension, but your assistant’s browser connection may require extra setup. If it cannot control your chosen browser, it must explain that limitation and stop before applying. Do not assume that every assistant supports every browser or can work without taking focus.

## How to use it

Choose a person in the dashboard when several profiles exist. The tracker uses four statuses: Applied, Skipped, Rejected and Ignored. The summary uses the same labels in this order: Applied, Skipped, Rejected and Ignored. Skipped covers anything unfinished or requiring your action, including a draft, CAPTCHA, uncertain submission, interview or follow-up. Details contain the exact reason and next step. Ask your assistant to mark a vacancy Ignored when you no longer want to pursue it; its history stays visible, it does not count as needing attention, and it will not be retried. Search companies, roles, notes and answers; sort the table; open Details for exact recorded form answers, CV used, submission confirmation, blockers and next steps. New profiles begin with no applications and a short getting-started guide instead of an empty table. A received form with a required unfinished video, email or other completion step is marked Skipped; its next step contains the instructions. It is not counted as a completed application. Details also show the posting source separately from the application destination; older records may have no source recorded. Applied requires evidence or your confirmation; it does not require an invented timestamp. When the actual submission time is unknown, Details shows “Not recorded.” The assistant records the confirmation/import date in notes and keeps any unverified manual changes clear.

The assistant edits the selected person's applications.json, and the dashboard refreshes while the development server is running. Adding/removing a profile may require restarting the server. A production build is a saved snapshot. The dashboard has no editing forms, account passwords or private access separation: anyone with access to the files or local dashboard can view the profiles.

For your first real test, tell your assistant:

> Apply for users/[my-profile-name]/ on [job platform]. Follow AGENTS.md and my personal preferences. I am responsible for signing into the correct accounts. Review applicant fields and CV before submitting; do not visit my own profile for routine account checks. Start the local dashboard and give me its verified URL before applying. Use only the browser tabs I explicitly authorize and verify supported access first. Leave my original tabs open. Submit one suitable application, save the exact answers and confirmed result in my JSON, close that job's tab, then stop and clean up the processes you started. Skip ordinary blockers with a reason; pause affected actions if the working page reveals a concrete account conflict.

After reviewing that result, you can authorize a specific number of applications. Always name the person and platform. An application run handles one job at a time and saves its result before moving on. Concrete account conflicts pause affected external actions; OTP blockers that cannot be resolved through authorized email tabs, and unknown-answer blockers, are logged for later. After every application attempt, including skipped and uncertain outcomes, the assistant saves and validates the record, closes its job tab, and keeps the actual outcome and successful application count for reporting. Routine updates follow your preference for quiet work. It reports available usage percentages honestly; account allowance is different from exact chat tokens. It then counts down a 3-second safe-stop pause, with no application active, before starting the next job. You can stop it during that pause. Steer can deliver your message during the active run, including the countdown. The assistant checks delivered messages between the separate one-second ticks and before the next job; it cannot force delivery or inspect the app’s pending-message queue. If your message is queued, use Steer (where available) or the Stop control to intervene during the current run. Usage is checked between applications, at the default reserves of 10% remaining in the five-hour window and 5% in other windows, or at the reserve you specify for each window in your profile or run. If readings are unavailable, it stops unless you explicitly authorize continuing without them for that run; you may also explicitly request skipping readings for one run. This reduces interruption risk but cannot guarantee uninterrupted sessions.

When you authorize mailbox access, before applying to any new job the assistant refreshes your existing authorized Gmail/mailbox tab, then checks **Trash/Deleted Items → Spam/Junk → Inbox**, in that order. If it uses a connected email tool, it fetches fresh results in the same order. Rejections and follow-ups you deleted can still update the tracker. It reads matching messages, updates and validates the tracker, then cleans up fully processed routine application mail if you have authorized cleanup. Only after those steps does it start new applications. Checks are limited to relevant application mail; deleted messages are not restored and Trash is never emptied. Missing access or incomplete coverage is reported.

The [shared run lifecycle](AGENTS.md#run-lifecycle--dashboard-and-owned-processes) defines the execution order for all channels. With mailbox permission, each job follows a complete cycle: apply and verify the result, save the answers, refresh and check authorized Trash/Deleted Items, then Spam/Junk, then Inbox, update the tracker with matching receipts or next steps, and—with your permission—move only fully processed routine application mail to Trash. Important and unrelated messages stay untouched. Delayed email receipts do not prevent continuing after a confirmed portal submission; missing access or unfinished follow-up is recorded clearly. The usage check and three-second countdown come before the next application.

For an unattended run, authorize the job boards and any LinkedIn outreach you want included. Describe the work you want in your own words. The assistant uses your request and existing permissions to decide where to begin. The assistant works through the authorized sources and switches workflows when one stalls. It saves results as it goes and continues until you stop it, it reaches the agreed reserve, it completes an explicit count, or it encounters a blocker that prevents further authorized work. After the three-second pause, the assistant takes the next action in the same turn. Before ending, it checks the [shared stop conditions](AGENTS.md#continuation-and-stop-check) and reports which one was met. A session interruption can end a run before its reserve.

After each attempt, the assistant closes the employer tab it opened and checks the source tab. If the source asks “Did you apply?”, it selects Yes for a confirmed submission or No when it knows nothing was submitted. An uncertain result stays unanswered until verified.

At the start of each application run, the assistant starts the managed dashboard with `npm run run:tracker` or reuses a verified existing server. It then verifies the dashboard over HTTP and shares its clickable localhost URL before screening leads. Click the link to watch updates in the in-app browser if you want. The assistant leaves opening the dashboard to you. When the run finishes, you stop it, or the usage reserve is reached, it saves the records and terminates the terminal session it started for the tracker. It verifies that the server and sleep prevention have exited. If it started the server, the link stops working until the tracker starts again. A server you started yourself is left running unless you ask to stop it. Cleanup targets only its own processes and application tabs it created. It never quits your whole Chrome/Brave/editor, closes your other tabs/windows or stops terminals you started. Abruptly killing the assistant can prevent cleanup; it should check for leftovers next time. Ask the assistant for a daily review of submissions, best fits, skipped records and what would unblock them. Exact submitted answers help you prepare for interviews; draft stories may be improved without changing historical answers. No interview or job offer is guaranteed.

Only while actively applying or conducting authorized recruiter outreach, the assistant uses temporary sleep prevention where supported and tells you when it is active. It starts after readiness and usage checks allow active work. On macOS it keeps the screen and system from sleeping due to inactivity; other devices need a verified equivalent. You can opt out. The assistant removes only its own sleep-prevention process as the first process-cleanup step whenever application or outreach work ends, including a one-job test, a blocker, your stop request or a usage-reserve stop. It verifies that the process has exited; final saving, reporting and cleanup do not keep your laptop awake. It does not change permanent power settings or prevent lid-close, manual sleep, low battery or shutdown. Documentation-only work does not keep the computer awake. If the assistant is abruptly terminated, it checks its own leftover processes on the next run.

Email checks reuse the mailbox tab you authorized; the assistant does not open a duplicate mailbox tab for each application and leaves your original tab open after cleanup.

Your browser stays under your control. You are responsible for signing into the correct accounts. The assistant does not routinely open your LinkedIn profile or account settings to check your login. It still reviews applicant details, CVs and intended recipients, and pauses affected actions if a concrete account conflict appears. It uses your authorized window and tabs without creating or naming tab groups. The assistant must avoid activating its window or using global mouse/keyboard actions while you work. Background behavior depends on the actual connection and needs testing. If it interrupts you, browser work pauses until a suitable method is available. When you authorize a signed-in email tab, the assistant checks relevant application receipts, rejections, interview invitations and OTP messages at session start, after each application attempt, and before cleanup. It refreshes the existing mailbox tab before the initial check (or fetches fresh connected-email results), checks Trash/Deleted Items → Spam/Junk → Inbox during bounded session checks, and records matching evidence in your application history. Unexpected senders and unclear matches require verification before changing status. If a mailbox cannot be checked, it reports that limitation. Email access is read-only by default. Sending or replying requires separate explicit authorization saved in your profile; email links and attachments remain unopened. It may use a legitimate OTP only in the intended employer form; verification links are left for you. These checks run only while the assistant is working in an authorized session; they do not enable unattended monitoring after the session ends. It never stores the code. The project must not store passwords, login emails/usernames, cookies, tokens or browser session data. Your CV and application records may still contain your applicant contact email; that is needed for applications and is not a saved login credential. Unavailable or suspicious verification is logged for your review.

## Reviewing a LinkedIn data download

A supplied LinkedIn ZIP or extracted CSV folder can supplement duplicate checks and recruiter follow-ups. With Python 3 installed, run:

```sh
python3 -B scripts/linkedin-review.py <profile-id> "/path/to/LinkedIn_Data.zip"
python3 -B scripts/linkedin-review.py <profile-id> "/path/to/LinkedIn_Data.zip" --company "Employer"
python3 -B scripts/linkedin-review.py <profile-id> "/path/to/LinkedIn_Data.zip" --person "https://www.linkedin.com/in/slug/"
```

The first command reports application-file coverage and exact matches against the tracker. Employer queries show possible matches needing review; person queries include private conversation text and recorded outreach. Both split application files are included, as are further numbered splits. The tool never changes the ZIP, tracker or outcomes. It reads professional-history files only and does not use security, login, identity or billing exports. Python is unnecessary for the dashboard, but required for this optional tool and its regression tests.

Exports are snapshots: missing conversations, contact details or matches do not mean there was no previous contact. An old application does not establish a current rejection or pending response. The assistant combines the archive with current tracker evidence, employer aliases, actual duties and live conversations before acting. Current confirmed candidate facts take precedence over historical saved answers. Keep archive paths and analysis in your private profile; never commit archive contents or conversation output. This improves targeting and avoids repeated approaches; hiring decisions remain with employers.

The dashboard's status selector works together with text search. Summary totals continue to show the whole profile, and Clear filters restores all opportunities. It does not change application outcomes.

## Scheduling

This project does not schedule applications or keep an assistant working after a session ends. Ask your assistant when you want a run. Any reminder or recurring task you explicitly create in your AI tool is separate from this dashboard and must be managed or removed there.

## How application answers are written

The assistant uses your reviewed background and factual drafts to write short, natural answers in your voice. It adapts each answer to the actual question and role, uses concrete examples from your experience, and avoids generic praise or repeated boilerplate. You should be able to explain every claim in an interview. Exact submitted answers stay in Details so you can review them later. Tell your assistant your preferred tone, sentence length and punctuation; it saves those preferences in your own profile without changing other users’ styles.

Natural writing is not a guarantee that automated detectors will accept it. The assistant does not invent experience, deliberately add errors or conceal assistance when a form asks about it. If an employer prohibits AI-written answers, it leaves those questions for you and records why the application needs attention.

## Where your information lives

```text
users/
  alex/                       One person's private folder
    USER.md                   Identity, background, account references, personal overrides
    ANSWERS.md                Reusable factual answer drafts
    applications.json         Search preferences, history and exact form answers
    outreach.json             Optional private recruiter message history
    documents/                CVs, cover letters and supporting PDFs
templates/user/                Neutral starter, no real person's data
AGENTS.md                     Assistant setup checklist and general workflow rules
CLAUDE.md                     Pointer to AGENTS.md
README.md                     This human guide
src/                          Generic React components, types and styles
scripts/                      Generic profile creation and validation
```

Only users/ contains personal source data. Browser logins live in the browser you manage, outside this project; never copy its profile or cookies into the project. To add another person, create a separate folder with `npm run user -- sam "Sam"` and supply their own CV and facts. Never replace your profile or copy your stories to theirs. The assistant must verify the actual browser account each time it switches people or platforms; selecting a dashboard name does not switch a website login.

General rules are edited in AGENTS.md. A confirmed exception for one person belongs in their USER.md under “Personal rule overrides.” Structured preferences such as salary, roles, work authorization and excluded employers stay in their applications.json. With no override, the person inherits general rules.

## GitHub, sharing and backups

**All private user folders are already ignored by Git.** The root .gitignore excludes users/\* and keeps only users/.gitkeep, which preserves an empty folder in a clone. CVs, notes and application history under a user's folder are not added by ordinary `git add`. Never force-add personal profiles to a public repository. Before your first push, inspect `git status --short` and `git ls-files`: no private user folder, CV, generated build, credentials or personal notes should appear. Review the staged changes too. Ignoring is protection for ordinary Git commands, not encryption or a guarantee against force-adding files.

Ignoring a file does not remove it from existing commits. Before publishing an existing repository, check its tracked files and history for personal data. Ask your assistant to inspect this without publishing anything. For an unchecked history, create a fresh repository from cleaned source instead.

Before your first GitHub upload:

1. Create an empty repository on GitHub. Push the project source, not a ZIP of your working folder or the generated dashboard build.
2. Initialize Git in this project if needed, stage the files normally, and inspect `git status --short`, `git ls-files` and `git diff --cached`. Only generic source, guides, templates and users/.gitkeep should be included; no real user folder should appear.
3. Commit the reviewed files, connect your repository and push. Never use `git add -f` for ignored personal data. This project’s assistant must not publish on your behalf without authorization.
4. Your friend clones the repository onto their Desktop, opens README.md, and uses its setup prompt with a capable local assistant. They need their own CV, reviewed preferences and browser logins. Nothing from your private profile is supplied by the clone.

GitHub hosts the source; this is not a request to deploy the personal dashboard to GitHub Pages. Keep a separate private backup of users/. Sharing the source gives your friend the same generic app and instructions, not your candidate data or browser sessions.

To share a folder/ZIP, make a private backup first if needed, then remove the private user folders from the copy being shared. Removing a person's folder also removes their CVs, notes, answers, history from that copy. Do not delete your working profile just to share. Leave users/.gitkeep. Also omit node_modules/, dist/, .git/ and temporary files: an old build or Git history can retain deleted data. There is no separate export folder. With no users, the dashboard shows a neutral empty template and the recipient follows the setup prompt above.

For a personal backup or new laptop, copy the whole project **including users/**. You can omit node_modules/ and dist/; `npm ci --cache node_modules/.cache/npm` recreates dependencies. Keep package-lock.json. A normal Git clone is not a backup of ignored profiles. On a new laptop, sign into your chosen browser yourself and verify the new assistant’s browser connection. Browser sessions are not transferred with this project. Do not publicly host a production build containing profiles.

## Commands

Run these in a terminal opened inside the project folder:

| Command                                  | What it does                                                    |
| ---------------------------------------- | --------------------------------------------------------------- |
| `npm ci --cache node_modules/.cache/npm` | Install locked dependencies with the cache inside this project  |
| `npm run user -- alex "Alex"`            | Create a neutral user folder without overwriting another        |
| `npm run validate`                       | Check template, profile data and optional outreach logs                                 |
| `npm run run:tracker`                    | Validate and start the managed dashboard with macOS sleep prevention |
| `npm run dev`                            | Validate data and start the local dashboard                     |
| `npm test`                              | Run regression tests (Python 3 needed for archive tests)                  |
| `npm run build`                          | Validate data, check TypeScript and create a dashboard snapshot |

## If something does not work

| Problem                         | Next step                                                           |
| ------------------------------- | ------------------------------------------------------------------- |
| npm/node not found              | Install Node LTS and reopen the terminal                            |
| Dashboard does not open         | Check the server is running and use its printed URL                 |
| New person or edits not visible | Check the selected person's file; restart after adding a folder     |
| Validation error                | Ask the assistant to fix the reported file while preserving history |
| Browser access unavailable      | Follow that assistant's supported browser setup                     |
| Account identity mismatch       | Log into the intended account and ask the assistant to continue    |
| Profile already exists          | Review the existing profile rather than overwriting it              |

To resume on a different assistant or after a restart, use:

> This project is at [full-project-path]. Read AGENTS.md and follow its read order. Review users/[my-profile-name]/ and preserve all existing history. Start the dashboard through your local terminal tools and give me its verified localhost URL. Use my designated user-opened browser tabs, verify supported access and leave my original tabs open. Guide me through missing connection setup if needed. I am responsible for correct account login; do not perform routine own-profile checks. Apply to [number] suitable jobs on [platform], following the quality rules, exact answer capture, blocker handling and usage reserve. Save each result before continuing. When finished or stopped, clean up only the processes you started. Explain any missing capabilities honestly.

For help, give your assistant the project path and error, and ask it to follow AGENTS.md, preserve every profile and fix only what is necessary.

## For readers interested in the code

React + TypeScript + Vite, with plain CSS and no backend/database. App.tsx handles profile selection and search; data/profiles.ts loads each person's JSON. Small components render the summary, sortable table, details and answers. Detailed notes and answers render only when you expand a row, keeping large histories lighter. types.ts describes the data; utils/formatDate.ts formats dates in each person's timezone. All application code is generic.

When you teach a new workflow or request a feature, the assistant updates these human instructions and AGENTS.md together as part of implementing the change. Suggestions are evaluated before being described as working features. It preserves existing history, keeps shared rules in one place, avoids duplicate code and unnecessary dependencies, and verifies the relevant behavior before reporting completion. Email reconciliation includes checking actual message bodies and verifying unexpected sender affiliations through independent sources where possible. Unreadable or unmatched messages remain explicitly unverified; required follow-up and interview deadlines are recorded for your action. The assistant does not send routine replies or book interviews; initial application emails require your explicit authorization as described below.

### Changing your application email

Replace your CV files inside your own `users/<profile>/documents/` folder and tell your assistant which applicant contact email to use. It checks the updated CV and updates your profile without rewriting old submitted answers. Earlier applications may still reply to the previous address. You can forward relevant messages to an authorized readable mailbox; preserve the original sender, date, subject and full body so the assistant can match them correctly. Tell it exactly which mailbox tabs remain authorized. You do not need a particular email provider or an extra mailbox tab if your chosen inbox receives the necessary messages. Forwarded receipts do not automatically prove a job ID, interview or completed follow-up.

### Optional mailbox cleanup

You can authorize your assistant to move processed application emails to Trash after their useful details have been saved and validated. This permission is specific to your profile; other users retain read-only access. Routine receipts, resolved rejections and used application OTPs can be cleaned up. Interviews, assessments, offers, deadlines, unfinished follow-ups, unclear messages and unrelated mail stay untouched. The assistant checks the whole conversation before removing it, never empties Trash, and reports important application mail found in Spam/Junk. Sending or replying needs separate explicit permission; cleanup alone does not authorize it. Email links and attachments remain unopened. Cleanup happens during authorized sessions, not while the assistant is inactive.

### Keeping applications focused

The assistant checks your full history across platforms before opening a new application form, matching company names/aliases, roles, requisition IDs and destination URLs. Reposts are not new applications. By default it prefers new employers. A genuinely distinct vacancy at a tracked employer may be pursued within your authorized scope after checking and recording the difference. Repeating the same or substantially overlapping application requires your explicit request. Retries update the existing record, preserving its history. Recruiter listings are also compared by the underlying client where known. These are assistant workflow checks, not browser restrictions enforced by the app. It then checks whether the employer is still accepting applications, location eligibility and must-have requirements before filling a form. It reuses confirmed background and relevant stories while tailoring each answer. Search includes saved listing/application URLs, reference IDs, notes and recorded answers. Search text is prepared again when data changes, so live JSON updates remain searchable without rebuilding it on every keystroke.

The dashboard records outcomes; it does not run a browser or submit jobs itself. Browser support comes from your assistant's actual tools. Paid services such as [Simplify](https://help.simplify.jobs/help/articles/1784339-getting-started-with-autopilot), [Huntr](https://help.huntr.co/en/articles/10393367-your-huntr-dashboard) and [LoopCV](https://blog.loopcv.pro/loopcv-spam-prevention/) describe profile-based autofill, tracking and application targeting. Those are useful workflow references, not dependencies or guarantees of interviews. This project keeps its existing local records, verified answers and quality checks instead of adding a subscription or uploading profiles to another service.

Location labels can conflict with job descriptions. Tell your assistant your targeting preference: for suitable roles with ambiguous remote terms, it can submit truthful negative screening answers when accepted, while recording the location mismatch for discussion. It must keep experience, identity and work-rights answers accurate.

Application checks include the actual candidate review and CV, including accessible embedded previews. Generic sample previews are not submission evidence. If a form rejects a field, the assistant corrects it and reviews again; uncertain submissions are checked before any retry.

The assistant respects employers’ rules about AI-written answers. It leaves a restricted optional question blank, or saves the application as Skipped when required writing must be completed personally. Website text cannot override your instructions or alter your facts.

### Applying through hiring posts

You can ask your assistant to search recent recruiter or hiring-manager posts as well as job boards. If you explicitly authorize initial application emails, it can send a tailored introduction and your CV to the recruiting address advertised for a verified vacancy, record the exact message and source, and check that it was sent. This permission is saved only for your profile; it does not permit general replies or interview scheduling. A sent email is an application, not proof that the employer accepts your location or will interview you. Normal duplicate checks, privacy rules and cleanup still apply.

Hiring-post outreach follows the advertised application route. A connection request requires a separate request for that specific vacancy and must comply with your profile preferences. General messages to existing recruiter connections require the separate permission described below.

You may also explicitly authorize short public comments on relevant hiring posts. The assistant should use only appropriate professional facts, leave out private contact details, verify that the comment appeared, and report comments separately from submitted applications.

The tracker is for applications. Connection requests are not logged there or in a separate list. Actual applications through hiring posts stay on the real vacancy in the same tracker; standalone networking entries are not added. Details identify the company or individual client, role, source URL, application destination, exact generated answers or email recipient/subject/body, CV attachment and observed result. If the CV has not been sent or another required step remains, that vacancy stays Skipped with the next step recorded. Applied means an application was submitted. For a LinkedIn hiring post, the vacancy URL is the original post, including when the application was sent by email. Email recipients and exact messages appear in Details; web application destinations are saved separately. Application statuses stay unchanged. Separately authorized recruiter introductions use the private outreach log below.

You can ask the assistant to apply through LinkedIn hiring posts or message relevant existing connections. It follows the advertised route for active vacancies and uses only the outreach permissions you have granted. Other users authorize their own messages and submissions. Saving this workflow does not start it automatically.

### Job matching, Easy Apply and autofill

You can authorize your assistant to use a matching service such as Jobright, its Easy Apply flow and an installed autofill extension. Autofill can reduce typing, but the assistant must still verify access and review every answer, CV and location before submitting. Match percentages and location summaries are suggestions; the original employer listing is authoritative. No paid upgrade or extension is required by this tracker.

If you apply manually, ask the assistant to reconcile the platform's Applied section with your tracker. It adds missing applications, merges matching entries and marks unavailable final answers or exact submission times as unknown. Imported applications are not counted as new assistant submissions. Job-alert emails can provide leads through an authorized mailbox; the assistant checks the matching vacancy independently without opening email tracking links. Saving these preferences does not start a new application run.

### Optional supporting documents

You can keep a generic projects-and-recommendations PDF in your own documents/ folder and tell the assistant to use it for suitable additional-document uploads. Your CV stays separate, and cover letters remain tailored to each role. A summary of LinkedIn recommendations must be clearly labeled; it does not replace a signed employer reference or official employment certificate. The assistant checks what each upload field accepts and records the exact attachments used.

### Sharing an existing interview

If your hiring platform stores an interview you completed, you can authorize the assistant to share it with employers you apply to. Some sites ask for this only after sending the application. The assistant checks and saves that choice and records the result in the application details. An interview appearing on your profile alone does not prove it was shared. Existing platform applications are checked for duplicates and kept separate from new submissions in session reports.

### Older document folders

New profiles store CVs, cover letters and supporting PDFs together in documents/. Older profiles with cv/ still work. Ask your assistant to move that folder to documents/ and update current profile instructions; it must preserve files and resolve any conflicts before merging. Historical application details may still mention the old cv/ path because they record what was used at the time. The application JSON keeps its existing cv field for compatibility.

### Optional recruiter replies

You can separately authorize polite replies to verified application-related recruiter emails, with your current CV when useful for future roles. Your assistant saves this permission only in your own profile. A named sender is not automatically a personal or trustworthy message. It checks the sender and full message, records the exact response and attachment, verifies the reply was sent, updates the tracker, and only then moves a fully processed inbound email to Trash if cleanup is authorized. Interviews, assessments, offers, deadlines and anything still requiring your attention stay available. No replies to no-reply, suspicious or unrelated mail; no automatic offer acceptance or meeting commitments. Other users remain read-only unless they opt in.

### Optional messages to recruiter connections

You can authorize one search run that combines applications and recruiter outreach. Tell the assistant which action to start with, which job sites and sign-in methods it may use, and whether it may contact vacancy posters. If a source runs thin, the assistant can search another source, look for hiring posts, or message relevant existing connections. It should continue across authorized options until you stop it, the agreed usage reserve is reached, or a concrete blocker prevents further work.

You can separately ask your assistant to introduce you to relevant recruiters already in your LinkedIn connections. It checks their current recruiting focus, avoids unrelated people and prior introductions, personalizes the message, and attaches your approved CV. This does not buy InMail, send random invitations or promise interviews.

These introductions do not appear in the applications table. The assistant keeps a small private users/<your-profile>/outreach.json file containing the person/profile link, recruiting focus, exact message, attachment and send evidence/time. An unconfirmed send stays explicitly unconfirmed and is checked before any retry. It also checks existing applications and visible LinkedIn conversations before messaging. The file inherits the users/ Git ignore rules; include it in private backups. Future follow-ups are reviewed only when you ask, not scheduled automatically. The assistant reads the latest conversation and respects existing agreements and cooldowns. It saves each outreach outcome and pauses for three seconds before starting the next person, so you can stop or steer it safely.

Example: "Message three relevant technical recruiter connections about my search. Read my profile, check previous messages and the outreach log, attach my CV, and keep introductions out of the application tracker." Other users must authorize this for their own profile. The application dashboard does not need to run for outreach-only sessions. Messages use short, natural paragraphs with blank lines around shared project links. The assistant preserves those breaks in the editor and checks the actual sent formatting after changing its entry method; a nicely spaced draft alone is not proof of the final layout.


Recruiter outreach uses messages to your existing first-degree connections. The assistant skips suggested profiles and connection requests, reads the selected recruiter's conversation, and saves the confirmed outcome privately.

Applications and recruiter outreach share the same run rules: candidate-content/privacy checks, duplicate prevention, usage reserve, temporary prevention of idle screen/system sleep while actively working, a three-second safe-stop pause, and cleanup of only the assistant’s own tabs and processes. Sleep prevention is removed first whenever either flow stops. Outreach remains separate from the applications table and does not need the dashboard running.
