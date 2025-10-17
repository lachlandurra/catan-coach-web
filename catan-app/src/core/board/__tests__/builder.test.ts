import { buildBoardFromSeed, buildDefaultBoard, ResourceType } from "@core/board";
import { axialDistance } from "@core/geometry";

const isRedChit = (value: number | null): boolean => value === 6 || value === 8;

describe("buildDefaultBoard", () => {
  it("creates 19 tiles with one desert", () => {
    const board = buildDefaultBoard(60);
    expect(board.tiles).toHaveLength(19);

    const desertTiles = board.tiles.filter((tile) => tile.resource === ResourceType.Desert);
    expect(desertTiles).toHaveLength(1);
    expect(desertTiles[0].chit).toBeNull();
  });

  it("uses the standard resource distribution", () => {
    const board = buildDefaultBoard(60);
    const counts: Record<ResourceType, number> = {
      [ResourceType.Wood]: 0,
      [ResourceType.Wheat]: 0,
      [ResourceType.Sheep]: 0,
      [ResourceType.Brick]: 0,
      [ResourceType.Ore]: 0,
      [ResourceType.Desert]: 0,
    };

    board.tiles.forEach((tile) => {
      counts[tile.resource] += 1;
    });

    expect(counts[ResourceType.Wood]).toBe(4);
    expect(counts[ResourceType.Wheat]).toBe(4);
    expect(counts[ResourceType.Sheep]).toBe(4);
    expect(counts[ResourceType.Brick]).toBe(3);
    expect(counts[ResourceType.Ore]).toBe(3);
    expect(counts[ResourceType.Desert]).toBe(1);
  });

  it("assigns harbours to coastal edges", () => {
    const board = buildDefaultBoard(60);
    expect(board.harbours.length).toBeGreaterThanOrEqual(6);

    board.harbours.forEach((harbour) => {
      const [a, b] = harbour.coastalVertices;
      expect(board.vertices[a]).toBeDefined();
      expect(board.vertices[b]).toBeDefined();
    });
  });

  it("never places red chits on adjacent tiles", () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const board = buildDefaultBoard(60);
      const numberedTiles = board.tiles.filter((tile) => tile.chit !== null);

      for (let i = 0; i < numberedTiles.length; i += 1) {
        for (let j = i + 1; j < numberedTiles.length; j += 1) {
          const first = numberedTiles[i];
          const second = numberedTiles[j];

          if (isRedChit(first.chit) && isRedChit(second.chit)) {
            expect(axialDistance(first.axial, second.axial)).not.toBe(1);
          }
        }
      }
    }
  });

  it("produces identical layouts when seeded with the same value", () => {
    const first = buildBoardFromSeed("share-me", 60);
    const second = buildBoardFromSeed("share-me", 60);

    expect(second.tiles).toEqual(first.tiles);
    expect(second.vertices).toEqual(first.vertices);
    expect(second.harbours).toEqual(first.harbours);
  });

  it("varies the layout when seeds differ", () => {
    const first = buildBoardFromSeed("seed-a", 60);
    const second = buildBoardFromSeed("seed-b", 60);

    expect(second.tiles).not.toEqual(first.tiles);
  });
});
