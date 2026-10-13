-- AlterTable
ALTER TABLE "User" ADD COLUMN     "experienceLevel" VARCHAR(30),
ADD COLUMN     "goal" VARCHAR(50),
ADD COLUMN     "learningStyle" VARCHAR(30),
ADD COLUMN     "onboardingStep" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "preferredDifficulty" VARCHAR(20),
ADD COLUMN     "preferredTrack" VARCHAR(50),
ADD COLUMN     "programmingLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "target" VARCHAR(50);
