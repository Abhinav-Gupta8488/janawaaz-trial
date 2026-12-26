r"""End-to-end smoke test for the JanAwaaz FastAPI backend.

Runs the full citizen + cross-lingual clustering + authority + >50% reopen/escalate
flow directly against the route handlers and an isolated temporary SQLite DB.

Run with:  .\venv\Scripts\python test_e2e.py
"""

import asyncio
import io
import os
from pathlib import Path
import tempfile

_tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = f"sqlite:///{(Path(_tmp.name) / 'test_janawaaz.db').as_posix()}"
os.environ["DEMO_MODE"] = "true"
os.environ["DEMO_OTP"] = "123456"
os.environ["MIN_POLL_QUORUM"] = "3"

from fastapi import HTTPException  # noqa: E402
from starlette.datastructures import UploadFile  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.models import User  # noqa: E402
from app.routers import auth, authority, clusters, reports  # noqa: E402
from app.schemas import RequestOtpIn, ResolutionVoteIn, VerifyOtpIn  # noqa: E402
from app.security import require_citizen  # noqa: E402
from app.seed import seed_initial_data  # noqa: E402


def login(db, phone: str, name: str = "") -> User:
    auth.request_otp(RequestOtpIn(phone=phone), db)
    res = auth.verify_otp(VerifyOtpIn(phone=phone, otp="123456", name=name), db)
    return db.get(User, res.user.id)


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)

        depts = clusters.list_departments(db)
        assert len(depts) == 7, f"Expected 7 UP departments, got {len(depts)}"

        seeded = clusters.list_clusters(
            status=None, department_code=None, sort="votes",
            lat=None, lng=None, radius_m=None, user=None, db=db,
        )
        assert len(seeded) == 4, f"Expected 4 seeded clusters, got {len(seeded)}"

        u1 = login(db, "9111111101", "Asha")
        u2 = login(db, "9111111102", "Vikram")
        u3 = login(db, "9111111103", "Meena")
        officer = login(db, "9000000001")
        assert officer.role == "authority"

        # 0. Verify authority accounts are blocked from citizen-only actions (report/vote)
        try:
            require_citizen(officer)
            raise AssertionError("Authority should not pass require_citizen")
        except HTTPException as exc:
            assert exc.status_code == 403, f"Expected 403, got {exc.status_code}"
        assert require_citizen(u1) == u1

        # 1. Citizen 1 reports garbage in Hindi
        d1 = asyncio.run(
            reports.submit_report(
                text="अलीगंज सेक्टर सी में कचरे का ढेर लगा है, बहुत बदबू है",
                input_type="text",
                lat=26.8900,
                lng=80.9400,
                location_label="Aliganj Sector C",
                media=None,
                user=u1,
                db=db,
            )
        )
        assert d1.merged is False
        assert d1.cluster.department.code == "NAGAR_NIGAM"
        cluster_id = d1.cluster.id

        # 2. Citizen 2 reports same garbage in English ~24m away -> must auto-merge!
        d2 = asyncio.run(
            reports.submit_report(
                text="Overflowing garbage pile and trash dump near Aliganj Sector C",
                input_type="text",
                lat=26.8902,
                lng=80.9401,
                location_label="Aliganj Sector C Market",
                media=None,
                user=u2,
                db=db,
            )
        )
        assert d2.merged is True, f"Expected merge, got {d2}"
        assert d2.cluster.id == cluster_id
        assert d2.cluster.report_count == 2
        assert d2.cluster.upvote_count == 2

        # 3. Citizen 3 upvotes directly on shared panel
        uv = clusters.toggle_cluster_vote(cluster_id, u3, db)
        assert uv.upvote_count == 3

        # 4. Authority marks solved with proof photo -> opens verification poll
        proof = UploadFile(
            file=io.BytesIO(b"\x89PNG\r\n\x1a\nfakeproof"),
            filename="after.png",
            headers={"content-type": "image/png"},
        )
        res1 = asyncio.run(
            authority.mark_cluster_resolved(
                cluster_id=cluster_id,
                note="Garbage cleared and sanitized by Ward 12 truck.",
                proof_lat=26.8901,
                proof_lng=80.9401,
                proof_media=proof,
                user=officer,
                db=db,
            )
        )
        assert res1.poll_outcome == "OPEN"
        assert res1.gps_distance_m is not None and res1.gps_distance_m < 50
        assert len(res1.proof_sha256) == 64

        # 5. Poll #1: 2 unsolved vs 1 solved (66.7% > 50%) -> REOPENED
        v1 = clusters.vote_resolution_poll(res1.id, ResolutionVoteIn(vote="unsolved", reason_text="Only half cleared"), u1, db)
        assert not v1.status_changed
        v2 = clusters.vote_resolution_poll(res1.id, ResolutionVoteIn(vote="solved"), u2, db)
        assert not v2.status_changed
        v3 = clusters.vote_resolution_poll(res1.id, ResolutionVoteIn(vote="unsolved", reason_text="Garbage is back"), u3, db)
        assert v3.status_changed is True
        assert v3.cluster_status == "REOPENED"
        assert v3.reopen_count == 1
        assert v3.resolution.unsolved_pct == 66.7

        # 6. Poll #2: 2nd false closure + >50% unsolved -> ESCALATED
        res2 = asyncio.run(
            authority.mark_cluster_resolved(
                cluster_id=cluster_id,
                note="Claimed fixed again",
                proof_lat=26.8901,
                proof_lng=80.9401,
                proof_media=None,
                user=officer,
                db=db,
            )
        )
        for u in (u1, u2, u3):
            clusters.vote_resolution_poll(res2.id, ResolutionVoteIn(vote="unsolved"), u, db)
        detail = clusters.get_cluster(cluster_id, u1, db)
        assert detail.status == "ESCALATED"
        assert detail.reopen_count == 2

        # Clean up test proof file
        if res1.proof_media_url and res1.proof_media_url.startswith("/uploads/"):
            p = Path(__file__).resolve().parent / res1.proof_media_url.lstrip("/")
            p.unlink(missing_ok=True)

        print("ALL E2E CHECKS PASSED!")
        print(f"  Health & seed: 7 UP departments, 4 initial clusters")
        print(f"  Cross-lingual merge: HI + EN -> cluster {cluster_id[:8]} (reports=2, upvotes=3, sim={d2.similarity_score}, dist={d2.distance_m}m)")
        print(f"  Proof hash verified: {res1.proof_sha256[:16]}... ({res1.gps_distance_m}m from cluster)")
        print(f"  Poll #1: 2 unsolved / 1 solved (66.7%) -> REOPENED (reopen_count=1)")
        print(f"  Poll #2: 3 unsolved / 0 solved (100%)  -> ESCALATED (reopen_count=2)")
    finally:
        db.close()
        engine.dispose()


if __name__ == "__main__":
    main()
