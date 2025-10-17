/**
 * @fileoverview Hook for running placement Monte Carlo simulations via web workers.
 * Author: Lachlan Durra
 */
"use client";

import { useCallback, useEffect, useRef } from "react";
import { runPlacementMonteCarlo, type PlacementMonteCarloSummary } from "@core/scoring";
import type {
  PlacementMonteCarloRequest,
  PlacementMonteCarloResponse,
  PlacementMonteCarloSerializableConfig,
} from "../../workers/placementMonteCarlo.types";

/** Execute the Monte Carlo routine synchronously when no worker is available. */
const runFallbackSimulation = (
  config: PlacementMonteCarloSerializableConfig,
): Promise<PlacementMonteCarloSummary<string>> => {
  const summary = runPlacementMonteCarlo({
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
  return Promise.resolve(summary);
};

export const usePlacementMonteCarloRunner = () => {
  const workerRef = useRef<Worker | null>(null);
  const callbacksRef = useRef(
    new Map<
      number,
      {
        resolve: (value: PlacementMonteCarloSummary<string>) => void;
        reject: (error: Error) => void;
      }
    >(),
  );
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof Worker === "undefined") {
      return () => {};
    }

    let terminated = false;
    const callbacks = callbacksRef.current;

    try {
      const worker = new Worker(
        new URL("../../workers/placementMonteCarlo.worker.ts", import.meta.url),
        {
          type: "module",
        },
      );
      workerRef.current = worker;

      worker.onmessage = (event: MessageEvent<PlacementMonteCarloResponse>) => {
        const response = event.data;
        const entry = callbacks.get(response.id);
        if (!entry) {
          return;
        }
        callbacks.delete(response.id);
        if (response.ok) {
          entry.resolve(response.summary);
        } else {
          entry.reject(new Error(response.error));
        }
      };

      worker.onerror = (event) => {
        callbacks.forEach(({ reject }) => reject(new Error(event.message ?? "Worker error")));
        callbacks.clear();
      };
    } catch (error) {
      workerRef.current = null;
      if (error instanceof Error) {
        console.warn(
          "Failed to initialise Monte Carlo worker, falling back to synchronous execution:",
          error.message,
        );
      }
    }

    return () => {
      if (terminated) {
        return;
      }
      terminated = true;
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      callbacks.clear();
    };
  }, []);

  /**
   * Dispatch a Monte Carlo run, falling back to synchronous execution if the worker fails.
   */
  const runSimulation = useCallback(
    (
      config: PlacementMonteCarloSerializableConfig,
    ): Promise<PlacementMonteCarloSummary<string>> => {
      const worker = workerRef.current;
      if (!worker) {
        return runFallbackSimulation(config);
      }

      const requestId = requestIdRef.current;
      requestIdRef.current += 1;
      const request: PlacementMonteCarloRequest = {
        id: requestId,
        config,
      };

      return new Promise<PlacementMonteCarloSummary<string>>((resolve, reject) => {
        callbacksRef.current.set(requestId, { resolve, reject });
        try {
          worker.postMessage(request);
        } catch (error) {
          callbacksRef.current.delete(requestId);
          reject(error instanceof Error ? error : new Error("Failed to post request to worker"));
        }
      }).catch((error) => {
        callbacksRef.current.delete(requestId);
        return runFallbackSimulation(config).catch(() => {
          throw error;
        });
      });
    },
    [],
  );

  return runSimulation;
};

export type PlacementMonteCarloRunner = ReturnType<typeof usePlacementMonteCarloRunner>;
