# CaseRunner

A personal-practice simulator for chatbot-led online case assessments: one business case per sitting, 8–10 sequential questions on a 35-minute server-side timer, then a final 60-second spoken recommendation. No webcam or microphone needed for the online format; live mode (below) uses the microphone if you allow it. All branding and cases are original.

## Quick start (local mode, no accounts needed)

```bash
npm install
npm run dev
```

Open http://localhost:3000, enter a name, pick a case. With no environment variables set, CaseRunner runs in **local mode**:

- Data is stored in `.data/db.json` (gitignored). Delete `.data/` to reset.
- Sign-in is name-only (a cookie), and every user can open `/admin`.
- The seed cases and maths drills in `src/data/cases/*.json` are copied into the store on first run. New seeds, and seeds whose `seedVersion` is bumped, are merged in automatically on the next load.

Requires Node 20+ and a desktop browser.

## Live mode (in-person interview practice)

Open **Live cases** (`/live`). About 28 minutes, pen and paper, no calculator.

Stages: prompt → clarifying questions → 60–90 s paper structuring (screen locked) → say your structure → ask for data and do the maths → 2-minute brainstorm → 60-second synthesis → debrief.

- **Candidate-led** (default): exhibits unlock only when your request matches their triggers. **Directive**: questions come in order and exhibits are handed over with them.
- A **nudge** shows a hint, is logged and costs 5 points of your self-score.
- Spoken stages are recorded (`.data/audio/`). The optional live transcript uses the browser's speech recognition (Chrome/Edge), which sends audio to the browser vendor. Untick it to keep audio local. Browsers often drop "um", so filler counts are a minimum.
- The debrief has playback, stage times, long silences, filler words and a 1–5 rubric. Each finished attempt is exported to `answer-exports/` with transcripts, timings, scores, nudges, rubric and model answers.
- **With a partner:** they open **Interviewer sheet** (`/interview/<caseId>?role=interviewer`) on another screen or print it; you run the case. The sheet has every answer, so don't open it yourself. The role flag only prevents accidents; it is not access control.

Cases live in `src/data/cases/live/*.json` (schema: `src/lib/live/types.ts`) and are read directly, not copied into the store. Register a new one in `src/lib/live/cases.ts`. Numeric answers use the same parser as online cases, with 0.5% tolerance by default.

Also:

- **Fit** (`/fit`): story bank plus a probe drill with "I" vs "we", number and learning checks.
- **Sprints** (`/sprints`): ten maths items against a 95% accuracy target. History stays in this browser.

**Practising without talking:** tick **Quiet mode** when starting a live case to type the structure, brainstorm and recommendation (150 words, 3 minutes). **Silent drills** (`/quiet`) has structuring and exhibit-reading drills built from online cases that have no live version. Drill marks are not saved.

Tests: `npm test` (needs Node 22.18+).

In Supabase mode, rerun `supabase/schema.sql` to create the `documents` table. Audio is still written to local disk, so recording playback needs a persistent filesystem.

## Design

Colour and font tokens are CSS variables in `src/app/globals.css`. Headings use Cormorant Garamond, body text Inter, numbers JetBrains Mono, all through `next/font`.

## Supabase mode

1. Create a Supabase project. In the SQL editor, run [`supabase/schema.sql`](supabase/schema.sql). It creates the tables and enables RLS.
2. Copy `.env.example` to `.env.local` and fill in:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key, used only for browser sign-in |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key. All DB and storage access goes through Next.js route handlers |
| `ADMIN_EMAILS` | Comma-separated emails allowed to use `/admin` |

3. Run `npm run seed` to load the practice cases and maths drills.
4. Run `npm run dev` and create an account with email and password. If email confirmation is on in Supabase Auth, confirm the email first.

RLS is enabled with **no policies**, so the anon key can't read anything. The browser never sees correct answers, and every row is checked against the signed-in user on the server.

## Optional LLM grading

Set `LLM_GRADING_ENABLED=true` and `ANTHROPIC_API_KEY` (and optionally `LLM_MODEL`, default `claude-opus-5-5`). Grading runs lazily when you open **Review mode**, so the test itself never waits on it:

- Short-answer questions get a 0–1 score and feedback. Without an LLM, a keyword heuristic is used instead.
- Your written notes from the final recommendation are checked for structure: answer first, 2–3 supporting points with numbers, then the risk and a next step. You can edit the notes in Review mode.

