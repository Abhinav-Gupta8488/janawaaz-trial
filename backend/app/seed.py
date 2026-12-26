from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from .ai_service import build_embedding
from .evidence import compute_evidence_sha256
from .models import ClusterVote, Department, IssueCluster, Report, Resolution, ResolutionVote, User

UP_DEPARTMENTS = [
    ("NAGAR_NIGAM", "Municipal Corporation (Roads & Sanitation)", "नगर निगम (सड़क और स्वच्छता)", 150),
    ("JAL_NIGAM", "Jal Nigam (Water Supply & Sewage)", "जल निगम (पेयजल और सीवरेज)", 200),
    ("UPPCL", "UPPCL (Electricity & Streetlights)", "यूपीपीसीएल (बिजली और स्ट्रीटलाइट)", 500),
    ("PWD", "Public Works Department (Highways & Bridges)", "लोक निर्माण विभाग (मुख्य मार्ग)", 250),
    ("POLICE", "Police & Public Safety", "पुलिस एवं जन सुरक्षा", 300),
    ("HEALTH", "Public Health & Drainage Control", "जन स्वास्थ्य एवं नाला नियंत्रण", 200),
    ("OTHER", "General District Grievance Cell", "जिला शिकायत प्रकोष्ठ (अन्य)", 200),
]


