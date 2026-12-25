CREATE TYPE "public"."account_status" AS ENUM('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DELETED');--> statement-breakpoint
CREATE TYPE "public"."application_stage" AS ENUM('APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'SIGNED_ON', 'REJECTED', 'WITHDRAWN');--> statement-breakpoint
CREATE TYPE "public"."company_type" AS ENUM('SHIPOWNER', 'MANNING_AGENCY');--> statement-breakpoint
CREATE TYPE "public"."currency_code" AS ENUM('VND', 'USD');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('DRAFT', 'PENDING_KYC', 'ACTIVE', 'PAUSED', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."route_scope" AS ENUM('DOMESTIC_VRSB', 'INTERNATIONAL', 'BOTH');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('SEAFARER', 'EMPLOYER', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');--> statement-breakpoint
CREATE TABLE "app_version_policies" (
	"platform" varchar(16) PRIMARY KEY NOT NULL,
	"min_native_version" varchar(24) DEFAULT '1.0.0' NOT NULL,
	"latest_native_version" varchar(24) DEFAULT '1.0.0' NOT NULL,
	"ota_channel" varchar(40) DEFAULT 'production' NOT NULL,
	"store_or_apk_url" varchar(512),
	"release_notes_vi" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"seafarer_id" uuid NOT NULL,
	"candidate_name" varchar(120) DEFAULT '' NOT NULL,
	"candidate_email" varchar(180) DEFAULT '' NOT NULL,
	"candidate_phone" varchar(30) DEFAULT '' NOT NULL,
	"current_rank_code" varchar(40) DEFAULT 'ABLE_SEAMAN' NOT NULL,
	"total_sea_months" integer DEFAULT 0 NOT NULL,
	"ready_to_join_date" varchar(30),
	"match_score" integer DEFAULT 0 NOT NULL,
	"match_breakdown" jsonb,
	"match_result" jsonb,
	"stage" "application_stage" DEFAULT 'APPLIED' NOT NULL,
	"source" varchar(30) DEFAULT 'DIRECT_APPLY' NOT NULL,
	"verified_cert_codes_at_apply" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"self_declared_cert_codes_at_apply" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"share_private_docs" boolean DEFAULT true NOT NULL,
	"home_city_vi" varchar(120),
	"seaman_book_number" varchar(60),
	"certificate_grade_vi" varchar(200),
	"english_level_vi" varchar(160),
	"bio" text,
	"template_id_used" varchar(80),
	"attached_cv_id" varchar(100),
	"attached_cv_title" varchar(200),
	"cover_note" text,
	"attached_cv_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" uuid NOT NULL,
	"sender_user_id" uuid NOT NULL,
	"body" text,
	"attachment_file_key" varchar(512),
	"attachment_mime" varchar(100),
	"attachment_name" varchar(200),
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_threads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid,
	"invitation_id" uuid,
	"company_id" uuid NOT NULL,
	"seafarer_user_id" uuid NOT NULL,
	"last_message_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_threads_application_id_unique" UNIQUE("application_id"),
	CONSTRAINT "chat_threads_invitation_id_unique" UNIQUE("invitation_id")
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"short_code" varchar(16) DEFAULT 'CRW' NOT NULL,
	"company_type" "company_type" DEFAULT 'SHIPOWNER' NOT NULL,
	"tax_code" varchar(40),
	"location_vi" varchar(200) DEFAULT 'Hải Phòng / TP.HCM' NOT NULL,
	"rating" double precision DEFAULT 4.7 NOT NULL,
	"review_count" integer DEFAULT 0 NOT NULL,
	"license_private_file_key" varchar(512),
	"logo_public_url" varchar(512),
	"contact_email" varchar(180),
	"contact_phone" varchar(30),
	"contact_phone_masked" varchar(40),
	"contact_zalo" varchar(40),
	"address" text,
	"verify_status" "verification_status" DEFAULT 'PENDING' NOT NULL,
	"verified_by_admin_id" uuid,
	"kyc_rejection_reason" text,
	"kyc_submitted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"member_role" varchar(30) DEFAULT 'OWNER' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cv_unlocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"seafarer_user_id" uuid NOT NULL,
	"unlocked_by_user_id" uuid NOT NULL,
	"credits_spent" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_access_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seafarer_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"application_id" uuid,
	"granted_via" varchar(30) DEFAULT 'JOB_APPLICATION' NOT NULL,
	"expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"seafarer_id" uuid,
	"private_file_key" varchar(512) NOT NULL,
	"action" varchar(40) NOT NULL,
	"ip_address" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"mode" varchar(20) NOT NULL,
	"location_or_link" varchar(400) NOT NULL,
	"interviewer_name" varchar(120) NOT NULL,
	"notes" text,
	"confirmation_status" varchar(24) DEFAULT 'PENDING' NOT NULL,
	"seafarer_note" text,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"talent_id" uuid NOT NULL,
	"seafarer_user_id" uuid NOT NULL,
	"invited_by_user_id" uuid NOT NULL,
	"message" text,
	"status" varchar(24) DEFAULT 'PENDING' NOT NULL,
	"application_id" uuid,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"agreed_salary" integer NOT NULL,
	"currency" "currency_code" NOT NULL,
	"victualling_allowance" varchar(120),
	"joining_port_code" varchar(30),
	"port_agent_name" varchar(160),
	"port_agent_contact" varchar(160),
	"expected_flight_date" date,
	"contract_months" integer NOT NULL,
	"notes" text,
	"status" varchar(24) DEFAULT 'PENDING' NOT NULL,
	"responded_at" timestamp with time zone,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"vessel_id" uuid,
	"title" varchar(200) NOT NULL,
	"hide_vessel_name" boolean DEFAULT false NOT NULL,
	"rank_code" varchar(40) NOT NULL,
	"department" varchar(20) DEFAULT 'DECK' NOT NULL,
	"vessel_type_code" varchar(40) NOT NULL,
	"route_scope" "route_scope" DEFAULT 'BOTH' NOT NULL,
	"route_label_vi" varchar(240) DEFAULT 'Tuyến Nội địa / Châu Á' NOT NULL,
	"salary_min" integer NOT NULL,
	"salary_max" integer,
	"currency" "currency_code" DEFAULT 'VND' NOT NULL,
	"victualling_allowance_text" varchar(120) DEFAULT '10 USD/ngày (hoặc 130.000đ/ngày)' NOT NULL,
	"joining_port_code" varchar(30),
	"work_country_code" varchar(8) DEFAULT 'VN' NOT NULL,
	"work_region_code" varchar(30) DEFAULT 'VIETNAM' NOT NULL,
	"crew_nationality_mode" varchar(30) DEFAULT 'VIETNAM_CREW' NOT NULL,
	"estimated_sign_on_date" date,
	"contract_months" integer DEFAULT 6 NOT NULL,
	"contract_tolerance_text" varchar(100) DEFAULT '6 tháng (±1)' NOT NULL,
	"min_dwt" integer,
	"min_engine_kw" integer,
	"min_rank_experience_months" integer DEFAULT 6 NOT NULL,
	"accepts_new_or_cadet" boolean DEFAULT false NOT NULL,
	"english_requirement_vi" varchar(240) DEFAULT 'Giao tiếp hàng hải cơ bản' NOT NULL,
	"is_urgent" boolean DEFAULT false NOT NULL,
	"highlights_vi" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"description" text,
	"welfare_vi" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"applied_count" integer DEFAULT 0 NOT NULL,
	"status" "job_status" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_required_certs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"cert_type_code" varchar(50) NOT NULL,
	"is_mandatory" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "master_certificate_types" (
	"code" varchar(50) PRIMARY KEY NOT NULL,
	"category" varchar(40) NOT NULL,
	"name_vi" varchar(180) NOT NULL,
	"name_en" varchar(180) NOT NULL,
	"stcw_ref" varchar(80),
	"applicable_route" "route_scope" DEFAULT 'BOTH' NOT NULL,
	"has_expiry" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "master_ports" (
	"code" varchar(30) PRIMARY KEY NOT NULL,
	"name_vi" varchar(140) NOT NULL,
	"name_en" varchar(140) NOT NULL,
	"country_code" varchar(4) NOT NULL,
	"is_domestic_vn" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "master_ranks" (
	"code" varchar(40) PRIMARY KEY NOT NULL,
	"department" varchar(20) NOT NULL,
	"name_vi" varchar(120) NOT NULL,
	"name_en" varchar(120) NOT NULL,
	"short_code" varchar(16) NOT NULL,
	"is_officer" boolean DEFAULT false NOT NULL,
	"seniority_order" integer DEFAULT 100 NOT NULL,
	"applicable_route" "route_scope" DEFAULT 'BOTH' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "master_vessel_types" (
	"code" varchar(40) PRIMARY KEY NOT NULL,
	"name_vi" varchar(140) NOT NULL,
	"name_en" varchar(140) NOT NULL,
	"requires_tanker_endorsement" boolean DEFAULT false NOT NULL,
	"typical_route" "route_scope" DEFAULT 'BOTH' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mlc_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_user_id" uuid NOT NULL,
	"job_id" uuid,
	"company_id" uuid,
	"reason_code" varchar(40) NOT NULL,
	"description" text NOT NULL,
	"status" varchar(24) DEFAULT 'OPEN' NOT NULL,
	"admin_note" text,
	"resolved_by_admin_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" varchar(40) NOT NULL,
	"title_vi" varchar(200) NOT NULL,
	"title_en" varchar(200) NOT NULL,
	"body_vi" text NOT NULL,
	"body_en" text NOT NULL,
	"data_json" jsonb,
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(180),
	"target_phone" varchar(30),
	"code_hash" text NOT NULL,
	"purpose" varchar(40) NOT NULL,
	"channel" varchar(30) DEFAULT 'EMAIL' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 5 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"expo_push_token" varchar(255) NOT NULL,
	"platform" varchar(16) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_tokens_expo_push_token_unique" UNIQUE("expo_push_token")
);
--> statement-breakpoint
CREATE TABLE "quota_ledgers" (
	"company_id" uuid PRIMARY KEY NOT NULL,
	"plan_code" varchar(40) DEFAULT 'FREE_COMMUNITY_V1' NOT NULL,
	"active_job_post_quota" integer DEFAULT 50 NOT NULL,
	"cv_unlock_credits" integer DEFAULT 100 NOT NULL,
	"urgent_post_credits" integer DEFAULT 10 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"device_name" varchar(120),
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"reviewer_user_id" uuid NOT NULL,
	"reviewer_role" "user_role" NOT NULL,
	"target_type" varchar(20) NOT NULL,
	"target_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"paid_on_time" boolean,
	"vessel_safety" boolean,
	"no_illegal_fee" boolean,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sea_service_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seafarer_id" uuid NOT NULL,
	"vessel_name" varchar(140) NOT NULL,
	"vessel_type_code" varchar(40) NOT NULL,
	"imo_or_vr_number" varchar(40),
	"flag_state" varchar(60),
	"dwt" integer,
	"grt" integer,
	"engine_kw" integer,
	"main_engine_make" varchar(80),
	"rank_code" varchar(40) NOT NULL,
	"company_name" varchar(160),
	"sign_on_date" date NOT NULL,
	"sign_off_date" date,
	"months_served" integer DEFAULT 0 NOT NULL,
	"endorsement_status" varchar(24) DEFAULT 'UNVERIFIED' NOT NULL,
	"endorsed_by_company_id" uuid,
	"endorsed_at" timestamp with time zone,
	"application_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seafarer_certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seafarer_id" uuid NOT NULL,
	"cert_type_code" varchar(50) NOT NULL,
	"cert_number" varchar(100) NOT NULL,
	"issuing_authority" varchar(160),
	"issue_date" date,
	"expiry_date" date,
	"private_file_key" varchar(512),
	"verify_status" "verification_status" DEFAULT 'PENDING' NOT NULL,
	"verified_by_admin_id" uuid,
	"rejection_reason" text,
	"ocr_extracted_json" jsonb,
	"last_expiry_alert_days" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seafarer_cvs" (
	"id" varchar(100) PRIMARY KEY NOT NULL,
	"seafarer_id" uuid NOT NULL,
	"cv_title" varchar(200) NOT NULL,
	"is_default_for_apply" boolean DEFAULT false NOT NULL,
	"layout_style" varchar(60) DEFAULT 'topcv-modern-split' NOT NULL,
	"theme_color" varchar(40) DEFAULT 'TOPCV_GREEN' NOT NULL,
	"cv_data_json" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seafarer_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"date_of_birth" date,
	"home_city_vi" varchar(120) DEFAULT 'Hải Phòng',
	"nearest_port_code" varchar(30) DEFAULT 'VN_HPH',
	"seaman_book_number" varchar(60),
	"passport_number" varchar(60),
	"current_rank_code" varchar(40) DEFAULT 'ABLE_SEAMAN' NOT NULL,
	"certificate_grade_vi" varchar(200),
	"english_level_vi" varchar(160),
	"is_available" boolean DEFAULT true NOT NULL,
	"ready_to_join_date" date,
	"total_sea_months" integer DEFAULT 0 NOT NULL,
	"preferred_route" "route_scope" DEFAULT 'BOTH' NOT NULL,
	"preferred_vessel_types" jsonb DEFAULT '["BULK_CARRIER"]'::jsonb,
	"preferred_countries" jsonb DEFAULT '["VN","SG","JP","KR"]'::jsonb,
	"expected_salary_min" integer,
	"expected_currency" "currency_code" DEFAULT 'VND' NOT NULL,
	"bio" text,
	"default_cover_note" text,
	"applied_template_id" varchar(80),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seafarer_saved_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seafarer_id" uuid NOT NULL,
	"job_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seafarer_talents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"full_name" varchar(120) NOT NULL,
	"rank_code" varchar(40) NOT NULL,
	"department" varchar(20) DEFAULT 'DECK' NOT NULL,
	"certificate_grade_vi" varchar(200) DEFAULT 'GCNKNCM Chuẩn STCW' NOT NULL,
	"total_sea_months" integer DEFAULT 0 NOT NULL,
	"preferred_vessel_types" jsonb DEFAULT '["BULK_CARRIER"]'::jsonb NOT NULL,
	"preferred_route" "route_scope" DEFAULT 'BOTH' NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"ready_to_join_date" varchar(30) DEFAULT '2027-01-01' NOT NULL,
	"expected_salary_min" integer DEFAULT 0 NOT NULL,
	"expected_currency" "currency_code" DEFAULT 'VND' NOT NULL,
	"verified_cert_codes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"home_city_vi" varchar(120) DEFAULT 'Hải Phòng' NOT NULL,
	"english_level_vi" varchar(160) DEFAULT 'Giao tiếp Hàng hải cơ bản' NOT NULL,
	"preferred_countries" jsonb DEFAULT '["VN","SG","JP","KR"]'::jsonb NOT NULL,
	"default_cv_id" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seafarer_talents_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" varchar(120) NOT NULL,
	"email" varchar(180) NOT NULL,
	"phone" varchar(24),
	"password_hash" text NOT NULL,
	"role" "user_role" NOT NULL,
	"status" "account_status" DEFAULT 'ACTIVE' NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"phone_verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "vessels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" varchar(140) NOT NULL,
	"vessel_type_code" varchar(40) NOT NULL,
	"route_scope" "route_scope" DEFAULT 'BOTH' NOT NULL,
	"imo_or_vr_number" varchar(40),
	"flag_state" varchar(60) DEFAULT 'Việt Nam',
	"dwt" integer,
	"grt" integer,
	"engine_kw" integer,
	"main_engine_make" varchar(80),
	"build_year" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_job_id_job_posts_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_seafarer_id_seafarer_profiles_user_id_fk" FOREIGN KEY ("seafarer_id") REFERENCES "public"."seafarer_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_thread_id_chat_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."chat_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_sender_user_id_users_id_fk" FOREIGN KEY ("sender_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_invitation_id_job_invitations_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."job_invitations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_seafarer_user_id_users_id_fk" FOREIGN KEY ("seafarer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companies" ADD CONSTRAINT "companies_verified_by_admin_id_users_id_fk" FOREIGN KEY ("verified_by_admin_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cv_unlocks" ADD CONSTRAINT "cv_unlocks_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cv_unlocks" ADD CONSTRAINT "cv_unlocks_seafarer_user_id_users_id_fk" FOREIGN KEY ("seafarer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cv_unlocks" ADD CONSTRAINT "cv_unlocks_unlocked_by_user_id_users_id_fk" FOREIGN KEY ("unlocked_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_access_grants" ADD CONSTRAINT "document_access_grants_seafarer_id_seafarer_profiles_user_id_fk" FOREIGN KEY ("seafarer_id") REFERENCES "public"."seafarer_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_access_grants" ADD CONSTRAINT "document_access_grants_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_access_grants" ADD CONSTRAINT "document_access_grants_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_audit_logs" ADD CONSTRAINT "document_audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_audit_logs" ADD CONSTRAINT "document_audit_logs_seafarer_id_users_id_fk" FOREIGN KEY ("seafarer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_invitations" ADD CONSTRAINT "job_invitations_job_id_job_posts_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_invitations" ADD CONSTRAINT "job_invitations_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_invitations" ADD CONSTRAINT "job_invitations_talent_id_seafarer_talents_id_fk" FOREIGN KEY ("talent_id") REFERENCES "public"."seafarer_talents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_invitations" ADD CONSTRAINT "job_invitations_seafarer_user_id_users_id_fk" FOREIGN KEY ("seafarer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_invitations" ADD CONSTRAINT "job_invitations_invited_by_user_id_users_id_fk" FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_invitations" ADD CONSTRAINT "job_invitations_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_offers" ADD CONSTRAINT "job_offers_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_offers" ADD CONSTRAINT "job_offers_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_posts" ADD CONSTRAINT "job_posts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_posts" ADD CONSTRAINT "job_posts_vessel_id_vessels_id_fk" FOREIGN KEY ("vessel_id") REFERENCES "public"."vessels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_required_certs" ADD CONSTRAINT "job_required_certs_job_id_job_posts_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mlc_reports" ADD CONSTRAINT "mlc_reports_reporter_user_id_users_id_fk" FOREIGN KEY ("reporter_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mlc_reports" ADD CONSTRAINT "mlc_reports_job_id_job_posts_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job_posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mlc_reports" ADD CONSTRAINT "mlc_reports_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mlc_reports" ADD CONSTRAINT "mlc_reports_resolved_by_admin_id_users_id_fk" FOREIGN KEY ("resolved_by_admin_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quota_ledgers" ADD CONSTRAINT "quota_ledgers_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reviewer_user_id_users_id_fk" FOREIGN KEY ("reviewer_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sea_service_logs" ADD CONSTRAINT "sea_service_logs_seafarer_id_seafarer_profiles_user_id_fk" FOREIGN KEY ("seafarer_id") REFERENCES "public"."seafarer_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sea_service_logs" ADD CONSTRAINT "sea_service_logs_endorsed_by_company_id_companies_id_fk" FOREIGN KEY ("endorsed_by_company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sea_service_logs" ADD CONSTRAINT "sea_service_logs_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seafarer_certificates" ADD CONSTRAINT "seafarer_certificates_seafarer_id_seafarer_profiles_user_id_fk" FOREIGN KEY ("seafarer_id") REFERENCES "public"."seafarer_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seafarer_certificates" ADD CONSTRAINT "seafarer_certificates_verified_by_admin_id_users_id_fk" FOREIGN KEY ("verified_by_admin_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seafarer_cvs" ADD CONSTRAINT "seafarer_cvs_seafarer_id_seafarer_profiles_user_id_fk" FOREIGN KEY ("seafarer_id") REFERENCES "public"."seafarer_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seafarer_profiles" ADD CONSTRAINT "seafarer_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seafarer_saved_jobs" ADD CONSTRAINT "seafarer_saved_jobs_seafarer_id_users_id_fk" FOREIGN KEY ("seafarer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seafarer_saved_jobs" ADD CONSTRAINT "seafarer_saved_jobs_job_id_job_posts_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seafarer_talents" ADD CONSTRAINT "seafarer_talents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vessels" ADD CONSTRAINT "vessels_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "applications_job_idx" ON "applications" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "applications_seafarer_idx" ON "applications" USING btree ("seafarer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "applications_job_seafarer_uidx" ON "applications" USING btree ("job_id","seafarer_id");--> statement-breakpoint
CREATE INDEX "chat_messages_thread_created_idx" ON "chat_messages" USING btree ("thread_id","created_at");--> statement-breakpoint
CREATE INDEX "chat_threads_company_idx" ON "chat_threads" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "chat_threads_seafarer_idx" ON "chat_threads" USING btree ("seafarer_user_id");--> statement-breakpoint
CREATE INDEX "company_members_user_idx" ON "company_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "company_members_company_user_uidx" ON "company_members" USING btree ("company_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cv_unlocks_company_seafarer_uidx" ON "cv_unlocks" USING btree ("company_id","seafarer_user_id");--> statement-breakpoint
CREATE INDEX "doc_grants_seafarer_company_idx" ON "document_access_grants" USING btree ("seafarer_id","company_id");--> statement-breakpoint
CREATE INDEX "interviews_application_idx" ON "interviews" USING btree ("application_id");--> statement-breakpoint
CREATE UNIQUE INDEX "job_invitations_job_seafarer_uidx" ON "job_invitations" USING btree ("job_id","seafarer_user_id");--> statement-breakpoint
CREATE INDEX "job_invitations_seafarer_status_idx" ON "job_invitations" USING btree ("seafarer_user_id","status");--> statement-breakpoint
CREATE INDEX "job_offers_application_idx" ON "job_offers" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "job_posts_rank_status_idx" ON "job_posts" USING btree ("rank_code","status");--> statement-breakpoint
CREATE INDEX "job_posts_vessel_type_idx" ON "job_posts" USING btree ("vessel_type_code");--> statement-breakpoint
CREATE INDEX "job_posts_status_urgent_created_idx" ON "job_posts" USING btree ("status","is_urgent","created_at");--> statement-breakpoint
CREATE INDEX "mlc_reports_status_idx" ON "mlc_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "notifications_user_read_created_idx" ON "notifications" USING btree ("user_id","is_read","created_at");--> statement-breakpoint
CREATE INDEX "otp_codes_email_purpose_idx" ON "otp_codes" USING btree ("email","purpose");--> statement-breakpoint
CREATE INDEX "otp_codes_phone_purpose_idx" ON "otp_codes" USING btree ("target_phone","purpose");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_user_idx" ON "password_reset_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "push_tokens_user_idx" ON "push_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_idx" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_expires_idx" ON "refresh_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_application_reviewer_uidx" ON "reviews" USING btree ("application_id","reviewer_user_id");--> statement-breakpoint
CREATE INDEX "reviews_target_idx" ON "reviews" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "sea_service_seafarer_idx" ON "sea_service_logs" USING btree ("seafarer_id");--> statement-breakpoint
CREATE INDEX "seafarer_certs_seafarer_idx" ON "seafarer_certificates" USING btree ("seafarer_id");--> statement-breakpoint
CREATE INDEX "seafarer_certs_expiry_idx" ON "seafarer_certificates" USING btree ("expiry_date");--> statement-breakpoint
CREATE INDEX "seafarer_cvs_seafarer_idx" ON "seafarer_cvs" USING btree ("seafarer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "seafarer_saved_jobs_seafarer_job_uidx" ON "seafarer_saved_jobs" USING btree ("seafarer_id","job_id");--> statement-breakpoint
CREATE INDEX "seafarer_talents_available_idx" ON "seafarer_talents" USING btree ("is_available","rank_code");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");