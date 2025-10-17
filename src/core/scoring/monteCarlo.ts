/**
 * @fileoverview Monte Carlo simulation utilities for settlement placement sequences.
 * Author: Lachlan Durra
 */
import {
  ResourceType,
  buildNeighbourTable,
  isVertexLegal,
  type GameBoard,
  type NeighbourTable,
} from "@core/board";
import { HarbourType } from "@core/board/harbour";

import { ScoringEngine, resourceYieldForVertex } from "./engine";
import {
  breakdownTotal,
  type PlayerSnapshot,
  type ResourceYield,
  type VertexOccupancy,
  type AIDifficulty,
} from "./types";

/** Create a shallow copy of the occupants map for simulation. */
const cloneOccupants = <PlayerId extends string>(
  occupants: VertexOccupancy<PlayerId>,
): VertexOccupancy<PlayerId> => ({ ...occupants });

/** Deep copy player snapshots so simulations can mutate settlements safely. */
const clonePlayers = <PlayerId extends string>(
  players: PlayerSnapshot<PlayerId>[],
): Map<PlayerId, PlayerSnapshot<PlayerId>> =>
  new Map(
    players.map((player) => [player.id, { id: player.id, settlements: [...player.settlements] }]),
  );

/** Produce an empty resource yield tally. */
const zeroYield = (): ResourceYield => ({
  [ResourceType.Brick]: 0,
  [ResourceType.Wood]: 0,
  [ResourceType.Ore]: 0,
  [ResourceType.Sheep]: 0,
  [ResourceType.Wheat]: 0,
  [ResourceType.Desert]: 0,
});

/** Increment a yield record by adding the provided totals. */
const addYield = (target: ResourceYield, addition: ResourceYield): void => {
  (Object.keys(target) as Array<keyof ResourceYield>).forEach((key) => {
    target[key] = (target[key] ?? 0) + (addition[key] ?? 0);
  });
};

/** Scale a yield record by some factor (e.g. averaging samples). */
const scaleYield = (input: ResourceYield, factor: number): ResourceYield => {
  const result = zeroYield();
  (Object.keys(result) as Array<keyof ResourceYield>).forEach((key) => {
    result[key] = (input[key] ?? 0) * factor;
  });
  return result;
};

/** Sum all resource yields into a single production value. */
const totalYield = (input: ResourceYield): number =>
  (Object.values(input) as number[]).reduce((acc, value) => acc + value, 0);

/** Ensure a player has an entry in the yield map, initialising if necessary. */
const ensurePlayerYield = <PlayerId extends string>(
  map: Map<PlayerId, ResourceYield>,
  playerId: PlayerId,
): ResourceYield => {
  if (!map.has(playerId)) {
    map.set(playerId, zeroYield());
  }
  return map.get(playerId)!;
};

/** Default PRNG used for simulations if the caller does not supply one. */
const defaultRandom = () => Math.random();

/** Score assigned to a potential vertex placement. */
interface CandidateEvaluation {
  vertexId: number;
  breakdownScore: number;
}

/**
 * Select a vertex using a softmax weighting to approximate imperfect AI choices.
 */
const softmaxChoice = (
  evaluations: CandidateEvaluation[],
  random: () => number,
  temperature: number,
): number => {
  if (evaluations.length === 0) {
    return -1;
  }
  if (temperature <= 0) {
    // Zero temperature degenerates into a strict best-response selection.
    return evaluations.reduce(
      (bestId, current) =>
        current.breakdownScore >
        (evaluations.find((entry) => entry.vertexId === bestId)?.breakdownScore ?? -Infinity)
          ? current.vertexId
          : bestId,
      evaluations[0]!.vertexId,
    );
  }

  const maxScore = evaluations.reduce(
    (acc, entry) => Math.max(acc, entry.breakdownScore),
    -Infinity,
  );
  const weights = evaluations.map((entry) =>
    Math.exp((entry.breakdownScore - maxScore) / temperature),
  );
  const total = weights.reduce((acc, value) => acc + value, 0);
  if (!(total > 0)) {
    return evaluations[0]!.vertexId;
  }
  const target = random() * total;
  let running = 0;
  for (let i = 0; i < evaluations.length; i += 1) {
    running += weights[i] ?? 0;
    if (running >= target) {
      return evaluations[i]!.vertexId;
    }
  }
  return evaluations[evaluations.length - 1]!.vertexId;
};

/** Frequency summary of follow-up placements chosen during simulation. */
export interface MonteCarloFollowUpResult {
  vertexId: number;
  probability: number;
  count: number;
}

/** Aggregate production and scoring metrics captured for each player. */
export interface MonteCarloPlayerSummary<PlayerId extends string = string> {
  playerId: PlayerId;
  resourceYield: ResourceYield;
  totalProduction: number;
  averageScore: number;
}

/** Overall Monte Carlo simulation results for reporting to the UI. */
export interface PlacementMonteCarloSummary<PlayerId extends string = string> {
  focusPlayer: PlayerId;
  samples: number;
  playerSummaries: MonteCarloPlayerSummary<PlayerId>[];
  averageScoreDelta: number;
  averageProductionDelta: number;
  followUps: MonteCarloFollowUpResult[];
  portAccessProbability: number;
  portFrequency: Array<{ harbour: HarbourType; probability: number }>;
}

