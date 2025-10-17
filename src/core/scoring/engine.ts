/**
 * @fileoverview Heuristics for evaluating Catan settlement placements and resource yield.
 * Author: Lachlan Durra
 */
import {
  HarbourType,
  ResourceType,
  buildNeighbourTable,
  harbourResourceType,
  type GameBoard,
  type NeighbourTable,
} from "@core/board";

import {
  defaultScoringProfile,
  emptyBreakdown,
  type PlayerSnapshot,
  type ScoringProfile,
  type VertexOccupancy,
  type VertexScoreBreakdown,
  type ResourceYield,
} from "./types";

const RESOURCE_INDEX: Record<ResourceType, number | undefined> = {
  [ResourceType.Brick]: 0,
  [ResourceType.Wood]: 1,
  [ResourceType.Ore]: 2,
  [ResourceType.Sheep]: 3,
  [ResourceType.Wheat]: 4,
  [ResourceType.Desert]: undefined,
};

/** Tuple representation of weighted production across the five resource types. */
type ResourceVector = [number, number, number, number, number];

/** Result of analysing a vertex, including production totals and hex counts. */
interface ResourceAnalysis {
  totals: ResourceVector;
  hexCounts: ResourceVector;
}

const BRICK_INDEX = RESOURCE_INDEX[ResourceType.Brick] ?? 0;
const WOOD_INDEX = RESOURCE_INDEX[ResourceType.Wood] ?? 1;
const ORE_INDEX = RESOURCE_INDEX[ResourceType.Ore] ?? 2;
const SHEEP_INDEX = RESOURCE_INDEX[ResourceType.Sheep] ?? 3;
const WHEAT_INDEX = RESOURCE_INDEX[ResourceType.Wheat] ?? 4;

const PRODUCTION_MULTIPLIERS: ResourceVector = [1, 1, 1.01, 1, 1.03];
const RESOURCE_TARGETS: ResourceVector = [4, 4, 6, 4, 5];

const OWS_INDICES = [ORE_INDEX, SHEEP_INDEX, WHEAT_INDEX];
const ROAD_INDICES = [BRICK_INDEX, WOOD_INDEX];

const coverageWeights = [0, 0.25, 0.5, 0.75, 0.92, 1];

/** Convert chit weight sums into an approximate probability per turn. */
const normaliseProbability = (value: number): number => value / 5;

/** Map chit numbers to their weighted roll likelihood. */
const chitProbability = (chit: number | null | undefined): number => {
  switch (chit) {
    case 2:
    case 12:
      return 1;
    case 3:
    case 11:
      return 2;
    case 4:
    case 10:
      return 3;
    case 5:
    case 9:
      return 4;
    case 6:
    case 8:
      return 5;
    default:
      return 0;
  }
};

/** Create an empty resource vector placeholder. */
const zeroVector = (): ResourceVector => [0, 0, 0, 0, 0];

/** Add one resource vector into another in place. */
const incrementResourceVector = (target: ResourceVector, addition: ResourceVector): void => {
  for (let i = 0; i < target.length; i += 1) {
    target[i] += addition[i] ?? 0;
  }
};

/** Combine two resource vectors into a new vector of totals. */
const addResourceVectors = (left: ResourceVector, right: ResourceVector): ResourceVector => [
  left[0] + right[0],
  left[1] + right[1],
  left[2] + right[2],
  left[3] + right[3],
  left[4] + right[4],
];

/**
 * Analyse the tiles adjacent to a vertex, reporting weighted resource production and coverage.
 */
const analyseVertexResources = (board: GameBoard, vertexId: number): ResourceAnalysis => {
  const totals = zeroVector();
  const hexCounts = zeroVector();
  const vertex = board.vertices[vertexId];
  if (!vertex) {
    // Missing vertex yields an empty contribution.
    return { totals, hexCounts };
  }

  vertex.adjacentTiles.forEach((tileIndex) => {
    const tile = board.tiles[tileIndex];
    if (!tile || tile.resource === ResourceType.Desert) {
      return;
    }
    const resourceIndex = RESOURCE_INDEX[tile.resource];
    if (resourceIndex === undefined) {
      return;
    }
    totals[resourceIndex] += chitProbability(tile.chit);
    hexCounts[resourceIndex] += 1;
  });

  return { totals, hexCounts };
};

