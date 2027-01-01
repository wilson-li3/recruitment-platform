from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from recruitment_platform.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(engine)


class Base(DeclarativeBase):
    """Base class for all tables. Alembic reads its metadata."""


def get_session() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
