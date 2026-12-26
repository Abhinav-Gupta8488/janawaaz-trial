from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..config import get_settings
from ..database import get_db
from ..evidence import haversine_meters
from ..models import ClusterVote, Department, IssueCluster, Resolution, ResolutionVote, User
from ..presenters import serialize_cluster, serialize_cluster_detail, serialize_resolution
from ..schemas import (
    ClusterDetailOut,
    ClusterOut,
    DepartmentOut,
    ResolutionVoteIn,
    ResolutionVoteOut,
    VoteClusterOut,
)
from ..security import get_current_user, get_optional_user, require_citizen

router = APIRouter(prefix="/api", tags=["clusters"])


@router.get("/departments", response_model=list[DepartmentOut])
def list_departments(db: Session = Depends(get_db)):
    return [DepartmentOut.model_validate(d) for d in db.query(Department).order_by(Department.id).all()]


@router.get("/clusters", response_model=list[ClusterOut])
def list_clusters(
    status: str | None = Query(None),
    department_code: str | None = Query(None),
    sort: str = Query("votes", pattern="^(votes|urgency|recent)$"),
    lat: float | None = Query(None),
    lng: float | None = Query(None),
    radius_m: float | None = Query(None),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(IssueCluster)
    if status:
        statuses = [s.strip().upper() for s in status.split(",") if s.strip()]
        q = q.filter(IssueCluster.status.in_(statuses))
    if department_code:
        dept = db.query(Department).filter(Department.code == department_code.upper()).first()
        if dept:
            q = q.filter(IssueCluster.department_id == dept.id)
        else:
            return []

    clusters = q.all()
    if lat is not None and lng is not None and radius_m is not None:
        clusters = [c for c in clusters if haversine_meters(lat, lng, c.lat, c.lng) <= radius_m]

    user_id = user.id if user else None
    serialized = [serialize_cluster(db, c, user_id) for c in clusters]

    if sort == "urgency":
        serialized.sort(key=lambda x: (x.priority_score, x.upvote_count), reverse=True)
    elif sort == "recent":
        serialized.sort(key=lambda x: x.updated_at, reverse=True)
    else:
        serialized.sort(key=lambda x: (x.upvote_count, x.report_count, x.severity), reverse=True)

    return serialized


@router.get("/clusters/{cluster_id}", response_model=ClusterDetailOut)
def get_cluster(
    cluster_id: str,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    cluster = db.get(IssueCluster, cluster_id)
    if not cluster:
        raise HTTPException(status_code=404, detail="Issue cluster not found.")
    return serialize_cluster_detail(db, cluster, user.id if user else None)


@router.post("/clusters/{cluster_id}/vote", response_model=VoteClusterOut)
def toggle_cluster_vote(
    cluster_id: str,
    user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    cluster = db.get(IssueCluster, cluster_id)
    if not cluster:
        raise HTTPException(status_code=404, detail="Issue cluster not found.")

    existing = (
        db.query(ClusterVote)
        .filter(ClusterVote.cluster_id == cluster_id, ClusterVote.user_id == user.id)
        .first()
    )
    if existing:
        db.delete(existing)
        cluster.upvote_count = max(0, cluster.upvote_count - 1)
        voted = False
    else:
        db.add(ClusterVote(cluster_id=cluster_id, user_id=user.id))
        cluster.upvote_count += 1
        voted = True

    db.commit()
    return VoteClusterOut(cluster_id=cluster_id, user_has_voted=voted, upvote_count=cluster.upvote_count)


def _apply_poll_outcome(res: Resolution, cluster: IssueCluster, force_finalize: bool) -> tuple[bool, str]:
    settings = get_settings()
    total = res.solved_votes + res.unsolved_votes
    unsolved_ratio = (res.unsolved_votes / total) if total > 0 else 0.0

    if not force_finalize and total < settings.MIN_POLL_QUORUM:
        return False, f"Vote recorded ({total}/{settings.MIN_POLL_QUORUM} quorum reached)."

    if total > 0 and unsolved_ratio > 0.50:
        res.poll_outcome = "REOPENED"
        cluster.reopen_count += 1
        cluster.status = "ESCALATED" if cluster.reopen_count >= 2 else "REOPENED"
        return True, (
            f"{round(unsolved_ratio * 100, 1)}% citizens marked unsolved (>50%). "
            f"Issue automatically {cluster.status}!"
        )

    if force_finalize:
        res.poll_outcome = "CLOSED_VERIFIED"
        cluster.status = "VERIFIED_CLOSED"
        return True, f"Poll finalized with {round(unsolved_ratio * 100, 1)}% unsolved. Issue VERIFIED CLOSED."

    return False, f"Vote recorded ({round(unsolved_ratio * 100, 1)}% unsolved, stays open until poll ends)."


@router.post("/resolutions/{resolution_id}/vote", response_model=ResolutionVoteOut)
def vote_resolution_poll(
    resolution_id: str,
    payload: ResolutionVoteIn,
    user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    res = db.get(Resolution, resolution_id)
    if not res:
        raise HTTPException(status_code=404, detail="Resolution poll not found.")
    if res.poll_outcome != "OPEN":
        raise HTTPException(status_code=400, detail=f"This poll is already {res.poll_outcome}.")

    existing = (
        db.query(ResolutionVote)
        .filter(ResolutionVote.resolution_id == resolution_id, ResolutionVote.user_id == user.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="You have already voted in this closure poll.")

    db.add(
        ResolutionVote(
            resolution_id=resolution_id,
            user_id=user.id,
            vote=payload.vote,
            reason_text=(payload.reason_text or "").strip() or None,
            voter_lat=payload.voter_lat,
            voter_lng=payload.voter_lng,
        )
    )
    db.flush()

    res.solved_votes = (
        db.query(ResolutionVote)
        .filter(ResolutionVote.resolution_id == resolution_id, ResolutionVote.vote == "solved")
        .count()
    )
    res.unsolved_votes = (
        db.query(ResolutionVote)
        .filter(ResolutionVote.resolution_id == resolution_id, ResolutionVote.vote == "unsolved")
        .count()
    )

    cluster = res.cluster
    changed, msg = _apply_poll_outcome(res, cluster, force_finalize=False)
    db.commit()
    db.refresh(res)
    db.refresh(cluster)

    return ResolutionVoteOut(
        resolution=serialize_resolution(db, res, user.id),
        cluster_status=cluster.status,
        reopen_count=cluster.reopen_count,
        status_changed=changed,
        message=msg,
    )


@router.post("/resolutions/{resolution_id}/finalize", response_model=ResolutionVoteOut)
def finalize_resolution_poll(
    resolution_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    res = db.get(Resolution, resolution_id)
    if not res:
        raise HTTPException(status_code=404, detail="Resolution poll not found.")
    if res.poll_outcome != "OPEN":
        raise HTTPException(status_code=400, detail=f"This poll is already {res.poll_outcome}.")

    cluster = res.cluster
    changed, msg = _apply_poll_outcome(res, cluster, force_finalize=True)
    db.commit()
    db.refresh(res)
    db.refresh(cluster)

    return ResolutionVoteOut(
        resolution=serialize_resolution(db, res, user.id),
        cluster_status=cluster.status,
        reopen_count=cluster.reopen_count,
        status_changed=changed,
        message=msg,
    )
