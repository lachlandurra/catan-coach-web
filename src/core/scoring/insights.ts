/**
 * @fileoverview Human-readable guidance based on placement evaluations and simulations.
 * Author: Lachlan Durra
 */
import {
  HarbourType,
  ResourceType,
  buildNeighbourTable,
  isVertexLegal,
  type GameBoard,
  type NeighbourTable,
} from "@core/board";

import {
  breakdownTotal,
  type PlacementEvaluationSummary,
  type ResourceYield,
  type VertexOccupancy,
} from "./types";
import { ScoringEngine, resourceYieldForVertex } from "./engine";

const RESOURCE_SEQUENCE: ResourceType[] = [
  ResourceType.Brick,
  ResourceType.Wood,
  ResourceType.Ore,
  ResourceType.Sheep,
  ResourceType.Wheat,
];

const RESOURCE_LABEL: Record<ResourceType, string> = {
  [ResourceType.Brick]: "Brick",
  [ResourceType.Wood]: "Wood",
  [ResourceType.Ore]: "Ore",
  [ResourceType.Sheep]: "Sheep",
  [ResourceType.Wheat]: "Wheat",
  [ResourceType.Desert]: "Desert",
};

const RESOURCE_SHORT: Record<ResourceType, string> = {
  [ResourceType.Brick]: "BR",
  [ResourceType.Wood]: "WO",
  [ResourceType.Ore]: "OR",
  [ResourceType.Sheep]: "SH",
  [ResourceType.Wheat]: "WH",
  [ResourceType.Desert]: "DE",
};

/**
 * Join a list of segments with a custom separator and conjunction for readability.
 */
const joinWithConjunction = (
  items: string[],
  separator = ", ",
  lastSeparator = " and ",
): string => {
  if (items.length === 0) {
    return "";
  }
  if (items.length === 1) {
    return items[0] ?? "";
  }
  return items
    .map((item, index) => {
      if (index === 0) {
        return item;
      }
      if (index === items.length - 1) {
        return `${lastSeparator}${item}`;
      }
      return `${separator}${item}`;
    })
    .join("");
};

/** Render a float with fixed decimals. */
const formatFloat = (value: number, decimals: number): string => value.toFixed(decimals);

/** As above, but include a leading sign for positive values. */
const formatSignedFloat = (value: number, decimals: number): string => {
  const rounded = value.toFixed(decimals);
  if (value > 0) {
    return `+${rounded}`;
  }
  return rounded;
};

/** Map chits to weightings that approximate frequency over 36 rolls. */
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

/**
 * Summarise the tiles around a vertex, e.g. "BR6-OR5-WO8".
 */
const describeVertexPattern = (board: GameBoard, vertexId: number): string => {
  const vertex = board.vertices.find((entry) => entry.id === vertexId);
  if (!vertex) {
    return "n/a";
  }

  const parts: Array<{ weight: number; label: string }> = [];
  vertex.adjacentTiles.forEach((tileIndex) => {
    const tile = board.tiles[tileIndex];
    if (!tile || tile.resource === ResourceType.Desert) {
      return;
    }
    const weight = chitProbability(tile.chit);
    const short = RESOURCE_SHORT[tile.resource];
    if (!short) {
      return;
    }
    const chitLabel = tile.chit ? tile.chit.toString() : "";
    parts.push({ weight, label: `${short}${chitLabel}` });
  });

  if (parts.length === 0) {
    return "n/a";
  }

  // Sort resources by expected production weight before constructing the pattern string.
  parts.sort((a, b) => {
    if (b.weight === a.weight) {
      return a.label.localeCompare(b.label);
    }
    return b.weight - a.weight;
  });

  return parts.map((part) => part.label).join("-");
};

/** Human readable description for a harbour type. */
const harbourDescription = (type: HarbourType): string => {
  switch (type) {
    case HarbourType.Generic3to1:
      return "3:1 port";
    case HarbourType.Brick2to1:
      return "Brick 2:1 port";
    case HarbourType.Wood2to1:
      return "Wood 2:1 port";
    case HarbourType.Sheep2to1:
      return "Sheep 2:1 port";
    case HarbourType.Wheat2to1:
      return "Wheat 2:1 port";
    case HarbourType.Ore2to1:
      return "Ore 2:1 port";
    default:
      return "port";
  }
};

