
from sqlalchemy import (
    Column,
    Integer,
    Numeric,
    String,
    Text,
    TIMESTAMP,
    ForeignKey,
    text,
)

from sqlalchemy.dialects.mysql import LONGTEXT

from database import Base


class AIMatchResult(Base):

    __tablename__ = "ai_match_results"

    match_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    application_id = Column(
        Integer,
        ForeignKey("applications.application_id"),
        nullable=False,
        unique=True,
    )

    match_score = Column(
        Numeric(5, 2),
        nullable=False,
    )

    skill_score = Column(
        Numeric(5, 2),
        nullable=True,
    )

    experience_score = Column(
        Numeric(5, 2),
        nullable=True,
    )

    education_score = Column(
        Numeric(5, 2),
        nullable=True,
    )

    matched_skills = Column(
        LONGTEXT,
        nullable=True,
    )

    missing_skills = Column(
        LONGTEXT,
        nullable=True,
    )

    explanation = Column(
        Text,
        nullable=True,
    )

    model_version = Column(
        String(100),
        nullable=True,
    )

    generated_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )
