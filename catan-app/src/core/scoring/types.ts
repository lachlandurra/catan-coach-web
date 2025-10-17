/**
 * @fileoverview Shared type definitions for scoring heuristics and placement analysis.
 * Author: Lachlan Durra
 */
import { ResourceType } from "@core/board";
import type { PlacementMonteCarloSummary } from "./monteCarlo";

/** Difficulty tiers used to tune AI decision temperature. */
export type AIDifficulty = "easy" | "medium" | "hard";

/** Weightings that drive the scoring engine's heuristic priorities. */
export interface ScoringProfile {
  productionWeight: number;
  diversityWeight: number;
  synergyWeight: number;
  portWeight: number;
  roadWeight: number;
}

/** Default heuristic tuning calibrated for balanced play. */
export const defaultScoringProfile: ScoringProfile = {
  productionWeight: 1.2,
  diversityWeight: 0.6,
  synergyWeight: 0.9,
  portWeight: 0.35,
  roadWeight: 0.5,
};

/** Detailed scoring breakdown for a single vertex evaluation. */
export interface VertexScoreBreakdown {
  production: number;
  diversity: number;
  synergy: number;
  port: number;
  road: number;
}

/** Convenience helper that returns a zeroed scoring breakdown. */
export const emptyBreakdown = (): VertexScoreBreakdown => ({
  production: 0,
  diversity: 0,
  synergy: 0,
  port: 0,
  road: 0,
});

/** Sum the components of a scoring breakdown into a single metric. */
export const breakdownTotal = (breakdown: VertexScoreBreakdown): number =>
  breakdown.production + breakdown.diversity + breakdown.synergy + breakdown.port + breakdown.road;

/** Map from vertex id to the occupying player. */
export type VertexOccupancy<PlayerId extends string = string> = Partial<Record<number, PlayerId>>;

/** Snapshot of a player's settlements used by simulations and scoring. */
export interface PlayerSnapshot<PlayerId extends string = string> {
  id: PlayerId;
  settlements: number[];
}

/** Ranked placement choice along with the scoring details. */
export interface PlacementDecision {
  vertexId: number;
  breakdown: VertexScoreBreakdown;
  total: number;
}

/** Weighted resource production totals keyed by resource type. */
export type ResourceYield = Record<ResourceType, number>;

/** Summary of a player's evaluation results, including optional lookahead data. */
export interface PlacementEvaluationSummary {
  vertexId: number;
  decision: PlacementDecision;
  rank: number | null;
  totalOptions: number;
  bestDecision: PlacementDecision | null;
  resourceYield: ResourceYield;
  lookahead?: PlacementMonteCarloSummary<string> | null;
}
