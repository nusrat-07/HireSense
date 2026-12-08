from sqlalchemy import (
    Column,
    Integer,
    String,
    Enum,
    ForeignKey,
    TIMESTAMP,
    text
)

from database import Base


# ==========================================
# 1. SKILLS MODEL
# ==========================================

class Skill(Base):

    __tablename__ = "skills"

    skill_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    skill_name = Column(
        String(100),
        nullable=False,
        unique=True
    )

    category = Column(
        String(100),
        nullable=True
    )

    created_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP")
    )


# ==========================================
# 2. CANDIDATE SKILLS MODEL
# ==========================================

class CandidateSkill(Base):

    __tablename__ = "candidate_skills"

    candidate_skill_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    candidate_id = Column(
        Integer,
        ForeignKey(
            "candidate_profiles.candidate_id",
            ondelete="CASCADE",
            onupdate="CASCADE"
        ),
        nullable=False
    )

    skill_id = Column(
        Integer,
        ForeignKey(
            "skills.skill_id",
            ondelete="CASCADE",
            onupdate="CASCADE"
        ),
        nullable=False
    )

    proficiency_level = Column(
        Enum(
            "beginner",
            "intermediate",
            "advanced",
            "expert"
        ),
        nullable=True
    )

    created_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP")
    )