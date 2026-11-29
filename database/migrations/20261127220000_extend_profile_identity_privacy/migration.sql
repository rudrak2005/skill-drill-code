-- Extend existing Profile model with handle, academic/location info, extra links, and privacy flags
ALTER TABLE "Profile"
  ADD COLUMN IF NOT EXISTS "username" VARCHAR(60),
  ADD COLUMN IF NOT EXISTS "college" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "location" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "headlineRole" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "otherLinksJson" JSONB,
  ADD COLUMN IF NOT EXISTS "isPublic" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showActivity" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showContests" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showAchievements" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showSocialLinks" BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS "Profile_username_key" ON "Profile"("username");
