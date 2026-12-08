
from sqlalchemy import (
    Column,
    Integer,
    Text,
    Enum,
    ForeignKey,
    TIMESTAMP,
    text,
)

from database import Base


class Application(Base):

    __tablename__ = "applications"

    application_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.job_id"),
        nullable=False,
    )

    candidate_id = Column(
        Integer,
        ForeignKey(
            "candidate_profiles.candidate_id"
        ),
        nullable=False,
    )

    cv_id = Column(
        Integer,
        ForeignKey("cvs.cv_id"),
        nullable=False,
    )

    cover_letter = Column(
        Text,
        nullable=True,
    )

    status = Column(
        Enum(
            "applied",
            "under_review",
            "shortlisted",
            "interview_scheduled",
            "selected",
            "rejected",
            "withdrawn",
        ),
        nullable=False,
        server_default=text("'applied'"),
    )

    applied_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text(
            "CURRENT_TIMESTAMP"
        ),
    )

    updated_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text(
            "CURRENT_TIMESTAMP"
        ),
        server_onupdate=text(
            "CURRENT_TIMESTAMP"
        ),
    )
