/**
 * @fileoverview Board builder utilities for the Catan app, responsible for
 * procedurally generating tiles, chits, vertices, and harbours.
 * Author: Lachlan Durra
 */
import {
  axialDistance,
  axialToPixel,
  hexCorner,
  hexesInRadius,
  type Point2D,
} from "@core/geometry";
import { createSeededRandom, type RandomSource } from "@core/random";
import type { GameBoard, HexTile, HarbourSite, TilePrototype, Vertex } from "./types";
import { ResourceType } from "./resource";
import { HarbourType } from "./harbour";

type RoundedPointKey = `${number}:${number}`;

const BOARD_RADIUS = 2;

const RESOURCE_POOL: ResourceType[] = [
  ResourceType.Wood,
  ResourceType.Wood,
  ResourceType.Wood,
  ResourceType.Wood,
  ResourceType.Wheat,
  ResourceType.Wheat,
  ResourceType.Wheat,
  ResourceType.Wheat,
  ResourceType.Sheep,
  ResourceType.Sheep,
  ResourceType.Sheep,
  ResourceType.Sheep,
  ResourceType.Brick,
  ResourceType.Brick,
  ResourceType.Brick,
  ResourceType.Ore,
  ResourceType.Ore,
  ResourceType.Ore,
  ResourceType.Desert,
];

const TOKEN_VALUES: number[] = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

const RED_NUMBERS = new Set([6, 8]);

type LandPrototypeReference = {
  index: number;
  axial: TilePrototype["axial"];
};

const DEFAULT_HARBOURS: HarbourType[] = [
  HarbourType.Generic3to1,
  HarbourType.Ore2to1,
  HarbourType.Wood2to1,
  HarbourType.Generic3to1,
  HarbourType.Sheep2to1,
  HarbourType.Generic3to1,
  HarbourType.Brick2to1,
  HarbourType.Wheat2to1,
  HarbourType.Generic3to1,
];

/**
 * Normalise -0 values so that they produce stable coordinate keys.
 */
const normaliseZero = (value: number): number => (Object.is(value, -0) ? 0 : value);

/**
 * Build a rounded key for a point so nearby floating point coordinates share a vertex.
 */
const roundedKey = (point: Point2D): RoundedPointKey => {
  // Round coordinates to integers so coincident corners collapse to a single vertex.
  const x = Math.round(point.x);
  const y = Math.round(point.y);
  return `${normaliseZero(x)}:${normaliseZero(y)}`;
};

/**
 * Fisher-Yates shuffle that uses the provided random source for determinism.
 */
const shuffleInPlace = <T>(items: T[], random: RandomSource): void => {
  for (let i = items.length - 1; i > 0; i -= 1) {
    // Pick a swap index using the provided pseudo-random source.
    const swapIndex = Math.floor(random() * (i + 1));
    const temp = items[i];
    items[i] = items[swapIndex];
    items[swapIndex] = temp;
  }
};

/**
 * Collect non-desert tile prototypes and capture their original indexes.
 */
const buildLandReferences = (prototypes: TilePrototype[]): LandPrototypeReference[] => {
  const references: LandPrototypeReference[] = [];
  for (let i = 0; i < prototypes.length; i += 1) {
    const prototype = prototypes[i];
    if (prototype.resource === ResourceType.Desert) {
      // Desert has no chit so skip it.
      continue;
    }
    references.push({ index: i, axial: prototype.axial });
  }
  return references;
};

/**
 * Build an adjacency matrix that relates tiles sharing a border.
 */
const buildAdjacencyMatrix = (entries: LandPrototypeReference[]): number[][] => {
  const adjacency: number[][] = entries.map(() => []);
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      // Only mark neighbours that literally share an edge, ignore everything else.
      if (axialDistance(entries[i].axial, entries[j].axial) === 1) {
        adjacency[i].push(j);
        adjacency[j].push(i);
      }
    }
  }
  return adjacency;
};

/**
 * Count how many instances of each chit value remain available for assignment.
 */
const createTokenCounts = (): Map<number, number> => {
  const counts = new Map<number, number>();
  TOKEN_VALUES.forEach((value) => {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  });
  return counts;
};

/**
 * Return the chit values that still have stock remaining.
 */
const availableTokens = (counts: Map<number, number>): number[] => {
  const tokens: number[] = [];
  counts.forEach((remaining, token) => {
    if (remaining > 0) {
      tokens.push(token);
    }
  });
  return tokens;
};

/**
 * Assign chits to land tiles, ensuring adjacent red numbers are avoided.
 * Returns false if a valid arrangement cannot be found.
 */
