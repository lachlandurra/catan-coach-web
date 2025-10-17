/**
 * @fileoverview Tests covering placement round helpers and vertex legality checks.
 * Author: Lachlan Durra
 */
import { buildDefaultBoard, buildNeighbourTable, isVertexLegal } from "@core/board";

import { createSequence, type PlayerId } from "../usePlacementRound";

describe("placement round helpers", () => {
  describe("createSequence", () => {
    it("creates snake order when the human starts", () => {
      expect(createSequence("human")).toEqual(["human", "computer", "computer", "human"]);
    });

    it("creates snake order when the computer starts", () => {
      expect(createSequence("computer")).toEqual(["computer", "human", "human", "computer"]);
    });
  });

  describe("isVertexLegal", () => {
    const board = buildDefaultBoard(70);
    const neighbours = buildNeighbourTable(board);
    const vertexIds = new Set(board.vertices.map((vertex) => vertex.id));

    it("accepts an empty vertex", () => {
      const targetVertex = board.tiles[0]?.vertexIds[0] ?? 0;
      const occupants: Record<number, PlayerId> = {};

      expect(isVertexLegal(targetVertex, occupants, neighbours, vertexIds)).toBe(true);
    });

    it("rejects an occupied vertex", () => {
      const targetVertex = board.tiles[0]?.vertexIds[0] ?? 0;
      const occupants: Record<number, PlayerId> = { [targetVertex]: "human" };

      expect(isVertexLegal(targetVertex, occupants, neighbours, vertexIds)).toBe(false);
    });

    it("rejects a vertex adjacent to an occupied neighbour", () => {
      const targetVertex = board.tiles[0]?.vertexIds[0] ?? 0;
      const adjacent = neighbours[targetVertex]?.[0];
      expect(typeof adjacent).toBe("number");

      if (typeof adjacent !== "number") {
        throw new Error("Expected a neighbouring vertex id");
      }

      const occupants: Record<number, PlayerId> = { [adjacent]: "computer" };

      expect(isVertexLegal(targetVertex, occupants, neighbours, vertexIds)).toBe(false);
    });

    it("rejects vertex ids outside the board", () => {
      const occupants: Record<number, PlayerId> = {};
      const illegalVertexId = Math.max(...vertexIds) + 25;

      expect(isVertexLegal(illegalVertexId, occupants, neighbours, vertexIds)).toBe(false);
    });
  });
});
