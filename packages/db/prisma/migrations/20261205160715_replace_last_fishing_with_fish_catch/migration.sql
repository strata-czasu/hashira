/*
  Warnings:

  - You are about to drop the `LastFishing` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "LastFishing" DROP CONSTRAINT "LastFishing_guildId_fkey";

-- DropForeignKey
ALTER TABLE "LastFishing" DROP CONSTRAINT "LastFishing_userId_fkey";

-- DropTable
DROP TABLE "LastFishing";

-- CreateTable
CREATE TABLE "FishCatch" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fishId" TEXT NOT NULL,
    "roll" DOUBLE PRECISION NOT NULL,
    "score" INTEGER NOT NULL,

    CONSTRAINT "FishCatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FishCatch_userId_guildId_timestamp_idx" ON "FishCatch"("userId", "guildId", "timestamp");

-- CreateIndex
CREATE INDEX "FishCatch_guildId_fishId_roll_idx" ON "FishCatch"("guildId", "fishId", "roll");

-- CreateIndex
CREATE INDEX "FishCatch_guildId_timestamp_idx" ON "FishCatch"("guildId", "timestamp");

-- AddForeignKey
ALTER TABLE "FishCatch" ADD CONSTRAINT "FishCatch_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guild"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FishCatch" ADD CONSTRAINT "FishCatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