/**
 * Combine per-placement resource yields, preferring lookahead data if available.
 */
const buildCombinedYield = (evaluations: PlacementEvaluationSummary[]): ResourceYield => {
  const latestLookahead = evaluations[evaluations.length - 1]?.lookahead;
  if (latestLookahead && latestLookahead.samples > 0) {
    const focusSummary = latestLookahead.playerSummaries.find(
      (summary) => summary.playerId === latestLookahead.focusPlayer,
    );
    if (focusSummary) {
      // Prefer Monte Carlo aggregate yield when available for the focus player.
      return { ...focusSummary.resourceYield };
    }
  }

  const totals: ResourceYield = {
    [ResourceType.Brick]: 0,
    [ResourceType.Wood]: 0,
    [ResourceType.Ore]: 0,
    [ResourceType.Sheep]: 0,
    [ResourceType.Wheat]: 0,
    [ResourceType.Desert]: 0,
  };

  evaluations.forEach((evaluation) => {
    RESOURCE_SEQUENCE.forEach((resource) => {
      totals[resource] += evaluation.resourceYield[resource] ?? 0;
    });
  });

  return totals;
};

/** Explain expected resource income per 36 rolls for all resources. */
const formatExpectedResources = (yieldTotals: ResourceYield): string => {
  const parts = RESOURCE_SEQUENCE.map(
    (resource) => `${RESOURCE_LABEL[resource]} ${formatFloat(yieldTotals[resource] ?? 0, 1)}`,
  );
  const total = RESOURCE_SEQUENCE.reduce((acc, resource) => acc + (yieldTotals[resource] ?? 0), 0);
  return `Expected resources per 36 rolls: ${parts.join(", ")}. Total: ${formatFloat(total, 1)}.`;
};

/** Highlight which resources are missing or underrepresented. */
const formatResourceGaps = (yieldTotals: ResourceYield): string => {
  const critical: string[] = [];
  const weak: string[] = [];

  RESOURCE_SEQUENCE.forEach((resource) => {
    const value = yieldTotals[resource] ?? 0;
    if (value < 0.6) {
      critical.push(`No ${RESOURCE_LABEL[resource]}`);
    } else if (value < 3.0) {
      weak.push(`Stronger ${RESOURCE_LABEL[resource]} income`);
    }
  });

  if (critical.length > 0) {
    return `Missing: ${joinWithConjunction(critical)}.`;
  }

  if (weak.length > 0) {
    return `Missing: ${joinWithConjunction(weak)}.`;
  }

  return "Gaps: Balanced spread; pivot as needed.";
};

/** Provide high-level advice about development tempo based on resource mix. */
const formatBuildOutlook = (yieldTotals: ResourceYield): string => {
  const brick = yieldTotals[ResourceType.Brick] ?? 0;
  const wood = yieldTotals[ResourceType.Wood] ?? 0;
  const ore = yieldTotals[ResourceType.Ore] ?? 0;
  const wheat = yieldTotals[ResourceType.Wheat] ?? 0;
  const sheep = yieldTotals[ResourceType.Sheep] ?? 0;

  const roadIncome = brick + wood;
  const cityIncome = ore + wheat;
  const devCeiling = Math.min(sheep, ore, wheat);
  const total = roadIncome + cityIncome + sheep;

  if (roadIncome >= cityIncome + 4) {
    return "Build outlook: Strong road/settlement tempo; cities and dev cards will need trades.";
  }
  if (cityIncome >= roadIncome + 4) {
    return "Build outlook: Ready for cities/dev cards; secure Brick/Wood for expansion.";
  }
  if (total >= 36) {
    return "Build outlook: Premium economy with multiple win conditions open.";
  }
  if (devCeiling < 2) {
    return "Build outlook: Focus on settlements; dev card flow will be limited.";
  }
  return "Build outlook: Balanced plan; adapt to the table pace.";
};

type PlayerId = string;

/** Candidate expansion evaluated during advice generation. */
interface ExpansionSuggestion {
  vertexId: number;
  steps: number;
  score: number;
  contributions: ResourceYield;
  port: HarbourType | null;
}

/**
 * Explore reachable vertices from the human settlements and rate each expansion.
 */
