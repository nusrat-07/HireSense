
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


class RecruiterProfile(Base):

    __tablename__ = "recruiter_profiles"

    recruiter_id = Column(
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

    company_name = Column(
        String(150),
        nullable=False
    )

    designation = Column(String(100))

    phone = Column(String(20))

    location = Column(String(150))

    company_website = Column(String(255))

    company_description = Column(Text)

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