/** Sum the elements of a resource vector. */
const totalResourceVector = (vector: ResourceVector): number =>
  vector.reduce((acc, value) => acc + value, 0);

/**
 * Aggregate resource totals and coverage across a collection of settlements.
 */
const gatherPlayerResourceStats = (board: GameBoard, settlements: number[]): ResourceAnalysis => {
  const totals = zeroVector();
  const hexCounts = zeroVector();
  settlements.forEach((vertexId) => {
    const analysis = analyseVertexResources(board, vertexId);
    // Aggregate both weighted production and raw hex counts from each settlement.
    incrementResourceVector(totals, analysis.totals);
    incrementResourceVector(hexCounts, analysis.hexCounts);
  });
  return { totals, hexCounts };
};

/** Weighted resource production contributed by the candidate vertex. */
const candidateResourceContributions = (board: GameBoard, vertexId: number): ResourceVector =>
  analyseVertexResources(board, vertexId).totals;

/**
 * Score how broad and redundant the combined resource profile becomes with a candidate.
 */
const computeDiversityScore = (
  combinedProfile: ResourceVector,
  combinedHexCounts: ResourceVector,
): number => {
  // Count distinct resources with non-zero production for coverage scoring.
  const unique = combinedProfile.reduce<number>((acc, value) => (value > 0 ? acc + 1 : acc), 0);
  const coverageScore = coverageWeights[Math.min(unique, coverageWeights.length - 1)] ?? 0;

  const extraOwHexes = OWS_INDICES.reduce(
    (acc, index) => acc + Math.max(0, combinedHexCounts[index] - 1),
    0,
  );
  const maxExtraOwHexes = OWS_INDICES.length * 2;
  const redundancyScore = maxExtraOwHexes > 0 ? Math.min(1, extraOwHexes / maxExtraOwHexes) : 0;

  return 0.7 * coverageScore + 0.3 * redundancyScore;
};

/** Evaluate how well new production complements current holdings. */
const computeSynergyScore = (
  playerProfile: ResourceVector,
  candidateProfile: ResourceVector,
  playerHexCounts: ResourceVector,
  candidateHexCounts: ResourceVector,
  combinedProfile: ResourceVector,
): number => {
  let synergy = 0;

  for (let i = 0; i < candidateProfile.length; i += 1) {
    const contribution = candidateProfile[i];
    const candidateHexCount = candidateHexCounts[i];
    // Skip resources the candidate does not meaningfully contribute.
    if (contribution <= 0 || candidateHexCount <= 0) {
      continue;
    }

    const perHexContribution = contribution / candidateHexCount;
    let stage = playerHexCounts[i];
    let remaining = candidateHexCount;

    while (remaining > 0) {
      let stageMultiplier = 0.2;
      if (stage <= 0) {
        stageMultiplier = 1;
      } else if (stage === 1) {
        stageMultiplier = 0.6;
      } else if (stage === 2) {
        stageMultiplier = 0.35;
      }

      const owsBoost = OWS_INDICES.includes(i) ? 1.08 : 1;
      synergy += perHexContribution * stageMultiplier * owsBoost;

      stage += 1;
      // Each iteration accounts for one additional hex supplying this resource.
      remaining -= 1;
    }

    if (playerHexCounts[i] > 0) {
      const duplicateScale = 0.55 + 0.12 * Math.min(playerHexCounts[i], 3);
      const cappedScale = Math.min(0.85, duplicateScale);
      const owsPreference = OWS_INDICES.includes(i) ? 1.05 : 1;
      synergy += perHexContribution * cappedScale * owsPreference;
    }
  }

  let synergyScore = normaliseProbability(synergy);

  const combinedOwProduction = OWS_INDICES.reduce((acc, index) => acc + combinedProfile[index], 0);
  if (combinedOwProduction < 20) {
    const deficit = Math.min(10, 20 - combinedOwProduction);
    // Gently reward candidates that raise the overall ore-wheat-sheep engine toward viability.
    synergyScore *= 1 + deficit / 40;
  }

  const totalCandidate = candidateProfile.reduce((acc, value) => acc + value, 0);
  if (!playerProfile.some((value) => value > 0)) {
    synergyScore = Math.max(synergyScore, normaliseProbability(totalCandidate));
  }

  return synergyScore;
};

