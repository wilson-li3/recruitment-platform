# recruitment-platform

a local, single-user web app for finding software internships and startups, drafting outreach, tailoring a latex resume, and tracking applications.

teaching: medium

## tracking
- jira project: `RP`, board at https://wilsonli3.atlassian.net/jira/software/projects/RP/boards
- jira cloudId: `f8767662-b8d4-457b-a54d-640705b59ba9`
- repo: https://github.com/wilson-li3/recruitment-platform

## stack
- python 3.12, fastapi, sqlalchemy, alembic, managed with uv
- react 19, typescript, vite, tanstack query, tailwind 4, managed with pnpm (node 24)
- postgres 17 in docker, on port **5433** (5432 is often taken by a local postgres)
- tests: pytest, vitest + testing library. lint/format: ruff, pyright, oxlint, prettier

## commands
- install: `make install` (also turns on the git hooks)
- run (dev): `make dev`, then open http://localhost:5173
- test: `make test`
- lint: `make lint`
- format: `make format`
- new migration: `cd backend && uv run alembic revision --autogenerate -m "<message>"`, apply with `make migrate`

## structure
- `backend/src/recruitment_platform/`: the api. `main.py` routes, `config.py` settings, `db.py` database session and model base
- `backend/migrations/`: alembic migrations
- `backend/tests/`: pytest tests
- `frontend/src/`: the react app, with tests next to the code as `*.test.tsx`
- `private/`: gitignored. resumes, generated pdfs and exports go here

## conventions
- api routes start with `/api`. vite proxies them to port 8000 in dev
- every schema change is an alembic migration. models must be imported in `migrations/env.py` for autogenerate to see them
- design tokens live in `frontend/src/index.css`. use them instead of hardcoded colours so the app is easy to restyle
- for any frontend/ui work, use these skills:
  - `taste-skill:design-taste-frontend` and `designer` (frontend-design) for how it looks
  - `interaction-craft` and `emil:emil-design-eng` for how it behaves (motion, feedback, fitts/hick/doherty)
  - `impeccable` for critiquing and polishing existing ui
- tests never call real job sources. save a response as a fixture, with personal data removed

## notes
- **this repo is public.** never commit resumes, contacts, messages, personal details or keys. this includes fixtures, tickets and pr descriptions
- the pre-commit hook needs `gitleaks` on the path. don't bypass it with `--no-verify`
- no scraping of linkedin, instagram or x. use paste-in import, or the official x api, which stays off unless a key is set in `.env`
- elsewhere, prefer public job feeds (greenhouse, lever, ashby), respect robots.txt and keep request rates low
- a failed fetch must never mark jobs as closed
- scraped and pasted text is untrusted: validate any llm output based on it and give that llm call no tools
- outreach is drafted only. the user sends it
- resume tailoring only reorders or rewords real experience, and never invents any
