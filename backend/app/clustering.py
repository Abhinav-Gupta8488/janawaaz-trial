from dataclasses import dataclass
from sqlalchemy.orm import Session
from .ai_service import cosine_similarity
from .config import get_settings
from .evidence import haversine_meters
from .models import Department, IssueCluster


@dataclass
class MatchCandidate:
    cluster: IssueCluster
    distance_m: float
    similarity: float


def find_matching_cluster(
    db: Session,
    department: Department,
    sub_category: str,
    lat: float,
    lng: float,
    embedding: list[float],
) -> MatchCandidate | None:
    """
    Find an active IssueCluster matching:
    1. Same department (and not VERIFIED_CLOSED)
    2. Within department default_radius_m (Haversine)
    3. Cosine similarity >= threshold (or exact sub_category within 100m)
    """
    settings = get_settings()
    candidates = (
        db.query(IssueCluster)
        .filter(
            IssueCluster.department_id == department.id,
            IssueCluster.status != "VERIFIED_CLOSED",
        )
        .all()
    )

    best: MatchCandidate | None = None
    best_score = -1.0
    for cluster in candidates:
        dist = haversine_meters(lat, lng, cluster.lat, cluster.lng)
        if dist > department.default_radius_m:
            continue
        sim = cosine_similarity(embedding, cluster.embedding_json)
        same_cat_close = cluster.sub_category == sub_category and dist <= min(120.0, department.default_radius_m)
        effective_sim = max(sim, 0.85) if same_cat_close else sim
        if effective_sim >= settings.CLUSTER_SIMILARITY_THRESHOLD and effective_sim > best_score:
            best_score = effective_sim
            best = MatchCandidate(cluster=cluster, distance_m=round(dist, 1), similarity=round(effective_sim, 3))

    return best
