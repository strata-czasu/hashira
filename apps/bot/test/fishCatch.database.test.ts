import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "bun:test";

import { PrismaClient } from "@hashira/db";

import {
  getBestCatches,
  getCatchCounts,
  getSpeciesRecords,
  getTrophyCounts,
  saveCatch,
} from "../src/fishing/fishCatchService";
import { catchFromRoll } from "../src/fishing/fishSize";
import { getFishById } from "../src/fishing/fishTable";

const connectionString = process.env.DATABASE_TEST_URL;
const databaseTests = describe.skipIf(!connectionString);
const prisma = connectionString
  ? new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
  : null;

const suffix = crypto.randomUUID();
const guildId = `fish-guild-${suffix}`;
const alice = `fish-alice-${suffix}`;
const bob = `fish-bob-${suffix}`;

const SUM = "sum";
const SHARK = "rekin";
const GOLDFISH = "zlota-rybka";
const BOOT = "but";
const XMAS_CARP = "karp-wigilijny";

const fishCatch = (fishId: string, roll: number) => catchFromRoll(getFishById(fishId)!, roll);
const page = { skip: 0, take: 10 };

const db = () => {
  if (!prisma) throw new Error("DATABASE_TEST_URL is required");
  return prisma;
};

beforeEach(async () => {
  if (!prisma) return;
  await prisma.fishCatch.deleteMany({ where: { guildId } });
  await prisma.guild.upsert({ where: { id: guildId }, create: { id: guildId }, update: {} });
  for (const id of [alice, bob]) {
    await prisma.user.upsert({ where: { id }, create: { id }, update: {} });
  }
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.fishCatch.deleteMany({ where: { guildId } });
  await prisma.user.deleteMany({ where: { id: { in: [alice, bob] } } });
  await prisma.guild.deleteMany({ where: { id: guildId } });
  await prisma.$disconnect();
});

databaseTests("saveCatch", () => {
  it("first catch of a species is a new species and a server record", async () => {
    const feedback = await saveCatch(db(), guildId, alice, fishCatch(SUM, 0));

    expect(feedback).toEqual({
      newSpecies: { caught: 1, total: 15 },
      personalBest: null,
      serverRecord: { previous: null },
    });
  });

  it("beating someone else's record names them", async () => {
    await saveCatch(db(), guildId, alice, fishCatch(SUM, 1));
    const feedback = await saveCatch(db(), guildId, bob, fishCatch(SUM, 2));

    expect(feedback.newSpecies).toEqual({ caught: 1, total: 15 });
    expect(feedback.serverRecord?.previous?.userId).toBe(alice);
    expect(feedback.serverRecord?.previous?.fishCatch.roll).toBe(1);
  });

  it("a personal best below the server record is only a personal best", async () => {
    await saveCatch(db(), guildId, bob, fishCatch(SUM, 2));
    await saveCatch(db(), guildId, alice, fishCatch(SUM, 0));
    const feedback = await saveCatch(db(), guildId, alice, fishCatch(SUM, 1));

    expect(feedback.personalBest?.previous.userId).toBe(alice);
    expect(feedback.personalBest?.previous.fishCatch.roll).toBe(0);
    expect(feedback.serverRecord).toBeNull();
  });

  it("junk never sets records", async () => {
    await saveCatch(db(), guildId, alice, fishCatch(BOOT, 0));
    const feedback = await saveCatch(db(), guildId, alice, fishCatch(BOOT, 3));

    expect(feedback).toEqual({ newSpecies: null, personalBest: null, serverRecord: null });
  });

  it("junk still counts towards the atlas", async () => {
    const feedback = await saveCatch(db(), guildId, alice, fishCatch(BOOT, 0));

    expect(feedback).toEqual({
      newSpecies: { caught: 1, total: 15 },
      personalBest: null,
      serverRecord: null,
    });
  });

  it("seasonal fish do not count towards the atlas", async () => {
    const seasonal = await saveCatch(db(), guildId, alice, fishCatch(XMAS_CARP, 0));
    const regular = await saveCatch(db(), guildId, alice, fishCatch(SUM, 0));

    expect(seasonal.newSpecies).toBeNull();
    expect(regular.newSpecies).toEqual({ caught: 1, total: 15 });
  });
});

databaseTests("fishing leaderboards", () => {
  it("best catches show each user's best non-junk catch", async () => {
    await saveCatch(db(), guildId, alice, fishCatch(SUM, 0));
    await saveCatch(db(), guildId, alice, fishCatch(GOLDFISH, -1));
    await saveCatch(db(), guildId, bob, fishCatch(SHARK, 0));
    await saveCatch(db(), guildId, bob, fishCatch(BOOT, 3));

    const best = await getBestCatches(db(), guildId, null, page);

    expect(best.map((row) => [row.userId, row.fishCatch.fish.id])).toEqual([
      [alice, GOLDFISH],
      [bob, SHARK],
    ]);
  });

  it("catch counts include junk", async () => {
    await saveCatch(db(), guildId, bob, fishCatch(BOOT, 0));
    await saveCatch(db(), guildId, bob, fishCatch(SUM, 0));
    await saveCatch(db(), guildId, alice, fishCatch(SUM, 0));

    expect(await getCatchCounts(db(), guildId, null, page)).toEqual([
      { userId: bob, count: 2 },
      { userId: alice, count: 1 },
    ]);
  });

  it("species records list the best catch per species", async () => {
    await saveCatch(db(), guildId, alice, fishCatch(SUM, 1));
    await saveCatch(db(), guildId, bob, fishCatch(SUM, 2));

    const records = await getSpeciesRecords(db(), guildId);
    const sum = records.find((row) => row.fish.id === SUM);
    const boot = records.find((row) => row.fish.id === BOOT);

    expect(sum?.record?.userId).toBe(bob);
    expect(boot).toBeUndefined();
  });

  it("trophies count held records and rare catches", async () => {
    await saveCatch(db(), guildId, alice, fishCatch(SUM, 2));
    await saveCatch(db(), guildId, alice, fishCatch(GOLDFISH, 0));
    await saveCatch(db(), guildId, bob, fishCatch(SHARK, 0));
    await saveCatch(db(), guildId, bob, fishCatch(SHARK, -1));

    const counts = await getTrophyCounts(db(), guildId);

    expect(counts.toSorted((a, b) => a.userId.localeCompare(b.userId))).toEqual([
      { userId: alice, records: 2, legendary: 1, rare: 0 },
      { userId: bob, records: 1, legendary: 0, rare: 2 },
    ]);
  });
});
