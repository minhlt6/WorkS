ALTER TABLE "job_offers" ADD COLUMN "version_number" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "job_offers" ADD COLUMN "previous_offer_id" uuid;--> statement-breakpoint
ALTER TABLE "job_offers" ADD COLUMN "vessel_disclosed_name" varchar(140);--> statement-breakpoint
ALTER TABLE "job_offers" ADD COLUMN "vessel_disclosed_imo_or_vr" varchar(40);--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "victualling_mode" varchar(30) DEFAULT 'ONBOARD_CATERING' NOT NULL;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "accepts_cadet" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "accepts_first_in_rank" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "last_hiring_confirmed_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "seafarer_certificates" ADD COLUMN "file_size_bytes" integer;--> statement-breakpoint
ALTER TABLE "seafarer_profiles" ADD COLUMN "sea_status" varchar(24) DEFAULT 'READY_TO_JOIN' NOT NULL;--> statement-breakpoint
ALTER TABLE "seafarer_profiles" ADD COLUMN "estimated_sign_off_date" date;