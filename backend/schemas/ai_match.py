
from datetime import datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
)


class AIMatchResponse(BaseModel):

    model_config = ConfigDict(
        from_attributes=True
    )

    match_id: int

    application_id: int

    match_score: float = Field(
        ge=0,
        le=100,
    )

    skill_score: float | None = None

    experience_score: float | None = None

    education_score: float | None = None

    matched_skills: list[str] = Field(
        default_factory=list
    )

    missing_skills: list[str] = Field(
        default_factory=list
    )

    explanation: str | None = None

    model_version: str | None = None

    generated_at: datetime | None = None
