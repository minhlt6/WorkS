import type { PGlite } from '@electric-sql/pglite';

const ENUM_VALUE_UPGRADES: readonly string[] = [
  `ALTER TYPE job_status ADD VALUE IF NOT EXISTS 'PENDING_KYC'`,
  `ALTER TYPE application_stage ADD VALUE IF NOT EXISTS 'WITHDRAWN'`,
];

const EMBEDDED_SCHEMA_SQL = `
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('SEAFARER', 'EMPLOYER', 'ADMIN'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE account_status AS ENUM ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DELETED'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE verification_status AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE company_type AS ENUM ('SHIPOWNER', 'MANNING_AGENCY'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE route_scope AS ENUM ('DOMESTIC_VRSB', 'INTERNATIONAL', 'BOTH'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE currency_code AS ENUM ('VND', 'USD'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE job_status AS ENUM ('DRAFT', 'PENDING_KYC', 'ACTIVE', 'PAUSED', 'CLOSED'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE application_stage AS ENUM ('APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'SIGNED_ON', 'REJECTED', 'WITHDRAWN'); EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(120) NOT NULL,
  email varchar(180) NOT NULL UNIQUE,
  phone varchar(24) UNIQUE,
  password_hash text NOT NULL,
  role user_role NOT NULL,
  status account_status NOT NULL DEFAULT 'ACTIVE',
  email_verified boolean NOT NULL DEFAULT false,
  phone_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  device_name varchar(120),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS refresh_tokens_user_idx ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS refresh_tokens_expires_idx ON refresh_tokens (expires_at);

CREATE TABLE IF NOT EXISTS otp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(180),
  target_phone varchar(30),
  code_hash text NOT NULL,
  purpose varchar(40) NOT NULL,
  channel varchar(30) NOT NULL DEFAULT 'EMAIL',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE otp_codes ALTER COLUMN email DROP NOT NULL;
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS target_phone varchar(30);
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 5;
CREATE INDEX IF NOT EXISTS otp_codes_email_purpose_idx ON otp_codes (email, purpose);
CREATE INDEX IF NOT EXISTS otp_codes_phone_purpose_idx ON otp_codes (target_phone, purpose);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_reset_tokens_user_idx ON password_reset_tokens (user_id);

CREATE TABLE IF NOT EXISTS master_ranks (
  code varchar(40) PRIMARY KEY,
  department varchar(20) NOT NULL,
  name_vi varchar(120) NOT NULL,
  name_en varchar(120) NOT NULL,
  short_code varchar(16) NOT NULL,
  is_officer boolean NOT NULL DEFAULT false,
  seniority_order integer NOT NULL DEFAULT 100,
  applicable_route route_scope NOT NULL DEFAULT 'BOTH',
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS master_vessel_types (
  code varchar(40) PRIMARY KEY,
  name_vi varchar(140) NOT NULL,
  name_en varchar(140) NOT NULL,
  requires_tanker_endorsement boolean NOT NULL DEFAULT false,
  typical_route route_scope NOT NULL DEFAULT 'BOTH',
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS master_certificate_types (
  code varchar(50) PRIMARY KEY,
  category varchar(40) NOT NULL,
  name_vi varchar(180) NOT NULL,
  name_en varchar(180) NOT NULL,
  stcw_ref varchar(80),
  applicable_route route_scope NOT NULL DEFAULT 'BOTH',
  has_expiry boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS master_ports (
  code varchar(30) PRIMARY KEY,
  name_vi varchar(140) NOT NULL,
  name_en varchar(140) NOT NULL,
  country_code varchar(4) NOT NULL,
  is_domestic_vn boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true
);
ALTER TABLE master_ports ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS seafarer_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  date_of_birth date,
  home_city_vi varchar(120) DEFAULT 'Hải Phòng',
  nearest_port_code varchar(30) DEFAULT 'VN_HPH',
  seaman_book_number varchar(60),
  passport_number varchar(60),
  current_rank_code varchar(40) NOT NULL DEFAULT 'ABLE_SEAMAN',
  certificate_grade_vi varchar(200),
  english_level_vi varchar(160),
  is_available boolean NOT NULL DEFAULT true,
  sea_status varchar(24) NOT NULL DEFAULT 'READY_TO_JOIN',
  estimated_sign_off_date date,
  ready_to_join_date date,
  total_sea_months integer NOT NULL DEFAULT 0,
  preferred_route route_scope NOT NULL DEFAULT 'BOTH',
  preferred_vessel_types jsonb DEFAULT '["BULK_CARRIER"]'::jsonb,
  preferred_countries jsonb DEFAULT '["VN","SG","JP","KR"]'::jsonb,
  expected_salary_min integer,
  expected_currency currency_code NOT NULL DEFAULT 'VND',
  bio text,
  default_cover_note text,
  applied_template_id varchar(80),
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE seafarer_profiles ADD COLUMN IF NOT EXISTS preferred_countries jsonb DEFAULT '["VN","SG","JP","KR"]'::jsonb;
ALTER TABLE seafarer_profiles ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE seafarer_profiles ADD COLUMN IF NOT EXISTS sea_status varchar(24) NOT NULL DEFAULT 'READY_TO_JOIN';
ALTER TABLE seafarer_profiles ADD COLUMN IF NOT EXISTS estimated_sign_off_date date;

CREATE TABLE IF NOT EXISTS seafarer_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
  cert_type_code varchar(50) NOT NULL,
  cert_number varchar(100) NOT NULL,
  issuing_authority varchar(160),
  issue_date date,
  expiry_date date,
  private_file_key varchar(512),
  file_size_bytes integer,
  verify_status verification_status NOT NULL DEFAULT 'PENDING',
  verified_by_admin_id uuid REFERENCES users(id),
  rejection_reason text,
  ocr_extracted_json jsonb,
  last_expiry_alert_days integer,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE seafarer_certificates ADD COLUMN IF NOT EXISTS rejection_reason text;
ALTER TABLE seafarer_certificates ADD COLUMN IF NOT EXISTS ocr_extracted_json jsonb;
ALTER TABLE seafarer_certificates ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE seafarer_certificates ADD COLUMN IF NOT EXISTS file_size_bytes integer;
CREATE INDEX IF NOT EXISTS seafarer_certs_seafarer_idx ON seafarer_certificates (seafarer_id);
CREATE INDEX IF NOT EXISTS seafarer_certs_expiry_idx ON seafarer_certificates (expiry_date);

CREATE TABLE IF NOT EXISTS seafarer_cvs (
  id varchar(100) PRIMARY KEY,
  seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
  cv_title varchar(200) NOT NULL,
  is_default_for_apply boolean NOT NULL DEFAULT false,
  layout_style varchar(60) NOT NULL DEFAULT 'topcv-modern-split',
  theme_color varchar(40) NOT NULL DEFAULT 'TOPCV_GREEN',
  cv_data_json jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE seafarer_cvs ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS seafarer_cvs_seafarer_idx ON seafarer_cvs (seafarer_id);

CREATE TABLE IF NOT EXISTS seafarer_talents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  full_name varchar(120) NOT NULL,
  rank_code varchar(40) NOT NULL,
  department varchar(20) NOT NULL DEFAULT 'DECK',
  certificate_grade_vi varchar(200) NOT NULL DEFAULT 'GCNKNCM Chuẩn STCW',
  total_sea_months integer NOT NULL DEFAULT 0,
  preferred_vessel_types jsonb NOT NULL DEFAULT '["BULK_CARRIER"]'::jsonb,
  preferred_route route_scope NOT NULL DEFAULT 'BOTH',
  is_available boolean NOT NULL DEFAULT true,
  ready_to_join_date varchar(30) NOT NULL DEFAULT '2027-01-01',
  expected_salary_min integer NOT NULL DEFAULT 0,
  expected_currency currency_code NOT NULL DEFAULT 'VND',
  verified_cert_codes jsonb NOT NULL DEFAULT '[]'::jsonb,
  home_city_vi varchar(120) NOT NULL DEFAULT 'Hải Phòng',
  english_level_vi varchar(160) NOT NULL DEFAULT 'Giao tiếp Hàng hải cơ bản',
  preferred_countries jsonb NOT NULL DEFAULT '["VN","SG","JP","KR"]'::jsonb,
  default_cv_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE seafarer_talents ADD COLUMN IF NOT EXISTS default_cv_id varchar(100);
CREATE INDEX IF NOT EXISTS seafarer_talents_available_idx ON seafarer_talents (is_available, rank_code);

CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(200) NOT NULL,
  short_code varchar(16) NOT NULL DEFAULT 'CRW',
  company_type company_type NOT NULL DEFAULT 'SHIPOWNER',
  tax_code varchar(40),
  location_vi varchar(200) NOT NULL DEFAULT 'Hải Phòng / TP.HCM',
  rating double precision NOT NULL DEFAULT 4.7,
  review_count integer NOT NULL DEFAULT 0,
  license_private_file_key varchar(512),
  logo_public_url varchar(512),
  contact_email varchar(180),
  contact_phone varchar(30),
  contact_phone_masked varchar(40),
  contact_zalo varchar(40),
  address text,
  description text,
  website_url varchar(255),
  founded_year integer,
  verify_status verification_status NOT NULL DEFAULT 'PENDING',
  verified_by_admin_id uuid REFERENCES users(id),
  kyc_rejection_reason text,
  kyc_submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE companies ADD COLUMN IF NOT EXISTS short_code varchar(16) NOT NULL DEFAULT 'CRW';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS location_vi varchar(200) NOT NULL DEFAULT 'Hải Phòng / TP.HCM';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS rating double precision NOT NULL DEFAULT 4.7;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS review_count integer NOT NULL DEFAULT 0;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS contact_phone_masked varchar(40);
ALTER TABLE companies ADD COLUMN IF NOT EXISTS contact_zalo varchar(40);
ALTER TABLE companies ADD COLUMN IF NOT EXISTS kyc_rejection_reason text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS kyc_submitted_at timestamptz;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS website_url varchar(255);
ALTER TABLE companies ADD COLUMN IF NOT EXISTS founded_year integer;

CREATE TABLE IF NOT EXISTS company_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_role varchar(30) NOT NULL DEFAULT 'OWNER',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS company_members_user_idx ON company_members (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS company_members_company_user_uidx ON company_members (company_id, user_id);

CREATE TABLE IF NOT EXISTS quota_ledgers (
  company_id uuid PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  plan_code varchar(40) NOT NULL DEFAULT 'FREE_COMMUNITY_V1',
  active_job_post_quota integer NOT NULL DEFAULT 50,
  cv_unlock_credits integer NOT NULL DEFAULT 100,
  urgent_post_credits integer NOT NULL DEFAULT 10,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vessels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name varchar(140) NOT NULL,
  vessel_type_code varchar(40) NOT NULL,
  route_scope route_scope NOT NULL DEFAULT 'BOTH',
  imo_or_vr_number varchar(40),
  flag_state varchar(60) DEFAULT 'Việt Nam',
  dwt integer,
  grt integer,
  engine_kw integer,
  main_engine_make varchar(80),
  build_year integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  vessel_id uuid REFERENCES vessels(id) ON DELETE SET NULL,
  title varchar(200) NOT NULL,
  hide_vessel_name boolean NOT NULL DEFAULT false,
  rank_code varchar(40) NOT NULL,
  department varchar(20) NOT NULL DEFAULT 'DECK',
  vessel_type_code varchar(40) NOT NULL,
  route_scope route_scope NOT NULL DEFAULT 'BOTH',
  route_label_vi varchar(240) NOT NULL DEFAULT 'Tuyến Nội địa / Châu Á',
  salary_min integer NOT NULL,
  salary_max integer,
  currency currency_code NOT NULL DEFAULT 'VND',
  wage_unit varchar(20) NOT NULL DEFAULT 'PER_MONTH',
  victualling_allowance_text varchar(120) NOT NULL DEFAULT '10 USD/ngày (hoặc 130.000đ/ngày)',
  victualling_mode varchar(30) NOT NULL DEFAULT 'ONBOARD_CATERING',
  rejoining_bonus_text varchar(160),
  joining_port_code varchar(30),
  work_country_code varchar(8) NOT NULL DEFAULT 'VN',
  work_region_code varchar(30) NOT NULL DEFAULT 'VIETNAM',
  crew_nationality_mode varchar(30) NOT NULL DEFAULT 'VIETNAM_CREW',
  estimated_sign_on_date date,
  contract_months integer NOT NULL DEFAULT 6,
  contract_tolerance_text varchar(100) NOT NULL DEFAULT '6 tháng (±1)',
  vacancies_count integer NOT NULL DEFAULT 1,
  min_dwt integer,
  min_engine_kw integer,
  min_rank_experience_months integer NOT NULL DEFAULT 6,
  min_vessel_type_experience_months integer NOT NULL DEFAULT 0,
  max_age integer,
  min_marlins_score integer,
  visa_requirement varchar(40) NOT NULL DEFAULT 'NONE',
  cargo_gear_or_engine_req_vi varchar(240),
  onboard_internet varchar(30) NOT NULL DEFAULT 'LIMITED_QUOTA',
  accepts_new_or_cadet boolean NOT NULL DEFAULT false,
  accepts_cadet boolean NOT NULL DEFAULT false,
  accepts_first_in_rank boolean NOT NULL DEFAULT false,
  english_requirement_vi varchar(240) NOT NULL DEFAULT 'Giao tiếp hàng hải cơ bản',
  is_urgent boolean NOT NULL DEFAULT false,
  highlights_vi jsonb NOT NULL DEFAULT '[]'::jsonb,
  description text,
  welfare_vi jsonb NOT NULL DEFAULT '[]'::jsonb,
  applied_count integer NOT NULL DEFAULT 0,
  view_count integer NOT NULL DEFAULT 0,
  status job_status NOT NULL DEFAULT 'ACTIVE',
  last_hiring_confirmed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS department varchar(20) NOT NULL DEFAULT 'DECK';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS route_label_vi varchar(240) NOT NULL DEFAULT 'Tuyến Nội địa / Châu Á';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS wage_unit varchar(20) NOT NULL DEFAULT 'PER_MONTH';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS victualling_allowance_text varchar(120) NOT NULL DEFAULT '10 USD/ngày (hoặc 130.000đ/ngày)';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS victualling_mode varchar(30) NOT NULL DEFAULT 'ONBOARD_CATERING';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS rejoining_bonus_text varchar(160);
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS work_country_code varchar(8) NOT NULL DEFAULT 'VN';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS work_region_code varchar(30) NOT NULL DEFAULT 'VIETNAM';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS crew_nationality_mode varchar(30) NOT NULL DEFAULT 'VIETNAM_CREW';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS contract_tolerance_text varchar(100) NOT NULL DEFAULT '6 tháng (±1)';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS vacancies_count integer NOT NULL DEFAULT 1;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS min_vessel_type_experience_months integer NOT NULL DEFAULT 0;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS max_age integer;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS min_marlins_score integer;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS visa_requirement varchar(40) NOT NULL DEFAULT 'NONE';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS cargo_gear_or_engine_req_vi varchar(240);
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS onboard_internet varchar(30) NOT NULL DEFAULT 'LIMITED_QUOTA';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS accepts_new_or_cadet boolean NOT NULL DEFAULT false;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS accepts_cadet boolean NOT NULL DEFAULT false;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS accepts_first_in_rank boolean NOT NULL DEFAULT false;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS english_requirement_vi varchar(240) NOT NULL DEFAULT 'Giao tiếp hàng hải cơ bản';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS highlights_vi jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS welfare_vi jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS applied_count integer NOT NULL DEFAULT 0;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS last_hiring_confirmed_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS job_posts_rank_status_idx ON job_posts (rank_code, status);
CREATE INDEX IF NOT EXISTS job_posts_vessel_type_idx ON job_posts (vessel_type_code);
CREATE INDEX IF NOT EXISTS job_posts_status_urgent_created_idx ON job_posts (status, is_urgent, created_at);

CREATE TABLE IF NOT EXISTS job_required_certs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
  cert_type_code varchar(50) NOT NULL,
  is_mandatory boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS seafarer_saved_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seafarer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS seafarer_saved_jobs_seafarer_job_uidx ON seafarer_saved_jobs (seafarer_id, job_id);

CREATE TABLE IF NOT EXISTS applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
  seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
  candidate_name varchar(120) NOT NULL DEFAULT '',
  candidate_email varchar(180) NOT NULL DEFAULT '',
  candidate_phone varchar(30) NOT NULL DEFAULT '',
  current_rank_code varchar(40) NOT NULL DEFAULT 'ABLE_SEAMAN',
  total_sea_months integer NOT NULL DEFAULT 0,
  ready_to_join_date varchar(30),
  match_score integer NOT NULL DEFAULT 0,
  match_breakdown jsonb,
  match_result jsonb,
  stage application_stage NOT NULL DEFAULT 'APPLIED',
  source varchar(30) NOT NULL DEFAULT 'DIRECT_APPLY',
  verified_cert_codes_at_apply jsonb NOT NULL DEFAULT '[]'::jsonb,
  self_declared_cert_codes_at_apply jsonb NOT NULL DEFAULT '[]'::jsonb,
  share_private_docs boolean NOT NULL DEFAULT true,
  home_city_vi varchar(120),
  seaman_book_number varchar(60),
  certificate_grade_vi varchar(200),
  english_level_vi varchar(160),
  bio text,
  template_id_used varchar(80),
  attached_cv_id varchar(100),
  attached_cv_title varchar(200),
  cover_note text,
  attached_cv_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS candidate_name varchar(120) NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS candidate_email varchar(180) NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS candidate_phone varchar(30) NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS current_rank_code varchar(40) NOT NULL DEFAULT 'ABLE_SEAMAN';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS total_sea_months integer NOT NULL DEFAULT 0;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS ready_to_join_date varchar(30);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS match_result jsonb;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS source varchar(30) NOT NULL DEFAULT 'DIRECT_APPLY';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS verified_cert_codes_at_apply jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS self_declared_cert_codes_at_apply jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS share_private_docs boolean NOT NULL DEFAULT true;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS home_city_vi varchar(120);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS seaman_book_number varchar(60);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS certificate_grade_vi varchar(200);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS english_level_vi varchar(160);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS template_id_used varchar(80);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS attached_cv_id varchar(100);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS attached_cv_title varchar(200);
DROP INDEX IF EXISTS applications_job_seafarer_idx;
DELETE FROM applications a
USING applications b
WHERE a.job_id = b.job_id
  AND a.seafarer_id = b.seafarer_id
  AND (a.created_at < b.created_at OR (a.created_at = b.created_at AND a.id < b.id));
CREATE INDEX IF NOT EXISTS applications_job_idx ON applications (job_id);
CREATE INDEX IF NOT EXISTS applications_seafarer_idx ON applications (seafarer_id);
CREATE UNIQUE INDEX IF NOT EXISTS applications_job_seafarer_uidx ON applications (job_id, seafarer_id);

CREATE TABLE IF NOT EXISTS sea_service_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
  vessel_name varchar(140) NOT NULL,
  vessel_type_code varchar(40) NOT NULL,
  imo_or_vr_number varchar(40),
  flag_state varchar(60),
  dwt integer,
  grt integer,
  engine_kw integer,
  main_engine_make varchar(80),
  rank_code varchar(40) NOT NULL,
  company_name varchar(160),
  sign_on_date date NOT NULL,
  sign_off_date date,
  months_served integer NOT NULL DEFAULT 0,
  endorsement_status varchar(24) NOT NULL DEFAULT 'UNVERIFIED',
  endorsed_by_company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  endorsed_at timestamptz,
  application_id uuid REFERENCES applications(id) ON DELETE SET NULL,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE sea_service_logs ADD COLUMN IF NOT EXISTS endorsement_status varchar(24) NOT NULL DEFAULT 'UNVERIFIED';
ALTER TABLE sea_service_logs ADD COLUMN IF NOT EXISTS endorsed_by_company_id uuid REFERENCES companies(id) ON DELETE SET NULL;
ALTER TABLE sea_service_logs ADD COLUMN IF NOT EXISTS endorsed_at timestamptz;
ALTER TABLE sea_service_logs ADD COLUMN IF NOT EXISTS application_id uuid REFERENCES applications(id) ON DELETE SET NULL;
ALTER TABLE sea_service_logs ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE sea_service_logs ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS sea_service_seafarer_idx ON sea_service_logs (seafarer_id);

CREATE TABLE IF NOT EXISTS job_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  talent_id uuid NOT NULL REFERENCES seafarer_talents(id) ON DELETE CASCADE,
  seafarer_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invited_by_user_id uuid NOT NULL REFERENCES users(id),
  message text,
  status varchar(24) NOT NULL DEFAULT 'PENDING',
  application_id uuid REFERENCES applications(id) ON DELETE SET NULL,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS job_invitations_job_seafarer_uidx ON job_invitations (job_id, seafarer_user_id);
CREATE INDEX IF NOT EXISTS job_invitations_seafarer_status_idx ON job_invitations (seafarer_user_id, status);

CREATE TABLE IF NOT EXISTS cv_unlocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  seafarer_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  unlocked_by_user_id uuid NOT NULL REFERENCES users(id),
  credits_spent integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS cv_unlocks_company_seafarer_uidx ON cv_unlocks (company_id, seafarer_user_id);

CREATE TABLE IF NOT EXISTS document_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seafarer_id uuid NOT NULL REFERENCES seafarer_profiles(user_id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  application_id uuid REFERENCES applications(id) ON DELETE SET NULL,
  granted_via varchar(30) NOT NULL DEFAULT 'JOB_APPLICATION',
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS doc_grants_seafarer_company_idx ON document_access_grants (seafarer_id, company_id);

CREATE TABLE IF NOT EXISTS document_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL REFERENCES users(id),
  seafarer_id uuid REFERENCES users(id),
  private_file_key varchar(512) NOT NULL,
  action varchar(40) NOT NULL,
  ip_address varchar(64),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  invitation_id uuid UNIQUE REFERENCES job_invitations(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  seafarer_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message_at timestamptz,
  last_message_preview varchar(240),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE chat_threads ADD COLUMN IF NOT EXISTS last_message_preview varchar(240);
CREATE INDEX IF NOT EXISTS chat_threads_company_idx ON chat_threads (company_id);
CREATE INDEX IF NOT EXISTS chat_threads_seafarer_idx ON chat_threads (seafarer_user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES users(id),
  body text,
  attachment_file_key varchar(512),
  attachment_mime varchar(100),
  attachment_name varchar(200),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_messages_thread_created_idx ON chat_messages (thread_id, created_at);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type varchar(40) NOT NULL,
  title_vi varchar(200) NOT NULL,
  title_en varchar(200) NOT NULL,
  body_vi text NOT NULL,
  body_en text NOT NULL,
  data_json jsonb,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_read_created_idx ON notifications (user_id, is_read, created_at);

CREATE TABLE IF NOT EXISTS push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expo_push_token varchar(255) NOT NULL UNIQUE,
  platform varchar(16) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_tokens_user_idx ON push_tokens (user_id);

CREATE TABLE IF NOT EXISTS push_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expo_push_token varchar(255) NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'PENDING',
  expo_ticket_id varchar(120),
  attempt_count integer NOT NULL DEFAULT 0,
  next_retry_at timestamptz,
  error_code varchar(80),
  last_error text,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_deliveries_status_retry_idx ON push_deliveries (status, next_retry_at);
CREATE INDEX IF NOT EXISTS push_deliveries_ticket_idx ON push_deliveries (expo_ticket_id);
CREATE INDEX IF NOT EXISTS push_deliveries_notification_idx ON push_deliveries (notification_id);

CREATE TABLE IF NOT EXISTS job_view_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  viewer_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  viewer_fingerprint varchar(120) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS job_view_events_job_viewer_idx ON job_view_events (job_id, viewer_fingerprint, created_at);
CREATE INDEX IF NOT EXISTS job_view_events_company_created_idx ON job_view_events (company_id, created_at);

CREATE TABLE IF NOT EXISTS application_stage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  from_stage application_stage,
  to_stage application_stage NOT NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_stage_events_app_created_idx ON application_stage_events (application_id, created_at);
CREATE INDEX IF NOT EXISTS app_stage_events_company_created_idx ON application_stage_events (company_id, created_at);

UPDATE chat_threads ct
SET last_message_preview = LEFT(
  COALESCE(
    NULLIF(BTRIM(cm.body), ''),
    CASE WHEN cm.attachment_name IS NOT NULL THEN '[Tệp] ' || cm.attachment_name ELSE '' END
  ),
  240
)
FROM (
  SELECT DISTINCT ON (thread_id) thread_id, body, attachment_name
  FROM chat_messages
  ORDER BY thread_id, created_at DESC
) cm
WHERE ct.id = cm.thread_id AND ct.last_message_preview IS NULL;

CREATE TABLE IF NOT EXISTS interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  mode varchar(20) NOT NULL,
  location_or_link varchar(400) NOT NULL,
  interviewer_name varchar(120) NOT NULL,
  notes text,
  confirmation_status varchar(24) NOT NULL DEFAULT 'PENDING',
  seafarer_note text,
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS interviews_application_idx ON interviews (application_id);

CREATE TABLE IF NOT EXISTS job_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  version_number integer NOT NULL DEFAULT 1,
  previous_offer_id uuid,
  agreed_salary integer NOT NULL,
  currency currency_code NOT NULL,
  victualling_allowance varchar(120),
  joining_port_code varchar(30),
  port_agent_name varchar(160),
  port_agent_contact varchar(160),
  expected_flight_date date,
  contract_months integer NOT NULL,
  vessel_disclosed_name varchar(140),
  vessel_disclosed_imo_or_vr varchar(40),
  notes text,
  status varchar(24) NOT NULL DEFAULT 'PENDING',
  responded_at timestamptz,
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE job_offers ADD COLUMN IF NOT EXISTS version_number integer NOT NULL DEFAULT 1;
ALTER TABLE job_offers ADD COLUMN IF NOT EXISTS previous_offer_id uuid;
ALTER TABLE job_offers ADD COLUMN IF NOT EXISTS vessel_disclosed_name varchar(140);
ALTER TABLE job_offers ADD COLUMN IF NOT EXISTS vessel_disclosed_imo_or_vr varchar(40);
CREATE INDEX IF NOT EXISTS job_offers_application_idx ON job_offers (application_id);

CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  reviewer_user_id uuid NOT NULL REFERENCES users(id),
  reviewer_role user_role NOT NULL,
  target_type varchar(20) NOT NULL,
  target_id uuid NOT NULL,
  rating integer NOT NULL,
  paid_on_time boolean,
  vessel_safety boolean,
  no_illegal_fee boolean,
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS reviews_application_reviewer_uidx ON reviews (application_id, reviewer_user_id);
CREATE INDEX IF NOT EXISTS reviews_target_idx ON reviews (target_type, target_id);

CREATE TABLE IF NOT EXISTS mlc_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id uuid NOT NULL REFERENCES users(id),
  job_id uuid REFERENCES job_posts(id) ON DELETE SET NULL,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  reason_code varchar(40) NOT NULL,
  description text NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'OPEN',
  admin_note text,
  resolved_by_admin_id uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mlc_reports_status_idx ON mlc_reports (status, created_at);

CREATE TABLE IF NOT EXISTS app_version_policies (
  platform varchar(16) PRIMARY KEY,
  min_native_version varchar(24) NOT NULL DEFAULT '1.0.0',
  latest_native_version varchar(24) NOT NULL DEFAULT '1.0.0',
  ota_channel varchar(40) NOT NULL DEFAULT 'production',
  store_or_apk_url varchar(512),
  release_notes_vi text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- M7 Performance & Foreign-Key / Composite Query Indexes
CREATE INDEX IF NOT EXISTS seafarer_profiles_avail_rank_idx ON seafarer_profiles (is_available, current_rank_code);
CREATE INDEX IF NOT EXISTS seafarer_certs_seafarer_verify_idx ON seafarer_certificates (seafarer_id, verify_status);
CREATE INDEX IF NOT EXISTS seafarer_certs_verify_updated_idx ON seafarer_certificates (verify_status, updated_at);
CREATE INDEX IF NOT EXISTS seafarer_certs_seafarer_type_num_idx ON seafarer_certificates (seafarer_id, cert_type_code, cert_number);
CREATE INDEX IF NOT EXISTS seafarer_cvs_seafarer_default_updated_idx ON seafarer_cvs (seafarer_id, is_default_for_apply, updated_at);
CREATE INDEX IF NOT EXISTS seafarer_talents_avail_dept_updated_idx ON seafarer_talents (is_available, department, updated_at);
CREATE INDEX IF NOT EXISTS companies_verify_status_created_idx ON companies (verify_status, created_at);
CREATE INDEX IF NOT EXISTS vessels_company_created_idx ON vessels (company_id, created_at);
CREATE INDEX IF NOT EXISTS job_posts_company_status_created_idx ON job_posts (company_id, status, created_at);
CREATE INDEX IF NOT EXISTS job_posts_status_dept_created_idx ON job_posts (status, department, created_at);
CREATE INDEX IF NOT EXISTS job_posts_status_country_idx ON job_posts (status, work_country_code);
CREATE INDEX IF NOT EXISTS job_posts_status_sign_on_idx ON job_posts (status, estimated_sign_on_date);
CREATE INDEX IF NOT EXISTS job_posts_vessel_status_idx ON job_posts (vessel_id, status);
CREATE INDEX IF NOT EXISTS job_required_certs_job_idx ON job_required_certs (job_id);
CREATE INDEX IF NOT EXISTS applications_job_score_created_idx ON applications (job_id, match_score, created_at);
CREATE INDEX IF NOT EXISTS applications_created_idx ON applications (created_at);
CREATE INDEX IF NOT EXISTS sea_service_seafarer_signon_idx ON sea_service_logs (seafarer_id, sign_on_date);
CREATE INDEX IF NOT EXISTS sea_service_application_idx ON sea_service_logs (application_id);
CREATE INDEX IF NOT EXISTS job_invitations_company_status_idx ON job_invitations (company_id, status);
CREATE INDEX IF NOT EXISTS job_invitations_application_idx ON job_invitations (application_id);
CREATE INDEX IF NOT EXISTS doc_grants_application_idx ON document_access_grants (application_id);
CREATE INDEX IF NOT EXISTS doc_audit_logs_seafarer_created_idx ON document_audit_logs (seafarer_id, created_at);
CREATE INDEX IF NOT EXISTS doc_audit_logs_created_idx ON document_audit_logs (created_at);
CREATE INDEX IF NOT EXISTS chat_threads_company_last_msg_idx ON chat_threads (company_id, last_message_at);
CREATE INDEX IF NOT EXISTS chat_threads_seafarer_last_msg_idx ON chat_threads (seafarer_user_id, last_message_at);
CREATE INDEX IF NOT EXISTS chat_messages_thread_read_idx ON chat_messages (thread_id, read_at);
CREATE INDEX IF NOT EXISTS job_offers_app_version_idx ON job_offers (application_id, version_number);
`;

export async function ensureEmbeddedSchema(client: PGlite): Promise<void> {
  await client.exec(EMBEDDED_SCHEMA_SQL);
  for (const stmt of ENUM_VALUE_UPGRADES) {
    try {
      await client.exec(stmt);
    } catch {
      // Ignore if enum already has value or cannot be altered
    }
  }
}
