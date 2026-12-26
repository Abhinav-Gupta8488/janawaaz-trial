"""
Multimodal grievance classification & embedding service.
- If GEMINI_API_KEY is configured and `google-genai` is installed, calls live Gemini API.
- Otherwise uses a deterministic bilingual (Hindi/Hinglish/English) heuristic classifier
  and semantic token vector so the full pipeline works zero-config for demos.
"""

from dataclasses import dataclass
import hashlib
import json
import math
import re
from .config import get_settings

EMBED_DIM = 64


@dataclass
class ClassificationResult:
    department_code: str
    sub_category: str
    severity: int
    title_en: str
    title_hi: str
    summary_en: str
    summary_hi: str
    detected_lang: str
    transcript_original: str
    transcript_en: str
    confidence: float
    ai_mode: str
    raw_json: dict


CATEGORY_RULES = [
    {
        "department_code": "NAGAR_NIGAM",
        "sub_category": "pothole",
        "keywords": [
            "pothole", "pit", "crater", "broken road", "damaged road", "road repair",
            "gadda", "gaddha", "sadak", "tooti sadak", "tuti sadak",
            "गड्ढा", "गड्ढे", "सड़क", "टूटी सड़क", "खराब सड़क",
        ],
        "severity": 4,
        "title_en": "Road Pothole / Damage",
        "title_hi": "सड़क में गड्ढा / क्षतिग्रस्त मार्ग",
    },
    {
        "department_code": "NAGAR_NIGAM",
        "sub_category": "garbage",
        "keywords": [
            "garbage", "trash", "waste", "dump", "litter", "dirty", "dustbin", "sanitation",
            "kachra", "kuda", "gandagi", "safai", "safai karamchari",
            "कचरा", "कूड़ा", "गंदगी", "सफाई", "कचरे",
        ],
        "severity": 3,
        "title_en": "Garbage Overflow / Uncollected Waste",
        "title_hi": "कचरा जमाव / सफाई न होना",
    },
    {
        "department_code": "JAL_NIGAM",
        "sub_category": "water_leak",
        "keywords": [
            "water", "leak", "pipe", "burst", "drinking water", "no water", "dirty water", "supply",
            "paani", "pani", "pipeline", "tanker", "jal",
            "पानी", "पेयजल", "पाइप", "लीकेज", "जल", "गंदा पानी",
        ],
        "severity": 4,
        "title_en": "Water Supply / Pipeline Leak",
        "title_hi": "पेयजल आपूर्ति / पाइपलाइन लीकेज",
    },
    {
        "department_code": "JAL_NIGAM",
        "sub_category": "sewer_drain",
        "keywords": [
            "sewer", "sewage", "drain", "drainage", "overflow", "waterlogging", "clogged", "manhole",
            "naali", "nali", "nala", "sewerage", "jam", "gutter",
            "सीवर", "नाली", "नाला", "जलभराव", "मैनहोल", "गटर",
        ],
        "severity": 4,
        "title_en": "Blocked Drain / Sewer Overflow",
        "title_hi": "सीवर जाम / नाली ओवरफ्लो",
    },
    {
        "department_code": "UPPCL",
        "sub_category": "power_outage",
        "keywords": [
            "power", "electricity", "outage", "blackout", "transformer", "voltage", "wire", "shock",
            "bijli", "current", "tar", "khamba",
            "बिजली", "ट्रांसफार्मर", "वोल्टेज", "तार", "कटौती", "करंट",
        ],
        "severity": 4,
        "title_en": "Electricity Outage / Fault",
        "title_hi": "बिजली कटौती / ट्रांसफार्मर खराबी",
    },
    {
        "department_code": "UPPCL",
        "sub_category": "streetlight",
        "keywords": [
            "streetlight", "street light", "lamp", "dark road", "bulb", "pole light",
            "light", "batti", "andhera",
            "स्ट्रीटलाइट", "स्ट्रीट लाइट", "लाइट", "बत्ती", "अंधेरा", "खंभा",
        ],
        "severity": 3,
        "title_en": "Non-Functional Streetlight",
        "title_hi": "खराब स्ट्रीटलाइट / अंधेरा",
    },
    {
        "department_code": "PWD",
        "sub_category": "highway_bridge",
        "keywords": [
            "highway", "bridge", "flyover", "culvert", "nh", "state highway", "cracked bridge",
            "pul", "pulya", "highway", "mukhya marg",
            "पुल", "पुलिया", "हाईवे", "फ्लाइओवर", "मुख्य मार्ग",
        ],
        "severity": 5,
        "title_en": "Highway / Bridge Structural Issue",
        "title_hi": "हाईवे / पुल में खराबी",
    },
    {
        "department_code": "POLICE",
        "sub_category": "public_safety",
        "keywords": [
            "safety", "harassment", "theft", "crime", "accident", "traffic", "danger", "encroachment",
            "chori", "police", "unsafe", "jam", "atikraman",
            "सुरक्षा", "पुलिस", "चोरी", "दुर्घटना", "अतिक्रमण", "ट्रैफिक", "खतरा",
        ],
        "severity": 5,
        "title_en": "Public Safety / Traffic Hazard",
        "title_hi": "जन सुरक्षा / यातायात समस्या",
    },
    {
        "department_code": "HEALTH",
        "sub_category": "mosquito_health",
        "keywords": [
            "mosquito", "dengue", "malaria", "hospital", "clinic", "epidemic", "fogging", "health",
            "machchar", "bimari", "aspatal",
            "मच्छर", "डेंगू", "मलेरिया", "अस्पताल", "बीमारी", "फॉगिंग", "स्वास्थ्य",
        ],
        "severity": 4,
        "title_en": "Public Health / Vector Control",
        "title_hi": "जन स्वास्थ्य / मच्छर नियंत्रण",
    },
]