const gatherExpansionSuggestions = (
  board: GameBoard,
  humanSettlements: number[],
  occupants: VertexOccupancy<PlayerId>,
  scoringEngine: ScoringEngine,
  neighbours: NeighbourTable,
): ExpansionSuggestion[] => {
  if (humanSettlements.length === 0) {
    return [];
  }

  const vertexIdSet = new Set(board.vertices.map((vertex) => vertex.id));
  const queue: number[] = [];
  const distances = new Map<number, number>();

  humanSettlements.forEach((vertexId) => {
    // Multi-source BFS seeded from current settlements.
    queue.push(vertexId);
    distances.set(vertexId, 0);
  });

  const suggestions: ExpansionSuggestion[] = [];
  const humanSnapshot = { id: "human", settlements: humanSettlements };

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) {
      break;
    }
    const currentDistance = distances.get(current) ?? 0;
    const adjacent = neighbours[current] ?? [];

    adjacent.forEach((next) => {
      if (!vertexIdSet.has(next)) {
        return;
      }
      if (distances.has(next)) {
        return;
      }

      const occupant = occupants[next];
      if (occupant && occupant !== "human") {
        return;
      }

      distances.set(next, currentDistance + 1);
      queue.push(next);

      if (occupant === "human") {
        return;
      }

      if (!isVertexLegal(next, occupants, neighbours, vertexIdSet)) {
        return;
      }

      const resourceYield = resourceYieldForVertex(board, next);
      const breakdown = scoringEngine.evaluateVertex(board, humanSnapshot, next, {
        occupants,
        neighbours,
      });

      // Record accessible candidate along with distance and heuristic score.
      suggestions.push({
        vertexId: next,
        steps: distances.get(next) ?? 0,
        score: breakdownTotal(breakdown),
        contributions: resourceYield,
        port:
          board.harbours.find((harbour) => harbour.coastalVertices.includes(next))?.type ?? null,
      });
    });
  }

  return suggestions;
};

/**
 * Describe current or nearby port opportunities for the player.
 */
const buildPortLine = (
  board: GameBoard,
  humanSettlements: number[],
  suggestions: ExpansionSuggestion[],
): string | null => {
  const ownedPorts = new Set<string>();
  humanSettlements.forEach((vertexId) => {
    const harbour = board.harbours.find((entry) => entry.coastalVertices.includes(vertexId));
    if (!harbour) {
      return;
    }
    ownedPorts.add(harbourDescription(harbour.type));
  });

  if (ownedPorts.size > 0) {
    return `Ports: Already on ${joinWithConjunction(Array.from(ownedPorts))}.`;
  }

  const portCandidates = suggestions.filter(
    (candidate): candidate is ExpansionSuggestion & { port: HarbourType } =>
      candidate.port !== null,
  );

  if (portCandidates.length === 0) {
    return null;
  }

  let best = portCandidates[0];
  for (let index = 1; index < portCandidates.length; index += 1) {
    const candidate = portCandidates[index];
    if (candidate.steps < best.steps) {
      best = candidate;
      continue;
    }
    if (candidate.steps === best.steps && candidate.score > best.score) {
      best = candidate;
    }
  }

  if (!best) {
    return null;
  }

  const roadsNeeded = Math.max(1, best.steps);
  const roadsText = roadsNeeded === 1 ? "one road" : `${roadsNeeded} roads`;
  const pattern = describeVertexPattern(board, best.vertexId);
  // Surface the most efficient path to a valuable port, including the local pattern cue.
  return `Ports: ${roadsText} to ${harbourDescription(best.port)} at ${pattern}.`;
};

/**
 * Select the best expansion that shores up a weak resource type.
 */
const bestGapTarget = (
  suggestions: ExpansionSuggestion[],
  weakestResource: ResourceType,
): ExpansionSuggestion | null => {
  let best: ExpansionSuggestion | null = null;
  let bestScore = -Infinity;

  suggestions.forEach((candidate) => {
    const contribution = candidate.contributions[weakestResource] ?? 0;
    if (contribution <= 0) {
      return;
    }
    const adjusted = contribution * 1.5 - candidate.steps + (candidate.port ? 0.75 : 0);
    if (adjusted > bestScore) {
      best = candidate;
      bestScore = adjusted;
    }
  });

  return best;
};

