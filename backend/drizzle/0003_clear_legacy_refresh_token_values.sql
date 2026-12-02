DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "refresh_tokens"
    WHERE "token" IS NOT NULL AND "token_hash" IS NULL
  ) THEN
    RAISE EXCEPTION 'Refusing to clear refresh tokens without a stored hash';
  END IF;
END $$;
--> statement-breakpoint
UPDATE "refresh_tokens"
SET "token" = NULL
WHERE "token" IS NOT NULL AND "token_hash" IS NOT NULL;
