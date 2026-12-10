# סיכומים (Study Notes)

Hebrew study app: course cheat sheets and practice tests, filled by Claude or Gemini from Yarden's class notes. See `CLAUDE.md` for how it works and `STUDY_RULES.md` for the rules the AI follows.

## Screens

- `/` courses
- `/c/[slug]` a course: cheat sheet, sessions, "copy context for AI"
- `/c/[slug]/sheet` the cheat sheet (legend, contents, glossary, filter lecture / recitation, search, edit mode); `?v=N` shows an older version
- `/c/[slug]/versions` every version, view or restore (undo)
- `/c/[slug]/export` LaTeX in Itay's style: open in Overleaf for a PDF, or download the .tex (colour or grayscale)
- `/s/[id]` one session: summary, what was learned, full transcript
- `/c/[slug]/test` review test (10 questions); `?s=<session id>` that session's test
- `/import` paste a session package from Gemini, check, preview, save
- `/settings` copy STUDY_RULES.md for the Gemini Gem, evening reminder on/off, backup status

## API

- `POST /api/import` `{ text, confirm }` check (and with `confirm: true`, save) a package
- `GET /api/context/[slug]` plain-text context for an AI chat
- `GET /api/rules` STUDY_RULES.md from the database
- `POST /api/sheet/[slug]/edit` `{ baseVersion, section, block, title?, md }` hand edit, saved as a new version
- `POST /api/sheet/[slug]/restore` `{ version }` bring back an older version as a new one
- `GET /api/sheet/[slug]/tex?v=N&bw=1&inline=1` the .tex file
- `POST /api/attempt` `{ slug, kind, answers }` save a finished test (updates concept strength)
- `GET/POST/DELETE /api/push` reminder subscription (`POST ?test=1` sends a test notification)
- `GET /api/cron/daily` evening reminder (Vercel Cron)
- `GET /api/backup/export` all study data as JSON, for the weekly Drive backup (`backup/README.md`)
