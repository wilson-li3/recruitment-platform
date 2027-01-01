"""add posting tables

Revision ID: cde6618a3340
Revises:
Create Date: 2027-01-01 18:39:12.917133

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "cde6618a3340"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "fetch_runs",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("refresh_id", sa.Uuid(), nullable=False),
        sa.Column("source_key", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), nullable=False),
        sa.Column(
            "counts",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_fetch_runs")),
        sa.UniqueConstraint(
            "refresh_id", "source_key", name=op.f("uq_fetch_runs_refresh_id_source_key")
        ),
    )
    op.create_table(
        "postings",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("canonical_key", sa.Text(), nullable=True),
        sa.Column("company", sa.Text(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column(
            "locations",
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column(
            "countries",
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column(
            "terms",
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column("kind", sa.Text(), server_default="unknown", nullable=False),
        sa.Column(
            "role_types",
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column(
            "needs_clearance",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.Column("status", sa.Text(), nullable=False),
        sa.Column(
            "first_seen_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("posted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "is_baseline", sa.Boolean(), server_default=sa.text("false"), nullable=False
        ),
        sa.CheckConstraint(
            "countries <@ ARRAY['US', 'CA', 'unknown']::text[]",
            name=op.f("ck_postings_countries"),
        ),
        sa.CheckConstraint(
            "kind IN ('intern', 'new_grad', 'unknown')", name=op.f("ck_postings_kind")
        ),
        sa.CheckConstraint(
            "role_types <@ ARRAY['full_stack', 'backend', 'frontend', 'mobile', "
            "'ml_ai', 'data', 'infra', 'security', 'embedded', "
            "'general_software', 'hardware', 'quant', 'product', 'other']::text[]",
            name=op.f("ck_postings_role_types"),
        ),
        sa.CheckConstraint(
            "status IN ('open', 'closed', 'unlisted')", name=op.f("ck_postings_status")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_postings")),
        sa.UniqueConstraint("canonical_key", name=op.f("uq_postings_canonical_key")),
    )
    op.create_table(
        "source_state",
        sa.Column("source_key", sa.Text(), nullable=False),
        sa.Column("etag", sa.Text(), nullable=True),
        sa.Column("config_hash", sa.Text(), nullable=True),
        sa.Column("last_success_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_row_count", sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint("source_key", name=op.f("pk_source_state")),
    )
    op.create_table(
        "sightings",
        sa.Column("id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("posting_id", sa.Integer(), nullable=False),
        sa.Column("source_key", sa.Text(), nullable=False),
        sa.Column("external_id", sa.Text(), nullable=False),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column("match", sa.Text(), nullable=False),
        sa.Column("state", sa.Text(), nullable=False),
        sa.Column(
            "first_seen_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "last_seen_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("raw", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.CheckConstraint(
            "match IN ('strong', 'weak')", name=op.f("ck_sightings_match")
        ),
        sa.CheckConstraint(
            "state IN ('open', 'closed', 'unlisted')", name=op.f("ck_sightings_state")
        ),
        sa.ForeignKeyConstraint(
            ["posting_id"],
            ["postings.id"],
            name=op.f("fk_sightings_posting_id_postings"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sightings")),
        sa.UniqueConstraint(
            "source_key",
            "external_id",
            name=op.f("uq_sightings_source_key_external_id"),
        ),
    )
    op.create_index(
        op.f("ix_sightings_posting_id"), "sightings", ["posting_id"], unique=False
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_sightings_posting_id"), table_name="sightings")
    op.drop_table("sightings")
    op.drop_table("source_state")
    op.drop_table("postings")
    op.drop_table("fetch_runs")
