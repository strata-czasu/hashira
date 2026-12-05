import { userMention } from "discord.js";

import type { CatchFeedback, StoredCatch } from "./fishCatchService";
import type { FishCatch, SizeUnit } from "./fishSize";
import { eelBody, eelHead, eelTail, type FishId, type FishTableEntry } from "./fishTable";
import type { TrophyStanding } from "./fishTrophies";

const number = (value: number, digits: number) =>
  value.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const formatSize = (size: number, unit: SizeUnit) => {
  switch (unit) {
    case "g":
      if (size < 1_000) return `${number(size, 0)} g`;
      if (size < 1_000_000) return `${number(size / 1_000, 1)} kg`;
      return `${number(size / 1_000_000, 2)} t`;
    case "cm":
      if (size < 100) return `${number(size, 0)} cm`;
      return `${number(size / 100, 2)} m`;
    case "shoe":
      return number(size, 0);
  }
};

const sizeText = (fishCatch: FishCatch) => formatSize(fishCatch.size, fishCatch.fish.size.unit);

const OKAZ_FROM = 0.975;

const BIG_CATCH_LINES = [
  { from: 0.999, line: "It's forfiter! Szwagier popatrz!" },
  { from: OKAZ_FROM, line: "Fiu, fiu, ale potwór! Łowisz go?" },
] as const;

const TINY_CATCH_BELOW = 0.1;
const TINY_CATCH_LINE = "Mały, ale Twój! 🤏";

const sizeLine = ({ percentile }: FishCatch) => {
  if (percentile < TINY_CATCH_BELOW) return TINY_CATCH_LINE;
  return BIG_CATCH_LINES.find(({ from }) => percentile >= from)?.line ?? null;
};

const MAX_EEL_SEGMENTS = 60;

const makeEel = (fishCatch: FishCatch) => {
  const segments = Math.round((10 * fishCatch.size) / fishCatch.fish.size.max);
  const length = Math.min(MAX_EEL_SEGMENTS, Math.max(1, segments));
  return eelTail + eelBody.repeat(length) + eelHead;
};

const defaultCatchMessage = (fishCatch: FishCatch) =>
  `Wyławiasz ${fishCatch.fish.name.accusative} — ${sizeText(fishCatch)}!`;

type CatchMessage = (fishCatch: FishCatch) => string;

const CATCH_MESSAGES: Partial<Record<FishId, CatchMessage>> = {
  but: (fishCatch) => `Wyławiasz buta. Rozmiar ${sizeText(fishCatch)}.`,
  wonsz: (fishCatch) =>
    `Wyławiasz ${fishCatch.fish.name.accusative} (${sizeText(fishCatch)}). Jest niebezpieczny, tudududu tududuu, jak Cię chapnął, tudududu tududuu...`,
  wegorz: (fishCatch) => `Wyławiasz ${makeEel(fishCatch)} — ${sizeText(fishCatch)}!`,
};

const formatFeedback = ({ newSpecies, personalBest, serverRecord }: CatchFeedback) => {
  const lines: string[] = [];

  if (serverRecord?.previous) {
    const { userId, fishCatch } = serverRecord.previous;
    lines.push(`Nowy rekord serwera! Poprzedni: ${sizeText(fishCatch)} (${userMention(userId)})`);
  } else if (serverRecord) {
    lines.push("Nowy rekord serwera!");
  } else if (personalBest) {
    lines.push(`Twój nowy rekord! Poprzedni: ${sizeText(personalBest.previous.fishCatch)}`);
  }

  if (newSpecies) {
    lines.push(`Nowy gatunek w atlasie! (${newSpecies.caught}/${newSpecies.total})`);
  }

  return lines;
};

export const formatCatchMessage = (fishCatch: FishCatch, feedback?: CatchFeedback) => {
  const message = (CATCH_MESSAGES[fishCatch.fish.id] ?? defaultCatchMessage)(fishCatch);
  const line = sizeLine(fishCatch);
  const firstLine = line ? `${message} ${line}` : message;
  return [firstLine, ...(feedback ? formatFeedback(feedback) : [])].join("\n");
};

export const formatForcedCatchMessage = (user: string, fishCatch: FishCatch) =>
  `${user} został zmuszony do złowienia ${fishCatch.fish.name.accusative} (${sizeText(fishCatch)})`;

// Leaderboard (/ranking wędka)

export const FISH_RANKING_TITLES = {
  okazy: "Najlepsze okazy",
  trofea: "Trofea wędkarskie",
  rekordy: "Rekordy gatunków",
  polowy: "Liczba połowów",
} as const;

export const FISH_PERIOD_LABELS = {
  dzis: "Dziś",
  tydzien: "Ten tydzień",
  wszystko: "Od początku",
} as const;

const catchSummary = (fishCatch: FishCatch) =>
  `${fishCatch.fish.name.nominative}, ${sizeText(fishCatch)}${fishCatch.percentile >= OKAZ_FROM ? " ✨" : ""}`;

export const formatBestCatchRow = (index: number, { userId, fishCatch }: StoredCatch) =>
  `${index}\\. ${userMention(userId)} — ${catchSummary(fishCatch)}`;

export const formatTrophyRow = (index: number, standing: TrophyStanding) =>
  `${index}\\. ${userMention(standing.userId)} — ${standing.points} pkt ` +
  `[👑 ${standing.records} · 🌟 ${standing.legendary} · 💎 ${standing.rare}]`;

export const TROPHY_LEGEND = "👑 rekordy · 🌟 legendarne · 💎 rzadkie";

export const formatRecordRow = (fish: FishTableEntry, record: StoredCatch | null) =>
  record
    ? `${fish.name.nominative} — ${sizeText(record.fishCatch)} · ${userMention(record.userId)}`
    : `${fish.name.nominative} — brak`;

export const formatCatchCountRow = (index: number, userId: string, count: number) =>
  `${index}\\. ${userMention(userId)} — ${count.toLocaleString("pl-PL")} 🎣`;
