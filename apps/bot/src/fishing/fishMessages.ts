import type { FishCatch, SizeUnit } from "./fishSize";
import { eelBody, eelHead, eelTail, type FishId } from "./fishTable";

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

const BIG_CATCH_LINES = [
  { from: 0.999, line: "It's forfiter! Szwagier popatrz!" },
  { from: 0.975, line: "Fiu, fiu, ale potwór! Łowisz go?" },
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
  `Wyławiasz ${fishCatch.fish.name} — ${sizeText(fishCatch)}!`;

type CatchMessage = (fishCatch: FishCatch) => string;

const CATCH_MESSAGES: Partial<Record<FishId, CatchMessage>> = {
  but: (fishCatch) => `Wyławiasz buta. Rozmiar ${sizeText(fishCatch)}.`,
  wonsz: (fishCatch) =>
    `Wyławiasz ${fishCatch.fish.name} (${sizeText(fishCatch)}). Lepiej go wypuść.`,
  wegorz: (fishCatch) => `Wyławiasz ${makeEel(fishCatch)} — ${sizeText(fishCatch)}!`,
};

export const formatCatchMessage = (fishCatch: FishCatch) => {
  const message = (CATCH_MESSAGES[fishCatch.fish.id] ?? defaultCatchMessage)(fishCatch);
  const line = sizeLine(fishCatch);
  return line ? `${message} ${line}` : message;
};

export const formatForcedCatchMessage = (user: string, fishCatch: FishCatch) =>
  `${user} został zmuszony do złowienia ${fishCatch.fish.name} (${sizeText(fishCatch)})`;
