# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

# Study Notes (סיכומים)

Itay Laevsky's study app (forked from Yarden Raz's). He uploads the notes of each university lecture or recitation to Claude (or Gemini). The AI writes a transcript, a cheat sheet in the style of Itay Laevsky's latex-study-summary skill, and practice questions, and pushes them into the database. **The app has no AI of its own: it only holds, shows and runs what the AI pushed.**

- Repo: itaylaevsky-cloud/study-notes (fork of yardenraz1-debug/study-notes). Live at https://study-notes-tau.vercel.app
- The rules every AI follows: `STUDY_RULES.md`, stored in the database (table `study.rules`). The copy in this repo is for reading; the database copy is the one that counts.

## Rules

- UI is Hebrew, right-to-left. Personal use only, behind one password (APP_PASSWORD); the app is an installable web app (PWA).
- Free plans only. Nothing paid beyond Google Drive and Claude. Ask before adding any service that could cost money.
- Never ask Itay to paste keys, passwords or secrets into the chat. Walk him through entering them in Vercel or Supabase himself.
- Work one phase at a time. At the end of each phase, stop and explain how to test it on his phone.
- Run type check, lint, tests and build before every commit.
- Write explanations in plain, simple language. Never use en or em dashes; use only the plain hyphen "-".
- Code comments and commit messages in plain English; user-facing strings in Hebrew.

## Data

