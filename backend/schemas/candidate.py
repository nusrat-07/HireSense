from typing import Optional
from datetime import datetime

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_validator
)


# ==========================================
# 1. CANDIDATE PROFILE UPDATE
# ==========================================

class CandidateProfileUpdate(BaseModel):

    name: str = Field(
        min_length=2,
        max_length=100
    )

    phone: Optional[str] = Field(
        default=None,
        max_length=20
    )

    location: Optional[str] = Field(
        default=None,
        max_length=150
    )

    job_title: Optional[str] = Field(
        default=None,
        max_length=150
    )

    bio: Optional[str] = Field(
        default=None,
        max_length=5000
    )

    experience: Optional[str] = Field(
        default=None,
        max_length=10000
    )

    education: Optional[str] = Field(
        default=None,
        max_length=10000
    )

    skills: list[str] = Field(
        default_factory=list,
        max_length=100
    )

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):

        value = " ".join(value.split())

        if len(value) < 2:
            raise ValueError(
                "Please enter a valid name"
            )

        return value

    @field_validator(
        "phone",
        "location",
        "job_title",
        "bio",
        "experience",
        "education"
    )
    @classmethod
    def clean_optional_fields(cls, value):

        if value is None:
            return None

        return value.strip() or None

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


# ==========================================
# 2. CANDIDATE PROFILE RESPONSE
# ==========================================

class CandidateProfileResponse(BaseModel):

    candidate_id: int

    user_id: int

    name: str

    email: EmailStr

    phone: Optional[str] = None

    location: Optional[str] = None

    job_title: Optional[str] = None

    bio: Optional[str] = None

    experience: Optional[str] = None

    education: Optional[str] = None

    skills: list[str] = Field(
        default_factory=list
    )

    created_at: Optional[datetime] = None

    updated_at: Optional[datetime] = None