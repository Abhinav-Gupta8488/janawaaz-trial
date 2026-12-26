<p align="center">
  <img src="docs/banner.svg" alt="JanAwaaz v1.0 — AI-powered vernacular public grievance platform" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-v1.0-c99700?style=for-the-badge" alt="Version 1.0" />
  <img src="https://img.shields.io/badge/Track-AI%20for%20Bharat%20%26%20Vernacular%20Tech-0B2545?style=for-the-badge" alt="Track" />
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-133B6B?style=for-the-badge&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-0f766e?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Maps-Leaflet-138808?style=for-the-badge&logo=leaflet&logoColor=white" alt="Leaflet" />
</p>

<p align="center">
  <strong>Every citizen's voice, verified resolution.</strong><br/>
  <em>हर नागरिक की आवाज़, प्रमाण सहित समाधान।</em>
</p>

<p align="center">
  <a href="#-why-janawaaz">Why JanAwaaz</a> •
  <a href="#-key-features">Key Features</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-quick-start-local">Quick Start</a> •
  <a href="#-api-reference">API Reference</a> •
  <a href="#-roadmap">Roadmap</a>
</p>

---

> [!NOTE]
> **First Version Notice (v1.0):** This is the **first version (`v1.0`)** of JanAwaaz — a working MVP built for **Hack Uttar Pradesh 2026** (*AI for Bharat & Vernacular Tech*). Ongoing updates and enhancements are planned in upcoming releases (see [Roadmap](#-roadmap)).

---

## 🎯 Why JanAwaaz?

Traditional civic grievance portals struggle with two systemic breakdowns: **barriers to filing** and **premature ticket closures**.

| Traditional Portals | JanAwaaz (v1.0) |
| :--- | :--- |
| Long English-only forms with manual department selection | **Voice, photo, video, or text** in Hindi, Hinglish, or English — AI classifies & routes automatically |
| Duplicate tickets flood officials for the exact same issue | **Geo + semantic clustering** merges nearby similar complaints into one shared card for direct upvoting |
| Authorities can close tickets on paper without proof | Resolution requires **note + proof photo + GPS check**, sealed with a **SHA-256 evidence hash** |
| No citizen recourse after a false closure | **>50% Citizen Reopen Poll** automatically flips disputed closures back to `REOPENED` / `ESCALATED` |
| Mixed dashboards blur accountability | **Strict role separation** — citizen actions (`report` / `vote`) are locked out of authority accounts on both UI and API |

---

## ✨ Key Features

- **OTP Authentication & Strict Role Isolation**
  - Mobile + OTP sign-in backed by HMAC-SHA256 JWT tokens (`DEMO_MODE=true` accepts `123456` for effortless stage demos).
  - **Citizens** access *Report*, *Shared Panel*, and *Closure Polls*.
  - **Authorities** see a dedicated, department-scoped *Authority Console* (reporting and voting endpoints return `403 Forbidden`).
- **Multimodal, Vernacular Intake**
  - Submit grievances via **text, recorded voice (`MediaRecorder`), photo, or video** with GPS detection (plus quick Lucknow/Kanpur demo presets).
  - Live **Hindi (`हिन्दी`) / English (`EN`)** interface toggle and built-in **Text-to-Speech read-aloud** (`speechSynthesis`) for accessibility.
- **AI Triage & Cross-Lingual Duplicate Clustering**
  - Automatically routes reports across **7 Uttar Pradesh departments** (*Nagar Nigam, Jal Nigam, UPPCL, PWD, Police, Health, Other*) with severity scoring (`1–5`) and bilingual summaries.
  - Merges matching complaints by **department + Haversine geo-radius + cosine similarity** into a single cluster.
  - Runs live **Gemini multimodal AI + embeddings** when `GEMINI_API_KEY` is set, and falls back cleanly to a deterministic cross-lingual heuristic classifier with zero API keys.
- **Interactive Shared Panel & Leaflet Map**
  - Switch between **List View** and **Interactive Map View** with color-coded status/upvote pins and clickable detail popups.
  - Executive KPI summary cards (*Total Issues, Open Polls, Reopened, Verified*).
- **Tamper-Evident Proof & >50% Citizen Reopen Loop**
  - SHA-256 canonical manifest binds uploaded media bytes, GPS coordinates, actor ID, note, and timestamp.
  - If **>50% of voters** (meeting quorum) mark a resolved issue as *Unsolved*, it automatically flips to **`REOPENED`** — and **`ESCALATED`** after repeated failed closures.

---

## 🏗 Architecture

```mermaid
flowchart TD
    A["React 18 + Vite + Tailwind PWA<br/>(Bilingual HI/EN • Leaflet • TTS)"] -->|REST + JWT + Multipart| B["FastAPI Backend"]
    B --> C["Auth & RBAC<br/>(OTP + HMAC-SHA256 JWT + Role Guards)"]
    B --> D["AI Triage Service<br/>(Gemini Multimodal / Bilingual Fallback)"]
    B --> E["Clustering Engine<br/>(Haversine Radius + Cosine Similarity)"]
    B --> F["Evidence Integrity<br/>(SHA-256 Media + GPS + Timestamp)"]
    C & D & E & F --> G[("SQLite (Local Default)<br/>or Supabase PostgreSQL + pgvector")]
```

### Citizen-Verified Closure Lifecycle

```mermaid
stateDiagram-v2
    [*] --> REPORTED: Citizen submits (Voice / Photo / Video / Text)
    REPORTED --> REPORTED: Duplicate merged + Upvote added
    REPORTED --> POLL_OPEN: Authority marks Solved with Proof + GPS
    POLL_OPEN --> VERIFIED_CLOSED: Poll finalized with ≤50% unsolved
    POLL_OPEN --> REOPENED: Quorum met & >50% vote Unsolved
    REOPENED --> POLL_OPEN: Authority submits new proof
    REOPENED --> ESCALATED: 2nd+ reopen (>50% unsolved)
    ESCALATED --> POLL_OPEN: Higher-priority re-resolution
```

---

## 🔌 API Reference

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check, AI mode, and poll quorum config |
| `POST` | `/api/auth/request-otp` | Public | Generate OTP session for mobile number |
| `POST` | `/api/auth/verify-otp` | Public | Verify OTP & issue JWT + user profile |
| `GET` | `/api/auth/me` | Authenticated | Fetch current user session |
| `GET` | `/api/departments` | Public | List seeded UP departments & merge radii |
| `POST` | `/api/reports` | **Citizen only** | Submit multimodal report → classify + auto-cluster |
| `GET` | `/api/clusters` | Public / Auth | Filter & sort shared issues (`votes`, `urgency`, `recent`) |
| `GET` | `/api/clusters/{id}` | Public / Auth | Full cluster detail, merged reports & resolution history |
| `POST` | `/api/clusters/{id}/vote` | **Citizen only** | Toggle upvote on a shared issue |
| `POST` | `/api/resolutions/{id}/vote` | **Citizen only** | Cast `solved` / `unsolved` poll vote (auto-reopens >50%) |
| `POST` | `/api/resolutions/{id}/finalize` | Authenticated | Evaluate & finalize an open poll |
| `GET` | `/api/authority/clusters` | **Authority / Admin** | Department queue sorted by reopened status & priority |
| `POST` | `/api/authority/clusters/{id}/resolve` | **Authority / Admin** | Submit proof + GPS hash & open citizen verification poll |

Interactive Swagger documentation is available locally at **`http://localhost:8000/docs`**.

---

## 📁 Project Structure

```text
Janawaaz/
├── docs/
│   └── banner.svg                # Custom GitHub hero banner
├── supabase/
│   └── schema.sql                # Production PostgreSQL + pgvector schema & UP department seed
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI app, CORS, static uploads & lifespan seed
│   │   ├── config.py             # Environment configuration
│   │   ├── database.py           # SQLAlchemy 2.0 session (SQLite / Postgres)
│   │   ├── models.py             # ORM schema matching supabase/schema.sql
│   │   ├── schemas.py            # Pydantic v2 contracts
│   │   ├── security.py           # OTP hashing, JWT, require_authority & require_citizen
│   │   ├── evidence.py           # Haversine distance & SHA-256 evidence manifest
│   │   ├── ai_service.py         # Gemini multimodal + bilingual heuristic fallback
│   │   ├── clustering.py         # Geo-radius + cosine similarity duplicate detection
│   │   ├── seed.py               # UP departments, demo users & sample Lucknow/Kanpur clusters
│   │   └── routers/              # auth, reports, clusters, authority
│   ├── test_e2e.py               # Full end-to-end verification suite
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx               # Role-aware shell (pure Authority Console vs Citizen PWA)
    │   ├── api.js                # Fetch client with JWT & multipart uploads
    │   ├── i18n.js               # Full Hindi & English translations + TTS helper
    │   ├── civicTheme.js         # Formal status & department color palettes
    │   ├── index.css             # Tricolor ribbon, gold accents & lattice theme
    │   └── components/
    │       ├── AuthScreen.jsx          # Split-hero login page with feature cards & demo accounts
    │       ├── CivicSeal.jsx           # Custom 12-spoke civic emblem SVG
    │       ├── ReportForm.jsx          # Multimodal intake (Text, Voice, Photo, Video + GPS)
    │       ├── IssuesPanel.jsx         # KPI strip, filters, voting panel & List/Map toggle
    │       ├── IssuesMap.jsx           # Interactive Leaflet map with status-coded pins
    │       ├── ClosurePolls.jsx        # >50% verification poll UI with threshold bar
    │       ├── ClusterDetailModal.jsx  # Merged reports, media & SHA-256 proof history
    │       └── AuthorityDashboard.jsx  # Department queue & proof-backed resolution form
    ├── public/manifest.webmanifest
    ├── package.json
    └── .env.example
```

---

## 🚀 Quick Start (Local)

### 1. Backend (`http://localhost:8000`)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

> **Optional live AI:** Uncomment `google-genai` in `backend/requirements.txt`, install it, and set `GEMINI_API_KEY` in `backend/.env` to switch from `heuristic_fallback` to `gemini_live`.

### 2. Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

### 3. Run End-to-End Verification
```powershell
cd backend
.\venv\Scripts\python test_e2e.py
```
Covers UP department seeding, `403` authority role enforcement, cross-lingual Hindi + English clustering, SHA-256 proof hashing, `REOPENED` at `66.7%` unsolved, and `ESCALATED` on repeat failure.

### Demo Accounts (`DEMO_MODE=true`, OTP: `123456`)

| Role | Mobile Number | Access |
| :--- | :--- | :--- |
| **Citizen** | `9876543210` | Report, upvote shared issues, vote in closure polls |
| **Authority** (*Nagar Nigam*) | `9000000001` | Dedicated department queue & mark solved with proof |
| **Authority** (*Jal Nigam*) | `9000000002` | Dedicated water/sewage queue & mark solved with proof |

*(You can also sign in with any new 10-digit number as a Citizen to test multi-user clustering and >50% reopening live.)*

---

## 🌐 Live Deployment (Render + Vercel)

This repository includes ready-to-use deployment configs: [`render.yaml`](render.yaml) (FastAPI backend) and [`frontend/vercel.json`](frontend/vercel.json) (React/Vite frontend).

### 1. Deploy Backend on Render (Free)
1. Go to [render.com](https://render.com) → **New +** → **Blueprint** → select `Abhinav-Gupta8488/Janawaaz`.
2. Render automatically reads `render.yaml`, configures `janawaaz-api` on Python `3.12.7`, generates `JWT_SECRET`, and enables `*.vercel.app` CORS.
3. Click **Apply** and wait for `/api/health` to turn green. Copy your live backend URL (e.g. `https://janawaaz-api.onrender.com`).

*(Optional: paste `GEMINI_API_KEY` or a Supabase Postgres `DATABASE_URL` in Render → Environment anytime. Free SQLite storage resets to seeded demo data on redeploy.)*

### 2. Deploy Frontend on Vercel (Free)
1. Go to [vercel.com](https://vercel.com) → **Add New…** → **Project** → import `Abhinav-Gupta8488/Janawaaz`.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://your-render-url.onrender.com` *(no trailing slash)*
4. Click **Deploy** — Vercel serves the mobile-first PWA over HTTPS (required for mic & GPS permissions).

---

## ☁️ Supabase Production Switchover

1. Create a Supabase project and execute [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor (enables `pgvector` and seeds UP departments).
2. Uncomment `psycopg[binary]` in `backend/requirements.txt` and update `DATABASE_URL` in `backend/.env`.
3. Set `DEMO_MODE=false` once your SMS OTP provider is integrated.

---

## 🗺 Roadmap

Planned updates beyond **v1.0**:
- [ ] **Live Vernacular AI:** Sarvam AI / Bhashini STT & TTS pipeline for Hindi, Bhojpuri, and Awadhi voice notes
- [ ] **Video Keyframe Extraction:** Automatic OpenCV/`ffmpeg` frame + audio extraction for faster multimodal triage
- [ ] **AI Before/After Comparison:** Automated visual diff check on citizen vs. authority resolution photos
- [ ] **Cloud Deployment:** Supabase PostgreSQL + `pgvector`, Render/Railway backend, Vercel HTTPS PWA
- [ ] **SMS OTP Gateway:** Production OTP delivery + rate limiting + geo-fenced voter eligibility
- [ ] **Analytics & Escalation Alerts:** Ward-level heatmaps and automated escalation notifications

---

## 👥 Team

Built for **Hack Uttar Pradesh 2026** by a 2-person team:
- **Backend, AI & Database:** FastAPI, clustering engine, RBAC, SHA-256 evidence integrity, Supabase schema
- **Frontend, UX & Visual Design:** React PWA, bilingual HI/EN experience, split-hero login, Leaflet map & formal civic UI

---

<p align="center">
  <sub>JanAwaaz (v1.0) • Built for <strong>Hack Uttar Pradesh 2026</strong> — AI for Bharat &amp; Vernacular Tech</sub>
</p>
