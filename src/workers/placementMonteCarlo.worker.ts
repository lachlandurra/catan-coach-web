/**
 * @fileoverview Web worker that executes placement Monte Carlo simulations off the main thread.
 * Author: Lachlan Durra
 */
/// <reference lib="webworker" />

import { runPlacementMonteCarlo } from "@core/scoring";
import type {
  PlacementMonteCarloRequest,
  PlacementMonteCarloResponse,
  PlacementMonteCarloSerializableConfig,
} from "./placementMonteCarlo.types";

const ctx: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;

/** Adapt the serialisable worker payload into the scoring engine configuration. */
const runSimulation = (config: PlacementMonteCarloSerializableConfig) =>
  runPlacementMonteCarlo({
    board: config.board,
    occupants: config.occupants,
    players: config.players,
    sequence: config.sequence,
    placementsCompleted: config.placementsCompleted,
    currentPlayer: config.currentPlayer,
    candidateVertex: config.candidateVertex,
    iterations: config.iterations,
    focusPlayer: config.focusPlayer,
    aiDifficulty: config.aiDifficulty,
  });

/** Handle incoming simulation requests and return results (or errors) to the main thread. */
ctx.onmessage = (event: MessageEvent<PlacementMonteCarloRequest>) => {
  const { id, config } = event.data;
  try {
    const summary = runSimulation(config);
    const response: PlacementMonteCarloResponse = { id, ok: true, summary };
    ctx.postMessage(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const response: PlacementMonteCarloResponse = { id, ok: false, error: message };
    ctx.postMessage(response);
  }
};
