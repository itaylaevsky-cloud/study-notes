# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

# Study Notes (סיכומים)

Yarden's study app. He uploads the notes of each university lecture or recitation to Claude (or Gemini). The AI writes a transcript, a cheat sheet in the style of Itay Laevsky's latex-study-summary skill, and practice questions, and pushes them into the database. **The app has no AI of its own: it only holds, shows and runs what the AI pushed.**

- Repo: yardenraz1-debug/study-notes
- Design doc: "Study Notes App - Design" (https://claude.ai/artifact/UCaqrSRERoxRbegSmYuy5M)
- The rules every AI follows: `STUDY_RULES.md`, stored in the database (table `study.rules`). The copy in this repo is for reading; the database copy is the one that counts.

## Rules

- UI is Hebrew, right-to-left. Yarden uses an Android phone; the app is an installable web app (PWA).
- Free plans only. Nothing paid beyond Google Drive and Claude. Ask before adding any service that could cost money.
- Never ask Yarden to paste keys, passwords or secrets into the chat. Walk him through entering them in Vercel or Supabase himself.
- Work one phase at a time. At the end of each phase, stop and explain how to test it on his phone.
- Run type check, lint, tests and build before every commit.
- Write explanations in plain, simple language. Never use en or em dashes; use only the plain hyphen "-".
- Code comments and commit messages in plain English; user-facing strings in Hebrew.

## Data

- Supabase free plan allows 2 projects and both are used, so this app lives in the **Recipe Book** project (`recipe-book`, id `yxtesbwgahogecdfxrrs`) as a separate schema `study`. **Never touch the `public`, `auth` or `storage` schemas**: they belong to Recipe Book.
- Tables: `rules`, `courses`, `sessions`, `concepts`, `cheat_sheets` (versioned JSON), `questions`, `attempts`, `concept_scores`. Schema in `supabase/migrations/`.
- RLS is on with no policies; only the server (secret key, `service_role`) reads and writes. The `study` schema must be in Supabase's Data API "Exposed schemas" for supabase-js to reach it.
- Every push goes through the database function `study.push_package(pkg jsonb)`: one transaction, rejects bad packages. The Import screen (`/api/import`) calls the same function after checking the package with `src/lib/pkg.ts`.
- Math in markdown is `$$...$$` only (`remark-math` with `singleDollarTextMath: false`), because SystemVerilog code uses `$display` and the like.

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
2. App core and Import: home, course, session, cheat sheet view, Import, copy rules / AI context (this commit).
3. Cheat sheets: versions and undo, hand edits, LaTeX/PDF export.
4. Tests: multiple choice and show-answer questions, review tests, strength scores, daily reminder, weekly Drive backup.

## Environment variables

`SUPABASE_URL` and `SUPABASE_SECRET_KEY` (the same values as the recipe-book Vercel project).
