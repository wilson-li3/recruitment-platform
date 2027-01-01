from pathlib import Path

import pytest
import testdb
from sqlalchemy import text

from recruitment_platform.config import REPO_ROOT
from recruitment_platform.db import SessionLocal, get_session


def test_app_sessions_use_the_checkouts_test_database() -> None:
    query = text("SELECT current_database()")

    with SessionLocal() as session:
        names = [session.scalar(query)]
    names += [session.scalar(query) for session in get_session()]

    assert names == [testdb.database_name_for(REPO_ROOT)] * 2
    assert "recruitment" not in names


def test_database_name_depends_only_on_the_checkout_path(tmp_path: Path) -> None:
    first, second = tmp_path / "first", tmp_path / "second"

    assert testdb.database_name_for(first) != testdb.database_name_for(second)
    assert testdb.database_name_for(first) == testdb.database_name_for(
        second / ".." / "first"
    )


def test_database_name_is_stable_between_runs() -> None:
    # a fixed value: python's own hash() would change with every process
    assert testdb.database_name_for(Path("/checkout")) == "recruitment_test_3ff05a7e"


# port 1 has no server, so a missing check cannot reach real data
UNSAFE_URL = "postgresql+psycopg://postgres:postgres@localhost:1/"


@pytest.mark.parametrize(
    "database",
    [
        "recruitment",
        "postgres",
        "recruitment_test",
        "recruitment_test_",
        "old_recruitment_test_abc",
        "recruitment_test_abc?dbname=recruitment",
    ],
)
@pytest.mark.parametrize(
    "destroy",
    [testdb.drop_database, testdb.recreate_database, testdb.downgrade],
)
def test_refuses_to_drop_or_reset_other_databases(destroy, database: str) -> None:
    with pytest.raises(RuntimeError, match="refusing to drop or reset"):
        destroy(UNSAFE_URL + database)


def test_with_database_ignores_a_dbname_parameter() -> None:
    url = testdb.with_database(
        UNSAFE_URL + "recruitment?dbname=recruitment", "recruitment_test_abc"
    )

    assert testdb.require_test_database(url) == "recruitment_test_abc"
