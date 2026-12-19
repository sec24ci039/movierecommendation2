-- AlterTable
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auto_preview_trailer" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "episodes" ADD COLUMN IF NOT EXISTS "intro_start_seconds" INTEGER,
ADD COLUMN IF NOT EXISTS "intro_end_seconds" INTEGER;

-- CreateTable
CREATE TABLE IF NOT EXISTS "viewer_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatar_color" TEXT NOT NULL DEFAULT '#A3FF12',
    "is_kids" BOOLEAN NOT NULL DEFAULT false,
    "preferred_language" TEXT NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "viewer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "viewer_profiles_user_id_idx" ON "viewer_profiles"("user_id");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'viewer_profiles_user_id_fkey'
  ) THEN
    ALTER TABLE "viewer_profiles" ADD CONSTRAINT "viewer_profiles_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
