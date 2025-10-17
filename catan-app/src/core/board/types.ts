/**
 * @fileoverview Shared board-related type definitions for tiles, vertices, and harbours.
 * Author: Lachlan Durra
 */
import type { Point2D, Axial } from "@core/geometry";
import { ResourceType } from "./resource";
import { HarbourType } from "./harbour";

/** Template information used while constructing the board before finalising tiles. */
export interface TilePrototype {
  axial: Axial;
  resource: ResourceType;
  chit: number | null;
}

/** Immutable tile description used by the rest of the application. */
export interface HexTile {
  id: number;
  axial: Axial;
  resource: ResourceType;
  chit: number | null;
  centre: Point2D;
  vertexIds: number[];
}

/** Represents a board vertex and the tiles that touch it. */
export interface Vertex {
  id: number;
  position: Point2D;
  adjacentTiles: number[];
}

/** Placement data for trade harbours positioned around the coast. */
export interface HarbourSite {
  id: number;
  type: HarbourType;
  position: Point2D;
  angle: number;
  coastalVertices: [number, number];
}

/** Aggregated board structure used by UI and game logic. */
export interface GameBoard {
  tiles: HexTile[];
  vertices: Vertex[];
  harbours: HarbourSite[];
  hexRadius: number;
}