const assignChitsToPrototypes = (prototypes: TilePrototype[], random: RandomSource): boolean => {
  const landEntries = buildLandReferences(prototypes);
  if (landEntries.length === 0) {
    return true;
  }

  // Shuffle visitation order to reduce pathological backtracking patterns.
  shuffleInPlace(landEntries, random);
  const adjacency = buildAdjacencyMatrix(landEntries);
  const assignment: Array<number | undefined> = new Array(landEntries.length);
  const tokenCounts = createTokenCounts();

  /**
   * Backtracking search that assigns chits sequentially while avoiding conflicts.
   */
  const assignRecursive = (index: number): boolean => {
    if (index >= landEntries.length) {
      return true;
    }

    // Gather currently available tokens before selection.
    const candidates = availableTokens(tokenCounts);
    shuffleInPlace(candidates, random);

    for (const candidate of candidates) {
      const remaining = tokenCounts.get(candidate);
      if (!remaining) {
        continue;
      }

      if (RED_NUMBERS.has(candidate)) {
        // Prevent red-number tokens from touching another red token.
        const conflict = adjacency[index].some((neighborIndex) => {
          const neighborValue = assignment[neighborIndex];
          return neighborValue !== undefined && RED_NUMBERS.has(neighborValue);
        });
        if (conflict) {
          continue;
        }
      }

      // Tentatively assign the chit before recursing.
      assignment[index] = candidate;
      tokenCounts.set(candidate, remaining - 1);

      if (assignRecursive(index + 1)) {
        return true;
      }

      assignment[index] = undefined;
      tokenCounts.set(candidate, remaining);
    }

    return false;
  };

  if (!assignRecursive(0)) {
    // Return failure if no consistent assignment is found.
    return false;
  }

  assignment.forEach((value, entryIndex) => {
    const prototypeIndex = landEntries[entryIndex].index;
    prototypes[prototypeIndex].chit = value ?? null;
  });

  return true;
};

/**
 * Create tile prototypes with randomised resources and chit assignments.
 */
const createTilePrototypes = (random: RandomSource): TilePrototype[] => {
  const coordinates = hexesInRadius(BOARD_RADIUS);
  const resourcePool = [...RESOURCE_POOL];
  // Shuffle resource pool to vary board layouts.
  shuffleInPlace(resourcePool, random);

  const prototypes = coordinates.map((axial, index) => ({
    axial,
    resource: resourcePool[index],
    chit: null,
  }));

  if (!assignChitsToPrototypes(prototypes, random)) {
    // Abort if a legal red-number arrangement cannot be found.
    throw new Error("Failed to assign chits without adjacent red numbers");
  }

  return prototypes;
};

/**
 * Choose evenly spaced edges for harbour placement around the coast.
 */
const selectHarbourEdgeIndices = (edgeCount: number, harbourCount: number): number[] => {
  if (harbourCount <= 0 || edgeCount <= 0) {
    // Nothing to place or nowhere to place it.
    return [];
  }

  if (harbourCount >= edgeCount) {
    // Degenerate case: more harbours than edges, so just fill every edge.
    return Array.from({ length: edgeCount }, (_, index) => index);
  }

  const baseSpacing = Math.floor(edgeCount / harbourCount); // Minimum gap between harbours.
  const remainder = edgeCount % harbourCount; // Extra edges that need to be sprinkled in.
  const extraSpacingIndices = new Set<number>();

  if (remainder > 0) {
    for (let i = 0; i < remainder; i += 1) {
      // Distribute remainder edges to keep spacing balanced.
      const index = Math.round(((i + 0.5) * harbourCount) / remainder) - 1;
      if (index >= 0 && index < harbourCount) {
        extraSpacingIndices.add(index); // These harbour slots get one extra edge of padding.
      }
    }
  }

  const indices: number[] = [];
  let current = 0;

  for (
    let harbourIndex = 0;
    harbourIndex < harbourCount && current < edgeCount;
    harbourIndex += 1
  ) {
    // Record the current coastal edge for this harbour.
    indices.push(current); // Record the edge allocated to this harbour.
    const step = baseSpacing + (extraSpacingIndices.has(harbourIndex) ? 1 : 0);
    // Advance by base spacing plus any extra edge.
    current += step; // Jump forward by the computed gap for the next harbour.
  }

  return indices;
};

/**
 * Build a full game board with tiles, vertices, and harbours sized to the radius.
 */