def seed_initial_data(db: Session) -> None:
    """Idempotently seed UP departments, demo accounts, and realistic sample issues."""
    dept_map: dict[str, Department] = {}
    for code, name_en, name_hi, radius in UP_DEPARTMENTS:
        dept = db.query(Department).filter(Department.code == code).first()
        if not dept:
            dept = Department(code=code, name_en=name_en, name_hi=name_hi, default_radius_m=radius)
            db.add(dept)
            db.flush()
        dept_map[code] = dept

    def ensure_user(phone: str, name: str, role: str, dept_code: str | None = None, lang: str = "hi") -> User:
        u = db.query(User).filter(User.phone == phone).first()
        if not u:
            u = User(
                phone=phone,
                name=name,
                role=role,
                department_id=dept_map[dept_code].id if dept_code else None,
                preferred_lang=lang,
            )
            db.add(u)
            db.flush()
        return u

    citizen_1 = ensure_user("9876543210", "Aarav Verma", "citizen", lang="hi")
    citizen_2 = ensure_user("9876543211", "Priya Sharma", "citizen", lang="en")
    citizen_3 = ensure_user("9876543212", "Ramesh Yadav", "citizen", lang="hi")
    officer_nn = ensure_user("9000000001", "Nagar Nigam Officer", "authority", "NAGAR_NIGAM", "hi")
    officer_jn = ensure_user("9000000002", "Jal Nigam Officer", "authority", "JAL_NIGAM", "hi")

    if db.query(IssueCluster).count() > 0:
        db.commit()
        return

    now = datetime.now(timezone.utc)

    # 1. Active Pothole cluster near Hazratganj, Lucknow
    c1 = IssueCluster(
        title_en="Deep Pothole near Hazratganj Crossing",
        title_hi="हजरतगंज चौराहे के पास गहरा गड्ढा",
        summary_en="Large pothole causing two-wheeler skids and heavy traffic congestion every evening.",
        summary_hi="मुख्य मार्ग पर बड़ा गड्ढा होने से दोपहिया वाहन फिसल रहे हैं और शाम को जाम लग रहा है।",
        department_id=dept_map["NAGAR_NIGAM"].id,
        sub_category="pothole",
        severity=4,
        status="REPORTED",
        lat=26.8467,
        lng=80.9462,
        location_label="Hazratganj Crossing, Lucknow",
        embedding_json=build_embedding("pothole", "Deep pothole near Hazratganj crossing road damage"),
        report_count=2,
        upvote_count=3,
        reopen_count=0,
    )
    db.add(c1)
    db.flush()
    for u in (citizen_1, citizen_2, citizen_3):
        db.add(ClusterVote(cluster_id=c1.id, user_id=u.id))
    db.add(
        Report(
            cluster_id=c1.id,
            user_id=citizen_1.id,
            input_type="text",
            detected_lang="hi",
            raw_text="हजरतगंज चौराहे के पास सड़क में बहुत बड़ा गड्ढा है, रोज गाड़ियां गिर रही हैं।",
            transcript_original="हजरतगंज चौराहे के पास सड़क में बहुत बड़ा गड्ढा है, रोज गाड़ियां गिर रही हैं।",
            transcript_en="There is a huge pothole near Hazratganj crossing; vehicles fall every day.",
            lat=26.8467,
            lng=80.9462,
            ai_confidence=0.92,
            media_sha256=compute_evidence_sha256(None, 26.8467, 80.9462, citizen_1.id, "seed-1"),
        )
    )
    db.add(
        Report(
            cluster_id=c1.id,
            user_id=citizen_2.id,
            input_type="text",
            detected_lang="en",
            raw_text="Broken road crater at Hazratganj junction slowing down ambulances.",
            transcript_original="Broken road crater at Hazratganj junction slowing down ambulances.",
            transcript_en="Broken road crater at Hazratganj junction slowing down ambulances.",
            lat=26.8469,
            lng=80.9460,
            ai_confidence=0.89,
            media_sha256=compute_evidence_sha256(None, 26.8469, 80.9460, citizen_2.id, "seed-2"),
        )
    )

    # 2. POLL_OPEN Water Leak cluster — ready for live >50% citizen reopen demo!
    c2 = IssueCluster(
        title_en="Drinking Water Pipeline Leak (Gomti Nagar)",
        title_hi="पेयजल पाइपलाइन लीकेज (गोमती नगर)",
        summary_en="Clean water gushing onto the street for 3 days near Patrakar Puram market.",
        summary_hi="पत्रकारपुरम मार्केट के पास तीन दिनों से पाइपलाइन फटी है और पीने का पानी बह रहा है।",
        department_id=dept_map["JAL_NIGAM"].id,
        sub_category="water_leak",
        severity=4,
        status="POLL_OPEN",
        lat=26.8540,
        lng=81.0010,
        location_label="Patrakar Puram, Gomti Nagar",
        embedding_json=build_embedding("water_leak", "Drinking water pipeline leak Gomti Nagar Patrakar Puram"),
        report_count=1,
        upvote_count=2,
        reopen_count=0,
    )
    db.add(c2)
    db.flush()
    for u in (citizen_1, citizen_3):
        db.add(ClusterVote(cluster_id=c2.id, user_id=u.id))
    db.add(
        Report(
            cluster_id=c2.id,
            user_id=citizen_3.id,
            input_type="audio",
            detected_lang="hi",
            raw_text="पत्रकारपुरम में तीन दिन से पानी की पाइप फटी है, कोई सुन नहीं रहा।",
            transcript_original="पत्रकारपुरम में तीन दिन से पानी की पाइप फटी है, कोई सुन नहीं रहा।",
            transcript_en="Water pipe has been burst in Patrakar Puram for 3 days, no one is listening.",
            lat=26.8540,
            lng=81.0010,
            ai_confidence=0.91,
            media_sha256=compute_evidence_sha256(None, 26.8540, 81.0010, citizen_3.id, "seed-3"),
        )
    )
    res2 = Resolution(
        cluster_id=c2.id,
        resolved_by=officer_jn.id,
        note="Joint clamp replaced and pressure tested by Sector-2 maintenance team.",
        proof_media_url=None,
        proof_sha256=compute_evidence_sha256(None, 26.8541, 81.0011, officer_jn.id, "joint clamp replaced"),
        proof_lat=26.8541,
        proof_lng=81.0011,
        gps_distance_m=14.9,
        ai_verification_note="GPS verified within 15m of reported cluster.",
        poll_opens_at=now - timedelta(hours=2),
        poll_closes_at=now + timedelta(hours=46),
        poll_outcome="OPEN",
        solved_votes=0,
        unsolved_votes=1,
    )
    db.add(res2)
    db.flush()
    db.add(
        ResolutionVote(
            resolution_id=res2.id,
            user_id=citizen_3.id,
            vote="unsolved",
            reason_text="Still leaking heavily during morning supply hours!",
        )
    )

    # 3. REOPENED Garbage Overflow cluster
    c3 = IssueCluster(
        title_en="Garbage Pile Outside Primary School (Swaroop Nagar)",
        title_hi="प्राथमिक विद्यालय के बाहर कचरे का ढेर (स्वरूप नगर)",
        summary_en="Overflowing waste dump attracting stray animals right next to the school gate.",
        summary_hi="स्कूल गेट के ठीक बाहर कचरा फैला हुआ है जिससे दुर्गंध और बीमारी का खतरा है।",
        department_id=dept_map["NAGAR_NIGAM"].id,
        sub_category="garbage",
        severity=5,
        status="REOPENED",
        lat=26.4847,
        lng=80.3175,
        location_label="Swaroop Nagar, Kanpur",
        embedding_json=build_embedding("garbage", "Garbage pile outside primary school Swaroop Nagar Kanpur"),
        report_count=2,
        upvote_count=2,
        reopen_count=1,
        assigned_to=officer_nn.id,
    )
    db.add(c3)
    db.flush()
    for u in (citizen_1, citizen_2):
        db.add(ClusterVote(cluster_id=c3.id, user_id=u.id))
    db.add(
        Report(
            cluster_id=c3.id,
            user_id=citizen_1.id,
            input_type="text",
            detected_lang="hi",
            raw_text="स्कूल के गेट पर कचरा भरा है, बच्चे बीमार पड़ रहे हैं।",
            transcript_original="स्कूल के गेट पर कचरा भरा है, बच्चे बीमार पड़ रहे हैं।",
            transcript_en="Garbage is piled up at the school gate; children are getting sick.",
            lat=26.4847,
            lng=80.3175,
            ai_confidence=0.94,
            media_sha256=compute_evidence_sha256(None, 26.4847, 80.3175, citizen_1.id, "seed-4"),
        )
    )

    # 4. Streetlight outage
    c4 = IssueCluster(
        title_en="Non-Functional Streetlights on Station Road",
        title_hi="स्टेशन रोड पर खराब स्ट्रीटलाइट",
        summary_en="Six consecutive poles dark after 7 PM, unsafe for commuters and women.",
        summary_hi="शाम 7 बजे के बाद लगातार 6 खंभों की लाइट बंद है, आने-जाने में खतरा है।",
        department_id=dept_map["UPPCL"].id,
        sub_category="streetlight",
        severity=3,
        status="REPORTED",
        lat=26.8318,
        lng=80.9191,
        location_label="Charbagh Station Road, Lucknow",
        embedding_json=build_embedding("streetlight", "Non functional streetlights Station Road Charbagh dark"),
        report_count=1,
        upvote_count=1,
        reopen_count=0,
    )
    db.add(c4)
    db.flush()
    db.add(ClusterVote(cluster_id=c4.id, user_id=citizen_2.id))
    db.add(
        Report(
            cluster_id=c4.id,
            user_id=citizen_2.id,
            input_type="text",
            detected_lang="en",
            raw_text="No streetlights working near Charbagh auto stand at night.",
            transcript_original="No streetlights working near Charbagh auto stand at night.",
            transcript_en="No streetlights working near Charbagh auto stand at night.",
            lat=26.8318,
            lng=80.9191,
            ai_confidence=0.88,
            media_sha256=compute_evidence_sha256(None, 26.8318, 80.9191, citizen_2.id, "seed-5"),
        )
    )

    db.commit()
