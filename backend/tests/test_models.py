from typing import Any
from uuid import uuid4

import pytest
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from recruitment_platform.models import FetchRun, Posting, Sighting, SourceState


def posting(**values: Any) -> Posting:
    defaults: dict[str, Any] = {
        "company": "Example Co",
        "title": "Software Engineer Intern",
        "url": "https://example.com/jobs/1",
        "status": "open",
    }
    return Posting(**defaults | values)


def sighting(posting_id: int, **values: Any) -> Sighting:
    defaults: dict[str, Any] = {
        "source_key": "example",
        "external_id": "1",
        "url": "https://example.com/jobs/1",
        "match": "strong",
        "state": "open",
        "raw": {"title": "Software Engineer Intern"},
    }
    return Sighting(posting_id=posting_id, **defaults | values)


def saved_posting(session: Session, **values: Any) -> Posting:
    row = posting(**values)
    session.add(row)
    session.flush()
    return row


def assert_rejected(session: Session, row: object, constraint: str) -> None:
    session.add(row)
    with pytest.raises(IntegrityError, match=constraint):
        session.flush()


def test_posting_defaults_and_lists(session: Session) -> None:
    plain = saved_posting(session)
    full = saved_posting(
        session,
        countries=["US", "CA"],
        role_types=["backend", "ml_ai"],
        terms=["fall_2027", "fall_unknown"],
    )
    session.expire_all()

    assert (plain.kind, plain.countries, plain.role_types) == ("unknown", [], [])
    assert (plain.needs_clearance, plain.is_baseline) == (False, False)
    assert plain.first_seen_at.tzinfo is not None
    assert plain.posted_at is None
    assert full.role_types == ["backend", "ml_ai"]
    assert full.terms == ["fall_2027", "fall_unknown"]


def test_duplicate_source_listing_is_rejected(session: Session) -> None:
    first, second = saved_posting(session), saved_posting(session)
    session.add(sighting(first.id))
    session.flush()

    assert_rejected(session, sighting(second.id), "uq_sightings_source_key_external_id")


def test_same_external_id_from_another_source_is_allowed(session: Session) -> None:
    row = saved_posting(session)
    session.add_all([sighting(row.id), sighting(row.id, source_key="other")])
    session.flush()

    assert len(session.scalars(select(Sighting)).all()) == 2


def test_duplicate_canonical_key_is_rejected(session: Session) -> None:
    saved_posting(session, canonical_key="example:1")

    assert_rejected(
        session, posting(canonical_key="example:1"), "uq_postings_canonical_key"
    )


def test_many_postings_can_have_no_canonical_key(session: Session) -> None:
    saved_posting(session)
    saved_posting(session)

    assert len(session.scalars(select(Posting)).all()) == 2


@pytest.mark.parametrize(
    ("column", "value"),
    [
        ("kind", "contract"),
        ("status", "deleted"),
        ("countries", ["US", "UK"]),
        ("role_types", ["backend", "sales"]),
    ],
)
def test_unknown_posting_values_are_rejected(
    session: Session, column: str, value: object
) -> None:
    assert_rejected(session, posting(**{column: value}), f"ck_postings_{column}")


@pytest.mark.parametrize(("column", "value"), [("match", "maybe"), ("state", "gone")])
def test_unknown_sighting_values_are_rejected(
    session: Session, column: str, value: str
) -> None:
    row = saved_posting(session)

    assert_rejected(
        session, sighting(row.id, **{column: value}), f"ck_sightings_{column}"
    )


def test_posting_with_sightings_cannot_be_deleted(session: Session) -> None:
    row = saved_posting(session)
    session.add(sighting(row.id))
    session.flush()

    with pytest.raises(IntegrityError, match="fk_sightings_posting_id_postings"):
        session.execute(delete(Posting).where(Posting.id == row.id))


def test_one_fetch_run_per_source_per_refresh(session: Session) -> None:
    refresh_id = uuid4()
    session.add(FetchRun(refresh_id=refresh_id, source_key="example", status="ok"))
    session.add(SourceState(source_key="example", last_row_count=3))
    session.commit()

    assert_rejected(
        session,
        FetchRun(refresh_id=refresh_id, source_key="example", status="ok"),
        "uq_fetch_runs_refresh_id_source_key",
    )


def test_committed_rows_do_not_leak_between_tests(session: Session) -> None:
    # runs after the test above, which commits
    assert session.scalars(select(FetchRun)).all() == []