const buildBoard = (hexRadius: number, random: RandomSource): GameBoard => {
  const prototypes = createTilePrototypes(random);
  const tiles: HexTile[] = [];
  const vertices: Vertex[] = [];
  // Map rounded coordinates to vertex ids to avoid duplicates.
  const vertexLookup = new Map<RoundedPointKey, number>();
  // Keep track of tiles per edge for later coastal detection.
  const edgeToTiles = new Map<string, number[]>();

  for (let i = 0; i < prototypes.length; i += 1) {
    const proto = prototypes[i];
    const centre = axialToPixel(proto.axial, hexRadius);
    const vertexIds: number[] = new Array(6);

    for (let corner = 0; corner < 6; corner += 1) {
      const cornerPoint = hexCorner(centre, hexRadius, corner);
      const key = roundedKey(cornerPoint);
      let vertexId = vertexLookup.get(key);

      if (vertexId === undefined) {
        // Create a new vertex record when encountering an unseen corner.
        vertexId = vertices.length;
        vertexLookup.set(key, vertexId);
        vertices.push({
          id: vertexId,
          position: {
            x: Number(key.split(":")[0]),
            y: Number(key.split(":")[1]),
          },
          adjacentTiles: [i],
        });
      } else {
        const vertexRecord = vertices[vertexId];
        if (!vertexRecord.adjacentTiles.includes(i)) {
          // Augment the vertex with any additional adjacent tiles.
          vertexRecord.adjacentTiles.push(i);
        }
      }

      vertexIds[corner] = vertexId;

      const nextCorner = (corner + 1) % 6;
      const nextPoint = hexCorner(centre, hexRadius, nextCorner);
      const nextKey = roundedKey(nextPoint);
      // Build a deterministic edge key so tile order doesn't matter.
      const edgeKey = [key, nextKey].sort().join("|");
      const touchedTiles = edgeToTiles.get(edgeKey) ?? [];
      if (!touchedTiles.includes(i)) {
        // Register that this edge is adjacent to the current tile.
        touchedTiles.push(i);
        edgeToTiles.set(edgeKey, touchedTiles);
      }
    }

    tiles.push({
      id: i,
      axial: proto.axial,
      resource: proto.resource,
      chit: proto.chit,
      centre,
      vertexIds,
    });
  }

  const summedCentre = tiles.reduce<Point2D>(
    (acc, tile) => ({ x: acc.x + tile.centre.x, y: acc.y + tile.centre.y }),
    { x: 0, y: 0 },
  );
  // Average tile centres to approximate the board centroid.
  const boardCentre: Point2D = {
    x: summedCentre.x / tiles.length,
    y: summedCentre.y / tiles.length,
  };

  const coastalEdges: Array<{
    midpoint: Point2D;
    vertices: [number, number];
    angle: number;
  }> = [];

  edgeToTiles.forEach((tileIds, edgeKey) => {
    if (tileIds.length !== 1) {
      return;
    }
    // Edges touching a single tile constitute coastline segments.
    const [firstKey, secondKey] = edgeKey.split("|");
    const vertexAId = vertexLookup.get(firstKey as RoundedPointKey);
    const vertexBId = vertexLookup.get(secondKey as RoundedPointKey);
    if (vertexAId === undefined || vertexBId === undefined) {
      return;
    }
    const vertexA = vertices[vertexAId];
    const vertexB = vertices[vertexBId];
    if (!vertexA || !vertexB) {
      return;
    }
    const midpoint = {
      x: (vertexA.position.x + vertexB.position.x) / 2,
      y: (vertexA.position.y + vertexB.position.y) / 2,
    };
    const dx = midpoint.x - boardCentre.x;
    const dy = midpoint.y - boardCentre.y;
    // Angle is used to sort coastal edges around the board.
    const angle = Math.atan2(dy, dx);
    coastalEdges.push({
      midpoint,
      vertices: [vertexA.id, vertexB.id],
      angle,
    });
  });

  // Sort coastal edges by angle to obtain a clockwise traversal.
  coastalEdges.sort((a, b) => a.angle - b.angle);

  const harbourSites: HarbourSite[] = [];
  const harbourEdgeIndices = selectHarbourEdgeIndices(coastalEdges.length, DEFAULT_HARBOURS.length);
  const harbourTypes = [...DEFAULT_HARBOURS];
  // Shuffle harbour types to vary trade specials per game.
  shuffleInPlace(harbourTypes, random);

  harbourEdgeIndices.forEach((edgeIndex, harbourIndex) => {
    const edge = coastalEdges[edgeIndex];
    if (!edge) {
      return;
    }
    // Compute outward normal to position the harbour slightly off the coast.
    const outward = {
      x: edge.midpoint.x - boardCentre.x,
      y: edge.midpoint.y - boardCentre.y,
    };
    const length = Math.hypot(outward.x, outward.y) || 1;
    const normalised = { x: outward.x / length, y: outward.y / length };
    const position = {
      x: edge.midpoint.x + normalised.x * hexRadius * 0.72,
      y: edge.midpoint.y + normalised.y * hexRadius * 0.72,
    };

    harbourSites.push({
      id: harbourIndex,
      type: harbourTypes[harbourIndex],
      position,
      // Orient the harbour toward the board centre for consistent rendering.
      angle: Math.atan2(boardCentre.y - position.y, boardCentre.x - position.x),
      coastalVertices: edge.vertices,
    });
  });

  return {
    tiles,
    vertices,
    harbours: harbourSites,
    hexRadius,
  };
};

/**
 * Build a randomised board using Math.random for non-deterministic game setup.
 */
export const buildDefaultBoard = (hexRadius = 64): GameBoard => buildBoard(hexRadius, Math.random);

/**
 * Build a deterministic board based on a seed to allow reproducible layouts.
 */
export const buildBoardFromSeed = (seed: string | number, hexRadius = 64): GameBoard =>
  buildBoard(hexRadius, createSeededRandom(seed));
