-- ============================================================================
-- Pakistan Education Academy (PEA) — Leave Management System
-- PostgreSQL schema
-- ============================================================================
-- Run with: psql "$DATABASE_URL" -f schema.sql

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- USERS  (Teacher / HR / Principal / Administrator)
-- ----------------------------------------------------------------------------
CREATE TYPE user_role AS ENUM ('teacher', 'hr', 'principal', 'administrator');

CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id         VARCHAR(20) UNIQUE NOT NULL,
    full_name           VARCHAR(150) NOT NULL,
    official_email      VARCHAR(150) UNIQUE NOT NULL,
    password_hash       TEXT NOT NULL,              -- bcrypt hash, never plaintext
    role                user_role NOT NULL DEFAULT 'teacher',
    department          VARCHAR(50) NOT NULL,        -- Kindergarten, Primary, Middle School, ...
    is_probation         BOOLEAN NOT NULL DEFAULT FALSE,
    date_joined         DATE NOT NULL DEFAULT CURRENT_DATE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- LEAVE REQUESTS
-- ----------------------------------------------------------------------------
CREATE TYPE leave_category AS ENUM (
    'Casual Leave', 'Sick Leave', 'Emergency Leave', 'Annual Leave',
    'Maternity Leave', 'Paternity Leave', 'Hajj Leave', 'Umrah Leave',
    'Bereavement Leave', 'Unpaid Leave', 'Official Duty Leave',
    'Short Leave', 'Other'
);

CREATE TYPE leave_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE pay_status   AS ENUM ('paid', 'unpaid');

CREATE TABLE leave_requests (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    staff_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- snapshot fields (kept even if user record later changes)
    staff_name          VARCHAR(150) NOT NULL,
    employee_id         VARCHAR(20)  NOT NULL,
    official_email      VARCHAR(150) NOT NULL,
    department           VARCHAR(50)  NOT NULL,

    leave_category       leave_category NOT NULL,
    date_of_request      DATE NOT NULL DEFAULT CURRENT_DATE,
    leave_start_date     DATE NOT NULL,
    rejoin_date          DATE NOT NULL,             -- "date of joining back"
    number_of_days       NUMERIC(4,1) NOT NULL,      -- auto-calculated, supports half-day short leave
    pay_status           pay_status NOT NULL DEFAULT 'paid',
    reason               TEXT NOT NULL,

    -- system-evaluated flags (see utils/leaveRules.js)
    flagged_rules        JSONB NOT NULL DEFAULT '[]', -- warnings raised at submission time
    requires_certificate BOOLEAN NOT NULL DEFAULT FALSE,
    certificate_provided BOOLEAN NOT NULL DEFAULT FALSE,

    status                leave_status NOT NULL DEFAULT 'pending',
    hr_comments           TEXT,
    principal_comments    TEXT,
    decided_by            UUID REFERENCES users(id),
    decided_at            TIMESTAMPTZ,

    pdf_path              TEXT,        -- generated PDF copy of the application
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_leave_requests_staff   ON leave_requests(staff_id);
CREATE INDEX idx_leave_requests_status  ON leave_requests(status);
CREATE INDEX idx_leave_requests_category ON leave_requests(leave_category);
CREATE INDEX idx_leave_requests_start_date ON leave_requests(leave_start_date);

-- ----------------------------------------------------------------------------
-- ATTACHMENTS  (medical certificates / supporting documents)
-- ----------------------------------------------------------------------------
CREATE TABLE leave_attachments (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    leave_request_id    UUID NOT NULL REFERENCES leave_requests(id) ON DELETE CASCADE,
    original_filename   VARCHAR(255) NOT NULL,
    stored_filename       VARCHAR(255) NOT NULL,   -- on-disk / object-storage key
    mime_type            VARCHAR(100) NOT NULL,
    size_bytes            INTEGER NOT NULL,
    uploaded_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- AUDIT LOG  (every state change, for KHDA / internal audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE audit_logs (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_id             UUID REFERENCES users(id),
    actor_role           user_role,
    action               VARCHAR(100) NOT NULL,     -- e.g. LEAVE_REQUEST_CREATED, LEAVE_APPROVED
    entity_type          VARCHAR(50)  NOT NULL,     -- e.g. leave_requests
    entity_id            UUID,
    metadata              JSONB,
    ip_address            VARCHAR(64),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- ----------------------------------------------------------------------------
-- Helper trigger: keep updated_at current
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_leave_requests_updated_at
  BEFORE UPDATE ON leave_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