- Supabase project `study-notes`, id `zfyzdxhmjahqubqljqwb` (Frankfurt, Vercel region fra1). App data lives in schema `study`; the only other thing used is the private Storage bucket `pdfs`.
- Tables: `rules`, `courses`, `sessions`, `concepts`, `cheat_sheets` (versioned JSON), `questions`, `attempts`, `concept_scores`. Schema in `supabase/migrations/`.
- RLS is on with no policies; only the server (secret key, `service_role`) reads and writes. The `study` schema must be in Supabase's Data API "Exposed schemas" for supabase-js to reach it.
- Every push goes through the database function `study.push_package(pkg jsonb)`: one transaction, rejects bad packages. The Import screen (`/api/import`) calls the same function after checking the package with `src/lib/pkg.ts`.
- Cheat sheet versions: every change is a new row in `cheat_sheets` (never updated in place). Hand edits (`/api/sheet/[slug]/edit`, made_by `yarden`, kept from the original app) mark the block `hand_edited: true`; the rules tell the AI to keep those blocks when merging. Undo (`/restore`) copies an old version as a new one (made_by `restore-N`). Saves refuse with 409 if a newer version appeared meanwhile.
- LaTeX export (`src/lib/latex/`): `preamble.ts` is Itay's preamble verbatim (author macros say Itay Laevsky; footer and code font added in section 7). `md2tex.ts` turns the AI's markdown into LaTeX, `sheet2tex.ts` builds the document in his fixed order. Tested by compiling with LuaLaTeX (needs `texlive-luatex`). Known right-to-left rule: a plain-text word starting with `$` is wrapped in `\en{}`, or the `$` lands on the wrong side in Hebrew lines. The .tex never reaches the browser: the PDF is built by the GitHub Action (see PDF below).
- Tests (`/c/[slug]/test`, `?s=<session>` for one session): `src/lib/quiz.ts` picks review questions (10: ~70% from the 2 newest sessions, weak concepts up to 3x as likely) and shuffles options. A finished test goes to `study.record_attempt` (migration 003), which saves the attempt and moves each concept's strength 30% toward the result (start 0.5, weak below 0.5) in one transaction.
- Reminder: Web Push like Recipe Book (VAPID keys made by the server, stored in `study.settings`; subscriptions in `study.push_subscriptions`; `public/sw.js` handles push only). Vercel Cron `/api/cron/daily` at 17:00 UTC sends it if no test was taken today (Israel time). Hobby cron may run any time within that hour.
- Backup: `/api/backup/export` (Bearer `BACKUP_TOKEN`) returns all study tables as JSON; `backup/apps-script.gs` in the owner's Drive saves it weekly. Setup in `backup/README.md`.
- Interactive blocks: sheet block `type: "widget"` with raw HTML, run in `<iframe sandbox="allow-scripts">` with a strict CSP (`src/lib/widget.ts`, `WidgetFrame.tsx`). `checkPackage` refuses external URLs, iframes, forms and anything over 40 KB. Hand edits of a widget edit its HTML. Rules section 4b. Rules are at version 3, so packages must say `"rules_version": 3`.
- Mastery ring = average strength of tested concepts only (`quiz.ts` `mastery`). Test options are shuffled with `seeded()` from the question ids so server and phone render the same order.
- Figures: sheet block `type: "figure"` (`figure_id`, `caption`). Images live in `study.figures` (bytea, png/jpeg/svg, max 800KB), inserted by Claude with SQL before the push; served by `/api/fig/[id]` (SVG with a script-blocking CSP). Rules section 4c.
- PDF: the PDF page (`/c/[slug]/pdf`) POSTs `/api/pdf/[slug]`, which dispatches `.github/workflows/compile-pdf.yml` (GITHUB_TOKEN in Vercel). The Action runs `scripts/build-pdf.ts`: sheet2tex + figures, LuaLaTeX twice, pdftoppm pages, upload to Storage `pdfs/<course_id>/v<version>/`, state in `study.pdfs`. The repo is public, so the script never prints content. The app shows page images and a PDF download via 2-minute signed links.
- Figure upload: `POST /api/fig/upload?course=<slug>&source=...` with `Authorization: Bearer <token>` and the raw image as body; the token's SHA-256 is `study.settings` key `figure_upload_token`. Faster than SQL inserts, needs the app domain allowed in Claude's network settings.
- PDF versions: the Action builds colour (`doc.pdf`, `page-N.jpg`) and grayscale print mode (`bw-doc.pdf`, `bw-page-N.jpg`, `pages_bw`); `?bw=1` on the file route.
- Display settings (`src/lib/prefs.ts`, settings screen): theme system/light/dark as `data-theme` on `<html>`, animations on/off as `data-motion`, default PDF colour. Per device in localStorage; an inline script applies them before paint.
- Math display (`src/lib/mathBlocks.ts`): a paragraph of only formulas renders as display math, split at top-level `\qquad`; inline math is a non-breaking chip; titles use `MdInline`.
- Password: `src/proxy.ts` + `src/lib/auth.ts`. Cookie holds a SHA-256 of APP_PASSWORD. Open paths: login, app files, `/api/cron/*`, `/api/backup/export`. No APP_PASSWORD = open app.
- Box titles: `boxTitle()` (types.ts) drops a leading box label ("דוגמה:") so the title never repeats it; used by Box.tsx and sheet2tex.
- Math in markdown is `$$...$$` only (`remark-math` with `singleDollarTextMath: false`), because SystemVerilog code uses `$display` and the like.

## Student app (student mode)

