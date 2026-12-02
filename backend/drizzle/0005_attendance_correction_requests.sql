-- Attendance correction requests (forward-only, non-destructive)
CREATE TABLE IF NOT EXISTS "attendance_correction_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attendance_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"requested_by" uuid NOT NULL,
	"original_check_in_time" timestamp with time zone,
	"original_check_out_time" timestamp with time zone,
	"requested_check_in_time" timestamp with time zone,
	"requested_check_out_time" timestamp with time zone,
	"original_status" "attendance_status",
	"requested_status" "attendance_status",
	"reason" text NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attendance_correction_requests_attendance_id_idx" ON "attendance_correction_requests" ("attendance_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attendance_correction_requests_employee_id_idx" ON "attendance_correction_requests" ("employee_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attendance_correction_requests_status_idx" ON "attendance_correction_requests" ("status");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_attendance_id_attendances_id_fk" FOREIGN KEY ("attendance_id") REFERENCES "attendances"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;