import { FISH_TABLE, type FishTableEntry } from "./fishTable";

export const TROPHY_POINTS = {
  /** Per species record currently held */
  record: 10,
  /** Per legendary catch, ever */
  legendary: 3,
  /** Per rare catch, ever */
  rare: 1,
} as const;

export const hasRecords = (fish: FishTableEntry) => fish.rarity !== "junk";

export const givesRecordPoints = (fish: FishTableEntry) => hasRecords(fish) && !fish.seasonal;

/** Seasonal fish are left out, so the atlas can be completed all year */
export const countsTowardsAtlas = (fish: FishTableEntry) => !fish.seasonal;

export const fishIdsWhere = (predicate: (fish: FishTableEntry) => boolean) =>
  FISH_TABLE.filter(predicate).map((fish) => fish.id);

export type TrophyCounts = {
  readonly userId: string;
  readonly records: number;
  readonly legendary: number;
  readonly rare: number;
};

export type TrophyStanding = TrophyCounts & { readonly points: number };

export const trophyPoints = ({ records, legendary, rare }: Omit<TrophyCounts, "userId">) =>
  records * TROPHY_POINTS.record + legendary * TROPHY_POINTS.legendary + rare * TROPHY_POINTS.rare;

export const rankTrophies = (counts: readonly TrophyCounts[]): TrophyStanding[] =>
  counts
    .map((count) => ({ ...count, points: trophyPoints(count) }))
    .filter((standing) => standing.points > 0)
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.records - a.records ||
        b.legendary - a.legendary ||
        a.userId.localeCompare(b.userId),
    );