/** Translate distance into a diminishing access score for harbour reachability. */
const distanceToAccessScore = (distance: number): number => {
  if (distance < 0) {
    return 0;
  }
  if (distance === 0) {
    return 1;
  }
  if (distance === 1) {
    return 0.6;
  }
  if (distance === 2) {
    return 0.35;
  }
  if (distance === 3) {
    return 0.2;
  }
  return 0.1;
};

/**
 * Score how well a player's portfolio lines up with the benefit of a given harbour.
 */
const resourceAlignmentForPort = (
  harbourType: HarbourType,
  playerProfile: ResourceVector,
  combinedProfile: ResourceVector,
): number => {
  // Total combined production acts as a guard against empty profiles.
  const totalCombined = totalResourceVector(combinedProfile);
  if (totalCombined <= 0) {
    return 0;
  }

  const totalExisting = totalResourceVector(playerProfile);
  const combinedMax = Math.max(...combinedProfile);
  const existingMax = Math.max(...playerProfile);
  const combinedConcentration = totalCombined > 0 ? combinedMax / totalCombined : 0;
  const existingConcentration = totalExisting > 0 ? existingMax / totalExisting : 0;
  const dominantConcentration = Math.max(combinedConcentration, existingConcentration);

  if (harbourType === HarbourType.Generic3to1) {
    const strongCombined = combinedProfile.filter((value) => value >= 5).length;
    const strongExisting = playerProfile.filter((value) => value >= 4).length;
    const strongResourceCount = Math.max(strongCombined, strongExisting);

    const productionScore = Math.min(1.3, totalCombined / 10);
    const heavyVolumeScore = Math.min(1.3, combinedMax / 4);
    const concentrationScore = Math.min(1, dominantConcentration);
    const multiResourceScore =
      strongResourceCount > 0 ? Math.min(1, strongResourceCount * 0.35) : 0;

    const blended =
      0.35 * productionScore +
      0.4 * heavyVolumeScore +
      0.35 * concentrationScore +
      0.2 * multiResourceScore;

    return Math.max(0, Math.min(1.6, blended));
  }

  const resource = harbourResourceType(harbourType);
  if (!resource) {
    return Math.max(0, Math.min(1.6, totalCombined / 10));
  }

  const resourceIndex = RESOURCE_INDEX[resource];
  if (resourceIndex === undefined) {
    return Math.max(0, Math.min(1.6, totalCombined / 10));
  }

  const combinedProduction = combinedProfile[resourceIndex] ?? 0;
  if (combinedProduction <= 0) {
    return 0;
  }

  const existingProduction = playerProfile[resourceIndex] ?? 0;
  const addedProduction = Math.max(0, combinedProduction - existingProduction);

  // Measure share of total production to reflect trading leverage of the specialised port.
  const share =
    totalCombined > 0 ? Math.max(0, Math.min(1, combinedProduction / totalCombined)) : 0;
  const volumeScore = Math.min(1.4, combinedProduction / 4);
  const existingScore = Math.min(1.2, existingProduction / 4);
  const momentumBonus = existingProduction >= 6 ? 0.25 : existingProduction >= 4 ? 0.14 : 0;
  const addedBonus = Math.min(0.25, addedProduction / 5);

  let baseAlignment =
    0.5 * volumeScore + 0.35 * share + 0.25 * Math.max(existingScore, volumeScore * 0.5);
  baseAlignment += momentumBonus + addedBonus;

  if (harbourType === HarbourType.Wood2to1 || harbourType === HarbourType.Sheep2to1) {
    baseAlignment *= 1.1;
  }

  if (harbourType === HarbourType.Wheat2to1) {
    const oreProduction = combinedProfile[ORE_INDEX] ?? 0;
    if ((combinedProfile[WHEAT_INDEX] ?? 0) <= oreProduction) {
      baseAlignment *= 0.92;
    }
  }

  return Math.max(0, Math.min(1.6, baseAlignment));
};

/**
 * Run a BFS from owned vertices to determine the shortest path to any target coastal vertex.
 */
