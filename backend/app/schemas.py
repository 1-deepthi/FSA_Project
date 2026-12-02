import re
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

from .security import MAX_PASSWORD_BYTES

Status = Literal["Interested", "Applied", "Interview", "Offer", "Rejected"]
ROLES = ["Data Analyst", "Software Engineer", "Product Manager", "Product Designer",
         "Data Scientist", "Product Analyst"]


def _password(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters.")
    if len(v.encode()) > MAX_PASSWORD_BYTES:
        raise ValueError("Password must be at most 72 bytes.")
    if not (re.search(r"[A-Za-z]", v) and re.search(r"\d", v)):
        raise ValueError("Password must contain at least one letter and one number.")
    return v


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str
    role: str = Field(default="", max_length=80)

    @field_validator("name")
    @classmethod
    def _name(cls, v):
        return v.strip()

    @field_validator("password")
    @classmethod
    def _pw(cls, v):
        return _password(v)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class ProfileIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    role: str = Field(default="", max_length=80)
    industry: str = Field(default="Technology", max_length=80)
    reminders: dict[str, bool] = Field(default_factory=dict)

    @field_validator("name")
    @classmethod
    def _name(cls, v):
        return v.strip()


class PasswordChangeIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: str

    @field_validator("new_password")
    @classmethod
    def _pw(cls, v):
        return _password(v)


class DeleteAccountIn(BaseModel):
    password: str = Field(min_length=1, max_length=200)


class JobIn(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    company: str = Field(default="", max_length=160)
    description: str = Field(min_length=30, max_length=10000)

    @field_validator("title", "company", "description")
    @classmethod
    def _strip(cls, v):
        return v.strip()


class SkillsIn(BaseModel):
    levels: dict[str, int]

    @field_validator("levels")
    @classmethod
    def _levels(cls, v):
        for skill, lvl in v.items():
            if not 1 <= lvl <= 5:
                raise ValueError(f"Level for {skill} must be between 1 and 5.")
        return v


class TaskIn(BaseModel):
    done: bool


class AssessmentSubmitIn(BaseModel):
    answers: list[int | None] = Field(min_length=1, max_length=50)


class InterviewSubmitIn(BaseModel):
    answers: list[str] = Field(min_length=1, max_length=20)

    @field_validator("answers")
    @classmethod
    def _len(cls, v):
        if any(len(a) > 4000 for a in v):
            raise ValueError("Each answer must be 4000 characters or fewer.")
        return v


class ApplicationIn(BaseModel):
    company: str = Field(min_length=1, max_length=160)
    role: str = Field(min_length=1, max_length=160)
    status: Status = "Interested"
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")

    @field_validator("company", "role")
    @classmethod
    def _strip(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("This field is required.")
        return v


class ApplicationPatch(BaseModel):
    company: str | None = Field(default=None, min_length=1, max_length=160)
    role: str | None = Field(default=None, min_length=1, max_length=160)
    status: Status | None = None
    date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
