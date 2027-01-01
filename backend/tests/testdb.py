"""Create, migrate and drop the databases the tests use.

Every git worktree shares one Postgres server, so each checkout gets its own
database. Anything here that can destroy data refuses other database names.
"""

import hashlib
import re
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, make_url, text

PREFIX = "recruitment_test_"
BACKEND = Path(__file__).resolve().parents[1]


def database_name_for(checkout: Path) -> str:
    """The same name every time for one checkout, different for another."""
    digest = hashlib.sha256(str(checkout.resolve()).encode()).hexdigest()
    return PREFIX + digest[:8]


def with_database(url: str, name: str) -> str:
    """The same server and login, but another database."""
    # a ?dbname= parameter would override the database in the path
    changed = make_url(url).set(database=name).difference_update_query(["dbname"])
    return changed.render_as_string(hide_password=False)


def require_test_database(url: str) -> str:
    """Return the database name, or fail if it is not a disposable one."""
    parsed = make_url(url)
    name = parsed.database or ""
    if "dbname" in parsed.query or not re.fullmatch(f"{PREFIX}[a-z0-9_]+", name):
        raise RuntimeError(
            f"refusing to drop or reset database {name!r}: "
            f"its name must start with {PREFIX!r}"
        )
    return name


def _run_on_server(url: str, statement: str) -> None:
    # a database cannot drop itself, so connect to the maintenance database
    engine = create_engine(with_database(url, "postgres"), isolation_level="AUTOCOMMIT")
    try:
        with engine.connect() as connection:
            connection.execute(text(statement))
    finally:
        engine.dispose()


def drop_database(url: str) -> None:
    name = require_test_database(url)
    # no FORCE: if another test run is using it, fail instead of cutting it off
    _run_on_server(url, f'DROP DATABASE IF EXISTS "{name}"')


def recreate_database(url: str) -> None:
    """Leave an empty database at this url."""
    name = require_test_database(url)
    drop_database(url)
    _run_on_server(url, f'CREATE DATABASE "{name}"')


def alembic_config(url: str) -> Config:
    require_test_database(url)
    config = Config(BACKEND / "alembic.ini")
    config.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return config


def upgrade(url: str) -> None:
    command.upgrade(alembic_config(url), "head")


def downgrade(url: str) -> None:
    command.downgrade(alembic_config(url), "base")
