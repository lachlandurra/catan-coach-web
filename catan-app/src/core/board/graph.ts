/**
 * @fileoverview Graph helpers for translating game boards into adjacency tables.
 * Author: Lachlan Durra
 */
import type { GameBoard } from "./types";

/** Maps a vertex id to the ids of adjacent vertices. */
export type NeighbourTable = Record<number, number[]>;

/**
 * Build a lookup of neighbouring vertex ids for every vertex on the board.
 */
export const buildNeighbourTable = (board: GameBoard): NeighbourTable => {
  const neighbourSets = new Map<number, Set<number>>();

  // Iterate over each tile to connect neighbouring vertex ids.
  board.tiles.forEach((tile) => {
    const { vertexIds } = tile;
    if (!vertexIds || vertexIds.length === 0) {
      return;
    }

    for (let i = 0; i < vertexIds.length; i += 1) {
      const current = vertexIds[i];
      const previous = vertexIds[(i + vertexIds.length - 1) % vertexIds.length];
      const next = vertexIds[(i + 1) % vertexIds.length];

      if (!neighbourSets.has(current)) {
        // Initialise adjacency set when encountering a vertex for the first time.
        neighbourSets.set(current, new Set<number>());
      }
      const entry = neighbourSets.get(current);
      if (!entry) {
        continue;
      }
      if (previous !== undefined) {
        entry.add(previous);
      }
      if (next !== undefined) {
        entry.add(next);
      }
    }
  });

  const result: NeighbourTable = {};
  neighbourSets.forEach((set, vertexId) => {
    // Exclude the vertex itself from its adjacency list.
    result[vertexId] = Array.from(set).filter((id) => id !== vertexId);
  });
  return result;
};

/**
 * Determine whether a vertex placement is legal given occupants and neighbours.
 */
export const isVertexLegal = (
  vertexId: number,
  occupants: Partial<Record<number, unknown>>,
  neighbours: NeighbourTable,
  vertexIdSet: Set<number>,
): boolean => {
  if (!vertexIdSet.has(vertexId)) {
    return false;
  }
  if (occupants[vertexId] !== undefined) {
    return false;
  }
  const adjacent = neighbours[vertexId] ?? [];
  // Enforce the distance rule by disallowing adjacency to occupied vertices.
  return adjacent.every((neighbourId) => occupants[neighbourId] === undefined);
};
