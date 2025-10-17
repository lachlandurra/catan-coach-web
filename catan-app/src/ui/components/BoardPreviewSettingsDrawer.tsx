"use client";

/**
 * @fileoverview Modal drawer that captures AI difficulty for the placement round.
 * Author: Lachlan Durra
 */

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { SegmentedControl } from "./SegmentedControl";
import { DIFFICULTY_META } from "./BoardPreview.constants";
import type { AiDifficulty } from "../state/usePlacementRound";

type BoardPreviewSettingsDrawerProps = {
  open: boolean;
  pendingDifficulty: AiDifficulty;
  onPendingChange: (difficulty: AiDifficulty) => void;
  onConfirm: () => void;
  onClose: () => void;
  canDismiss: boolean;
};

/** Difficulty selection dialog rendered via a portal to the document body. */
export const BoardPreviewSettingsDrawer = ({
  open,
  pendingDifficulty,
  onPendingChange,
  onConfirm,
  onClose,
  canDismiss,
}: BoardPreviewSettingsDrawerProps) => {
  const [mounted, setMounted] = useState(false);
  const headingId = useId();

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape" && canDismiss) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canDismiss, onClose, open]);

  // Prevent background scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, [open]);

  if (!open || !mounted) return null;

  // Render overlay and panel; click outside closes when allowed.
  const drawer = (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      onClick={(e) => {
        if (!canDismiss) return;
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Panel, centred relative to the viewport */}
      <div
        className="absolute left-1/2 top-1/2 w-[min(100vw-2rem,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-neutral-950 px-6 pb-8 pt-6 text-white shadow-2xl ring-1 ring-inset ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={headingId} className="text-base font-semibold text-white">
              Game setup
            </h2>
            <p className="mt-1 text-sm text-white/70">
              Choose a difficulty for the computer opponent. This locks in for the current placement
              round.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!canDismiss}
            aria-disabled={!canDismiss}
            className="inline-flex rounded-full border border-white/20 px-3 py-1 text-[12px] font-semibold uppercase tracking-wide text-white transition hover:bg-white/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            Close
          </button>
        </div>

        <section className="mt-6 flex flex-col gap-4 rounded-2xl bg-white/5 p-4 ring-1 ring-inset ring-white/10">
          <header className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/60">
                Difficulty
              </h3>
              <p className="text-sm text-white/80">{DIFFICULTY_META[pendingDifficulty].blurb}</p>
            </div>
          </header>
          <SegmentedControl
            options={(Object.keys(DIFFICULTY_META) as AiDifficulty[]).map((key) => ({
              key,
              label: DIFFICULTY_META[key].label,
              subtitle: DIFFICULTY_META[key].blurb,
            }))}
            valueKey={pendingDifficulty}
            onChange={(key) => onPendingChange(key as AiDifficulty)}
          />
        </section>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-neutral-900 shadow-sm transition hover:bg-white/90 active:scale-[0.97]"
          >
            Start
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(drawer, document.body);
};
