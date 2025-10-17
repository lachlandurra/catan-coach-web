/**
 * @fileoverview Shared geometric type definitions for axial hex grids.
 * Author: Lachlan Durra
 */
/** Axial coordinate used to represent hex tiles in q/r space. */
export interface AxialCoordinate {
  readonly q: number;
  readonly r: number;
}

/** Cartesian point used for on-screen positions. */
export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/** Alias that simplifies axial typing across the app. */
export type Axial = AxialCoordinate;
