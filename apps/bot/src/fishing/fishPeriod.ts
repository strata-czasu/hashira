import { TZDate } from "@date-fns/tz";
import { startOfDay, startOfWeek } from "date-fns";

import { TZ } from "../specializedConstants";
import { FISH_PERIOD_LABELS, FISH_RANKING_TITLES } from "./fishMessages";

export type FishRankingView = keyof typeof FISH_RANKING_TITLES;
export type FishPeriod = keyof typeof FISH_PERIOD_LABELS;

export const FISH_RANKING_VIEWS = Object.keys(FISH_RANKING_TITLES) as FishRankingView[];
export const FISH_PERIODS = Object.keys(FISH_PERIOD_LABELS) as FishPeriod[];

export const isFishRankingView = (value: string): value is FishRankingView =>
  value in FISH_RANKING_TITLES;
export const isFishPeriod = (value: string): value is FishPeriod => value in FISH_PERIOD_LABELS;

/** Start of the period in Warsaw time, null for all time */
export const periodStart = (period: FishPeriod, now = new Date()) => {
  const local = new TZDate(now, TZ);
  switch (period) {
    case "dzis":
      return new Date(startOfDay(local).getTime());
    case "tydzien":
      return new Date(startOfWeek(local, { weekStartsOn: 1 }).getTime());
    case "wszystko":
      return null;
  }
};
