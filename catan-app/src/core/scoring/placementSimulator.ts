/**
 * @fileoverview Utilities for ranking settlement placements using the scoring engine.
 * Author: Lachlan Durra
 */
import {
  buildNeighbourTable,
  isVertexLegal,
  type GameBoard,
  type NeighbourTable,
} from "@core/board";

import {
  breakdownTotal,
  type PlacementDecision,
  type PlayerSnapshot,
  type VertexOccupancy,
} from "./types";
import { ScoringEngine } from "./engine";

/** Configuration for instantiating a placement simulator. */
export interface PlacementSimulatorConfig<PlayerId extends string = string> {
  board: GameBoard;
  players: PlayerSnapshot<PlayerId>[];
  occupants: VertexOccupancy<PlayerId>;
  scoringEngine: ScoringEngine;
  neighbours?: NeighbourTable;
}

/** Helper that ranks vertices for each player using deterministic heuristics. */
export class PlacementSimulator<PlayerId extends string = string> {
  private readonly board: GameBoard;
  private readonly players: Map<PlayerId, PlayerSnapshot<PlayerId>>;
  private readonly occupants: VertexOccupancy<PlayerId>;
  private readonly scoringEngine: ScoringEngine;
  private readonly neighbours: NeighbourTable;
  private readonly vertexIdSet: Set<number>;

  /** Cache board data and dependencies for repeated ranking calls. */
  constructor(config: PlacementSimulatorConfig<PlayerId>) {
    this.board = config.board;
    this.players = new Map(config.players.map((player) => [player.id, player]));
    this.occupants = config.occupants;
    this.scoringEngine = config.scoringEngine;
    this.neighbours = config.neighbours ?? buildNeighbourTable(config.board);
    this.vertexIdSet = new Set(config.board.vertices.map((vertex) => vertex.id));
  }

  /** Return all legal vertices for a player, sorted by total score. */
  rankVerticesForPlayer(playerId: PlayerId): PlacementDecision[] {
    const player = this.players.get(playerId);
    if (!player) {
      return [];
    }

    const decisions: PlacementDecision[] = [];
    this.board.vertices.forEach((vertex) => {
      if (!isVertexLegal(vertex.id, this.occupants, this.neighbours, this.vertexIdSet)) {
        return;
      }

      const breakdown = this.scoringEngine.evaluateVertex(this.board, player, vertex.id, {
        occupants: this.occupants,
        neighbours: this.neighbours,
      });
      const total = breakdownTotal(breakdown);

      decisions.push({
        vertexId: vertex.id,
        breakdown,
        total,
      });
    });

    decisions.sort((a, b) => {
      if (b.total === a.total) {
        return b.breakdown.production - a.breakdown.production;
      }
      return b.total - a.total;
    });

    return decisions;
  }

  /** Convenience wrapper that returns the top-ranked vertex id. */
  chooseBestVertex(playerId: PlayerId): number {
    const ranked = this.rankVerticesForPlayer(playerId);
    if (ranked.length === 0) {
      return -1;
    }
    return ranked[0]?.vertexId ?? -1;
  }
}
