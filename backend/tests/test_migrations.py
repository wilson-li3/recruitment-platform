import os
import subprocess
import sys
from collections.abc import Iterator

import pytest
import testdb
from sqlalchemy import create_engine, inspect

from recruitment_platform.config import settings

TABLES = {"postings", "sightings", "source_state", "fetch_runs"}


@pytest.fixture
def empty_database() -> Iterator[str]:
    """A second database, so a downgrade cannot disturb other tests."""
    url = settings.database_url
    url = testdb.with_database(url, f"{testdb.require_test_database(url)}_scratch")
    testdb.recreate_database(url)
    yield url
    testdb.drop_database(url)


def tables(url: str) -> set[str]:
    engine = create_engine(url)
    try:
        return set(inspect(engine).get_table_names()) - {"alembic_version"}
    finally:
        engine.dispose()


def test_upgrade_downgrade_upgrade(empty_database: str) -> None:
    testdb.upgrade(empty_database)
    assert tables(empty_database) == TABLES

    testdb.downgrade(empty_database)
    assert tables(empty_database) == set()

    testdb.upgrade(empty_database)
    assert tables(empty_database) == TABLES


def test_models_match_the_migrations(empty_database: str) -> None:
    testdb.upgrade(empty_database)

    # a separate process, so only env.py's own imports register the models
    result = subprocess.run(
        [sys.executable, "-m", "alembic", "check"],
        cwd=testdb.BACKEND,
        env={**os.environ, "DATABASE_URL": empty_database},
        capture_output=True,
        text=True,
    )

    assert result.returncode == 0, result.stdout + result.stderr
