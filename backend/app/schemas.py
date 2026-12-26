from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class DepartmentOut(BaseModel):
    id: int
    code: str
    name_en: str
    name_hi: str
    default_radius_m: int

    model_config = {"from_attributes": True}


class RequestOtpIn(BaseModel):
    phone: str = Field(..., min_length=10, max_length=15)


class RequestOtpOut(BaseModel):
    message: str
    phone: str
    demo_mode: bool
    demo_otp_hint: str | None = None


class VerifyOtpIn(BaseModel):
    phone: str = Field(..., min_length=10, max_length=15)
    otp: str = Field(..., min_length=4, max_length=8)
    name: str | None = None
    preferred_lang: str = "hi"


class UserOut(BaseModel):
    id: str
    phone: str
    name: str | None = None
    role: str
    department: DepartmentOut | None = None
    preferred_lang: str

    model_config = {"from_attributes": True}


class AuthOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ReportOut(BaseModel):
    id: str
    cluster_id: str
    input_type: str
    detected_lang: str | None = None
    raw_text: str | None = None
    transcript_original: str | None = None
    transcript_en: str | None = None
    media_url: str | None = None
    media_sha256: str | None = None
    lat: float
    lng: float
    ai_confidence: float | None = None
    created_at: datetime
    reporter_phone_masked: str | None = None


class ResolutionOut(BaseModel):
    id: str
    cluster_id: str
    note: str | None = None
    proof_media_url: str | None = None
    proof_sha256: str
    proof_lat: float
    proof_lng: float
    gps_distance_m: float | None = None
    ai_verification_note: str | None = None
    poll_opens_at: datetime
    poll_closes_at: datetime
    poll_outcome: str
    solved_votes: int
    unsolved_votes: int
    total_votes: int
    unsolved_pct: float
    quorum: int
    my_vote: str | None = None
    resolver_name: str | None = None
    created_at: datetime


class ClusterOut(BaseModel):
    id: str
    title_en: str
    title_hi: str
    summary_en: str
    summary_hi: str
    department: DepartmentOut
    sub_category: str
    severity: int
    status: str
    lat: float
    lng: float
    location_label: str | None = None
    report_count: int
    upvote_count: int
    reopen_count: int
    priority_score: int
    user_has_voted: bool = False
    latest_resolution: ResolutionOut | None = None
    created_at: datetime
    updated_at: datetime


class ClusterDetailOut(ClusterOut):
    reports: list[ReportOut] = []
    resolutions: list[ResolutionOut] = []


class ReportSubmitOut(BaseModel):
    merged: bool
    similarity_score: float | None = None
    distance_m: float | None = None
    ai_mode: str
    report: ReportOut
    cluster: ClusterOut


class VoteClusterOut(BaseModel):
    cluster_id: str
    user_has_voted: bool
    upvote_count: int


class ResolutionVoteIn(BaseModel):
    vote: Literal["solved", "unsolved"]
    reason_text: str | None = None
    voter_lat: float | None = None
    voter_lng: float | None = None


class ResolutionVoteOut(BaseModel):
    resolution: ResolutionOut
    cluster_status: str
    reopen_count: int
    status_changed: bool
    message: str
