-- Spec 10: private calendar feed token per photographer (24 random bytes, base64url = 32 chars).
-- Existing profiles get one here; new profiles get one from the app (saveProfile / seed).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE "PhotographerProfile" ADD COLUMN "icsToken" TEXT;

UPDATE "PhotographerProfile"
SET "icsToken" = rtrim(translate(encode(gen_random_bytes(24), 'base64'), '+/', '-_'), '=')
WHERE "icsToken" IS NULL;

ALTER TABLE "PhotographerProfile" ALTER COLUMN "icsToken" SET NOT NULL;

CREATE UNIQUE INDEX "PhotographerProfile_icsToken_key" ON "PhotographerProfile"("icsToken");
