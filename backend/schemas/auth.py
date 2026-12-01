
from typing import Literal, Optional

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    ConfigDict,
    field_validator,
    model_validator
)


# Registration request
class RegisterRequest(BaseModel):

    name: str = Field(min_length=2, max_length=100)

    email: EmailStr

    password: str = Field(
        min_length=8,
        max_length=128
    )

    role: Literal["candidate", "recruiter"]

    company_name: Optional[str] = Field(
        default=None,
        max_length=150
    )

    access_code: Optional[str] = Field(
        default=None,
        max_length=128
    )

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        value = value.strip()

        if len(value) < 2:
            raise ValueError("Please enter a valid name")

        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return value.lower().strip()

    @model_validator(mode="after")
    def validate_recruiter(self):

        if self.role == "recruiter":

            if not self.company_name or not self.company_name.strip():
                raise ValueError(
                    "Company name is required for recruiters"
                )

            if not self.access_code or not self.access_code.strip():
                raise ValueError(
                    "Recruiter access code is required"
                )

            self.company_name = self.company_name.strip()

        return self


# Login request
class LoginRequest(BaseModel):

    email: EmailStr

    password: str = Field(
        min_length=1,
        max_length=128
    )

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return value.lower().strip()


# User response
class UserResponse(BaseModel):

    user_id: int

    name: str

    email: EmailStr

    role: Literal["candidate", "recruiter", "admin"]

    model_config = ConfigDict(
        from_attributes=True
    )


# Authentication response
class AuthResponse(BaseModel):

    message: str

    access_token: str

    token_type: str = "bearer"

    user: UserResponse
