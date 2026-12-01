
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    ForeignKey,
    TIMESTAMP,
    text
)

from database import Base


class CandidateProfile(Base):

    __tablename__ = "candidate_profiles"

    candidate_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    user_id = Column(
        Integer,
        ForeignKey(
            "users.user_id",
            ondelete="CASCADE",
            onupdate="CASCADE"
        ),
        unique=True,
        nullable=False
    )

    phone = Column(String(20))

    location = Column(String(150))

    job_title = Column(String(150))

    bio = Column(Text)

    experience = Column(Text)

    education = Column(Text)

    created_at = Column(
        TIMESTAMP,
        server_default=text("CURRENT_TIMESTAMP")
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=text(
            "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
        )
    )
