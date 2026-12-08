from datetime import date, time, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


InterviewMode = Literal["online", "onsite", "phone"]

InterviewStatus = Literal[
    "scheduled",
    "rescheduled",
    "completed",
    "cancelled",
]


class InterviewSchedule(BaseModel):

    model_config = ConfigDict(str_strip_whitespace=True)

    interview_date: date

    interview_time: time

    duration_minutes: int = Field(default=30, ge=5, le=480)

    interview_mode: InterviewMode

    meeting_link: str | None = Field(default=None, max_length=500)

    location: str | None = Field(default=None, max_length=255)

    instructions: str | None = Field(default=None, max_length=5000)

    @model_validator(mode="after")
    def validate_mode(self):

        if self.interview_time.tzinfo is not None:
            raise ValueError("Use local interview time without timezone offset.")

        if self.interview_mode == "online":

            if not self.meeting_link:
                raise ValueError("Meeting link is required.")

            if not self.meeting_link.startswith("https://"):
                raise ValueError("Meeting link must use HTTPS.")

        if self.interview_mode == "onsite" and not self.location:
            raise ValueError("Interview location is required.")

        return self


class InterviewCreate(InterviewSchedule):

    application_id: int = Field(gt=0)

    interview_round: int = Field(default=1, ge=1, le=20)


class InterviewUpdate(InterviewSchedule):
    pass


class InterviewFeedback(BaseModel):

    feedback: str = Field(min_length=1, max_length=5000)

    rating: float = Field(ge=0, le=5)


class InterviewResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    interview_id: int

    application_id: int

    interview_date: date

    interview_time: time

    duration_minutes: int

    interview_mode: InterviewMode

    interview_round: int

    meeting_link: str | None = None

    location: str | None = None

    instructions: str | None = None

    status: InterviewStatus

    feedback: str | None = None

    rating: float | None = None

    candidate_name: str | None = None

    candidate_email: str | None = None

    job_title: str | None = None

    company_name: str | None = None

    created_at: datetime | None = None

    updated_at: datetime | None = None