"""Point the whole test run at this checkout's own database."""

import os
from collections.abc import Iterator

import pytest
import testdb
from sqlalchemy.orm import Session

from recruitment_platform.config import REPO_ROOT, settings

TEST_DATABASE_URL = testdb.with_database(
    settings.database_url, testdb.database_name_for(REPO_ROOT)
)
# this has to happen before anything imports recruitment_platform.db, which
# connects to whatever the settings say at import time. the environment variable
# covers subprocesses
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
settings.database_url = TEST_DATABASE_URL


@pytest.fixture(scope="session", autouse=True)
def test_database() -> None:
    """A freshly migrated database, left in place afterwards for debugging."""
    testdb.recreate_database(TEST_DATABASE_URL)
    testdb.upgrade(TEST_DATABASE_URL)


@pytest.fixture
def session() -> Iterator[Session]:
    """A session whose changes, even committed ones, are rolled back."""
    from recruitment_platform.db import engine

    with engine.connect() as connection:
        transaction = connection.begin()
        with Session(connection, join_transaction_mode="create_savepoint") as session:
            yield session
        transaction.rollback()
