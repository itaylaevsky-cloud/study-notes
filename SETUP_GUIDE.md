# Study Notes app - how we built it, start to finish

A step-by-step guide to building your own copy of Yarden's Study Notes app (סיכומים): a phone app that holds a cheat sheet and practice tests for every course, filled by Claude or Gemini from your class notes. The cheat sheets use your own latex-study-summary box style.

The whole code is public: https://github.com/yardenraz1-debug/study-notes . The fastest route is to fork it and follow the steps below with your own accounts. The guide also explains what each part does, so you can build it from scratch instead.

Everything here runs on free plans: GitHub, Vercel Hobby, Supabase Free, plus Claude (and optionally Gemini).

---

## 0. The idea (read this first)

- **The app has no AI inside it.** It only stores, shows and runs what an AI pushes into the database. This keeps it free and simple.
- **Flow:** you upload a lecture or recitation (slides PDF, typed notes, photos of handwriting) to Claude. Claude reads it, writes a transcript, merges the new material into the course cheat sheet, writes practice questions, and pushes one "session package" (JSON) into the database. The app shows it.
- **Rules file in the database:** the exact format and writing style live in one Markdown file, `STUDY_RULES.md`, stored in a table. Claude reads it before every push; Gemini gets it pasted into a Gem. So both AIs produce the same format.
- **One database function does every push** (`push_package`), in one transaction, and rejects a bad package. Nothing half-saved.
- **Cheat sheet = versioned JSON.** Every change is a new row. Undo = copy an old version as a new one.

---

## 1. Accounts and tools

