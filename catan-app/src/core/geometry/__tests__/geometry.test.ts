import {
  axialToPixel,
  hexCorner,
  axialDistance,
  hexesInRadius,
  axialNeighbours,
  toCube,
  fromCube,
} from "@core/geometry";

describe("hex geometry helpers", () => {
  describe("axialToPixel", () => {
    it("places origin at (0,0) for zero axial coordinate", () => {
      expect(axialToPixel({ q: 0, r: 0 }, 64)).toEqual({ x: 0, y: 0 });
    });

    it("converts axial coordinate to pointy-top pixel space", () => {
      const { x, y } = axialToPixel({ q: 1, r: -1 }, 64);
      expect(x).toBeCloseTo((64 * Math.sqrt(3)) / 2);
      expect(y).toBeCloseTo(-96);
    });

    it("returns origin for non-positive radius", () => {
      expect(axialToPixel({ q: 2, r: -3 }, 0)).toEqual({ x: 0, y: 0 });
    });
  });

  describe("hexCorner", () => {
    it("computes the east-facing corner for index 0", () => {
      const corner = hexCorner({ x: 0, y: 0 }, 10, 0);
      expect(corner.x).toBeCloseTo(10 * Math.cos((-30 * Math.PI) / 180));
      expect(corner.y).toBeCloseTo(10 * Math.sin((-30 * Math.PI) / 180));
    });

    it("wraps corner indices outside 0..5", () => {
      const corner = hexCorner({ x: 0, y: 0 }, 10, 8);
      const wrapped = hexCorner({ x: 0, y: 0 }, 10, 2);
      expect(corner.x).toBeCloseTo(wrapped.x);
      expect(corner.y).toBeCloseTo(wrapped.y);
    });

    it("falls back to centre when radius is non-positive", () => {
      expect(hexCorner({ x: 5, y: -3 }, 0, 4)).toEqual({ x: 5, y: -3 });
    });
  });

  describe("axialDistance", () => {
    it("matches cube distance definition", () => {
      expect(axialDistance({ q: 0, r: 0 }, { q: 2, r: -1 })).toBe(2);
      expect(axialDistance({ q: -1, r: 3 }, { q: 2, r: -2 })).toBe(5);
    });
  });

  describe("hexesInRadius", () => {
    it("returns a single origin for radius 0", () => {
      const results = hexesInRadius(0);
      expect(results).toHaveLength(1);
      expect(results[0].q).toBe(0);
      expect(results[0].r).toBe(0);
    });

    it("returns 7 coordinates for radius 1", () => {
      const coords = hexesInRadius(1);
      expect(coords).toHaveLength(7);
      expect(coords).toEqual(
        expect.arrayContaining([
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 1, r: -1 },
          { q: 0, r: -1 },
          { q: -1, r: 0 },
          { q: -1, r: 1 },
          { q: 0, r: 1 },
        ]),
      );
    });

    it("coerces negative radius to zero", () => {
      const results = hexesInRadius(-4);
      expect(results).toHaveLength(1);
      expect(results[0].q).toBe(0);
      expect(results[0].r).toBe(0);
    });
  });

  describe("axialNeighbours", () => {
    it("returns six neighbouring coordinates", () => {
      const neighbours = axialNeighbours({ q: 2, r: -1 });
      expect(neighbours).toHaveLength(6);
      expect(neighbours).toEqual(
        expect.arrayContaining([
          { q: 3, r: -1 },
          { q: 3, r: -2 },
          { q: 2, r: -2 },
          { q: 1, r: -1 },
          { q: 1, r: 0 },
          { q: 2, r: 0 },
        ]),
      );
    });
  });

  describe("cube conversions", () => {
    it("round-trips axial -> cube -> axial", () => {
      const cube = toCube({ q: -3, r: 5 });
      expect(cube).toEqual({ x: -3, y: -2, z: 5 });
      const axial = fromCube(cube);
      expect(axial).toEqual({ q: -3, r: 5 });
    });
  });
});
