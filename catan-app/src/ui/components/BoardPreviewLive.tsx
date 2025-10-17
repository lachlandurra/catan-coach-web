"use client";

/**
 * @fileoverview Live board preview experience handling placement turns and insight generation.
 * Author: Lachlan Durra
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildNeighbourTable, type GameBoard } from "@core/board";
import {
  PlacementSimulator,
  ScoringEngine,
  breakdownTotal,
  resourceYieldForVertex,
  buildPlacementInsights,
  type PlacementEvaluationSummary,
} from "@core/scoring";
import type { RandomSource } from "@core/random";
import { HexBoardCanvas } from "./HexBoardCanvas";
import { PlacementInsightsPanel } from "./PlacementInsightsPanel";
import { BoardPreviewStepRail, type StepId } from "./BoardPreviewStepRail";
import { DIFFICULTY_META } from "./BoardPreview.constants";
import { usePlacement } from "../state/PlacementContext";
import { usePlacementRound, type AiDifficulty, type PlayerId } from "../state/usePlacementRound";

type BoardPreviewLiveProps = {
  board: GameBoard;
  difficulty: AiDifficulty;
  randomFn?: RandomSource;
};

/** Orchestrates the seeded placement flow and renders the interactive board + insights. */
export const BoardPreviewLive = ({ board, difficulty, randomFn }: BoardPreviewLiveProps) => {
  const placement = usePlacement();
  const {
    currentPlayer,
    isComplete,
    firstPlayer,
    placements,
    occupants,
    canPlace,
    placeCurrentPlayer,
    sequence,
    legalVertexIds,
  } = usePlacementRound(board, { aiDifficulty: difficulty, randomFn });

  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState<StepId>("placement");

  const humanPlacements = useMemo(
    () => placements.filter((p) => p.player === "human" && p.vertexId >= 0).map((p) => p.vertexId),
    [placements],
  );
  const computerPlacements = useMemo(
    () =>
      placements.filter((p) => p.player === "computer" && p.vertexId >= 0).map((p) => p.vertexId),
    [placements],
  );

  const [humanEvaluations, setHumanEvaluations] = useState<PlacementEvaluationSummary[]>([]);

  useEffect(() => {
    if (placements.length === 0 && humanEvaluations.length > 0) {
      setHumanEvaluations([]);
    }
  }, [placements.length, humanEvaluations.length]);

  const scoringEngine = useMemo(() => new ScoringEngine(), []);
  const boardNeighbours = useMemo(() => buildNeighbourTable(board), [board]);

  const playerSettlements = useMemo(() => {
    const result: Record<PlayerId, number[]> = { human: [], computer: [] };
    Object.entries(occupants).forEach(([id, owner]) => result[owner].push(Number(id)));
    return result;
  }, [occupants]);

  const playerSnapshots = useMemo(
    () => [
      { id: "human" as PlayerId, settlements: playerSettlements.human },
      { id: "computer" as PlayerId, settlements: playerSettlements.computer },
    ],
    [playerSettlements],
  );

  /**
   * Build an evaluation summary for the selected vertex, ensuring we always have breakdown data.
   */
  const buildEvaluation = useCallback(
    (vertexId: number): PlacementEvaluationSummary => {
      const simulator = new PlacementSimulator({
        board,
        players: playerSnapshots,
        occupants,
        scoringEngine,
        neighbours: boardNeighbours,
      });

      const rankings = simulator.rankVerticesForPlayer("human");
      const totalOptions = rankings.length;
      const selectedIndex = rankings.findIndex((e) => e.vertexId === vertexId);
      const bestDecision = rankings[0] ?? null;

      let decision = selectedIndex >= 0 ? rankings[selectedIndex] : null;
      if (!decision) {
        const humanSnapshot = playerSnapshots.find((p) => p.id === "human");
        const breakdown = scoringEngine.evaluateVertex(
          board,
          humanSnapshot ?? playerSnapshots[0],
          vertexId,
          {
            occupants,
            neighbours: boardNeighbours,
          },
        );
        decision = { vertexId, breakdown, total: breakdownTotal(breakdown) };
      }

      return {
        vertexId,
        decision,
        rank: selectedIndex >= 0 ? selectedIndex : null,
        totalOptions,
        bestDecision,
        resourceYield: resourceYieldForVertex(board, vertexId),
        lookahead: null,
      };
    },
    [board, boardNeighbours, occupants, playerSnapshots, scoringEngine],
  );

  const totalPerPlayer = useMemo(
    () =>
      sequence.reduce((acc, player) => ({ ...acc, [player]: (acc[player] ?? 0) + 1 }), {
        human: 0,
        computer: 0,
      } as Record<PlayerId, number>),
    [sequence],
  );

  const requiredHumanPlacements = totalPerPlayer.human;

  const interactiveVertexIds = useMemo(
    () => (currentPlayer === "human" ? legalVertexIds() : []),
    [currentPlayer, legalVertexIds],
  );

  useEffect(() => setFeedback(null), [currentPlayer]);

  useEffect(() => {
    if (isComplete && activeStep === "placement") {
      setActiveStep("analysis");
    }
  }, [activeStep, isComplete]);

  const handleVertexSelect = useCallback(
    (vertexId: number) => {
      if (isComplete) {
        setFeedback("Setup is finished.");
        return;
      }
      if (currentPlayer !== "human") {
        setFeedback("Please wait for the computer to finish its turn.");
        return;
      }
      if (!canPlace(vertexId)) {
        setFeedback("That settlement spot is not available.");
        return;
      }
      if (humanEvaluations.length >= requiredHumanPlacements) {
        setFeedback("All starting settlements are already locked in.");
        return;
      }

      const evaluation = buildEvaluation(vertexId);

      placement.selectVertex(vertexId);
      const result = placeCurrentPlayer(vertexId);
      if (!result.ok) {
        setFeedback(result.reason);
        placement.clearSelection();
        return;
      }

      setHumanEvaluations((prev) => [...prev, evaluation]);
      placement.clearSelection();
      setFeedback(null);
    },
    [
      buildEvaluation,
      canPlace,
      currentPlayer,
      humanEvaluations.length,
      isComplete,
      placeCurrentPlayer,
      placement,
      requiredHumanPlacements,
    ],
  );

  const insightResult = useMemo(() => {
    if (humanEvaluations.length < requiredHumanPlacements) return null;
    return buildPlacementInsights({
      board,
      evaluations: humanEvaluations,
      occupants,
      scoringEngine,
      neighbours: boardNeighbours,
    });
  }, [board, boardNeighbours, humanEvaluations, occupants, requiredHumanPlacements, scoringEngine]);

  const staticTotals = useMemo(() => {
    const totals: Record<PlayerId, number> = { human: 0, computer: 0 };
    const occupantSim: Record<number, PlayerId> = {};
    const settlementSim: Record<PlayerId, number[]> = { human: [], computer: [] };

    placements.forEach(({ player, vertexId }) => {
      if (vertexId < 0) {
        return;
      }
      const playerSettlements = settlementSim[player];
      const snapshot = { id: player, settlements: playerSettlements };
      const breakdown = scoringEngine.evaluateVertex(board, snapshot, vertexId, {
        occupants: occupantSim,
        neighbours: boardNeighbours,
      });
      totals[player] += breakdownTotal(breakdown);
      playerSettlements.push(vertexId);
      occupantSim[vertexId] = player;
    });

    return totals;
  }, [board, boardNeighbours, placements, scoringEngine]);

  const difficultyMeta = DIFFICULTY_META[difficulty];
  const humanTotal = totalPerPlayer.human;
  const computerTotal = totalPerPlayer.computer;
  const placementsCompleted = placements.filter((entry) => entry.vertexId >= 0).length;
  const placementsPlanned = sequence.length;
  const placementStageLabel = isComplete
    ? "Placement locked"
    : currentPlayer === "human"
      ? "Your move"
      : "Computer move";
  const placementStageDescription = isComplete
    ? "All starting settlements are on the board."
    : currentPlayer === "human"
      ? "Select a highlighted intersection to lock your settlement."
      : "The computer is evaluating its next settlement.";
  const analysisMeta =
    humanEvaluations.length < requiredHumanPlacements
      ? `Awaiting ${Math.max(0, requiredHumanPlacements - humanEvaluations.length)} placements`
      : `${insightResult?.lines.length ?? 0} insight lines`;
  const firstPlayerText =
    firstPlayer === "human" ? "Coin toss: you place first." : "Coin toss: computer places first.";

  /** Render a single progress bar row summarising placement counts per player. */
  const progressRow = (
    label: string,
    count: number,
    total: number,
    active: boolean,
    color: string,
  ) => (
    <div key={label} className="space-y-1">
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-neutral-500">
        <span className={active ? "text-neutral-900" : undefined}>{label}</span>
        <span className="text-neutral-500">
          {Math.min(count, total)} / {total}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: total > 0 ? `${Math.round((count / total) * 100)}%` : "0%",
            backgroundColor: color,
            opacity: active ? 1 : 0.55,
          }}
        />
      </div>
    </div>
  );

  const stepDifficultyContent = (
    <div className="space-y-2 text-sm text-neutral-600">
      <p>
        <span className="font-semibold text-neutral-900">{difficultyMeta.label}</span> ·{" "}
        {difficultyMeta.blurb}
      </p>
      <p className="text-xs uppercase tracking-wide text-neutral-400">{firstPlayerText}</p>
    </div>
  );

  const stepPlacementContent = (
    <div className="space-y-3 text-sm text-neutral-600">
      <div>
        <p className="text-sm font-semibold text-neutral-900">{placementStageLabel}</p>
        <p>{placementStageDescription}</p>
      </div>
      <div className="space-y-3">
        {progressRow(
          "You",
          humanPlacements.length,
          humanTotal,
          currentPlayer === "human" && !isComplete,
          "#22c55e",
        )}
        {progressRow(
          "Computer",
          computerPlacements.length,
          computerTotal,
          currentPlayer === "computer" && !isComplete,
          "#6366f1",
        )}
      </div>
    </div>
  );

  const stepAnalysisContent = (
    <div className="space-y-2 text-sm text-neutral-600">
      <p>
        {humanEvaluations.length} of {requiredHumanPlacements} human settlements evaluated.
      </p>
    </div>
  );

  const steps = [
    {
      id: "difficulty" as StepId,
      title: "Difficulty",
      status: "complete" as const,
      meta: difficultyMeta.label,
      content: stepDifficultyContent,
    },
    {
      id: "placement" as StepId,
      title: "Placement",
      status: isComplete ? ("complete" as const) : ("active" as const),
      meta: isComplete
        ? "Setup complete"
        : `${placementsCompleted} of ${placementsPlanned} placements`,
      content: stepPlacementContent,
    },
    {
      id: "analysis" as StepId,
      title: "Analysis",
      status: "active" as const,
      meta: analysisMeta,
      content: stepAnalysisContent,
    },
  ];

  return (
    <div className="w-full">
      {/* Grid only, no vertical gap so the Board sits flush at the top */}
      <div className="grid w-full items-start gap-x-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,4fr)]">
        {/* Left column, Board, sticks to the top on large screens */}
        <section className="w-full lg:sticky lg:top-0">
          <div className="overflow-hidden rounded-3xl bg-neutral-950/90 text-white shadow-[0_24px_60px_rgba(6,8,20,0.55)] ring-1 ring-inset ring-white/10">
            {/* Remove extra vertical padding and let the canvas fill available height */}
            <div className="max-h-[100vh] min-h-[420px] overflow-auto bg-black/20 p-2">
              <HexBoardCanvas
                board={board}
                onVertexSelect={handleVertexSelect}
                occupiedBy={occupants}
                interactiveVertexIds={interactiveVertexIds}
                zoom={0.75}
              />
            </div>
            <div className="flex flex-col gap-3 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">
                <span>{placementStageLabel}</span>
                <span>
                  {placementsCompleted} / {placementsPlanned} placements
                </span>
              </div>
              {feedback ? (
                <div className="rounded-2xl bg-amber-500/15 px-3 py-2 text-sm text-amber-200">
                  {feedback}
                </div>
              ) : (
                <div className="text-sm text-white/70">{placementStageDescription}</div>
              )}
            </div>
          </div>
        </section>

        {/* Right column, Sidebar, aligned to the same top edge */}
        <aside className="w-full lg:sticky lg:top-0">
          <div className="flex max-h-[100vh] flex-col rounded-3xl bg-white shadow-xl ring-1 ring-neutral-200">
            <div className="border-b border-neutral-200 p-4">
              <BoardPreviewStepRail
                steps={steps}
                activeStep={activeStep}
                onStepChange={setActiveStep}
              />
            </div>
            <div className="flex-1 overflow-auto px-4 py-4">
              <PlacementInsightsPanel
                board={board}
                evaluations={humanEvaluations}
                requiredCount={requiredHumanPlacements}
                insights={insightResult?.lines}
                playerStaticTotals={staticTotals}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
