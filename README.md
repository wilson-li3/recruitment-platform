# recruitment-platform

A local web app for finding software internships and startups, drafting outreach, tailoring a LaTeX resume, and tracking applications. Early in development: only the project skeleton exists so far.

Built with FastAPI, React and Postgres.

## Run it

You need [uv](https://docs.astral.sh/uv/), Node 24, [pnpm](https://pnpm.io/), Docker and [gitleaks](https://github.com/gitleaks/gitleaks).

```sh
make install
make dev
```

Then open http://localhost:5173. The defaults work without a `.env` file. To change them, copy `.env.example` to `.env`.

Run the tests with `make test` and the linters with `make lint`. The backend tests create and reset their own database, named `recruitment_test_` plus a suffix for the checkout's folder, and leave your data alone.
