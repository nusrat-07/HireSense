from datetime import date, datetime
from decimal import Decimal
from typing import Optional, Literal

from pydantic import (
    BaseModel,
    Field,
    ConfigDict,
    field_validator,
    model_validator
)


# ==========================================
# 1. JOB TYPES
# ==========================================

JobType = Literal[
    "full_time",
    "part_time",
    "contract",
    "internship",
    "temporary"
]

WorkMode = Literal[
    "onsite",
    "remote",
    "hybrid"
]

JobStatus = Literal[
    "draft",
    "active",
    "closed"
]


# ==========================================
# 2. JOB CREATE AND UPDATE SCHEMA
# ==========================================

class JobCreate(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    job_title: str = Field(
        min_length=2,
        max_length=150
    )

    category: str = Field(
        min_length=2,
        max_length=100
    )

    description: str = Field(
        min_length=10,
        max_length=15000
    )

    requirements: str = Field(
        min_length=2,
        max_length=15000
    )

    responsibilities: Optional[str] = Field(
        default=None,
        max_length=15000
    )

    location: str = Field(
        min_length=2,
        max_length=150
    )

    job_type: JobType

    work_mode: WorkMode

    salary_min: Optional[Decimal] = Field(
        default=None,
        ge=0,
        max_digits=12,
        decimal_places=2
    )

    salary_max: Optional[Decimal] = Field(
        default=None,
        ge=0,
        max_digits=12,
        decimal_places=2
    )

    experience_required: Optional[str] = Field(
        default=None,
        max_length=100
    )

    education_required: Optional[str] = Field(
        default=None,
        max_length=150
    )

    vacancies: int = Field(
        default=1,
        ge=1,
        le=10000
    )

    deadline: Optional[date] = None

    status: JobStatus = "active"

    skills: list[str] = Field(
        default_factory=list,
        max_length=100
    )

    # VALIDATE REQUIRED SKILLS

    @field_validator("skills")
    @classmethod
    def validate_skills(cls, values):

        cleaned = []
        seen = set()

        for value in values:

            skill = " ".join(value.split())

            if not skill:
                continue

            if len(skill) > 100:
                raise ValueError(
                    "Skill name is too long"
                )

            key = skill.casefold()

            if key not in seen:
                seen.add(key)
                cleaned.append(skill)

        return cleaned

    # VALIDATE OPTIONAL TEXT FIELDS

    @field_validator(
        "responsibilities",
        "experience_required",
        "education_required"
    )
    @classmethod
    def clean_optional_fields(cls, value):

        if value is None:
            return None

        return value.strip() or None

    # VALIDATE SALARY RANGE

    @model_validator(mode="after")
    def validate_salary(self):

        if (
            self.salary_min is not None
            and self.salary_max is not None
            and self.salary_min > self.salary_max
        ):

            raise ValueError(
                "Maximum salary must be greater than or equal to minimum salary"
            )

        return self


# ==========================================
# 3. JOB UPDATE SCHEMA
# ==========================================

class JobUpdate(JobCreate):

    pass


# ==========================================
# 4. JOB STATUS UPDATE SCHEMA
# ==========================================

class JobStatusUpdate(BaseModel):

    status: JobStatus


# ==========================================
# 5. JOB RESPONSE SCHEMA
# ==========================================

class JobResponse(BaseModel):

    model_config = ConfigDict(
        from_attributes=True
    )

    job_id: int

    recruiter_id: int

    company_name: str

    job_title: str

    category: str

    description: str

    requirements: str

    responsibilities: Optional[str] = None

    location: str

    job_type: JobType

    work_mode: WorkMode

    salary_min: Optional[Decimal] = None

    salary_max: Optional[Decimal] = None

    experience_required: Optional[str] = None

    education_required: Optional[str] = None

    vacancies: int

    deadline: Optional[date] = None

    status: JobStatus

    skills: list[str] = Field(
        default_factory=list
    )

    created_at: Optional[datetime] = None

    updated_at: Optional[datetime] = None