## How the test works

| Rule | Implementation |
|---|---|
| Server-authoritative timer | `attempts.started_at` is set when the welcome modal or tour closes, so tour time doesn't count. The client only displays `deadline − serverNow`, corrected for clock offset. |
| Refresh / close tab | Reloading `/test/:id` resumes at the same question. `reconcile()` applies any timeouts that happened while the tab was away. |
| No going back | Answers must arrive in question order. `unique(attempt_id, question_id)` makes them final. |
| Timeout | After the deadline (plus 5 s grace), unanswered questions are recorded as skipped and the attempt moves on to the final recommendation. |
| Weighted progress | `Σ expectedMinutes(answered) / Σ expectedMinutes(case questions)`. See `src/lib/progress.ts`. |
| Final recommendation | Replaces the real test's video question; nothing is recorded. Prep countdown runs on the server (`video_prep_started_at + prepSeconds`). The speaking window opens automatically when prep ends: 60 s to say it out loud, then a short written note of what you said. `recording_started_at` is claimed when speaking starts, so there's only one attempt. |
| Proctoring (local only) | `visibilitychange`, `blur`, and copy/cut/paste/context-menu events in the chat panel are logged to `proctor_events` and shown only in Review mode. |
| Scores | Hidden at the end. Review mode shows weighted scores, time spent vs. expected, correct answers, worked solutions, your recommendation notes vs. the model answer, and flags. |

### Grading

- **mcq**: exact match.
- **multi**: exact match for "correct"; partial credit is `(hits − wrong) / N`.
- **rank**: exact match for "correct"; partial credit is the share of item pairs in the right order.
- **select_rank**: 60% for the selection, 40% for the order within the selection.
- **numeric**: `tolerancePct` (default ±1%) or `toleranceAbs`. Input is unit-aware: `201.6`, `$201.6M`, `201,600,000`, `0.2m`, `(2.25)`, `-2.25` and `63.3%` are all understood. For percent questions, `0.5` is also accepted as `50%`. See `parseNumeric` in `src/lib/grading.ts`.

## Authoring cases

Cases are JSON (`src/data/cases/*.json`) or can be managed in `/admin`, which has a form for the case fields, a JSON editor with validation, and JSON upload. The schema is `CaseDef` in [`src/lib/types.ts`](src/lib/types.ts).

- **Question types**: `mcq`, `multi`, `rank`, `select_rank`, `numeric`, `text`, `video` (must be last).
- **Common fields**: `id`, `prompt`, `preamble?` (bot message before the question), `exhibitIds?` (exhibits shown inline and added to the sidebar), `expectedMinutes`, `weight?`, `explanation` (the worked solution).
- **Exhibits**: `table` (green-tinted rows), `bar`, `line` (with an optional `reference` line) and `text`.

Conventions used in the seed cases: revenue = price × units; COGS is variable; operating expenses are fixed unless stated; "profit" means operating profit; expected profit is the probability-weighted outcome.

## Project layout

```
src/
  app/                 pages (login, dashboard, instructions, setup, test, review, admin) + API routes
  components/test/     TestRunner, Sidebar, TopBar, Chat, answer controls, Tour, FinalRecommendation, proctoring hook
  components/exhibits/ table / bar / line renderers (pure SVG, no chart deps)
  lib/attempts.ts      attempt state machine + server-side timing
  lib/grading.ts       grading + numeric parser
  lib/store/           Store interface: local JSON implementation + Supabase implementation
  lib/llm.ts           optional Claude grading (structured JSON output)
  data/cases/          original seed cases (profitability, market entry, M&A, growth, new product) + maths drills
supabase/schema.sql    tables, RLS
scripts/seed.mjs       seeds cases into Supabase
```

## Notes

- The online test screen is laid out for desktop and collapses to one column below 768 px.
- The `video` question type and `video_recordings` table keep their names from the original video design; they now hold the spoken recommendation's timing and notes.

## Answer exports (for feedback in Claude)

Every time an attempt finishes, CaseRunner writes a Markdown review to `answer-exports/` (one file per attempt, named `date_time_case_id.md`). Each file has the case brief, exhibits, your answers, the correct answers, worked solutions, time per question and your recommendation notes. Editing your notes in Review mode refreshes the file. `answer-exports/README.md` holds a suggested feedback prompt. Attach the folder to a Claude chat to get coaching. Set `EXPORT_DIR` to write somewhere else.
