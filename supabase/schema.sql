-- =====================================================================
-- JanAwaaz — Production Schema for Supabase (PostgreSQL + pgvector)
-- Track: AI for Bharat & Vernacular Tech (Hack Uttar Pradesh 2026)
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. Pre-seeded UP Government Departments
CREATE TABLE IF NOT EXISTS departments (
    id               SERIAL PRIMARY KEY,
    code             TEXT UNIQUE NOT NULL,
    name_en          TEXT NOT NULL,
    name_hi          TEXT NOT NULL,
    default_radius_m INT NOT NULL DEFAULT 200
);

INSERT INTO departments (code, name_en, name_hi, default_radius_m) VALUES
    ('NAGAR_NIGAM', 'Municipal Corporation (Roads & Sanitation)', 'नगर निगम (सड़क और स्वच्छता)', 150),
    ('JAL_NIGAM',   'Jal Nigam (Water Supply & Sewage)',          'जल निगम (पेयजल और सीवरेज)',     200),
    ('UPPCL',       'UPPCL (Electricity & Streetlights)',         'यूपीपीसीएल (बिजली और स्ट्रीटलाइट)', 500),
    ('PWD',         'Public Works Department (Highways & Bridges)','लोक निर्माण विभाग (मुख्य मार्ग)', 250),
    ('POLICE',      'Police & Public Safety',                     'पुलिस एवं जन सुरक्षा',          300),
    ('HEALTH',      'Public Health & Drainage Control',           'जन स्वास्थ्य एवं नाला नियंत्रण', 200),
    ('OTHER',       'General District Grievance Cell',            'जिला शिकायत प्रकोष्ठ (अन्य)',    200)
ON CONFLICT (code) DO NOTHING;

-- 2. Users (Citizens & Authority Officials)
CREATE TABLE IF NOT EXISTS users (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone          TEXT UNIQUE NOT NULL,
    name           TEXT,
    role           TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'authority', 'admin')),
    department_id  INT REFERENCES departments(id),
    preferred_lang TEXT NOT NULL DEFAULT 'hi',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. OTP Sessions
CREATE TABLE IF NOT EXISTS otp_sessions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone      TEXT NOT NULL,
    otp_hash   TEXT NOT NULL,
    attempts   INT NOT NULL DEFAULT 0,
    verified   BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_sessions (phone, created_at DESC);

-- 4. Canonical Issue Clusters (Shared Voting Panel)
CREATE TABLE IF NOT EXISTS issue_clusters (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title_en       TEXT NOT NULL,
    title_hi       TEXT NOT NULL,
    summary_en     TEXT NOT NULL,
    summary_hi     TEXT NOT NULL,
    department_id  INT NOT NULL REFERENCES departments(id),
    sub_category   TEXT NOT NULL,
    severity       INT NOT NULL CHECK (severity BETWEEN 1 AND 5),
    status         TEXT NOT NULL DEFAULT 'REPORTED' CHECK (
                       status IN (
                           'REPORTED',
                           'ASSIGNED',
                           'RESOLUTION_PROPOSED',
                           'POLL_OPEN',
                           'VERIFIED_CLOSED',
                           'REOPENED',
                           'ESCALATED'
                       )
                   ),
    lat            DOUBLE PRECISION NOT NULL,
    lng            DOUBLE PRECISION NOT NULL,
    location_label TEXT,
    embedding      vector(768),
    report_count   INT NOT NULL DEFAULT 1,
    upvote_count   INT NOT NULL DEFAULT 1,
    reopen_count   INT NOT NULL DEFAULT 0,
    assigned_to    UUID REFERENCES users(id),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_clusters_status_dept ON issue_clusters (status, department_id);
CREATE INDEX IF NOT EXISTS idx_clusters_lat_lng ON issue_clusters (lat, lng);

-- 5. Individual Citizen Reports (merged into clusters when duplicate)
CREATE TABLE IF NOT EXISTS reports (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id          UUID NOT NULL REFERENCES issue_clusters(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES users(id),
    input_type          TEXT NOT NULL CHECK (input_type IN ('text', 'audio', 'image', 'video', 'mixed')),
    detected_lang       TEXT,
    raw_text            TEXT,
    transcript_original TEXT,
    transcript_en       TEXT,
    media_url           TEXT,
    media_sha256        TEXT,
    lat                 DOUBLE PRECISION NOT NULL,
    lng                 DOUBLE PRECISION NOT NULL,
    ai_confidence       REAL,
    ai_raw_json         JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reports_cluster ON reports (cluster_id);

-- 6. Direct Community Upvotes on Shared Panel
CREATE TABLE IF NOT EXISTS cluster_votes (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id UUID NOT NULL REFERENCES issue_clusters(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (cluster_id, user_id)
);

-- 7. Authority Resolution Attempts (Retains Full History Across Reopens)
CREATE TABLE IF NOT EXISTS resolutions (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id           UUID NOT NULL REFERENCES issue_clusters(id) ON DELETE CASCADE,
    resolved_by          UUID NOT NULL REFERENCES users(id),
    note                 TEXT,
    proof_media_url      TEXT,
    proof_sha256         TEXT NOT NULL,
    proof_lat            DOUBLE PRECISION NOT NULL,
    proof_lng            DOUBLE PRECISION NOT NULL,
    gps_distance_m       REAL,
    ai_verification_note TEXT,
    poll_opens_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    poll_closes_at       TIMESTAMPTZ NOT NULL,
    poll_outcome         TEXT NOT NULL DEFAULT 'OPEN' CHECK (
                             poll_outcome IN ('OPEN', 'CLOSED_VERIFIED', 'REOPENED', 'EXPIRED_AUTO_CLOSED')
                         ),
    solved_votes         INT NOT NULL DEFAULT 0,
    unsolved_votes       INT NOT NULL DEFAULT 0,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_resolutions_cluster ON resolutions (cluster_id);

-- 8. Citizen Closure Verification Poll Votes (>50% Unsolved Reopens Issue)
CREATE TABLE IF NOT EXISTS resolution_votes (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resolution_id UUID NOT NULL REFERENCES resolutions(id) ON DELETE CASCADE,
    user_id       UUID NOT NULL REFERENCES users(id),
    vote          TEXT NOT NULL CHECK (vote IN ('solved', 'unsolved')),
    reason_text   TEXT,
    voter_lat     DOUBLE PRECISION,
    voter_lng     DOUBLE PRECISION,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (resolution_id, user_id)
);
