import { type ExtendedPrismaClient, Prisma } from "@hashira/db";

import { catchFromRoll, type FishCatch } from "./fishSize";
import { FISH_TABLE, getFishById } from "./fishTable";
import {
  countsTowardsAtlas,
  fishIdsWhere,
  givesRecordPoints,
  hasRecords,
  type TrophyCounts,
} from "./fishTrophies";

export type CatchFeedback = {
  /** Set when the user adds a species to their atlas */
  readonly newSpecies: { readonly caught: number; readonly total: number } | null;
  /** Beat the user's own best of this species, which was previous */
  readonly personalBest: { readonly previous: StoredCatch } | null;
  /** Beat the server's best of this species; previous is null for the first one */
  readonly serverRecord: { readonly previous: StoredCatch | null } | null;
};

export type StoredCatch = {
  readonly userId: string;
  readonly fishCatch: FishCatch;
};

const toStoredCatch = (row: { userId: string; fishId: string; roll: number }) => {
  const fish = getFishById(row.fishId);
  return fish ? { userId: row.userId, fishCatch: catchFromRoll(fish, row.roll) } : null;
};

export const saveCatch = async (
  prisma: ExtendedPrismaClient,
  guildId: string,
  userId: string,
  fishCatch: FishCatch,
): Promise<CatchFeedback> => {
  const fishId = fishCatch.fish.id;
  const atlasFishIds = fishIdsWhere(countsTowardsAtlas);

  const [userBest, serverBest, caughtSpecies] = await Promise.all([
    prisma.fishCatch.findFirst({
      where: { guildId, userId, fishId },
      orderBy: { roll: "desc" },
      select: { userId: true, fishId: true, roll: true },
    }),
    prisma.fishCatch.findFirst({
      where: { guildId, fishId },
      orderBy: [{ roll: "desc" }, { timestamp: "asc" }],
      select: { userId: true, fishId: true, roll: true },
    }),
    prisma.fishCatch.findMany({
      where: { guildId, userId, fishId: { in: atlasFishIds } },
      distinct: ["fishId"],
      select: { fishId: true },
    }),
  ]);

  await prisma.fishCatch.create({
    data: { guildId, userId, fishId, roll: fishCatch.roll, score: fishCatch.score },
  });

  const newSpecies =
    !userBest && countsTowardsAtlas(fishCatch.fish)
      ? { caught: caughtSpecies.length + 1, total: atlasFishIds.length }
      : null;

  if (!hasRecords(fishCatch.fish)) {
    return { newSpecies, personalBest: null, serverRecord: null };
  }

  const previousBest = userBest && toStoredCatch(userBest);

  return {
    newSpecies,
    personalBest:
      previousBest && fishCatch.roll > previousBest.fishCatch.roll
        ? { previous: previousBest }
        : null,
    serverRecord:
      !serverBest || fishCatch.roll > serverBest.roll
        ? { previous: serverBest ? toStoredCatch(serverBest) : null }
        : null,
  };
};

type Page = { skip: number; take: number };

const recordFishIds = () => fishIdsWhere(hasRecords);

/** Each user's best catch since the given date, best first */
export const getBestCatches = async (
  prisma: ExtendedPrismaClient,
  guildId: string,
  since: Date | null,
  { skip, take }: Page,
) => {
  const rows = await prisma.$queryRaw<{ userId: string; fishId: string; roll: number }[]>`
    SELECT "userId", "fishId", "roll"
    FROM (
      SELECT DISTINCT ON ("userId") "userId", "fishId", "roll", "score", "timestamp"
      FROM "FishCatch"
      WHERE "guildId" = ${guildId}
        AND "fishId" = ANY(${recordFishIds()})
        AND "timestamp" >= ${since ?? new Date(0)}
      ORDER BY "userId", "score" DESC, "roll" DESC, "timestamp" ASC
    ) best
    ORDER BY "score" DESC, "roll" DESC, "timestamp" ASC
    LIMIT ${take} OFFSET ${skip}
  `;
  return rows.map(toStoredCatch).filter((row) => row !== null);
};

