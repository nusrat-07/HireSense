from sqlalchemy import (
    Column,
    Integer,
    String,
    Enum,
    ForeignKey,
    TIMESTAMP,
    DateTime,
    text,
)
from sqlalchemy.dialects.mysql import LONGTEXT, INTEGER

from database import Base


class CV(Base):
    __tablename__ = "cvs"

    cv_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    candidate_id = Column(
        Integer,
        ForeignKey("candidate_profiles.candidate_id"),
        nullable=False,
    )

    file_name = Column(String(255), nullable=False)

    file_path = Column(String(500), nullable=False)

    file_type = Column(String(20), nullable=False)

    file_size = Column(
        INTEGER(unsigned=True),
        nullable=False,
    )

    extracted_text = Column(LONGTEXT, nullable=True)

    parsed_data = Column(LONGTEXT, nullable=True)

    parsing_status = Column(
        Enum(
            "pending",
            "processing",
            "completed",
            "failed",
        ),
        nullable=False,
        server_default=text("'pending'"),
    )

    uploaded_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    parsed_at = Column(
        DateTime,
        nullable=True,
    )