-- Drop duplicate name columns and rename displayName to name on User
DROP INDEX IF EXISTS "User_clientName_idx";
DROP INDEX IF EXISTS "User_agenceName_idx";

ALTER TABLE "User" DROP COLUMN "personaName";
ALTER TABLE "User" DROP COLUMN "clientName";
ALTER TABLE "User" DROP COLUMN "agenceName";
ALTER TABLE "User" DROP COLUMN "livreurName";
ALTER TABLE "User" DROP COLUMN "ramasseurName";
ALTER TABLE "User" RENAME COLUMN "displayName" TO "name";
