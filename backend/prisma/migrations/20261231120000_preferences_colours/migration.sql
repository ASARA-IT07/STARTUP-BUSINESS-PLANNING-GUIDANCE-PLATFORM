-- Preferences now store the chosen colours ({ brand, accent }) instead of a theme name.
-- Every existing value was "default" (the ASARA green), which is now null.
ALTER TABLE "user_preferences" DROP COLUMN "theme",
ADD COLUMN     "theme" JSONB;