export const countBestCatchers = async (
  prisma: ExtendedPrismaClient,
  guildId: string,
  since: Date | null,
) => {
  const users = await prisma.fishCatch.findMany({
    where: { guildId, fishId: { in: recordFishIds() }, timestamp: { gte: since ?? new Date(0) } },
    distinct: ["userId"],
    select: { userId: true },
  });
  return users.length;
};

const catchCountWhere = (guildId: string, since: Date | null) => ({
  guildId,
  timestamp: { gte: since ?? new Date(0) },
});

export const getCatchCounts = async (
  prisma: ExtendedPrismaClient,
  guildId: string,
  since: Date | null,
  { skip, take }: Page,
) => {
  const rows = await prisma.fishCatch.groupBy({
    by: ["userId"],
    where: catchCountWhere(guildId, since),
    _count: { _all: true },
    orderBy: [{ _count: { userId: "desc" } }, { userId: "asc" }],
    skip,
    take,
  });
  return rows.map((row) => ({ userId: row.userId, count: row._count._all }));
};

export const countCatchers = async (
  prisma: ExtendedPrismaClient,
  guildId: string,
  since: Date | null,
) => {
  const users = await prisma.fishCatch.findMany({
    where: catchCountWhere(guildId, since),
    distinct: ["userId"],
    select: { userId: true },
  });
  return users.length;
};

/** Current record of every species that has records, in table order */
export const getSpeciesRecords = async (prisma: ExtendedPrismaClient, guildId: string) => {
  const rows = await prisma.$queryRaw<{ userId: string; fishId: string; roll: number }[]>`
    SELECT DISTINCT ON ("fishId") "userId", "fishId", "roll"
    FROM "FishCatch"
    WHERE "guildId" = ${guildId} AND "fishId" = ANY(${recordFishIds()})
    ORDER BY "fishId", "roll" DESC, "timestamp" ASC
  `;
  const records = new Map(rows.map((row) => [row.fishId, toStoredCatch(row)]));
  return FISH_TABLE.filter(hasRecords).map((fish) => ({
    fish,
    record: records.get(fish.id) ?? null,
  }));
};

export const getTrophyCounts = async (
  prisma: ExtendedPrismaClient,
  guildId: string,
): Promise<TrophyCounts[]> => {
  const pointRecordIds = fishIdsWhere(givesRecordPoints);
  const legendaryIds = fishIdsWhere((fish) => fish.rarity === "legendary");
  const rareIds = fishIdsWhere((fish) => fish.rarity === "rare");

  return prisma.$queryRaw<TrophyCounts[]>(Prisma.sql`
    WITH record AS (
      SELECT DISTINCT ON ("fishId") "userId"
      FROM "FishCatch"
      WHERE "guildId" = ${guildId} AND "fishId" = ANY(${pointRecordIds})
      ORDER BY "fishId", "roll" DESC, "timestamp" ASC
    ), records AS (
      SELECT "userId", count(*)::int AS records FROM record GROUP BY "userId"
    ), catches AS (
      SELECT
        "userId",
        (count(*) FILTER (WHERE "fishId" = ANY(${legendaryIds})))::int AS legendary,
        (count(*) FILTER (WHERE "fishId" = ANY(${rareIds})))::int AS rare
      FROM "FishCatch"
      WHERE "guildId" = ${guildId} AND "fishId" = ANY(${[...legendaryIds, ...rareIds]})
      GROUP BY "userId"
    )
    SELECT
      coalesce(records."userId", catches."userId") AS "userId",
      coalesce(records.records, 0) AS records,
      coalesce(catches.legendary, 0) AS legendary,
      coalesce(catches.rare, 0) AS rare
    FROM records
    FULL JOIN catches ON catches."userId" = records."userId"
  `);
};
