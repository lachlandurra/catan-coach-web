/**
 * @fileoverview Hex grid geometry helpers for translating between axial and screen space.
 * Author: Lachlan Durra
 */
import type { Axial, Point2D } from "./types";

const SQRT_THREE = Math.sqrt(3);
const HEX_CORNER_OFFSET_DEGREES = -30;
const CORNERS_PER_HEX = 6;

/**
 * Convert negative zero to zero so coordinates remain stable when stringified.
 */
const normaliseZero = (value: number): number => (Object.is(value, -0) ? 0 : value);

/**
 * Wrap a corner index into the canonical 0-5 range for hex corners.
 */
const clampCornerIndex = (cornerIndex: number): number => {
  if (Number.isNaN(cornerIndex) || !Number.isFinite(cornerIndex)) {
    return 0;
  }
  const wrapped = Math.floor(cornerIndex) % CORNERS_PER_HEX;
  return wrapped < 0 ? wrapped + CORNERS_PER_HEX : wrapped;
};

/**
 * Convert axial coordinates into pixel positions for a pointy-topped hex grid.
 */
export const axialToPixel = (axial: Axial, hexRadius: number): Point2D => {
  if (hexRadius <= 0) {
    return { x: 0, y: 0 };
  }

  const x = hexRadius * (SQRT_THREE * axial.q + (SQRT_THREE / 2) * axial.r);
  const y = hexRadius * (1.5 * axial.r);

  return { x, y };
};

/**
 * Return the coordinates of a specific corner on a hex given its centre and radius.
 */
export const hexCorner = (centre: Point2D, hexRadius: number, cornerIndex: number): Point2D => {
  if (hexRadius <= 0) {
    return { x: centre.x, y: centre.y };
  }

  const index = clampCornerIndex(cornerIndex);
  const angleDegrees = 60 * index + HEX_CORNER_OFFSET_DEGREES;
  const angleRadians = (angleDegrees * Math.PI) / 180;

  const x = centre.x + hexRadius * Math.cos(angleRadians);
  const y = centre.y + hexRadius * Math.sin(angleRadians);

  return { x, y };
};

/**
 * Compute the distance in tiles between two axial coordinates.
 */
export const axialDistance = (a: Axial, b: Axial): number => {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = dq + dr;
  return Math.trunc((Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2);
};

/**
 * Enumerate all axial coordinates within a hex radius, including the origin.
 */
export const hexesInRadius = (radius: number): Axial[] => {
  const maxRadius = Math.max(0, Math.floor(radius));
  const results: Axial[] = [];

  for (let q = -maxRadius; q <= maxRadius; q += 1) {
    const rMin = Math.max(-maxRadius, -q - maxRadius);
    const rMax = Math.min(maxRadius, -q + maxRadius);

    for (let r = rMin; r <= rMax; r += 1) {
      results.push({ q: normaliseZero(q), r: normaliseZero(r) });
    }
  }

  return results;
};

/**
 * List the six neighbour coordinates surrounding a given axial tile.
 */
export const axialNeighbours = (axial: Axial): Axial[] => {
  const directions: readonly Axial[] = [
    { q: 1, r: 0 },
    { q: 1, r: -1 },
    { q: 0, r: -1 },
    { q: -1, r: 0 },
    { q: -1, r: 1 },
    { q: 0, r: 1 },
  ];

  return directions.map((dir) => ({ q: axial.q + dir.q, r: axial.r + dir.r }));
};

/**
 * Convert axial coordinates into cube coordinates (useful for interpolation).
 */
export const toCube = (axial: Axial): { x: number; y: number; z: number } => {
  const x = axial.q;
  const z = axial.r;
  const y = -x - z;
  return { x, y, z };
};

/**
 * Convert cube coordinates back into the axial representation.
 */
export const fromCube = (cube: { x: number; y: number; z: number }): Axial => ({
  q: cube.x,
  r: cube.z,
});

/** Bundle type that captures all exported geometry helpers for dependency injection. */
export type HexGeometry = {
  axialToPixel: typeof axialToPixel;
  hexCorner: typeof hexCorner;
  axialDistance: typeof axialDistance;
  hexesInRadius: typeof hexesInRadius;
  axialNeighbours: typeof axialNeighbours;
  toCube: typeof toCube;
  fromCube: typeof fromCube;
};

/** Default implementation of hex geometry utilities used across the app. */
export const hexGeometry: HexGeometry = {
  axialToPixel,
  hexCorner,
  axialDistance,
  hexesInRadius,
  axialNeighbours,
  toCube,
  fromCube,
};
