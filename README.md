# סיכומים (Study Notes)

Hebrew study app: course cheat sheets and practice tests, filled by Claude or Gemini from Yarden's class notes. See `CLAUDE.md` for how it works and `STUDY_RULES.md` for the rules the AI follows.

## Screens

- `/` courses
- `/c/[slug]` a course: cheat sheet, sessions, "copy context for AI"
- `/c/[slug]/sheet` the cheat sheet (legend, contents, glossary, filter lecture / recitation, search)
- `/s/[id]` one session: summary, what was learned, full transcript
- `/import` paste a session package from Gemini, check, preview, save
- `/settings` copy STUDY_RULES.md for the Gemini Gem

## API

- `POST /api/import` `{ text, confirm }` check (and with `confirm: true`, save) a package
- `GET /api/context/[slug]` plain-text context for an AI chat
- `GET /api/rules` STUDY_RULES.md from the database
