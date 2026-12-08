ALTER TABLE "InstagramAccount" ADD COLUMN "explicitlyLinked" BOOLEAN NOT NULL DEFAULT false;

-- Existing rows were inserted the same way, including one the owner did not
-- mean to use. Keep every row. Only the named account stays selectable.
UPDATE "InstagramAccount"
SET "explicitlyLinked" = true
WHERE provider = 'ZERNIO' AND username = 'passivstrategie';
