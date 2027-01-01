"""Tables for job postings and the fetches that find them.

Fixed sets of values are stored as text with a check constraint rather than a
Postgres enum type, because changing a constraint in a migration is simpler.
"""

import uuid
from collections.abc import Iterable
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from recruitment_platform.db import Base


class Kind(StrEnum):
    INTERN = "intern"
    NEW_GRAD = "new_grad"
    UNKNOWN = "unknown"


class RoleType(StrEnum):
    FULL_STACK = "full_stack"
    BACKEND = "backend"
    FRONTEND = "frontend"
    MOBILE = "mobile"
    ML_AI = "ml_ai"
    DATA = "data"
    INFRA = "infra"
    SECURITY = "security"
    EMBEDDED = "embedded"
    GENERAL_SOFTWARE = "general_software"
    HARDWARE = "hardware"
    QUANT = "quant"
    PRODUCT = "product"
    OTHER = "other"


class Country(StrEnum):
    US = "US"
    CA = "CA"
    UNKNOWN = "unknown"


class Status(StrEnum):
    """Whether a posting, or one source's listing of it, is still up."""

    OPEN = "open"
    CLOSED = "closed"
    UNLISTED = "unlisted"


class Match(StrEnum):
    """How sure we are that a listing belongs to its posting."""

    STRONG = "strong"
    WEAK = "weak"


def _quoted(values: Iterable[str]) -> str:
    return ", ".join(f"'{value}'" for value in values)


def _one_of(column: str, values: type[StrEnum]) -> CheckConstraint:
    return CheckConstraint(f"{column} IN ({_quoted(values)})", name=column)


def _all_of(column: str, values: type[StrEnum]) -> CheckConstraint:
    """Every item of an array column must be an allowed value."""
    return CheckConstraint(f"{column} <@ ARRAY[{_quoted(values)}]::text[]", name=column)


def _timestamp() -> DateTime:
    return DateTime(timezone=True)


_EMPTY_ARRAY = text("'{}'")


class Posting(Base):
    """One real job. Rows are never hard-deleted."""

    __tablename__ = "postings"
    __table_args__ = (
        _one_of("kind", Kind),
        _one_of("status", Status),
        _all_of("countries", Country),
        _all_of("role_types", RoleType),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    # unique, but any number of rows can be null
    canonical_key: Mapped[str | None] = mapped_column(Text, unique=True)
    company: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    url: Mapped[str] = mapped_column(Text)
    locations: Mapped[list[str]] = mapped_column(
        ARRAY(Text), server_default=_EMPTY_ARRAY
    )
    countries: Mapped[list[str]] = mapped_column(
        ARRAY(Text), server_default=_EMPTY_ARRAY
    )
    # "<season>_<year>", or "<season>_unknown" when no year is given,
    # for example "fall_2027" and "fall_unknown"
    terms: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=_EMPTY_ARRAY)
    kind: Mapped[str] = mapped_column(Text, server_default=Kind.UNKNOWN)
    role_types: Mapped[list[str]] = mapped_column(
        ARRAY(Text), server_default=_EMPTY_ARRAY
    )
    needs_clearance: Mapped[bool] = mapped_column(server_default=text("false"))
    status: Mapped[str] = mapped_column(Text)
    first_seen_at: Mapped[datetime] = mapped_column(
        _timestamp(), server_default=func.now()
    )
    posted_at: Mapped[datetime | None] = mapped_column(_timestamp())
    is_baseline: Mapped[bool] = mapped_column(server_default=text("false"))


class Sighting(Base):
    """One source's listing of a posting."""

    __tablename__ = "sightings"
    __table_args__ = (
        UniqueConstraint("source_key", "external_id"),
        _one_of("match", Match),
        _one_of("state", Status),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    # restrict: a posting with sightings cannot be deleted
    posting_id: Mapped[int] = mapped_column(
        ForeignKey("postings.id", ondelete="RESTRICT"), index=True
    )
    source_key: Mapped[str] = mapped_column(Text)
    external_id: Mapped[str] = mapped_column(Text)
    url: Mapped[str] = mapped_column(Text)
    match: Mapped[str] = mapped_column(Text)
    state: Mapped[str] = mapped_column(Text)
    first_seen_at: Mapped[datetime] = mapped_column(
        _timestamp(), server_default=func.now()
    )
    last_seen_at: Mapped[datetime] = mapped_column(
        _timestamp(), server_default=func.now()
    )
    raw: Mapped[dict[str, Any]] = mapped_column(JSONB)


class SourceState(Base):
    """What we remember about a source between fetches."""

    __tablename__ = "source_state"

    # the source's key in sources.toml
    source_key: Mapped[str] = mapped_column(Text, primary_key=True)
    etag: Mapped[str | None] = mapped_column(Text)
    # hash of the source's config and the parsing rules
    config_hash: Mapped[str | None] = mapped_column(Text)
    last_success_at: Mapped[datetime | None] = mapped_column(_timestamp())
    last_row_count: Mapped[int | None]


class FetchRun(Base):
    """The outcome of fetching one source during one refresh."""

    __tablename__ = "fetch_runs"
    __table_args__ = (UniqueConstraint("refresh_id", "source_key"),)

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    refresh_id: Mapped[uuid.UUID]
    source_key: Mapped[str] = mapped_column(Text)
    # no check constraint: the fetcher has not defined its statuses yet
    status: Mapped[str] = mapped_column(Text)
    counts: Mapped[dict[str, int]] = mapped_column(JSONB, server_default=text("'{}'"))
    error: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime] = mapped_column(
        _timestamp(), server_default=func.now()
    )
    finished_at: Mapped[datetime | None] = mapped_column(_timestamp())