const shortestPathToCoastalVertex = <PlayerId extends string>(
  startVertices: Set<number>,
  coastalVertices: number[],
  playerId: PlayerId,
  occupants: VertexOccupancy<PlayerId>,
  neighbours: NeighbourTable,
  considerOwned: (vertexId: number) => boolean,
): number | null => {
  const targets = new Set(coastalVertices);
  const queue: Array<{ vertexId: number; distance: number }> = [];
  const visited = new Set<number>();

  startVertices.forEach((vertexId) => {
    visited.add(vertexId);
    // Seed the BFS with all currently reachable vertices.
    queue.push({ vertexId, distance: 0 });
  });

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }
    if (targets.has(current.vertexId)) {
      return current.distance;
    }

    const adjacent = neighbours[current.vertexId] ?? [];
    adjacent.forEach((next) => {
      if (visited.has(next)) {
        return;
      }
      if (!considerOwned(next)) {
        return;
      }
      const occupant = occupants[next];
      if (occupant !== undefined && occupant !== playerId) {
        return;
      }
      visited.add(next);
      // Record traversal cost for the next wave of vertices.
      queue.push({ vertexId: next, distance: current.distance + 1 });
    });
  }

  return null;
};

/**
 * Evaluate the port upside for placing a settlement on the given vertex.
 */
const computePortScore = <PlayerId extends string>(
  board: GameBoard,
  player: PlayerSnapshot<PlayerId>,
  vertexId: number,
  playerProfile: ResourceVector,
  combinedProfile: ResourceVector,
  occupants: VertexOccupancy<PlayerId>,
  neighbours: NeighbourTable,
): number => {
  if (board.harbours.length === 0) {
    return 0;
  }

  const startVertices = new Set<number>(player.settlements);
  startVertices.add(vertexId);

  const ownedPortTypes = new Set<HarbourType>();
  board.harbours.forEach((harbour) => {
    const alreadyOwn = harbour.coastalVertices.some((coastalVertex) =>
      player.settlements.includes(coastalVertex),
    );
    if (alreadyOwn) {
      // Track ports already controlled to reduce double-counting their value.
      ownedPortTypes.add(harbour.type);
    }
  });

  const considerOwned = (candidate: number) => {
    if (candidate === vertexId) {
      return true;
    }
    const occupant = occupants[candidate];
    return occupant === undefined || occupant === player.id;
  };

  let bestScore = 0;

  board.harbours.forEach((harbour) => {
    const distance = shortestPathToCoastalVertex(
      startVertices,
      harbour.coastalVertices,
      player.id,
      occupants,
      neighbours,
      considerOwned,
    );
    if (distance === null) {
      return;
    }
    const accessScore = distanceToAccessScore(distance);
    if (accessScore <= 0) {
      return;
    }
    let alignment = resourceAlignmentForPort(harbour.type, playerProfile, combinedProfile);
    if (alignment <= 0) {
      return;
    }
    if (ownedPortTypes.has(harbour.type)) {
      // Discount repeat ports unless the player is upgrading the same coastal vertex.
      alignment *= harbour.coastalVertices.includes(vertexId) ? 0.8 : 0.6;
    }
    const score = accessScore * alignment;
    if (score > bestScore) {
      bestScore = score;
    }
  });

  return bestScore;
};

/**
 * Estimate the road expansion value that the vertex enables.
 */
const computeRoadScore = <PlayerId extends string>(
  board: GameBoard,
  neighbours: NeighbourTable,
  vertexId: number,
  playerId: PlayerId,
  occupants: VertexOccupancy<PlayerId>,
): number => {
  const adjacent = neighbours[vertexId] ?? [];
  if (adjacent.length === 0) {
    return 0;
  }

  let openPaths = 0;
  let contestedPotential = 0;
  let forkRisk = 0;

  adjacent.forEach((neighbourId) => {
    const occupant = occupants[neighbourId];
    if (occupant === undefined) {
      openPaths += 1;

      const neighbourAnalysis = analyseVertexResources(board, neighbourId);
      const neighbourPotential = totalResourceVector(neighbourAnalysis.totals);
      if (neighbourPotential >= 8) {
        // Higher-value adjacent spots imply increased competition for road control.
        contestedPotential += 0.25;
      }

      const contested = (neighbours[neighbourId] ?? []).some((next) => {
        const neighbourOwner = occupants[next];
        return neighbourOwner !== undefined && neighbourOwner !== playerId;
      });
      if (contested) {
        contestedPotential += 0.2;
      }
    } else if (occupant !== playerId) {
      // Opponent-controlled neighbours signal a risk of being forked off.
      forkRisk += 0.2;
    }
  });

  const base = openPaths / 3;
  const contestedBonus = Math.min(0.5, contestedPotential);
  const forkPenalty = Math.min(0.4, forkRisk);

  return Math.max(0, base + contestedBonus - forkPenalty);
};