/** Configuration for running a Monte Carlo placement simulation. */
export interface PlacementMonteCarloConfig<PlayerId extends string = string> {
  board: GameBoard;
  occupants: VertexOccupancy<PlayerId>;
  players: PlayerSnapshot<PlayerId>[];
  sequence: PlayerId[];
  placementsCompleted: number;
  currentPlayer: PlayerId;
  candidateVertex: number;
  iterations?: number;
  random?: () => number;
  neighbours?: NeighbourTable;
  scoringEngine?: ScoringEngine;
  focusPlayer?: PlayerId;
  aiDifficulty?: AIDifficulty;
}

/**
 * Run a stochastic simulation of the remaining placement sequence to estimate outcomes.
 */
export const runPlacementMonteCarlo = <PlayerId extends string = string>(
  config: PlacementMonteCarloConfig<PlayerId>,
): PlacementMonteCarloSummary<PlayerId> => {
  const {
    board,
    occupants,
    players,
    sequence,
    placementsCompleted,
    currentPlayer,
    candidateVertex,
    neighbours: maybeNeighbours,
    iterations = 128,
    random: randomFn,
    scoringEngine: engine,
  } = config;

  const random = randomFn ?? defaultRandom;
  const focusPlayer = config.focusPlayer ?? currentPlayer;
  const scoringEngine = engine ?? new ScoringEngine();
  const neighbours = maybeNeighbours ?? buildNeighbourTable(board);
  const vertexIds = board.vertices.map((vertex) => vertex.id);
  const vertexIdSet = new Set(vertexIds);
  const aiDifficulty: AIDifficulty = config.aiDifficulty ?? "medium";
  const focusTemperature = 0.35;
  const opponentTemperatureByDifficulty: Record<AIDifficulty, number> = {
    easy: 0.85,
    medium: 0.55,
    hard: 0,
  };

  const playerOrderCompletion = placementsCompleted;

  const playerYieldTotals = new Map<PlayerId, ResourceYield>();
  const playerScoreTotals = new Map<PlayerId, number>();
  const playerProductionTotals = new Map<PlayerId, number>();

  const followUpCounts = new Map<number, number>();
  let portAnyCount = 0;
  const portTypeCounts = new Map<HarbourType, number>();
  let scoreDeltaAccum = 0;
  let productionDeltaAccum = 0;

  let successfulSamples = 0;

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    // Clone mutable state so each simulation branch remains isolated.
    const localOccupants = cloneOccupants(occupants);
    const localPlayers = clonePlayers(players);
    const localScores = new Map<PlayerId, number>();
    let recordedFollowUp = false;
    let completed = true;

    for (let index = playerOrderCompletion; index < sequence.length; index += 1) {
      const playerId = sequence[index];
      const playerSnapshot = localPlayers.get(playerId);
      if (!playerSnapshot) {
        completed = false;
        break;
      }

      const legalVertices = vertexIds.filter((vertexId) =>
        isVertexLegal(vertexId, localOccupants, neighbours, vertexIdSet),
      );
      if (legalVertices.length === 0) {
        // No legal placements remaining, so abort this sample.
        completed = false;
        break;
      }

      const evaluations = legalVertices.map((vertexId) => {
        const breakdown = scoringEngine.evaluateVertex(board, playerSnapshot, vertexId, {
          occupants: localOccupants,
          neighbours,
        });
        return {
          vertexId,
          breakdown,
          breakdownScore: breakdownTotal(breakdown),
        };
      });

      let chosenVertexId: number | null = null;
      let chosenScore = 0;

      if (index === playerOrderCompletion) {
        const forced = evaluations.find((entry) => entry.vertexId === candidateVertex);
        if (!forced) {
          completed = false;
          break;
        }
        chosenVertexId = forced.vertexId;
        chosenScore = forced.breakdownScore;
      } else {
        // Opponents use a temperature-scaled softmax to reflect imperfect play.
        const baseTemperature =
          playerId === focusPlayer
            ? focusTemperature
            : opponentTemperatureByDifficulty[aiDifficulty];
        const selectedId = softmaxChoice(
          evaluations.map((entry) => ({
            vertexId: entry.vertexId,
            breakdownScore: entry.breakdownScore,
          })),
          random,
          baseTemperature,
        );
        const selected =
          evaluations.find((entry) => entry.vertexId === selectedId) ?? evaluations[0];
        chosenVertexId = selected.vertexId;
        chosenScore = selected.breakdownScore;
      }

      if (chosenVertexId === null) {
        completed = false;
        break;
      }

      const currentScore = localScores.get(playerId) ?? 0;
      localScores.set(playerId, currentScore + chosenScore);

      localOccupants[chosenVertexId] = playerId;
      playerSnapshot.settlements.push(chosenVertexId);

      if (playerId === focusPlayer && index > playerOrderCompletion && !recordedFollowUp) {
        // Record the first follow-up placement made by the focus player.
        followUpCounts.set(chosenVertexId, (followUpCounts.get(chosenVertexId) ?? 0) + 1);
        recordedFollowUp = true;
      }
    }

    if (!completed) {
      continue;
    }

    successfulSamples += 1;

    const focusSnapshot = localPlayers.get(focusPlayer);
    if (!focusSnapshot) {
      continue;
    }

    const focusYieldTotal = zeroYield();
    focusSnapshot.settlements.forEach((vertexId) => {
      const yieldForVertex = resourceYieldForVertex(board, vertexId);
      addYield(focusYieldTotal, yieldForVertex);
    });

    const focusAggregate = ensurePlayerYield(playerYieldTotals, focusPlayer);
    addYield(focusAggregate, focusYieldTotal);
    playerProductionTotals.set(
      focusPlayer,
      (playerProductionTotals.get(focusPlayer) ?? 0) + totalYield(focusYieldTotal),
    );
    playerScoreTotals.set(
      focusPlayer,
      (playerScoreTotals.get(focusPlayer) ?? 0) + (localScores.get(focusPlayer) ?? 0),
    );

    let opponentBestScore = -Infinity;
    let opponentBestProduction = -Infinity;

    players.forEach((player) => {
      if (player.id === focusPlayer) {
        return;
      }
      const snapshot = localPlayers.get(player.id);
      if (!snapshot) {
        return;
      }
      const opponentYield = zeroYield();
      snapshot.settlements.forEach((vertexId) => {
        const yieldForVertex = resourceYieldForVertex(board, vertexId);
        addYield(opponentYield, yieldForVertex);
      });
      const opponentAggregate = ensurePlayerYield(playerYieldTotals, player.id);
      addYield(opponentAggregate, opponentYield);

      const opponentProduction = totalYield(opponentYield);
      playerProductionTotals.set(
        player.id,
        (playerProductionTotals.get(player.id) ?? 0) + opponentProduction,
      );
      const opponentScore = localScores.get(player.id) ?? 0;
      playerScoreTotals.set(player.id, (playerScoreTotals.get(player.id) ?? 0) + opponentScore);

      opponentBestScore = Math.max(opponentBestScore, opponentScore);
      opponentBestProduction = Math.max(opponentBestProduction, opponentProduction);
    });

    const focusScore = localScores.get(focusPlayer) ?? 0;
    const focusProduction = totalYield(focusYieldTotal);

    if (opponentBestScore > -Infinity) {
      // Track the focus player's advantage over the strongest opponent.
      scoreDeltaAccum += focusScore - opponentBestScore;
    }
    if (opponentBestProduction > -Infinity) {
      productionDeltaAccum += focusProduction - opponentBestProduction;
    }

    const hasPort = board.harbours.some((harbour) =>
      harbour.coastalVertices.some((vertexId) => focusSnapshot.settlements.includes(vertexId)),
    );
    if (hasPort) {
      portAnyCount += 1;
      board.harbours.forEach((harbour) => {
        const matches = harbour.coastalVertices.some((vertexId) =>
          focusSnapshot.settlements.includes(vertexId),
        );
        if (matches) {
          // Count the specific port type gained in this simulated outcome.
          portTypeCounts.set(harbour.type, (portTypeCounts.get(harbour.type) ?? 0) + 1);
        }
      });
    }
  }

  if (successfulSamples === 0) {
    return {
      focusPlayer,
      samples: 0,
      playerSummaries: players.map((player) => ({
        playerId: player.id,
        resourceYield: zeroYield(),
        totalProduction: 0,
        averageScore: 0,
      })),
      averageScoreDelta: 0,
      averageProductionDelta: 0,
      followUps: [],
      portAccessProbability: 0,
      portFrequency: [],
    };
  }

  const scale = 1 / successfulSamples;
  const playerSummaries: MonteCarloPlayerSummary<PlayerId>[] = players.map((player) => {
    const totalYieldForPlayer = playerYieldTotals.get(player.id) ?? zeroYield();
    const scaledYield = scaleYield(totalYieldForPlayer, scale);
    return {
      playerId: player.id,
      resourceYield: scaledYield,
      totalProduction: (playerProductionTotals.get(player.id) ?? 0) * scale,
      averageScore: (playerScoreTotals.get(player.id) ?? 0) * scale,
    };
  });

  const followUps: MonteCarloFollowUpResult[] = Array.from(followUpCounts.entries())
    .map(([vertexId, count]) => ({
      vertexId,
      count,
      probability: count / successfulSamples,
    }))
    .sort((a, b) => b.probability - a.probability);

  const portFrequency = Array.from(portTypeCounts.entries())
    .map(([harbour, count]) => ({ harbour, probability: count / successfulSamples }))
    .sort((a, b) => b.probability - a.probability);

  return {
    focusPlayer,
    samples: successfulSamples,
    playerSummaries,
    averageScoreDelta: scoreDeltaAccum / successfulSamples,
    averageProductionDelta: productionDeltaAccum / successfulSamples,
    followUps,
    portAccessProbability: portAnyCount / successfulSamples,
    portFrequency,
  };
};
