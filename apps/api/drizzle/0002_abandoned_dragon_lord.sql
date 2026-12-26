ALTER TABLE "job_posts" ADD COLUMN "wage_unit" varchar(20) DEFAULT 'PER_MONTH' NOT NULL;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "rejoining_bonus_text" varchar(160);--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "vacancies_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "min_vessel_type_experience_months" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "max_age" integer;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "min_marlins_score" integer;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "visa_requirement" varchar(40) DEFAULT 'NONE' NOT NULL;--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "cargo_gear_or_engine_req_vi" varchar(240);--> statement-breakpoint
ALTER TABLE "job_posts" ADD COLUMN "onboard_internet" varchar(30) DEFAULT 'LIMITED_QUOTA' NOT NULL;