/** Additional adjustments applied after baseline scoring to reward strong synergies. */
interface HeuristicBonuses {
  productionBonus: number;
  synergyBonus: number;
}

/**
 * Add situational bonuses for strong engine states that heuristics alone might miss.
 */
const computeHeuristicBonuses = (
  combinedProfile: ResourceVector,
  combinedHexCounts: ResourceVector,
  candidateProfile: ResourceVector,
  candidateHexCounts: ResourceVector,
): HeuristicBonuses => {
  let productionBonus = 0;
  let synergyBonus = 0;

  const owProduction = OWS_INDICES.reduce((acc, index) => acc + combinedProfile[index], 0);
  if (owProduction >= 26) {
    synergyBonus += 0.5;
  } else if (owProduction >= 22) {
    synergyBonus += 0.32;
  } else if (owProduction >= 18) {
    synergyBonus += 0.2;
  }

  if ((combinedProfile[ORE_INDEX] ?? 0) >= 6 && (combinedProfile[WHEAT_INDEX] ?? 0) >= 6) {
    productionBonus += 0.3;
  }

  const improvesRoads = candidateProfile[BRICK_INDEX] > 0 || candidateProfile[WOOD_INDEX] > 0;
  if (
    owProduction >= 18 &&
    improvesRoads &&
    (combinedProfile[BRICK_INDEX] ?? 0) >= 4 &&
    (combinedProfile[WOOD_INDEX] ?? 0) >= 4
  ) {
    synergyBonus += 0.2;
  }

  const fiveResourceReady = combinedProfile.every((value) => value >= 3);
  if (fiveResourceReady) {
    synergyBonus += 0.45;
    productionBonus += 0.15;
  }

  const strongFiveResources = combinedProfile.every((value) => value >= 3.8);
  if (strongFiveResources) {
    synergyBonus += 0.2;
    productionBonus += 0.1;
  }

  const totalProduction = totalResourceVector(combinedProfile);
  const lowResources = combinedProfile.filter((value) => value < 1).length;
  if (lowResources === 1 && totalProduction >= 24) {
    synergyBonus += 0.2;
    productionBonus += 0.1;
  }

  const owRedundancyCount = OWS_INDICES.filter((index) => combinedHexCounts[index] >= 2).length;
  if (owRedundancyCount === OWS_INDICES.length) {
    productionBonus += 0.2;
  }

  if (candidateHexCounts[ORE_INDEX] > 0 && combinedProfile[ORE_INDEX] >= 7) {
    productionBonus += 0.08;
  }

  return { productionBonus, synergyBonus };
};

/** Optional dependencies passed into `ScoringEngine.evaluateVertex`. */
export interface EvaluateVertexOptions<PlayerId extends string = string> {
  occupants?: VertexOccupancy<PlayerId>;
  neighbours?: NeighbourTable;
}

/** Encapsulates scoring heuristics for ranking settlement placements. */
export class ScoringEngine {
  private readonly profile: ScoringProfile;

  constructor(profile: ScoringProfile = defaultScoringProfile) {
    this.profile = profile;
  }

