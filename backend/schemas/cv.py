from datetime import datetime
from typing import Optional, Literal

from pydantic import BaseModel, ConfigDict


class CVResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    cv_id: int

    candidate_id: int

    file_name: str

    file_type: str

    file_size: int

    parsing_status: Literal[
        "pending",
        "processing",
        "completed",
        "failed",
    ]

    uploaded_at: datetime

    parsed_at: Optional[datetime] = None


class CVDetailResponse(CVResponse):
    extracted_text: Optional[str] = None

    parsed_data: Optional[str] = None