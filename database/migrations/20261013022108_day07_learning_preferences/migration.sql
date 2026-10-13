/*
  Warnings:

  - You are about to drop the column `experienceLevel` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `goal` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `learningStyle` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `onboardingStep` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `preferredDifficulty` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `preferredTrack` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `programmingLanguages` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `target` on the `User` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "experienceLevel" VARCHAR(30),
ADD COLUMN     "goal" VARCHAR(50),
ADD COLUMN     "learningStyle" VARCHAR(30),
ADD COLUMN     "onboardingStep" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "preferredDifficulty" VARCHAR(20),
ADD COLUMN     "preferredTrack" VARCHAR(50),
ADD COLUMN     "programmingLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "target" VARCHAR(50);

-- AlterTable
ALTER TABLE "User" DROP COLUMN "experienceLevel",
DROP COLUMN "goal",
DROP COLUMN "learningStyle",
DROP COLUMN "onboardingStep",
DROP COLUMN "preferredDifficulty",
DROP COLUMN "preferredTrack",
DROP COLUMN "programmingLanguages",
DROP COLUMN "target";
