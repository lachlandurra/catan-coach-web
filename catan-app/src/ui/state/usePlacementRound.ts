/**
 * @fileoverview Hook that encapsulates the opening settlement placement rules and AI turns.
 * Author: Lachlan Durra
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildNeighbourTable, isVertexLegal, type GameBoard } from "@core/board";
import { PlacementSimulator, ScoringEngine } from "@core/scoring";
import type { AIDifficulty } from "@core/scoring";

// this hook owns the opening placement mini-game (coin toss, snake order, legality, ai picks)
// keeps all the crunchy rules local so the UI can stay light and just render state

export type PlayerId = "human" | "computer";

export type AiDifficulty = AIDifficulty;

export type PlacementRecord = {
  player: PlayerId; // who claimed the spot
  vertexId: number; // vertex id or -1 when we had to skip
};

export type PlacementRoundState = {
  sequence: PlayerId[]; // cached snake order for the four steps
  placements: PlacementRecord[]; // timeline of actual placements so far
  occupants: Record<number, PlayerId>; // map of vertex -> player for fast lookups
  firstPlayer: PlayerId; // coin toss result we surface in the UI
};

export type PlacementRoundSnapshot = PlacementRoundState & {
  currentPlayer: PlayerId | null; // null once the draft is over
  isComplete: boolean; // makes the render logic dead simple
};

export type PlacementResult =
  | { ok: true; player: PlayerId; vertexId: number }
  | { ok: false; reason: string }; // let callers know why we rejected the move

export type UsePlacementRoundOptions = {
  randomFn?: () => number; // inject a deterministic rng when testing
  aiDelayMs?: number; // tweak how “thoughtful” the AI feels
  aiDifficulty?: AiDifficulty;
};

/** Straight Catan starter snake: whoever goes first also goes fourth. */
export const createSequence = (firstPlayer: PlayerId): PlayerId[] => {
  const second = firstPlayer === "human" ? "computer" : "human";
  return [firstPlayer, second, second, firstPlayer];
};

const defaultRandom = () => Math.random(); // Wrapped so we can swap it out without rewriting logic.

/** Build the initial placement state including coin toss for the starting player. */
const createInitialState = (randomFn: () => number): PlacementRoundState => {
  const firstPlayer: PlayerId = randomFn() < 0.5 ? "human" : "computer";
  return {
    firstPlayer,
    sequence: createSequence(firstPlayer),
    placements: [],
    occupants: {},
  };
};

/** Append a skipped placement when a player has no legal options. */
const advanceWithSkip = (state: PlacementRoundState): PlacementRoundState => {
  if (state.placements.length >= state.sequence.length) {
    return state;
  }
  const player = state.sequence[state.placements.length];
  return {
    ...state,
    placements: [...state.placements, { player, vertexId: -1 }],
  };
};

/**
 * Drive the placement round state machine and expose helpers for UI interaction.
 */