  /**
   * Evaluate the specified vertex for a given player and return a detailed breakdown.
   */
  evaluateVertex<PlayerId extends string = string>(
    board: GameBoard,
    player: PlayerSnapshot<PlayerId>,
    vertexId: number,
    options: EvaluateVertexOptions<PlayerId> = {},
  ): VertexScoreBreakdown {
    const vertex = board.vertices[vertexId];
    if (!vertex) {
      return emptyBreakdown();
    }

    const occupants = (options.occupants ?? {}) as VertexOccupancy<PlayerId>;
    if (occupants[vertexId] !== undefined) {
      // Occupied vertices are invalid candidates for settlement placement.
      return emptyBreakdown();
    }

    const candidateAnalysis = analyseVertexResources(board, vertexId);
    const candidateProfile = candidateAnalysis.totals;
    const candidateHexCounts = candidateAnalysis.hexCounts;

    // Measure the player's current production before overlaying the candidate settlement.
    const playerStats = gatherPlayerResourceStats(board, player.settlements);
    const playerProfile = playerStats.totals;
    const playerHexCounts = playerStats.hexCounts;

    const combinedProfile = addResourceVectors(playerProfile, candidateProfile);
    const combinedHexCounts = addResourceVectors(playerHexCounts, candidateHexCounts);
    const neighbours = options.neighbours ?? buildNeighbourTable(board);

    const weightedCandidateProduction = candidateProfile.reduce(
      (acc, value, index) => acc + value * (PRODUCTION_MULTIPLIERS[index] ?? 1),
      0,
    );
    const productionNormalised = normaliseProbability(weightedCandidateProduction);

    const combinedOwProduction = OWS_INDICES.reduce(
      (acc, index) => acc + combinedProfile[index],
      0,
    );
    const combinedRoadProduction = ROAD_INDICES.reduce(
      (acc, index) => acc + combinedProfile[index],
      0,
    );

    const owsDeficits =
      combinedOwProduction < 18
        ? OWS_INDICES.reduce(
            (acc, index) => acc + (combinedProfile[index] < RESOURCE_TARGETS[index] ? 1 : 0),
            0,
          )
        : 0;
    const roadDeficits =
      combinedRoadProduction < 10
        ? ROAD_INDICES.reduce(
            (acc, index) => acc + (combinedProfile[index] < RESOURCE_TARGETS[index] ? 1 : 0),
            0,
          )
        : 0;
    const oreShortfallPenalty = combinedProfile[ORE_INDEX] < RESOURCE_TARGETS[ORE_INDEX] ? 0.2 : 0;
    const productionPenalty = owsDeficits * 0.35 + roadDeficits * 0.2 + oreShortfallPenalty;

    let productionScore = Math.max(
      0,
      productionNormalised * this.profile.productionWeight - productionPenalty,
    );

    const redundancyBonus = [ORE_INDEX, WHEAT_INDEX].reduce((acc, index) => {
      if (playerHexCounts[index] < 2 && combinedHexCounts[index] >= 2) {
        // Encourage securing a second source of critical endgame resources.
        return acc + 0.15;
      }
      return acc;
    }, 0);
    productionScore += redundancyBonus;

    const diversityScore =
      this.profile.diversityWeight * computeDiversityScore(combinedProfile, combinedHexCounts);

    const synergyNormalised = computeSynergyScore(
      playerProfile,
      candidateProfile,
      playerHexCounts,
      candidateHexCounts,
      combinedProfile,
    );
    let synergyScore = this.profile.synergyWeight * synergyNormalised;

    const portScore =
      this.profile.portWeight *
      computePortScore(
        board,
        player,
        vertexId,
        playerProfile,
        combinedProfile,
        occupants,
        neighbours,
      );
    const roadScore =
      this.profile.roadWeight * computeRoadScore(board, neighbours, vertexId, player.id, occupants);

    const heuristics = computeHeuristicBonuses(
      combinedProfile,
      combinedHexCounts,
      candidateProfile,
      candidateHexCounts,
    );
    // Apply heuristic bonuses while enforcing non-negative component scores.
    productionScore = Math.max(0, productionScore + heuristics.productionBonus);
    synergyScore = Math.max(0, synergyScore + heuristics.synergyBonus);

    const breakdown: VertexScoreBreakdown = {
      production: productionScore,
      diversity: diversityScore,
      synergy: synergyScore,
      port: portScore,
      road: roadScore,
    };
    return breakdown;
  }
}

/** Determine the per-resource yield expected from settling on a vertex. */
export const resourceYieldForVertex = (board: GameBoard, vertexId: number): ResourceYield => {
  const totals = candidateResourceContributions(board, vertexId);
  return {
    [ResourceType.Brick]: totals[0],
    [ResourceType.Wood]: totals[1],
    [ResourceType.Ore]: totals[2],
    [ResourceType.Sheep]: totals[3],
    [ResourceType.Wheat]: totals[4],
    [ResourceType.Desert]: 0,
  };
};
