/**
 * @fileoverview Shared message and payload types for the placement Monte Carlo worker.
 * Author: Lachlan Durra
 */
import type {
  MonteCarloFollowUpResult,
  MonteCarloPlayerSummary,
  PlacementMonteCarloConfig,
  PlacementMonteCarloSummary,
} from "@core/scoring";

/** Worker-friendly placement config with non-serialisable dependencies removed. */
export type PlacementMonteCarloSerializableConfig = Omit<
  PlacementMonteCarloConfig<string>,
  "scoringEngine" | "neighbours" | "random"
>;

/** Request envelope dispatched to the web worker. */
export interface PlacementMonteCarloRequest {
  id: number;
  config: PlacementMonteCarloSerializableConfig;
}

/** Response payload returned on successful simulation. */
export interface PlacementMonteCarloSuccessResponse {
  id: number;
  ok: true;
  summary: PlacementMonteCarloSummary<string>;
}

/** Response payload returned when a simulation fails. */
export interface PlacementMonteCarloErrorResponse {
  id: number;
  ok: false;
  error: string;
}

/** Union covering both success and error responses from the worker. */
export type PlacementMonteCarloResponse =
  | PlacementMonteCarloSuccessResponse
  | PlacementMonteCarloErrorResponse;

export type PlacementMonteCarloRunnerResult = PlacementMonteCarloSummary<string>;
export type PlacementMonteCarloRunnerPlayerSummary = MonteCarloPlayerSummary<string>;
export type PlacementMonteCarloRunnerFollowUp = MonteCarloFollowUpResult;