- Same code, second Vercel project, for Itay's students in Harmonic Analysis (אנליזה הרמונית). Turned on by `STUDENT_COURSE=<slug>` (`src/lib/mode.ts`); `NEXT_PUBLIC_APP_NAME` sets the app name.
- Own Supabase project `harmonic-analysis-students`, id `aparklhxaivpqxzhbtal` (Frankfurt), same `study` schema and functions; `study.rules` there is a pointer to rules version 3. Content is pushed with `study.push_package` exactly as in the main app.
- The proxy sends `/` and any other course to the one course and hides owner tools (`blockedForStudents`): import, rules, AI context, hand edits, restore, versions, reminders, cron, backup, figure upload, `/api/attempt`.
- Progress stays on each phone (`src/lib/localProgress.ts`, localStorage `sn-progress:<slug>`; a summary is reported for the staff screen, see Staff), same 30% strength rule; the review test is picked on the phone (`StudentReviewTest`). Settings show display options and a progress reset only.
- Learning path (Duolingo style): `study.roadmap` (migration 006, one JSON row per course: units, each with stages that name concept keys; shape and checks in `src/lib/roadmap.ts`). When a roadmap exists, the student home is the map (`RoadmapView`): streak, XP, the week, daily practice, then the units. A stage (`/c/[slug]/learn/<key>`) shows the sheet blocks of its concepts as cards (a block with no concept joins the next keyed block in its section), then a quiz of up to 7 of its questions (every concept first, one open question at the end). Passing (50% or more) gives 1 to 3 stars and opens the next stage. `/learn/daily` = 5 questions from passed stages, weak concepts more often. Streak days, XP and stars stay on the phone in the same localStorage record. Each locked unit has a jump test (`/learn/jump-<unit index>`): 4 multiple choice questions on the stages it skips, all must be right; passing marks those stages passed with 0 stars. The first finished task of a day shows a full-screen celebration. Mascot: `Fourier.tsx` (SVG, moods happy, worried, cheer; worried on the map until today's practice); the student app's icons in `public/icons/fourier-*.png` are rendered from it. Fourier's face on the map (`mascotState`): happy, gold from a 3 day streak, worried while the streak can still be saved, sad after it broke, a skull after 4+ days away. Streak alarm: when the streak breaks tonight the map shows a ringing clock with a countdown to midnight and plays a Web Audio alarm once a day (`src/lib/sound.ts`, display setting "sounds"). Evening reminder: phones that turn it on (settings, or the offer on the map) subscribe at `/api/streak-push` and report only their last practice day and streak (migration 007 columns on `push_subscriptions`); in student mode `/api/cron/daily` sends `reminderFor` (at risk, or just broke) once a day after 17:00 Israel time, with an alarm vibration (web push cannot pick a sound). To add a unit: push the session as usual, add its stages to the roadmap row with SQL, and make sure every stage has 4+ multiple choice questions.
- Sign in with Google (student app): on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set (`src/lib/googleAuth.ts`). `/api/auth/google` sends to Google with `hd=mail.tau.ac.il`, state and nonce in a 10 minute cookie; `/api/auth/callback` trades the code server to server, checks iss, aud, exp, nonce, email_verified and the domain (`ALLOWED_EMAIL_DOMAINS`, default `mail.tau.ac.il`; `ALLOWED_EMAILS` for extra addresses), then sets `sn_user` (email, name, expiry, HMAC keyed from the client secret, 120 days). In the student app with Google on, the password is off entirely (`passwordEnabled()` false: no password sign-in, old `sn_auth` cookies ignored, no staff from the password), because an old password cookie let a non-listed user in as staff. Staff come only from `study.roster`. Sign-ins are listed in `study.students` (migration 008, `study.record_student_login`). Course list: `study.roster` (migration 009: email, names, role student/staff); the callback checks the claims without the domain, then: ALLOWED_EMAILS enter; an email on the list enters from any domain (staff with tauex addresses, who need a Google account on that address; the login page link "סגל עם חשבון tauex" calls `/api/auth/google?any=1`, without `hd`); otherwise the domain must be allowed and the list empty (errors `domain`, `roster`; a database error refuses). Loaded from the Moodle participants export (427 students + Itay as staff, Dec 2026); staff added later: ilanminkin1@mail.tau.ac.il, alondm@tauex.tau.ac.il, yohaim@tauex.tau.ac.il. A removed email keeps an existing session until it expires. Logout in the settings screen. Google Cloud: OAuth client "Web application", redirect URI `https://harmonic-analysis.vercel.app/api/auth/callback`; while the consent screen is in Testing only its test users can sign in.
- Personal notes (student app): on the cheat sheet, "לעריכה והוספת הערות" turns on a note editor and a highlight per block (`src/lib/notes.ts`, `src/components/Notes.tsx`). Saved only on the phone, localStorage `sn-notes:<slug>`, keyed by a hash of the block's content; notes whose block changed show at the bottom under "הערות שהתוכן שלהן השתנה". The editor has quick buttons, a live preview and a short how-to for formulas and bold. The shared hand edit stays owner only.
- Staff (student app): `src/lib/server/staff.ts` `viewer()` / `staffViewer()`. Staff = a Google session whose email has role `staff` in `study.roster` (the password counts only while Google sign-in is off). Staff get a "מתרגל" badge and a "מסך מתרגל" link in settings, can hand edit the shared cheat sheet (the edit route is no longer blocked in student mode; it checks staff itself), and see `/staff` (`StaffPanel`): statistics, feedback inbox, course list (add emails, remove students; staff rows are never removed). Statistics come from `study.student_progress` (migrations 010, 011): each signed-in device posts a summary from the map (`src/lib/progressReport.ts` -> `/api/progress` with a random device id kept in localStorage `sn-device`: stars per stage, XP, practice days, lessons, calm flag; never answers), only when it changed (key `sn-progress-sent2:`). Rows are per (email, device); `mergeProgress` makes one row per student (best stars, XP and lessons added, days joined into one streak, the old `legacy` row only while no device reported). Numbers in `buildStats` (`src/lib/staff.ts`), staff and lecturers left out of counts. Roles: `staff` (מתרגל) and `lecturer` (מרצה, same powers; Alon and Yohai). "Active now": `Presence` (root layout, student mode) posts `/api/presence` every 2 minutes while visible -> `students.last_seen`; the staff screen counts the last 5 minutes.
- Calm learning mode (student app): display setting `calm` (`src/lib/prefs.ts`, `useCalm`, `CalmModeToggle` in settings): no streak count, week row, alarm or reminder offer on the map, Fourier always calm, a cheat sheet shortcut; turning it on unsubscribes the evening reminder; reported to the staff screen (badge). Fourier before the first practice: `mascotState(days, today, firstSeen)` with `sn-first-seen:<slug>`: happy on the first day, worried after it.
- Tabs (student app): `StudentShell` (root layout, student mode) shows a bottom tab bar (map `/c/<slug>`, summary `/c/<slug>/sheet` and pdf, leagues `/leagues`, settings `/settings` plus `/guide` and `/staff`); hidden in lessons, tests and sign-in. Pages coming from another tab slide in from its side (`tab-in-left/right`), `data-tab` on `<html>` sets the backdrop tint and sideways shift, and the backdrop drifts with scrolling (`--parallax`). All off with animations off or reduced motion. Tapping a tab shows a moving bar at the top and dims the old page until the new path arrives (`.tab-loading`, `.tab-pending`). The backdrop svg is 150% wide (left -25%) so the sideways shift never shows where the waves end.
- Leagues (student app, migration 012): ליגת רימן (bronze) -> ליגת לבג (silver) -> ליגת פורייה (gold), `src/lib/leagues.ts`, medals in `LeagueMedal.tsx`, screen `LeaguesScreen`. Join with a nickname (`/api/leagues` POST, `cleanNickname`, `isRudeNickname` in `src/lib/nicknameFilter.ts`); the board shows nicknames only. Weekly XP: the phone keeps `xpDays` in its progress and sends `{week: {start, xp}}` with each progress report -> `study.week_xp` per device (only the current week, Israel time). Weeks start Sunday; the first request in a new week settles the last one once (`study.league_settled` is the lock, `settleWeek`: top 5 with XP up, bottom 5 down, leagues of 10 or fewer drop only those with no XP). Locked until `LEAGUES_OPEN` (Sunday 2026-12-20): the tab shows a countdown and `LeaguesInfo` (the explanation, also folded under the board), joining is refused and no week XP is saved or settled before that day. Winners (migration 014): when a week is settled, first place of each league goes to `study.league_wins` and one message with `kind: 'winners'` is posted to everyone (gold card with golden Fourier in `MessagesBanner`); the board shows a medal per win next to the nickname (`WinMedals`). `/api/messages` also settles, so the announcement appears on the map on Sunday. Calm-mode students are left out. Staff may join like students, or peek without joining (button on the join screen); they can view any league and reset a nickname (`/api/staff/nickname`). Staff tips live in a staff-only section of `/guide`.
- Staff messages (student app, migration 013): `/staff` tab "הודעות" (`StaffMessages`) -> `/api/staff/messages` -> `study.messages` (to everyone, one roster student, one staff member, or `staff:all` = one personal row per staff member except the sender; title up to 60, body up to 300, a link to a tab). Students see unread ones as cards on the map (`MessagesBanner`, `/api/messages`, read in `study.message_reads`, last 3 weeks). Optional push via `sendPushTo` to phones whose `push_subscriptions.email` matches (the email is attached when a signed-in phone subscribes or reports its streak).
- Feedback (student app): settings has a text box (`FeedbackForm`) -> `/api/feedback` -> `study.feedback` (up to 2000 characters, 10 a day per email), read only on the staff screen (mark read, delete).
- Privacy policy `/privacy` (open without sign-in; Google needs its URL to publish the sign-in), linked from the student login and settings.
- Copyright line `Copyright` (ui.tsx) on the student login, settings and guide: © 2026 איתי לאבסקי.
- Guide (`/guide`, student mode only): how the map, stages, stars, daily practice, XP, streak, Fourier, notifications and notes work, drawn with the real components and made-up numbers (`MapHero`, `StreakAlarm preview`). Linked from settings and under the daily practice on the map.
- PDF: students can view and download; they can start a build only when the PDF is missing or older than the sheet. The Action gets `target: student` and uses the repo secrets `STUDENT_SUPABASE_URL` / `STUDENT_SUPABASE_SECRET_KEY` (never falls back to the main database).

## Stack

- Next.js 16 + TypeScript + Tailwind 4. No `cacheComponents`; data pages use `export const dynamic = "force-dynamic"`. Read `node_modules/next/dist/docs/` before writing Next code.
- Markdown: react-markdown, remark-gfm, remark-math, rehype-katex.
- Look: Itay's palette (navy `#1f3a5f` headings; box colours in `src/lib/types.ts` `BOX_META` and `globals.css`), Noto Sans Hebrew.

## Commands

```bash
npm install
npm run dev
npx tsc --noEmit
npm run lint
npm test          # tsx --test tests/*.test.ts (no network, no database)
npm run build
```

## Phases

1. Database, rules, skill (done: Lessons 4 and 5 of תכן pushed from Claude).
2. App core and Import: home, course, session, cheat sheet view, Import, copy rules / AI context (done).
3. Cheat sheets: versions and undo, hand edits, LaTeX/PDF export (done).
4. Tests: multiple choice and show-answer questions, review tests, strength scores, daily reminder, weekly Drive backup (done).
5. Interactive blocks and visual polish (done in the original).
6. Itay's fork: password gate, figures, PDF via GitHub Actions (done).
7. Display: math layout, display settings, grayscale PDF, figure upload endpoint (done).
8. Student app for Harmonic Analysis: student mode, separate database (code done; content from Itay's recitations up to inner product).
9. Learning path in the student app: units and stages, lessons as cards, streak, XP, stars, daily practice (done: 2 units, 6 stages; now convolution and sine/cosine series, the inner product units are archived in course `harmonic-analysis-archive-1`).
10. Student sign-in with university Google accounts (code done).
11. Student personal notes and highlights on the cheat sheet, guide screen (done).
12. Staff tools: badge, shared edit, statistics, course list management, feedback (done).
13. Night update: per-device stats merged per student, lecturer role, Fourier waiting for the first practice, active now, calm learning mode (done).
14. Tab bar with transitions and parallax, leagues, staff messages, nickname filter (done).
15. Small fixes: box titles, staff in leagues, staff guide section, tab loading bar, staff-to-staff messages, wider backdrop (done).
16. Leagues lock until 20.12, explanation page, weekly winners announcement and win medals (done).

## Environment variables

Vercel: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `APP_PASSWORD`, `GITHUB_TOKEN` (fine-grained, this repo, Actions read and write). GitHub repository secrets for the Action: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`. Optional in Vercel: `BACKUP_TOKEN` (weekly Drive backup), `CRON_SECRET` (protects the daily cron).