/** Inputs required to generate player-facing placement insights. */
export interface PlacementInsightRequest {
  board: GameBoard;
  evaluations: PlacementEvaluationSummary[];
  occupants: VertexOccupancy<PlayerId>;
  scoringEngine: ScoringEngine;
  neighbours?: NeighbourTable;
}

/** Collection of lines that summarise the current board state for the player. */
export interface PlacementInsightResult {
  lines: string[];
}

/**
 * Convert placement evaluations and Monte Carlo data into digestible advice lines.
 */
export const buildPlacementInsights = ({
  board,
  evaluations,
  occupants,
  scoringEngine,
  neighbours,
}: PlacementInsightRequest): PlacementInsightResult => {
  if (evaluations.length === 0) {
    return { lines: [] };
  }

  const adjacency = neighbours ?? buildNeighbourTable(board);
  const combinedYield = buildCombinedYield(evaluations);
  const expectedResourcesLine = formatExpectedResources(combinedYield);
  const resourceGapsLine = formatResourceGaps(combinedYield);
  const buildOutlookLine = formatBuildOutlook(combinedYield);

  const humanSettlements = Object.entries(occupants)
    .filter(([, owner]) => owner === "human")
    .map(([vertexId]) => Number(vertexId));

  // Explore reachable placements to generate expansion and port recommendations.
  const suggestions = gatherExpansionSuggestions(
    board,
    humanSettlements,
    occupants,
    scoringEngine,
    adjacency,
  );

  const weakestResource = RESOURCE_SEQUENCE.reduce((weakest, resource) => {
    const currentValue = combinedYield[resource] ?? 0;
    const weakestValue = combinedYield[weakest] ?? 0;
    return currentValue < weakestValue ? resource : weakest;
  }, RESOURCE_SEQUENCE[0]);

  const portLine = buildPortLine(board, humanSettlements, suggestions);
  const gapTarget = bestGapTarget(suggestions, weakestResource);

  let adviceLine: string | null = null;
  if (gapTarget && (combinedYield[weakestResource] ?? 0) < 4.5) {
    adviceLine = `Advice: Consider expanding toward ${describeVertexPattern(board, gapTarget.vertexId)} to bolster ${RESOURCE_LABEL[weakestResource]}.`;
    if (gapTarget.port) {
      adviceLine += ` Unlocks ${harbourDescription(gapTarget.port)}.`;
    }
  } else {
    const bestOverall = suggestions.reduce<ExpansionSuggestion | null>((best, candidate) => {
      if (!best || candidate.score > best.score) {
        return candidate;
      }
      return best;
    }, null);

    if (bestOverall) {
      adviceLine = `Advice: Pressure ${describeVertexPattern(board, bestOverall.vertexId)} to accelerate.`;
      if (bestOverall.port) {
        adviceLine += ` Adds ${harbourDescription(bestOverall.port)}.`;
      }
    }
  }

  const latestLookahead = evaluations[evaluations.length - 1]?.lookahead ?? null;
  const productionDeltaRaw = latestLookahead?.averageProductionDelta ?? null;
  const vpDeltaLine =
    latestLookahead && typeof latestLookahead.averageScoreDelta === "number"
      ? `Projected VP edge vs AI: ${formatSignedFloat(
          Math.abs(latestLookahead.averageScoreDelta) < 0.005
            ? 0
            : latestLookahead.averageScoreDelta,
          2,
        )} (Monte Carlo).`
      : null;

  const productionDeltaLine =
    productionDeltaRaw !== null
      ? `Production delta vs AI: ${formatSignedFloat(
          Math.abs(productionDeltaRaw) < 0.005 ? 0 : productionDeltaRaw,
          2,
        )} cards per 36 rolls.`
      : null;

  const lines = [expectedResourcesLine, resourceGapsLine, buildOutlookLine];
  if (portLine) {
    lines.push(portLine);
  }
  if (adviceLine) {
    lines.push(adviceLine);
  }
  if (productionDeltaLine) {
    lines.push(productionDeltaLine);
  }
  if (vpDeltaLine) {
    lines.push(vpDeltaLine);
  }

  return { lines };
};