1. GitHub account.
2. Vercel account (Hobby, free), signed in with GitHub.
3. Supabase account (Free plan). Note: the free plan allows only 2 projects. Yarden had both used, so the app lives inside an existing project as a separate schema called `study`. If you have a free slot, a new project is simpler.
4. Claude, with the **Supabase connector** turned on (Settings > Connectors). This is how Claude pushes data.
5. Optional: Gemini, for pushing through a Gem (copy and paste into the app's Import screen).
6. On your computer (only if you want to run it locally): Node.js 20+, git.

---

## 2. The database (Supabase)

1. Open your Supabase project > **SQL Editor** > **New query**.
2. Run the three migration files from the repo, in order (paste each one, press **Run**):
   - `supabase/migrations/001_study_schema.sql` - schema `study` and tables:
     `rules` (the rules MD + version), `courses`, `sessions` (transcript, summary), `concepts` (one row per concept, stable English key), `cheat_sheets` (versioned JSON), `questions` (mcq or open), `attempts` (test results), `concept_scores` (strength per concept, 0 to 1). RLS is on with no policies.
   - `002_push_package_and_grants.sql` - the function `study.push_package(pkg jsonb)` and grants for `service_role` only.
   - `003_tests_and_reminders.sql` - `settings` and `push_subscriptions` (for the reminder) and `study.record_attempt(...)`, which saves a test and moves each concept's strength 30% toward the result.
3. **Expose the schema:** Project Settings > Data API (API settings) > **Exposed schemas** > add `study` > Save. Without this the app gets "schema not exposed" errors.
4. Put the rules into the database: insert `STUDY_RULES.md` into `study.rules` (row `id = 1`, `version = 2`, `content_md` = the file). Easiest: ask Claude with the Supabase connector "insert STUDY_RULES.md into study.rules as version 2".
5. Security model: no browser ever talks to Supabase. Only the server, with the secret key, reads and writes. Never paste the secret key into a chat; only into Vercel.

---

## 3. The rules file (STUDY_RULES.md)

This is the heart of the system. Our version (in the repo) defines:

1. What the AI receives (notes + context: current sheet, existing concept keys, weak concepts).
2. The session package JSON: `rules_version`, `made_by`, `course`, `session` (summary, transcript), `concepts`, `cheat_sheet` (or `cheat_sheet_append`), `questions`.
3. Writing style, taken from your latex-study-summary skill: the six box types (concept, intuition, important, formula, example, proof) with your colours, intuition before precision, every exercise type as a recipe (מתכון), Hebrew with the English term in brackets, no en or em dashes.
4. Cheat sheet structure: title, glossary (4 to 12 terms), refresher, one section per topic in teaching order; merge into the existing sheet; never change blocks marked `hand_edited`. Math only inside `$$...$$` (a single `$` is plain text, because SystemVerilog uses `$display`).
4b. Optional interactive blocks (small self-contained HTML widgets, sandboxed, max 40KB).
5. Questions: per session 6 to 8 for the session test + 5 to 10 for the bank; ~80% multiple choice with exactly 4 options and an explanation of every option; ~20% open questions with a full worked answer (hidden until "show answer"); more questions on weak concepts.
6. Database rules (Claude only).
7. Short reply after the push.

Whenever you change the rules, raise `version`. `push_package` rejects packages with an old `rules_version`, so you notice when Gemini still has old rules.

---

## 4. The Claude skill

We saved a skill called `study-notes` so Claude knows the workflow without explaining it each time. What it says:

1. Read every page of the attached material.
2. Settle course slug, lecture or recitation, number, date (ask once if missing).
3. Read the rules from `study.rules`, the latest cheat sheet, existing concept keys, weak concepts (strength < 0.5), sessions already pushed.
4. Recheck the source's numbers and code; flag contradictions in an `important` box.
5. Build the package per the rules.
6. Push in one call: `select study.push_package($pkg$ {...} $pkg$::jsonb);`
7. Verify counts and the new sheet version.
8. Reply in a few lines.

Save it in Claude as your own skill (Settings > Capabilities > Skills, or ask Claude "save this as a skill"). Change the names and the Supabase project id to yours.

---

## 5. The app (Next.js on Vercel)

Stack: Next.js 16 + TypeScript + Tailwind 4, installable PWA, Hebrew right-to-left, Noto Sans Hebrew, your navy `#1f3a5f` and box colours. Markdown with react-markdown + remark-gfm + remark-math + rehype-katex.

1. Fork the repo (or `npx create-next-app@latest` and copy what you need).
2. Vercel > **Add New Project** > import the repo > before deploying, open **Environment Variables** and add:
   - `SUPABASE_URL` = `https://<your-project-id>.supabase.co`
   - `SUPABASE_SECRET_KEY` = Supabase > Project Settings > API Keys > **Secret key** (the `sb_secret_...` one, not the publishable one)
   - optional `BACKUP_TOKEN` (any long random string, for the weekly backup)
   - optional `CRON_SECRET` (any long random string, protects the daily reminder)
3. Deploy. Every push to `main` redeploys automatically.
4. In `vercel.json`, set `"regions"` to the Vercel region closest to your Supabase project (ours is `icn1`, Seoul). Otherwise every page waits on a far-away database.
5. On your phone: open the site in Chrome > menu > **Add to Home screen**.

### What is in the app (the phases we built, in order)

We built it one phase at a time and tested each on the phone before the next.

**Phase 1 - database, rules, skill.** Steps 2 to 4 above. First real push: two recitations of the course תכן (Verilog / SystemVerilog) from Claude.

**Phase 2 - app core and Import.**
- `/` courses, `/c/[slug]` course (sessions, sheet, tests), `/s/[id]` one session (summary, concepts, full transcript), `/c/[slug]/sheet` the cheat sheet (legend, table of contents, glossary, lecture/recitation filter, search).
- `/import`: paste a package from Gemini > check (`src/lib/pkg.ts` validates everything and shows Hebrew errors) > preview > save (calls the same `push_package`).
- `/settings`: copy the rules for the Gem. Course page: "copy context for AI" (`/api/context/[slug]`) gives Gemini the current sheet, keys and weak concepts.

**Phase 3 - cheat sheet versions, hand edits, LaTeX.**
- Every save is a new version; `/versions` lists them and restores any one (as a new version). Saves refuse with 409 if a newer version appeared meanwhile.
- Edit mode: change any block by hand; it gets `hand_edited: true` and the AI keeps it untouched.
- `/export`: builds a `.tex` in your exact style (your preamble verbatim, author macros changed to the user's name) and opens it in Overleaf (free, LuaLaTeX) or downloads it. One bidi fix we needed: a plain-text word starting with `$` (like `$strobe`) is wrapped in `\en{}`, or the `$` lands on the wrong side in Hebrew lines.

**Phase 4 - tests, weak topics, reminder, backup.**
- Review test (10 questions: ~70% from the 2 newest sessions, weak concepts up to 3x as likely) and a test per session. Multiple choice: one tap shows right/wrong + explanation. Open: think, press "show answer", mark yourself.
- Finished tests go to `record_attempt`; concept strength starts at 0.5, below 0.5 = weak, and weak topics are listed on the course page with a link into the sheet.
- Evening reminder: Web Push (the `web-push` package; VAPID keys generated by the server and stored in `study.settings`), Vercel Cron `/api/cron/daily` at 17:00 UTC, sent only if you did not take a test that day.
- Weekly backup to Google Drive: `/api/backup/export` (needs `BACKUP_TOKEN`) + `backup/apps-script.gs` run by a weekly Apps Script trigger in your Drive. Setup in `backup/README.md`.

**Phase 5 - interactive blocks and polish.**
- Sheet blocks of type `widget`: small HTML/JS demos (a step-through of blocking vs non-blocking assignment, a fork...join timeline with sliders, an SVA handshake checker, rand vs randc). They run in `<iframe sandbox="allow-scripts">` with a strict CSP: no network, no forms, max 40KB.
- Mastery ring per course (average strength of tested concepts), recent-test bars, letter badges on answers, loading skeletons, dark mode.

---

## 6. Pushing from Gemini (optional)

1. gemini.google.com > Gems > New Gem > name it `Study Notes`.
2. Paste Part B of `GEMINI_HANDOUT.md` (in the repo) into Instructions. It contains the Gem's job, the output format, JSON escaping tips, a self-check list and the full rules.
3. Each session: app > course > "copy context for AI" > paste in the Gem with the files > copy the JSON code block > app > Import > check > save.

---

## 7. Problems we hit, and the fixes

| Problem | Fix |
|---|---|
| "Invalid API key" on the deployed app | Wrong key in Vercel. Use the **Secret** key, check `SUPABASE_URL`, then Redeploy. |
| Schema errors from supabase-js | Add `study` to Exposed schemas (step 2.3). |
| Free plan has only 2 projects | Separate schema inside an existing project; never touch its `public`, `auth`, `storage`. |
| `$display` turning into math | Math only between `$$...$$` (`remark-math` with `singleDollarTextMath: false`). |
| `$` on the wrong side in the PDF | Wrap `$word` in `\en{}` (see Phase 3). |
| LaTeX test build failed locally | Install `texlive-luatex`; compile with LuaLaTeX. |
| Gemini package rejected | Usually old `rules_version` or broken JSON escaping; the handout covers both. |
| Answer order flickered on the test screen | Shuffle with a seeded random from the question ids, so the server and the phone agree. |
| Pages slow | Put the Vercel region next to the database. |

---

## 8. Making it yours - checklist

- [ ] Fork the repo; replace "Yarden" / "ירדן" (home greeting, LaTeX author macros in `src/lib/latex/preamble.ts`) with your name.
- [ ] Your own Supabase project id in the skill and in `.env.local` / Vercel.
- [ ] Run the 3 migrations, expose `study`, insert the rules.
- [ ] Deploy on Vercel with the env vars; set the region.
- [ ] Save the `study-notes` skill in Claude; push your first session; open the app on your phone.
- [ ] Optional: Gem, reminder (Settings screen > turn on), Drive backup.
- [ ] Before each commit: `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`.
