from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Date,
    Time,
    Enum,
    Numeric,
    TIMESTAMP,
    ForeignKey,
    text,
)

from database import Base


class Interview(Base):

    __tablename__ = "interviews"

    interview_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    application_id = Column(
        Integer,
        ForeignKey(
            "applications.application_id"
        ),
        nullable=False,
    )

    interview_date = Column(
        Date,
        nullable=False,
    )

    interview_time = Column(
        Time,
        nullable=False,
    )

    duration_minutes = Column(
        Integer,
        nullable=False,
        server_default=text("30"),
    )

    interview_mode = Column(
        Enum(
            "online",
            "onsite",
            "phone",
        ),
        nullable=False,
    )

    interview_round = Column(
        Integer,
        nullable=False,
        server_default=text("1"),
    )

    meeting_link = Column(
        String(500),
        nullable=True,
    )

    location = Column(
        String(255),
        nullable=True,
    )

    instructions = Column(
        Text,
        nullable=True,
    )

    status = Column(
        Enum(
            "scheduled",
            "rescheduled",
            "completed",
            "cancelled",
        ),
        nullable=False,
        server_default=text("'scheduled'"),
    )

    feedback = Column(
        Text,
        nullable=True,
    )

    rating = Column(
        Numeric(3, 1),
        nullable=True,
    )

    created_at = Column(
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