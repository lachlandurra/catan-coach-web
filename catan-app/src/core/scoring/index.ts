/**
 * @fileoverview exports for Catan scoring logic and Monte Carlo utilities.
 * Author: Lachlan Durra
 */
export * from "./types";
export { ScoringEngine, resourceYieldForVertex, type EvaluateVertexOptions } from "./engine";
export { PlacementSimulator, type PlacementSimulatorConfig } from "./placementSimulator";
export {
  buildPlacementInsights,
  type PlacementInsightRequest,
  type PlacementInsightResult,
} from "./insights";
export {
  runPlacementMonteCarlo,
  type PlacementMonteCarloConfig,
  type PlacementMonteCarloSummary,
  type MonteCarloFollowUpResult,
  type MonteCarloPlayerSummary,
} from "./monteCarlo";