export const usePlacementRound = (
  board: GameBoard,
  options?: UsePlacementRoundOptions,
): PlacementRoundSnapshot & {
  canPlace: (vertexId: number) => boolean;
  placeCurrentPlayer: (vertexId: number) => PlacementResult;
  legalVertexIds: () => number[];
} => {
  const randomRef = useRef(options?.randomFn ?? defaultRandom); // lock the rng for the whole round
  const aiDelay = options?.aiDelayMs ?? 600; // default half second to make the bot feel alive
  const difficulty = options?.aiDifficulty ?? "easy";

  const neighbours = useMemo(() => buildNeighbourTable(board), [board]);
  const vertexIds = useMemo(() => board.vertices.map((vertex) => vertex.id), [board]);
  const vertexIdSet = useMemo(() => new Set(vertexIds), [vertexIds]);
  const scoringEngine = useMemo(() => new ScoringEngine(), []);

  const [state, setState] = useState<PlacementRoundState>(() =>
    createInitialState(randomRef.current),
  );

  const targetLength = useMemo(() => state.sequence.length, [state.sequence]);
  const placementsCount = state.placements.length;
  const isComplete = placementsCount >= targetLength;
  const currentPlayer = isComplete ? null : state.sequence[placementsCount];

  const canPlace = useCallback(
    (vertexId: number) => {
      if (isComplete) {
        return false;
      }
      return isVertexLegal(vertexId, state.occupants, neighbours, vertexIdSet);
    },
    [isComplete, neighbours, state.occupants, vertexIdSet],
  );

  const placeCurrentPlayer = useCallback(
    (vertexId: number): PlacementResult => {
      if (isComplete) {
        return { ok: false, reason: "Placement phase is complete." };
      }
      if (!canPlace(vertexId)) {
        return { ok: false, reason: "That vertex is not available." };
      }

      // human path: UI collects the vertex id and calls this directly when it is their turn
      // once we get here we know the spot is legal, so record it and advance the turn
      setState((prev) => {
        // re-check inside state setter in case someone else moved while we were waiting
        if (prev.placements.length >= prev.sequence.length) {
          return prev;
        }
        const player = prev.sequence[prev.placements.length];
        const nextPlacements = [...prev.placements, { player, vertexId }];
        const nextOccupants = { ...prev.occupants, [vertexId]: player };
        return {
          ...prev,
          placements: nextPlacements,
          occupants: nextOccupants,
        };
      });

      return { ok: true, player: currentPlayer ?? "human", vertexId };
    },
    [canPlace, currentPlayer, isComplete],
  );

  const legalVertexIds = useCallback(
    () => vertexIds.filter((vertexId) => canPlace(vertexId)),
    [canPlace, vertexIds],
  );

  const aiTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // cancel any old timers so we don’t double-trigger the bot
    if (aiTimeoutRef.current) {
      clearTimeout(aiTimeoutRef.current);
      aiTimeoutRef.current = null;
    }

    if (isComplete || currentPlayer !== "computer") {
      return;
    }

    aiTimeoutRef.current = setTimeout(() => {
      aiTimeoutRef.current = null;

      const legal = legalVertexIds();
      if (legal.length === 0) {
        setState((prev) => advanceWithSkip(prev));
        return;
      }

      let choice: number | undefined;

      // Build simulator view of the current state once here
      const settlements: Record<PlayerId, number[]> = { human: [], computer: [] };
      Object.entries(state.occupants).forEach(([vertexId, owner]) => {
        settlements[owner].push(Number(vertexId));
      });

      const simulator = new PlacementSimulator<PlayerId>({
        board,
        players: [
          { id: "human", settlements: settlements.human },
          { id: "computer", settlements: settlements.computer },
        ],
        occupants: state.occupants,
        scoringEngine,
        neighbours,
      });

      if (difficulty === "hard") {
        // Always pick the best available placement
        const best = simulator.chooseBestVertex("computer");
        if (best >= 0 && legal.includes(best)) {
          choice = best;
        }
      } else if (difficulty === "medium") {
        // Rank all legal placements, exclude the bottom 40 percent,
        // pick randomly from the remaining stronger options.
        const ranked = simulator
          .rankVerticesForPlayer("computer")
          .filter((r) => legal.includes(r.vertexId));

        if (ranked.length > 0) {
          const keepCount = Math.max(1, Math.ceil(ranked.length * 0.6)); // top 60 percent
          const shortlist = ranked.slice(0, keepCount);
          const idx = Math.floor(randomRef.current() * shortlist.length);
          choice = shortlist[idx]?.vertexId;
        }
      }

      // Easy or any fallback, pick uniformly from all legal options
      if (choice === undefined) {
        const choiceIndex = Math.floor(randomRef.current() * legal.length);
        choice = legal[choiceIndex];
      }

      if (choice === undefined) {
        setState((prev) => advanceWithSkip(prev));
        return;
      }

      const result = placeCurrentPlayer(choice);
      if (!result.ok) {
        setState((prev) => advanceWithSkip(prev));
      }
    }, aiDelay);

    return () => {
      if (aiTimeoutRef.current) {
        clearTimeout(aiTimeoutRef.current);
        aiTimeoutRef.current = null;
      }
    };
  }, [
    aiDelay,
    board,
    currentPlayer,
    difficulty,
    isComplete,
    legalVertexIds,
    neighbours,
    placeCurrentPlayer,
    scoringEngine,
    state.occupants,
  ]);

  return {
    ...state,
    currentPlayer,
    isComplete,
    canPlace,
    placeCurrentPlayer,
    legalVertexIds,
  };
};
export type PlacementController = ReturnType<typeof usePlacementRound>; // handy alias for consumers/tests
