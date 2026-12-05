import type { SizeRange } from "./fishSize";

type FishName = {
  /** Shown in /ranking, "{nominative} — 19,0 kg" */
  readonly nominative: string;
  /** Shown when caught, "Wyławiasz {accusative}" */
  readonly accusative: string;
};

/** Emoji names read the same in every case */
const emojiName = (emoji: string): FishName => ({ nominative: emoji, accusative: emoji });

type FishSpec = {
  readonly name: FishName;
  /** Hidden ranking score, from the smallest to the biggest catch */
  readonly score: { readonly min: number; readonly max: number };
  readonly weight: number;
  /** Junk never counts for records or trophies */
  readonly rarity: FishRarity;
  /** Seasonal records give no trophy points, so they cannot be held all year */
  readonly seasonal?: boolean;
  readonly size: SizeRange;
};

export type FishRarity = "junk" | "common" | "rare" | "legendary";

const lizardFish = "<:ryboszczurka1:1393271454547710223><:ryboszczurka2:1393271478111309834>";
const catFish = "<:kotoryba1:1370101554425630821><:kotoryba2:1370109036279894108>";
const halloweenCarp = "<:jpipbpipny:1431461464635342979><:karas:1431461466132840518>";
const xmasCarp = "<:wigilijny:1445359371549802556><:karp:1445359373307347014>";
const xmasFish = "<:cho:1446663458501296191><:inka:1446663528285999254>";
const goldFish = "<:zlota:1495530142771187945><:rybka:1495530154015981568>";

export const eelTail = "<:we:1496502297331503225>";
export const eelBody = "<:go:1496502347579265055>";
export const eelHead = "<:rz:1496502359197749268>";
const eel = eelTail + eelBody + eelHead;

// Sorted by the average score. Sizes are typical ranges (95% of catches), not caps.
const FISH = {
  wonsz: {
    name: { nominative: "wonsz żeczny", accusative: "wonsza żecznego" },
    score: { min: -130, max: -70 },
    weight: 1,
    rarity: "junk",
    size: { min: 60, max: 180, unit: "cm" },
  },
  ryboszczurka: {
    name: emojiName(lizardFish),
    score: { min: -30, max: -10 },
    weight: 1,
    rarity: "junk",
    size: { min: 400, max: 2_500, unit: "g" },
  },
  but: {
    name: { nominative: "but", accusative: "buta" },
    score: { min: 1, max: 1 },
    weight: 1,
    rarity: "junk",
    size: { min: 36, max: 47, unit: "shoe" },
  },
  karas: {
    name: { nominative: "karaś", accusative: "karasia" },
    score: { min: 30, max: 60 },
    weight: 34,
    rarity: "common",
    size: { min: 150, max: 1_200, unit: "g" },
  },
  "karas-halloween": {
    name: emojiName(halloweenCarp),
    score: { min: 10, max: 90 },
    weight: 0,
    rarity: "common",
    seasonal: true,
    size: { min: 1_000, max: 6_000, unit: "g" },
  },
  "karp-wigilijny": {
    name: emojiName(xmasCarp),
    score: { min: 10, max: 90 },
    weight: 0,
    rarity: "common",
    seasonal: true,
    size: { min: 1_000, max: 6_000, unit: "g" },
  },
  sledz: {
    name: { nominative: "śledź", accusative: "śledzia" },
    score: { min: 50, max: 80 },
    weight: 18,
    rarity: "common",
    size: { min: 100, max: 400, unit: "g" },
  },
  dorsz: {
    name: { nominative: "dorsz", accusative: "dorsza" },
    score: { min: 60, max: 90 },
    weight: 15,
    rarity: "common",
    size: { min: 1_500, max: 12_000, unit: "g" },
  },
  pstrag: {
    name: { nominative: "pstrąg", accusative: "pstrąga" },
    score: { min: 80, max: 110 },
    weight: 10,
    rarity: "common",
    size: { min: 300, max: 3_000, unit: "g" },
  },
  szczupak: {
    name: { nominative: "szczupak :crown:", accusative: "szczupaka :crown:" },
    score: { min: 90, max: 110 },
    weight: 10,
    rarity: "common",
    size: { min: 1_000, max: 8_000, unit: "g" },
  },
  sum: {
    name: { nominative: "sum", accusative: "suma" },
    score: { min: 110, max: 130 },
    weight: 10,
    rarity: "common",
    size: { min: 8_000, max: 45_000, unit: "g" },
  },
  rekin: {
    name: { nominative: "rekin", accusative: "rekina" },
    score: { min: 150, max: 180 },
    weight: 2,
    rarity: "rare",
    size: { min: 20_000, max: 250_000, unit: "g" },
  },
  choinka: {
    name: emojiName(xmasFish),
    score: { min: 120, max: 220 },
    weight: 0,
    rarity: "rare",
    seasonal: true,
    size: { min: 500, max: 3_000, unit: "g" },
  },
  kotoryba: {
    name: emojiName(catFish),
    score: { min: 200, max: 254 },
    weight: 1,
    rarity: "legendary",
    size: { min: 2_000, max: 8_000, unit: "g" },
  },
  wegorz: {
    name: emojiName(eel),
    score: { min: 200, max: 300 },
    weight: 1,
    rarity: "legendary",
    size: { min: 50, max: 150, unit: "cm" },
  },
  halibut: {
    name: { nominative: "halibut", accusative: "halibuta" },
    score: { min: 270, max: 330 },
    weight: 1,
    rarity: "legendary",
    size: { min: 5_000, max: 100_000, unit: "g" },
  },
  "zlota-rybka": {
    name: emojiName(goldFish),
    score: { min: 430, max: 777 },
    weight: 1,
    rarity: "legendary",
    size: { min: 20, max: 300, unit: "g" },
  },
  "bombardiro-crocodilo": {
    name: { nominative: "bombardiro crocodilo", accusative: "bombardiro crocodilo" },
    score: { min: 900, max: 1100 },
    weight: 1,
    rarity: "legendary",
    size: { min: 500_000, max: 3_000_000, unit: "g" },
  },
} satisfies Record<string, FishSpec>;

export type FishId = keyof typeof FISH;

export type FishTableEntry = FishSpec & { readonly id: FishId };

export const FISH_TABLE: readonly [FishTableEntry, ...FishTableEntry[]] = Object.entries(FISH).map(
  ([id, fish]): FishTableEntry => ({
    id: id as FishId,
    ...fish,
  }),
) as [FishTableEntry, ...FishTableEntry[]];

export const getFishById = (id: string) => FISH_TABLE.find((fish) => fish.id === id) ?? null;
