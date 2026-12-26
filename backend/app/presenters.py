from sqlalchemy.orm import Session
from .config import get_settings
from .models import ClusterVote, IssueCluster, Report, Resolution, ResolutionVote
from .schemas import ClusterDetailOut, ClusterOut, DepartmentOut, ReportOut, ResolutionOut
from .security import mask_phone


def serialize_report(r: Report) -> ReportOut:
    return ReportOut(
        id=r.id,
        cluster_id=r.cluster_id,
        input_type=r.input_type,
        detected_lang=r.detected_lang,
        raw_text=r.raw_text,
        transcript_original=r.transcript_original,
        transcript_en=r.transcript_en,
        media_url=r.media_url,
        media_sha256=r.media_sha256,
        lat=r.lat,
        lng=r.lng,
        ai_confidence=r.ai_confidence,
        created_at=r.created_at,
        reporter_phone_masked=mask_phone(r.user.phone) if r.user else None,
    )


def serialize_resolution(db: Session, res: Resolution, user_id: str | None) -> ResolutionOut:
    settings = get_settings()
    total = res.solved_votes + res.unsolved_votes
    unsolved_pct = round((res.unsolved_votes / total) * 100.0, 1) if total > 0 else 0.0
    my_vote = None
    if user_id:
        rv = (
            db.query(ResolutionVote)
            .filter(ResolutionVote.resolution_id == res.id, ResolutionVote.user_id == user_id)
            .first()
        )
        my_vote = rv.vote if rv else None
    return ResolutionOut(
        id=res.id,
        cluster_id=res.cluster_id,
        note=res.note,
        proof_media_url=res.proof_media_url,
        proof_sha256=res.proof_sha256,
        proof_lat=res.proof_lat,
        proof_lng=res.proof_lng,
        gps_distance_m=res.gps_distance_m,
        ai_verification_note=res.ai_verification_note,
        poll_opens_at=res.poll_opens_at,
        poll_closes_at=res.poll_closes_at,
        poll_outcome=res.poll_outcome,
        solved_votes=res.solved_votes,
        unsolved_votes=res.unsolved_votes,
        total_votes=total,
        unsolved_pct=unsolved_pct,
        quorum=settings.MIN_POLL_QUORUM,
        my_vote=my_vote,
        resolver_name=res.resolver.name if res.resolver else None,
        created_at=res.created_at,
    )


def serialize_cluster(db: Session, c: IssueCluster, user_id: str | None) -> ClusterOut:
    voted = False
    if user_id:
        voted = (
            db.query(ClusterVote)
            .filter(ClusterVote.cluster_id == c.id, ClusterVote.user_id == user_id)
            .first()
            is not None
        )
    latest_res = c.resolutions[0] if c.resolutions else None
    return ClusterOut(
        id=c.id,
        title_en=c.title_en,
        title_hi=c.title_hi,
        summary_en=c.summary_en,
        summary_hi=c.summary_hi,
        department=DepartmentOut.model_validate(c.department),
        sub_category=c.sub_category,
        severity=c.severity,
        status=c.status,
        lat=c.lat,
        lng=c.lng,
        location_label=c.location_label,
        report_count=c.report_count,
        upvote_count=c.upvote_count,
        reopen_count=c.reopen_count,
        priority_score=(c.upvote_count * c.severity) + (c.reopen_count * 10),
        user_has_voted=voted,
        latest_resolution=serialize_resolution(db, latest_res, user_id) if latest_res else None,
        created_at=c.created_at,
        updated_at=c.updated_at,
    )


def serialize_cluster_detail(db: Session, c: IssueCluster, user_id: str | None) -> ClusterDetailOut:
    base = serialize_cluster(db, c, user_id)
    return ClusterDetailOut(
        **base.model_dump(),
        reports=[serialize_report(r) for r in sorted(c.reports, key=lambda x: x.created_at, reverse=True)],
        resolutions=[serialize_resolution(db, res, user_id) for res in c.resolutions],
    )
