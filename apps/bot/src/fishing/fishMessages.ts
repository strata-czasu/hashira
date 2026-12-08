import { bold, subtext, userMention } from "discord.js";

import type { CatchFeedback, StoredCatch } from "./fishCatchService";
import type { FishCatch, SizeUnit } from "./fishSize";
import { eelBody, eelHead, eelTail, type FishId, type FishTableEntry } from "./fishTable";
import type { TrophyStanding } from "./fishTrophies";

const number = (value: number, digits: number) =>
  value.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const formatSize = (size: number, unit: SizeUnit) => {
  switch (unit) {
    case "g":
      if (size < 1_000) return `${number(size, 0)}g`;
      if (size < 1_000_000) return `${number(size / 1_000, 1)}kg`;
      return `${number(size / 1_000_000, 2)}t`;
    case "cm":
      if (size < 100) return `${number(size, 0)}cm`;
      return `${number(size / 100, 2)}m`;
    case "shoe":
      return number(size, 0);
  }
};

const sizeText = (fishCatch: FishCatch) => formatSize(fishCatch.size, fishCatch.fish.size.unit);

/** For old times' sake: these fishers still see their catches priced like the old payouts */
const MONEY_FISHERS = new Set(["352749523962953729"]);

const moneyText = (fishCatch: FishCatch) => `${fishCatch.score} $`;

/** How a catch's size is shown to the given fisher */
const amountTextFor = (userId: string) => (MONEY_FISHERS.has(userId) ? moneyText : sizeText);

type AmountText = (fishCatch: FishCatch) => string;

/** Bold, so the fish stands out from the rest of the message */
const caughtName = (fishCatch: FishCatch) => bold(fishCatch.fish.name.accusative);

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

const defaultCatchMessage = (fishCatch: FishCatch, amount: string) =>
  `Wyławiasz ${caughtName(fishCatch)} — ${amount}!`;

type CatchMessage = (fishCatch: FishCatch, amount: string) => string;

const CATCH_MESSAGES: Partial<Record<FishId, CatchMessage>> = {
  but: (fishCatch, amount) => `Wyławiasz ${caughtName(fishCatch)}. Rozmiar ${amount}.`,
  wonsz: (fishCatch, amount) =>
    `Wyławiasz ${caughtName(fishCatch)} (${amount}). Jest niebezpieczny, tudududu tududuu, jak Cię chapnął, tudududu tududuu...`,
  wegorz: (fishCatch, amount) => `Wyławiasz ${bold(makeEel(fishCatch))} — ${amount}!`,
};

/** Small notes under the catch, joined into one subtext line */
const feedbackNotes = (
  { newSpecies, personalBest, serverRecord }: CatchFeedback,
  amountText: AmountText,
) => {
  const notes: string[] = [];

  // A first catch of a species is trivially a record, so only beaten records are noted
  if (serverRecord?.previous) {
    const { userId, fishCatch } = serverRecord.previous;
    notes.push(`👑 rekord serwera (poprzedni ${amountText(fishCatch)}, ${userMention(userId)})`);
  } else if (personalBest) {
    notes.push(`📈 twój rekord (poprzedni ${amountText(personalBest.previous.fishCatch)})`);
  }

  if (newSpecies) {
    notes.push(`🆕 atlas ${newSpecies.caught}/${newSpecies.total}`);
  }

  return notes;
};

export const formatCatchMessage = (
  userId: string,
  fishCatch: FishCatch,
  feedback?: CatchFeedback,
) => {
  const amountText = amountTextFor(userId);
  const message = (CATCH_MESSAGES[fishCatch.fish.id] ?? defaultCatchMessage)(
    fishCatch,
    amountText(fishCatch),
  );
  const line = sizeLine(fishCatch);
  const firstLine = line ? `${message} ${line}` : message;
  const notes = feedback ? feedbackNotes(feedback, amountText) : [];
  return notes.length > 0 ? `${firstLine}\n${subtext(notes.join(" · "))}` : firstLine;
};

export const formatForcedCatchMessage = (user: string, fishCatch: FishCatch) =>
  `${user} został zmuszony do złowienia ${caughtName(fishCatch)} (${sizeText(fishCatch)})`;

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
