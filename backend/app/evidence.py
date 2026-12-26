from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import uuid


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate distance in meters between two WGS84 lat/lng coordinates."""
    r = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lng2 - lng1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_evidence_sha256(
    media_bytes: bytes | None,
    lat: float,
    lng: float,
    actor_id: str,
    note: str | None = None,
    timestamp: datetime | None = None,
) -> str:
    """Tamper-evident SHA-256 manifest binding media bytes, GPS, actor, and timestamp."""
    ts = (timestamp or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()
    media_hash = hashlib.sha256(media_bytes).hexdigest() if media_bytes else "NO_MEDIA"
    canonical = json.dumps(
        {
            "media_sha256": media_hash,
            "lat": round(lat, 6),
            "lng": round(lng, 6),
            "actor_id": actor_id,
            "note": (note or "").strip(),
            "timestamp": ts,
        },
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def save_upload_bytes(upload_dir: Path, filename: str | None, content: bytes) -> str:
    """Persist uploaded file locally and return its served relative URL."""
    ext = Path(filename or "bin").suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".mp4", ".webm", ".ogg", ".wav", ".mp3", ".m4a"}:
        ext = ".bin"
    safe_name = f"{uuid.uuid4().hex}{ext}"
    target = upload_dir / safe_name
    target.write_bytes(content)
    return f"/uploads/{safe_name}"
