import type { FishTableEntry } from "./fishTable";

export type SizeUnit = "g" | "cm" | "shoe";

/**
 * Typical size range of a fish. `min` and `max` are the 2.5th and 97.5th
 * percentiles of a log-normal distribution, so 95% of catches land between
 * them. Sizes outside the range are possible and deliberately uncapped.
 */
export type SizeRange = {
  readonly min: number;
  readonly max: number;
  readonly unit: SizeUnit;
};

export type FishCatch<F extends FishTableEntry = FishTableEntry> = {
  readonly fish: F;
  /** Standard normal roll that size and percentile derive from */
  readonly roll: number;
  readonly size: number;
  /** Where this catch falls among all catches of the same fish, 0–1. */
  readonly percentile: number;
  /** Hidden ranking score, the fish's score range scaled by percentile. */
  readonly score: number;
};

const Z_97_5 = 1.959963984540054;

export const sampleStandardNormal = (random: () => number = Math.random) => {
  // Box-Muller; 1 - random() keeps the logarithm argument in (0, 1]
  const u1 = 1 - random();
  const u2 = random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
};

// Abramowitz & Stegun 7.1.26, absolute error below 1.5e-7
const erf = (x: number) => {
  const sign = Math.sign(x);
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly =
    t *
    (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return sign * (1 - poly * Math.exp(-x * x));
};

export const normalCdf = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

export const sizeAtZ = ({ min, max }: SizeRange, z: number) => {
  const median = Math.sqrt(min * max);
  const sigma = Math.log(max / min) / (2 * Z_97_5);
  return median * Math.exp(sigma * z);
};

/** Rebuilds a catch from its stored roll, using the fish's current size range */
export const catchFromRoll = <F extends FishTableEntry>(fish: F, roll: number): FishCatch<F> => {
  const percentile = normalCdf(roll);

  return {
    fish,
    roll,
    size: sizeAtZ(fish.size, roll),
    percentile,
    score: Math.round(fish.score.min + (fish.score.max - fish.score.min) * percentile),
  };
};

export const rollCatch = <F extends FishTableEntry>(
  fish: F,
  random: () => number = Math.random,
): FishCatch<F> => catchFromRoll(fish, sampleStandardNormal(random));
