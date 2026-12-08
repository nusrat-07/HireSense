
from datetime import datetime
from typing import Literal, Optional

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
)


ApplicationStatus = Literal[
    "applied",
    "under_review",
    "shortlisted",
    "interview_scheduled",
    "selected",
    "rejected",
    "withdrawn",
]


# --------------------------------
# CREATE APPLICATION
# --------------------------------

class ApplicationCreate(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    job_id: int = Field(gt=0)

    cv_id: int = Field(gt=0)

    cover_letter: Optional[str] = Field(
        default=None,
        max_length=10000,
    )


# --------------------------------
# UPDATE APPLICATION STATUS
# --------------------------------

class ApplicationStatusUpdate(BaseModel):

    status: Literal[
        "under_review",
        "shortlisted",
        "selected",
        "rejected",
    ]


# --------------------------------
# APPLICATION RESPONSE
# --------------------------------

class ApplicationResponse(BaseModel):

    model_config = ConfigDict(
        from_attributes=True
    )

    application_id: int

    job_id: int

    candidate_id: int

    cv_id: int

    cover_letter: Optional[str] = None

    status: ApplicationStatus

    applied_at: datetime

    updated_at: datetime

    job_title: Optional[str] = None

    company_name: Optional[str] = None

    job_location: Optional[str] = None

    candidate_name: Optional[str] = None

    candidate_email: Optional[str] = None

    candidate_phone: Optional[str] = None

    cv_name: Optional[str] = None

    match_score: Optional[float] = None

    skill_score: Optional[float] = None

    matched_skills: list[str] = Field(
        default_factory=list
    )

    missing_skills: list[str] = Field(
        default_factory=list
    )
