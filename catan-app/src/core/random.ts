/**
 * @fileoverview Deterministic random number generation utilities.
 * Author: Lachlan Durra
 */

// Utilities for deterministic randomness: turn any seed string into a repeatable number generator
// and hand out short, human-friendly seed ids for shareable links.
export type RandomSource = () => number;

const toUint32 = (value: number): number => {
  // Squash whatever value we were given into the 0..2^32-1 range so the PRNG math stays stable.
  if (!Number.isFinite(value)) {
    return 0;
  }
  return (value >>> 0) >>> 0;
};

const fnv1aHash = (input: string): number => {
  // Run the seed through the FNV-1a hash. The constants come from the original FNV spec:
  // 0x811c9dc5 is the standard 32-bit offset basis, and 0x01000193 is its recommended prime multiplier.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return toUint32(hash);
};

const initialSeedFromInput = (seed: string | number): number => {
  if (typeof seed === "number") {
    return toUint32(Math.floor(seed));
  }
  // Any non-numeric seed flows through FNV hashing so words/UUIDs still yield deterministic boards.
  return fnv1aHash(String(seed));
};

export const createMulberry32 = (seed: number): RandomSource => {
  // Mulberry32: fast, 2^32-period PRNG good enough for reproducible shuffles.
  let state = seed >>> 0;
  return () => {
    // 0x6d2b79f5 is the constant suggested by the Mulberry32 author. it walks the full 32-bit space.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const createSeededRandom = (seed: string | number): RandomSource => {
  const initial = initialSeedFromInput(seed);
  // 0x1f123bb5 is an arbitrary but memorable hex string
  return createMulberry32(initial === 0 ? 0x1f123bb5 : initial);
};

export const generateSeed = (length = 8): string => {
  // friendly share code: base36, zero padded so URLs stay consistent.
  const max = 36 ** length;
  const value = Math.floor(Math.random() * max);
  return value.toString(36).padStart(length, "0");
};
