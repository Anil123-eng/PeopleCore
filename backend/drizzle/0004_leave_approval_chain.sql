-- Add multi-level approval chain fields to leave_requests (forward-only, non-destructive)
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "approval_level" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "approval_chain" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "next_approver_id" uuid;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_next_approver_id_users_id_fk" FOREIGN KEY ("next_approver_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;