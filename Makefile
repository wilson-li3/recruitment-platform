.PHONY: install db migrate dev dev-api dev-web test test-api test-web lint format

install:
	git config core.hooksPath .githooks
	cd backend && uv sync
	cd frontend && pnpm install

db:
	docker compose up -d --wait db

migrate: db
	cd backend && uv run alembic upgrade head

dev: migrate
	$(MAKE) -j2 dev-api dev-web

dev-api:
	cd backend && uv run uvicorn recruitment_platform.main:app --reload --host 127.0.0.1 --port 8000

dev-web:
	cd frontend && pnpm dev

test: db
	$(MAKE) -j2 test-api test-web

test-api:
	cd backend && uv run pytest

test-web:
	cd frontend && pnpm test

lint:
	cd backend && uv run ruff check . && uv run ruff format --check . && uv run pyright
	cd frontend && pnpm lint && pnpm format:check && pnpm typecheck

format:
	cd backend && uv run ruff check --fix . && uv run ruff format .
	cd frontend && pnpm format
