"use client";

/**
 * @fileoverview Container component wiring the board preview flow, seed synchronisation, and AI setup.
 * Author: Lachlan Durra
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { buildBoardFromSeed } from "@core/board";
import { createSeededRandom, generateSeed } from "@core/random";
import { PlacementProvider } from "../state/PlacementContext";
import type { AiDifficulty } from "../state/usePlacementRound";
import { BoardPreviewLive } from "./BoardPreviewLive";
import type { BoardPreviewProps } from "./BoardPreview.types";
import { BoardPreviewHeader } from "./BoardPreviewHeader";
import { BoardPreviewSettingsDrawer } from "./BoardPreviewSettingsDrawer";

/** Clean and normalise seed strings sourced from props or query params. */
const normaliseSeed = (value?: string | null): string | null => {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.toLowerCase();
};

export const BoardPreview = ({ initialSeed }: BoardPreviewProps) => {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const [seed, setSeed] = useState<string>(() => normaliseSeed(initialSeed) ?? generateSeed());
  const [difficulty, setDifficulty] = useState<AiDifficulty | null>(null);
  const [pendingDifficulty, setPendingDifficulty] = useState<AiDifficulty>("easy");
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const board = useMemo(() => buildBoardFromSeed(seed, 70), [seed]);
  const placementRandom = useMemo(() => createSeededRandom(`${seed}:placements`), [seed]);

  const searchSeed = normaliseSeed(searchParams.get("seed"));
  const searchParamsString = useMemo(() => searchParams.toString(), [searchParams]);
  const lastSearchSeedRef = useRef<string | null>(searchSeed);

  useEffect(() => {
    if (searchSeed === lastSearchSeedRef.current) {
      return;
    }
    lastSearchSeedRef.current = searchSeed;
    if (searchSeed) {
      setSeed((current) => (current === searchSeed ? current : searchSeed));
      setDifficulty(null);
      setPendingDifficulty("easy");
    }
  }, [searchSeed]);

  useEffect(() => {
    setCopyState("idle");
  }, [seed]);

  useEffect(() => {
    if (!pathname) {
      return;
    }
    if (searchSeed === seed) {
      return;
    }

    const nextParams = new URLSearchParams(searchParamsString);
    nextParams.set("seed", seed);
    const query = nextParams.toString();
    const target = query ? `${pathname}?${query}` : pathname;
    router.replace(target, { scroll: false });
  }, [pathname, router, searchParamsString, seed, searchSeed]);

  useEffect(
    () => () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    },
    [],
  );

  /** Debounce helper that returns copy status to idle after a short delay. */
  const scheduleCopyReset = useCallback(() => {
    if (copyTimeoutRef.current) {
      clearTimeout(copyTimeoutRef.current);
    }
    copyTimeoutRef.current = setTimeout(() => {
      setCopyState("idle");
      copyTimeoutRef.current = null;
    }, 2400);
  }, []);

  /** Copy the current seed URL to the clipboard, with a fallback workaround. */
  const handleCopyLink = useCallback(async () => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    params.set("seed", seed);
    const query = params.toString();
    const shareUrl = `${window.location.origin}${pathname}${query ? `?${query}` : ""}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("copied");
    } catch (copyError) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("Clipboard write failed; trying fallback copy strategy.", copyError);
      }
      try {
        const fallback = document.createElement("textarea");
        fallback.value = shareUrl;
        fallback.setAttribute("readonly", "");
        fallback.style.position = "absolute";
        fallback.style.left = "-9999px";
        document.body.appendChild(fallback);
        fallback.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(fallback);
        setCopyState(ok ? "copied" : "error");
      } catch {
        setCopyState("error");
      }
    }

    scheduleCopyReset();
  }, [pathname, scheduleCopyReset, searchParams, seed]);

  /** Roll a fresh seed while keeping difficulty configuration in sync. */
  const handleNewSeed = useCallback(() => {
    let nextSeed = generateSeed();
    if (nextSeed === seed) {
      nextSeed = generateSeed();
    }
    setSeed(nextSeed);
    setDifficulty(null);
    setPendingDifficulty("easy");
  }, [seed]);

  useEffect(() => {
    if (difficulty === null) {
      setSettingsOpen(true);
    } else {
      setPendingDifficulty(difficulty);
    }
  }, [difficulty]);

  const handlePendingDifficultyChange = useCallback((value: AiDifficulty) => {
    setPendingDifficulty(value);
  }, []);

  const handleDrawerConfirm = useCallback(() => {
    setDifficulty(pendingDifficulty);
    setSettingsOpen(false);
  }, [pendingDifficulty]);

  const handleDrawerDismiss = useCallback(() => {
    if (difficulty) {
      setPendingDifficulty(difficulty);
      setSettingsOpen(false);
    }
  }, [difficulty]);

  const drawerOpen = settingsOpen || difficulty === null;
  const allowDismiss = difficulty !== null;

  return (
    <PlacementProvider key={seed}>
      <div className="flex w-full flex-col gap-6">
        <BoardPreviewHeader
          difficulty={difficulty}
          onEdit={() => setSettingsOpen(true)}
          seed={seed}
          onCopyLink={handleCopyLink}
          copyState={copyState}
          onRollSeed={handleNewSeed}
        />
        {difficulty ? (
          <BoardPreviewLive
            key={`${seed}-${difficulty}`}
            board={board}
            difficulty={difficulty}
            randomFn={placementRandom}
          />
        ) : (
          <div className="flex min-h-[460px] items-center justify-center rounded-3xl bg-neutral-900/80 p-10 text-center text-sm text-white/70">
            Choose a difficulty to begin the placement round.
          </div>
        )}
      </div>
      <BoardPreviewSettingsDrawer
        open={drawerOpen}
        pendingDifficulty={pendingDifficulty}
        onPendingChange={handlePendingDifficultyChange}
        onConfirm={handleDrawerConfirm}
        onClose={handleDrawerDismiss}
        canDismiss={allowDismiss}
      />
    </PlacementProvider>
  );
};

export default BoardPreview;