URGENT_MARKERS = [
    "urgent", "emergency", "danger", "accident", "school", "hospital", "days", "week", "child", "injured",
    "turant", "khatra", "bachche", "turnt",
    "तुरंत", "खतरा", "दुर्घटना", "बच्चे", "आपातकाल", "हफ्ते", "अस्पताल", "स्कूल",
]


def _detect_lang(text: str) -> str:
    if not text:
        return "hi"
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    hinglish_hints = {"hai", "nahi", "nhi", "bahut", "paani", "pani", "sadak", "gadda", "kachra", "bijli", "naali", "ho", "raha", "mein", "aur", "se"}
    tokens = set(re.findall(r"[a-z]+", text.lower()))
    if len(tokens & hinglish_hints) >= 2:
        return "hi-Latn"
    return "en"


def _heuristic_classify(
    text: str,
    input_type: str,
    media_hint: str | None = None,
) -> ClassificationResult:
    combined = f"{text or ''} {media_hint or ''}".strip()
    low = combined.lower()
    detected_lang = _detect_lang(combined)

    best_rule = None
    best_hits = 0
    for rule in CATEGORY_RULES:
        hits = sum(1 for kw in rule["keywords"] if kw in low)
        if hits > best_hits:
            best_hits = hits
            best_rule = rule

    if best_rule is None:
        if input_type == "audio":
            best_rule = CATEGORY_RULES[0]
        else:
            best_rule = {
                "department_code": "OTHER",
                "sub_category": "general_civic",
                "severity": 3,
                "title_en": "General Civic Grievance",
                "title_hi": "सामान्य नागरिक शिकायत",
            }
        confidence = 0.55
    else:
        confidence = min(0.95, 0.68 + 0.08 * best_hits)

    severity = best_rule["severity"]
    if any(m in low for m in URGENT_MARKERS):
        severity = min(5, severity + 1)

    short_snippet = (text or f"Citizen {input_type} report uploaded").strip()
    if len(short_snippet) > 160:
        short_snippet = short_snippet[:157] + "..."

    title_en = best_rule["title_en"]
    title_hi = best_rule["title_hi"]
    summary_en = f"{title_en}: {short_snippet}"
    summary_hi = f"{title_hi}: {short_snippet}"

    return ClassificationResult(
        department_code=best_rule["department_code"],
        sub_category=best_rule["sub_category"],
        severity=severity,
        title_en=title_en,
        title_hi=title_hi,
        summary_en=summary_en,
        summary_hi=summary_hi,
        detected_lang=detected_lang,
        transcript_original=short_snippet,
        transcript_en=short_snippet,
        confidence=round(confidence, 2),
        ai_mode="heuristic_fallback",
        raw_json={
            "mode": "heuristic_fallback",
            "matched_hits": best_hits,
            "department_code": best_rule["department_code"],
            "sub_category": best_rule["sub_category"],
            "severity": severity,
        },
    )


