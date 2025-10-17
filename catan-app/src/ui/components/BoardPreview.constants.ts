"use client";

/**
 * @fileoverview Difficulty metadata for the board preview UI tiles.
 * Author: Lachlan Durra
 */

import type { AiDifficulty } from "../state/usePlacementRound";
/** Labels and styling cues for each AI difficulty knob. */
export const DIFFICULTY_META: Record<
  AiDifficulty,
  { label: string; blurb: string; accent: string }
> = {
  easy: {
    label: "Easy",
    blurb: "Random across all legal spots",
    accent: "#38bdf8",
  },
  medium: {
    label: "Medium",
    blurb: "Avoids weaker options",
    accent: "#f59e0b",
  },
  hard: {
    label: "Hard",
    blurb: "Picks the strongest option",
    accent: "#ef4444",
  },
};
