from datetime import datetime, timezone
import uuid
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    name_en: Mapped[str] = mapped_column(String(160), nullable=False)
    name_hi: Mapped[str] = mapped_column(String(160), nullable=False)
    default_radius_m: Mapped[int] = mapped_column(Integer, nullable=False, default=200)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    phone: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="citizen")  # citizen|authority|admin
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id"), nullable=True)
    preferred_lang: Mapped[str] = mapped_column(String(10), nullable=False, default="hi")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    department: Mapped[Department | None] = relationship()


class OtpSession(Base):
    __tablename__ = "otp_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    phone: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    otp_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class IssueCluster(Base):
    __tablename__ = "issue_clusters"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    title_en: Mapped[str] = mapped_column(String(200), nullable=False)
    title_hi: Mapped[str] = mapped_column(String(200), nullable=False)
    summary_en: Mapped[str] = mapped_column(Text, nullable=False)
    summary_hi: Mapped[str] = mapped_column(Text, nullable=False)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"), nullable=False, index=True)
    sub_category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    severity: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="REPORTED", index=True)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    location_label: Mapped[str | None] = mapped_column(String(200), nullable=True)
    embedding_json: Mapped[list[float] | None] = mapped_column(JSON, nullable=True)
    report_count: Mapped[int] = mapped_column(Integer, default=1)
    upvote_count: Mapped[int] = mapped_column(Integer, default=1)
    reopen_count: Mapped[int] = mapped_column(Integer, default=0)
    assigned_to: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    department: Mapped[Department] = relationship()
    reports: Mapped[list["Report"]] = relationship(back_populates="cluster", cascade="all, delete-orphan")
    resolutions: Mapped[list["Resolution"]] = relationship(
        back_populates="cluster",
        cascade="all, delete-orphan",
        order_by="desc(Resolution.created_at)",
    )


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    cluster_id: Mapped[str] = mapped_column(ForeignKey("issue_clusters.id"), nullable=False, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    input_type: Mapped[str] = mapped_column(String(20), nullable=False)  # text|audio|image|video|mixed
    detected_lang: Mapped[str | None] = mapped_column(String(20), nullable=True)
    raw_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    transcript_original: Mapped[str | None] = mapped_column(Text, nullable=True)
    transcript_en: Mapped[str | None] = mapped_column(Text, nullable=True)
    media_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    media_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    ai_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    ai_raw_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    cluster: Mapped[IssueCluster] = relationship(back_populates="reports")
    user: Mapped[User] = relationship()


class ClusterVote(Base):
    __tablename__ = "cluster_votes"
    __table_args__ = (UniqueConstraint("cluster_id", "user_id", name="uq_cluster_user_vote"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    cluster_id: Mapped[str] = mapped_column(ForeignKey("issue_clusters.id"), nullable=False, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Resolution(Base):
    __tablename__ = "resolutions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    cluster_id: Mapped[str] = mapped_column(ForeignKey("issue_clusters.id"), nullable=False, index=True)
    resolved_by: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    proof_media_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    proof_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    proof_lat: Mapped[float] = mapped_column(Float, nullable=False)
    proof_lng: Mapped[float] = mapped_column(Float, nullable=False)
    gps_distance_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    ai_verification_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    poll_opens_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    poll_closes_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    poll_outcome: Mapped[str] = mapped_column(String(30), default="OPEN")  # OPEN|CLOSED_VERIFIED|REOPENED|EXPIRED_AUTO_CLOSED
    solved_votes: Mapped[int] = mapped_column(Integer, default=0)
    unsolved_votes: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    cluster: Mapped[IssueCluster] = relationship(back_populates="resolutions")
    resolver: Mapped[User] = relationship()
    votes: Mapped[list["ResolutionVote"]] = relationship(back_populates="resolution", cascade="all, delete-orphan")


class ResolutionVote(Base):
    __tablename__ = "resolution_votes"
    __table_args__ = (UniqueConstraint("resolution_id", "user_id", name="uq_resolution_user_vote"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    resolution_id: Mapped[str] = mapped_column(ForeignKey("resolutions.id"), nullable=False, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    vote: Mapped[str] = mapped_column(String(10), nullable=False)  # solved|unsolved
    reason_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    voter_lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    voter_lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    resolution: Mapped[Resolution] = relationship(back_populates="votes")