def _try_gemini_classify(
    text: str,
    input_type: str,
    media_bytes: bytes | None,
    media_mime: str | None,
) -> ClassificationResult | None:
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        return None
    try:
        from google import genai
        from google.genai import types
    except ImportError:
        return None

    prompt = (
        "You are an AI triage engine for Uttar Pradesh's JanAwaaz public grievance portal. "
        "Analyze the citizen submission (which may be in Hindi, Bhojpuri, Awadhi, Hinglish, English, "
        "audio, image, or video). Return ONLY strict JSON with these exact keys:\n"
        '{"department_code": "NAGAR_NIGAM|JAL_NIGAM|UPPCL|PWD|POLICE|HEALTH|OTHER", '
        '"sub_category": "short_snake_case_tag", '
        '"severity": 1-5 integer, '
        '"detected_lang": "hi|en|bho|awa|hi-Latn|other", '
        '"transcript_original": "verbatim transcript or caption in original language", '
        '"transcript_en": "clear English translation", '
        '"title_en": "concise 4-7 word English title", '
        '"title_hi": "concise Hindi title", '
        '"summary_en": "1-2 sentence English summary for officials", '
        '"summary_hi": "1-2 sentence Hindi summary for citizens", '
        '"confidence": 0.0-1.0}\n'
        f"Citizen text note (may be empty): {text or '(none)'}"
    )

    contents: list = [prompt]
    if media_bytes and media_mime:
        contents.append(types.Part.from_bytes(data=media_bytes, mime_type=media_mime))

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        resp = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        data = json.loads(resp.text)
        valid_depts = {"NAGAR_NIGAM", "JAL_NIGAM", "UPPCL", "PWD", "POLICE", "HEALTH", "OTHER"}
        dept = str(data.get("department_code", "OTHER")).upper()
        if dept not in valid_depts:
            dept = "OTHER"
        severity = max(1, min(5, int(data.get("severity", 3))))
        return ClassificationResult(
            department_code=dept,
            sub_category=re.sub(r"[^a-z0-9_]", "_", str(data.get("sub_category", "general_civic")).lower())[:60],
            severity=severity,
            title_en=str(data.get("title_en", "Civic Grievance"))[:180],
            title_hi=str(data.get("title_hi", "नागरिक शिकायत"))[:180],
            summary_en=str(data.get("summary_en", text or f"Citizen {input_type} report")),
            summary_hi=str(data.get("summary_hi", text or "नागरिक शिकायत दर्ज की गई")),
            detected_lang=str(data.get("detected_lang", "hi"))[:20],
            transcript_original=str(data.get("transcript_original", text or "")),
            transcript_en=str(data.get("transcript_en", text or "")),
            confidence=round(float(data.get("confidence", 0.85)), 2),
            ai_mode="gemini_live",
            raw_json=data,
        )
    except Exception:
        return None


def classify_grievance(
    text: str,
    input_type: str,
    media_bytes: bytes | None = None,
    media_mime: str | None = None,
    media_filename: str | None = None,
) -> ClassificationResult:
    gemini_result = _try_gemini_classify(text, input_type, media_bytes, media_mime)
    if gemini_result is not None:
        return gemini_result
    return _heuristic_classify(text=text, input_type=input_type, media_hint=media_filename)


def _hashed_embedding(text: str, dim: int = EMBED_DIM) -> list[float]:
    """Deterministic L2-normalized bag-of-tokens embedding for zero-config cosine dedup."""
    vec = [0.0] * dim
    tokens = re.findall(r"[\w\u0900-\u097F]+", text.lower())
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:2], "big") % dim
        sign = 1.0 if digest[2] % 2 == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def build_embedding(sub_category: str, summary_en: str) -> list[float]:
    # Repeat canonical sub_category so cross-lingual Hindi/English reports share strong signal
    canonical_text = f"{sub_category} {sub_category} {sub_category} {summary_en}"
    settings = get_settings()
    if settings.GEMINI_API_KEY:
        try:
            from google import genai

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            resp = client.models.embed_content(
                model=settings.GEMINI_EMBED_MODEL,
                contents=canonical_text,
            )
            values = list(resp.embeddings[0].values)
            if values:
                return values
        except Exception:
            pass
    return _hashed_embedding(canonical_text)


def cosine_similarity(vec_a: list[float] | None, vec_b: list[float] | None) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    na = math.sqrt(sum(a * a for a in vec_a))
    nb = math.sqrt(sum(b * b for b in vec_b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)
