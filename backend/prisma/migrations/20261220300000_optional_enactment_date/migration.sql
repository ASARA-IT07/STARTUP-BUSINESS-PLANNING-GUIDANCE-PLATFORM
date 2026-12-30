-- The curator form lets the enactment date be left empty.
ALTER TABLE "LegalSource" ALTER COLUMN "enactmentDate" DROP NOT NULL;
