"use client";

/**
 * @fileoverview Header controls for the board preview, including seed and difficulty actions.
 * Author: Lachlan Durra
 */

import type { ReactNode } from "react";
import { DIFFICULTY_META } from "./BoardPreview.constants";
import type { AiDifficulty } from "../state/usePlacementRound";

type BoardPreviewHeaderProps = {
  difficulty: AiDifficulty | null;
  onEdit: () => void;
  seed: string;
  onCopyLink: () => void;
  copyState: "idle" | "copied" | "error";
  onRollSeed: () => void;
};

/** Tiny badge used for the difficulty readout in the header. */
const Chip = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-white/90">
    {children}
  </span>
);

/** Prominent seed badge to reinforce shareable board state. */
const SeedBadge = ({ seed }: { seed: string }) => (
  <span className="flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/80 ring-1 ring-inset ring-white/10">
    Seed&nbsp;
    <span className="font-mono tracking-[0.14em] text-white">{seed.toUpperCase()}</span>
  </span>
);

/** Displays seed info, copy controls, and difficulty actions for the board preview. */
export const BoardPreviewHeader = ({
  difficulty,
  onEdit,
  seed,
  onCopyLink,
  copyState,
  onRollSeed,
}: BoardPreviewHeaderProps) => {
  const difficultyMeta = difficulty ? DIFFICULTY_META[difficulty] : null;
  const copyMessage =
    copyState === "copied" ? "Link copied" : copyState === "error" ? "Copy failed" : null;

  return (
    <header className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl bg-neutral-900/90 px-4 py-3 text-white shadow-sm ring-1 ring-inset ring-neutral-800">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
          Setup
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-white">Starting placements</span>
          <SeedBadge seed={seed} />
        </div>
      </div>

      <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRollSeed}
            className="rounded-full border border-white/20 px-3 py-1 text-[12px] font-semibold uppercase tracking-wide text-white transition hover:bg-white/10 active:scale-[0.98]"
          >
            New board
          </button>
          <button
            type="button"
            onClick={onCopyLink}
            className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold uppercase tracking-wide text-neutral-900 shadow-sm transition hover:bg-white/90 active:scale-[0.98]"
          >
            Copy link
          </button>
        </div>
        {copyMessage && (
          <span
            className={`text-[11px] font-medium uppercase tracking-wide ${
              copyState === "copied" ? "text-emerald-300" : "text-rose-300"
            }`}
            role="status"
            aria-live="polite"
          >
            {copyMessage}
          </span>
        )}
        <div className="flex items-center gap-2">
          {difficultyMeta ? (
            <Chip>{difficultyMeta.label}</Chip>
          ) : (
            <span className="text-[12px] font-medium uppercase tracking-wide text-white/70">
              Difficulty not set
            </span>
          )}
          <button
            type="button"
            onClick={onEdit}
            className="rounded-full border border-white/20 px-3 py-1 text-[12px] font-semibold uppercase tracking-wide text-white transition hover:bg-white/10 active:scale-[0.98]"
          >
            {difficultyMeta ? "Edit" : "Choose"}
          </button>
        </div>
      </div>
    </header>
  );
};
