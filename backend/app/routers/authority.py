from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from ..config import get_settings
from ..database import get_db
from ..evidence import compute_evidence_sha256, haversine_meters, save_upload_bytes
from ..models import IssueCluster, Resolution, User
from ..presenters import serialize_cluster, serialize_resolution
from ..schemas import ClusterOut, ResolutionOut
from ..security import require_authority

router = APIRouter(prefix="/api/authority", tags=["authority"])

MAX_PROOF_BYTES = 10 * 1024 * 1024


@router.get("/clusters", response_model=list[ClusterOut])
def authority_queue(
    scope: str = "department",
    user: User = Depends(require_authority),
    db: Session = Depends(get_db),
):
    q = db.query(IssueCluster)
    if scope == "department" and user.role == "authority" and user.department_id:
        q = q.filter(IssueCluster.department_id == user.department_id)
    clusters = q.all()
    items = [serialize_cluster(db, c, user.id) for c in clusters]
    items.sort(
        key=lambda x: (
            0 if x.status in ("ESCALATED", "REOPENED") else (1 if x.status in ("REPORTED", "ASSIGNED") else 2),
            -x.priority_score,
        )
    )
    return items


@router.post("/clusters/{cluster_id}/resolve", response_model=ResolutionOut)
async def mark_cluster_resolved(
    cluster_id: str,
    note: str = Form(""),
    proof_lat: float = Form(...),
    proof_lng: float = Form(...),
    proof_media: UploadFile | None = File(None),
    user: User = Depends(require_authority),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    cluster = db.get(IssueCluster, cluster_id)
    if not cluster:
        raise HTTPException(status_code=404, detail="Issue cluster not found.")

    if user.role == "authority" and user.department_id and cluster.department_id != user.department_id:
        raise HTTPException(status_code=403, detail="This issue belongs to another department.")

    media_bytes: bytes | None = None
    proof_url: str | None = None
    if proof_media is not None:
        media_bytes = await proof_media.read()
        if len(media_bytes) > MAX_PROOF_BYTES:
            raise HTTPException(status_code=413, detail="Proof image exceeds 10 MB limit.")
        if media_bytes:
            proof_url = save_upload_bytes(settings.UPLOAD_DIR, proof_media.filename, media_bytes)

    distance = round(haversine_meters(cluster.lat, cluster.lng, proof_lat, proof_lng), 1)
    if distance <= 300:
        ai_note = f"GPS verified within {distance}m of reported issue."
    else:
        ai_note = f"GPS mismatch warning: proof submitted {distance}m away from issue cluster."

    proof_hash = compute_evidence_sha256(
        media_bytes=media_bytes,
        lat=proof_lat,
        lng=proof_lng,
        actor_id=user.id,
        note=note,
    )

    # Close any previous stale open polls on this cluster
    for prev in cluster.resolutions:
        if prev.poll_outcome == "OPEN":
            prev.poll_outcome = "REOPENED"

    now = datetime.now(timezone.utc)
    res = Resolution(
        cluster_id=cluster.id,
        resolved_by=user.id,
        note=(note or "").strip() or "Marked resolved by assigned department.",
        proof_media_url=proof_url,
        proof_sha256=proof_hash,
        proof_lat=proof_lat,
        proof_lng=proof_lng,
        gps_distance_m=distance,
        ai_verification_note=ai_note,
        poll_opens_at=now,
        poll_closes_at=now + timedelta(hours=settings.POLL_WINDOW_HOURS),
        poll_outcome="OPEN",
        solved_votes=0,
        unsolved_votes=0,
    )
    db.add(res)
    cluster.status = "POLL_OPEN"
    cluster.assigned_to = user.id
    db.commit()
    db.refresh(res)

    return serialize_resolution(db, res, user.id)
