from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Enum,
    Numeric,
    Date,
    Boolean,
    ForeignKey,
    TIMESTAMP,
    text
)

from database import Base


# ==========================================
# 1. JOB MODEL
# ==========================================

class Job(Base):

    __tablename__ = "jobs"

    job_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    recruiter_id = Column(
        Integer,
        ForeignKey("recruiter_profiles.recruiter_id"),
        nullable=False
    )

    job_title = Column(
        String(150),
        nullable=False
    )

    category = Column(
        String(100),
        nullable=False
    )

    description = Column(
        Text,
        nullable=False
    )

    requirements = Column(
        Text,
        nullable=False
    )

    responsibilities = Column(
        Text,
        nullable=True
    )

    location = Column(
        String(150),
        nullable=False
    )

    job_type = Column(
        Enum(
            "full_time",
            "part_time",
            "contract",
            "internship",
            "temporary"
        ),
        nullable=False
    )

    work_mode = Column(
        Enum(
            "onsite",
            "remote",
            "hybrid"
        ),
        nullable=False
    )

    salary_min = Column(
        Numeric(12, 2),
        nullable=True
    )

    salary_max = Column(
        Numeric(12, 2),
        nullable=True
    )

    experience_required = Column(
        String(100),
        nullable=True
    )

    education_required = Column(
        String(150),
        nullable=True
    )

    vacancies = Column(
        Integer,
        nullable=False,
        server_default=text("1")
    )

    deadline = Column(
        Date,
        nullable=True
    )

    status = Column(
        Enum(
            "draft",
            "active",
            "closed"
        ),
        nullable=False,
        server_default=text("'active'")
    )

    created_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP")
    )

    updated_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text(
            "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
        )
    )


# ==========================================
# 2. JOB SKILLS MODEL
# ==========================================

class JobSkill(Base):

    __tablename__ = "job_skills"

    job_skill_id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.job_id"),
        nullable=False
    )

    skill_id = Column(
        Integer,
        ForeignKey("skills.skill_id"),
        nullable=False
    )

    is_required = Column(
        Boolean,
        nullable=False,
        server_default=text("1")
    )

    created_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP")
    )