from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from ..ai_service import build_embedding, classify_grievance
from ..clustering import find_matching_cluster
from ..config import get_settings
from ..database import get_db
from ..evidence import compute_evidence_sha256, save_upload_bytes
from ..models import ClusterVote, Department, IssueCluster, Report, User
from ..presenters import serialize_cluster, serialize_report
from ..schemas import ReportSubmitOut
from ..security import require_citizen

router = APIRouter(prefix="/api/reports", tags=["reports"])

MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB


@router.post("", response_model=ReportSubmitOut)
async def submit_report(
    text: str = Form(""),
    input_type: str = Form("text"),
    lat: float = Form(...),
    lng: float = Form(...),
    location_label: str = Form(""),
    media: UploadFile | None = File(None),
    user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    clean_text = (text or "").strip()
    media_bytes: bytes | None = None
    media_mime: str | None = None
    media_filename: str | None = None
    media_url: str | None = None

    if media is not None:
        media_bytes = await media.read()
        if len(media_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Uploaded file exceeds 15 MB limit.")
        if media_bytes:
            media_mime = media.content_type or "application/octet-stream"
            media_filename = media.filename
            media_url = save_upload_bytes(settings.UPLOAD_DIR, media.filename, media_bytes)

    if not clean_text and not media_bytes:
        raise HTTPException(status_code=400, detail="Provide a description or attach audio, image, or video.")

    if input_type not in {"text", "audio", "image", "video", "mixed"}:
        input_type = "mixed" if (clean_text and media_bytes) else ("text" if clean_text else "image")

    # 1. AI classification + multilingual normalization
    classification = classify_grievance(
        text=clean_text,
        input_type=input_type,
        media_bytes=media_bytes,
        media_mime=media_mime,
        media_filename=media_filename,
    )

    department = db.query(Department).filter(Department.code == classification.department_code).first()
    if not department:
        department = db.query(Department).filter(Department.code == "OTHER").first()
    if not department:
        raise HTTPException(status_code=500, detail="Departments are not seeded.")

    # 2. Compute canonical embedding & check for duplicate cluster
    embedding = build_embedding(classification.sub_category, classification.summary_en)
    match = find_matching_cluster(
        db=db,
        department=department,
        sub_category=classification.sub_category,
        lat=lat,
        lng=lng,
        embedding=embedding,
    )

    evidence_hash = compute_evidence_sha256(
        media_bytes=media_bytes,
        lat=lat,
        lng=lng,
        actor_id=user.id,
        note=clean_text,
    )

    merged = False
    similarity_score = None
    distance_m = None

    if match is not None:
        merged = True
        similarity_score = match.similarity
        distance_m = match.distance_m
        cluster = match.cluster
        cluster.report_count += 1
        if classification.severity > cluster.severity:
            cluster.severity = classification.severity

        existing_vote = (
            db.query(ClusterVote)
            .filter(ClusterVote.cluster_id == cluster.id, ClusterVote.user_id == user.id)
            .first()
        )
        if not existing_vote:
            db.add(ClusterVote(cluster_id=cluster.id, user_id=user.id))
            cluster.upvote_count += 1
    else:
        cluster = IssueCluster(
            title_en=classification.title_en,
            title_hi=classification.title_hi,
            summary_en=classification.summary_en,
            summary_hi=classification.summary_hi,
            department_id=department.id,
            sub_category=classification.sub_category,
            severity=classification.severity,
            status="REPORTED",
            lat=lat,
            lng=lng,
            location_label=location_label.strip() or f"{round(lat, 4)}, {round(lng, 4)}",
            embedding_json=embedding,
            report_count=1,
            upvote_count=1,
            reopen_count=0,
        )
        db.add(cluster)
        db.flush()
        db.add(ClusterVote(cluster_id=cluster.id, user_id=user.id))

    report = Report(
        cluster_id=cluster.id,
        user_id=user.id,
        input_type=input_type,
        detected_lang=classification.detected_lang,
        raw_text=clean_text or None,
        transcript_original=classification.transcript_original,
        transcript_en=classification.transcript_en,
        media_url=media_url,
        media_sha256=evidence_hash,
        lat=lat,
        lng=lng,
        ai_confidence=classification.confidence,
        ai_raw_json=classification.raw_json,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    db.refresh(cluster)

    return ReportSubmitOut(
        merged=merged,
        similarity_score=similarity_score,
        distance_m=distance_m,
        ai_mode=classification.ai_mode,
        report=serialize_report(report),
        cluster=serialize_cluster(db, cluster, user.id),
    )
