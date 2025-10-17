import { HarbourType, ResourceType, type GameBoard, type NeighbourTable } from "@core/board";
import { ScoringEngine } from "@core/scoring";

const createTestBoard = (): GameBoard => ({
  hexRadius: 1,
  tiles: [
    {
      id: 0,
      axial: { q: 0, r: 0 },
      resource: ResourceType.Wood,
      chit: 6,
      centre: { x: 0, y: 0 },
      vertexIds: [],
    },
    {
      id: 1,
      axial: { q: 1, r: 0 },
      resource: ResourceType.Brick,
      chit: 9,
      centre: { x: 1, y: 0 },
      vertexIds: [],
    },
    {
      id: 2,
      axial: { q: 0, r: 1 },
      resource: ResourceType.Ore,
      chit: 10,
      centre: { x: 0, y: 1 },
      vertexIds: [],
    },
  ],
  vertices: [
    { id: 0, position: { x: 0, y: 0 }, adjacentTiles: [0, 1] },
    { id: 1, position: { x: 1, y: 0 }, adjacentTiles: [0] },
    { id: 2, position: { x: 0, y: 1 }, adjacentTiles: [1] },
    { id: 3, position: { x: 2, y: 0 }, adjacentTiles: [2] },
  ],
  harbours: [
    {
      id: 0,
      type: HarbourType.Wood2to1,
      position: { x: 0, y: 0 },
      angle: 0,
      coastalVertices: [0, 3],
    },
  ],
});

const createOwBoard = (): GameBoard => ({
  hexRadius: 1,
  tiles: [
    {
      id: 0,
      axial: { q: 0, r: 0 },
      resource: ResourceType.Ore,
      chit: 6,
      centre: { x: 0, y: 0 },
      vertexIds: [],
    },
    {
      id: 1,
      axial: { q: 1, r: 0 },
      resource: ResourceType.Ore,
      chit: 8,
      centre: { x: 1, y: 0 },
      vertexIds: [],
    },
    {
      id: 2,
      axial: { q: 0, r: 1 },
      resource: ResourceType.Wheat,
      chit: 5,
      centre: { x: 0, y: 1 },
      vertexIds: [],
    },
  ],
  vertices: [
    { id: 0, position: { x: 0, y: 0 }, adjacentTiles: [0, 2] },
    { id: 1, position: { x: 1, y: 0 }, adjacentTiles: [1, 2] },
    { id: 2, position: { x: -1, y: 0 }, adjacentTiles: [0] },
    { id: 3, position: { x: 2, y: 0 }, adjacentTiles: [1] },
  ],
  harbours: [],
});

describe("ScoringEngine", () => {
  const neighbours: NeighbourTable = {
    0: [1, 2, 3],
    1: [0],
    2: [0],
    3: [0],
  };

  it("returns a weighted breakdown for an open vertex", () => {
    const board = createTestBoard();
    const engine = new ScoringEngine();

    const breakdown = engine.evaluateVertex(board, { id: "human", settlements: [3] }, 0, {
      occupants: {},
      neighbours,
    });

    expect(breakdown.production).toBeGreaterThan(0.5);
    expect(breakdown.diversity).toBeGreaterThan(0);
    expect(breakdown.synergy).toBeGreaterThan(0.4);
    expect(breakdown.port).toBeGreaterThan(0.2);
    expect(breakdown.road).toBeGreaterThan(0);
  });

  it("scores ports through reachable coastal vertices", () => {
    const board = createTestBoard();
    const engine = new ScoringEngine();

    const breakdown = engine.evaluateVertex(board, { id: "human", settlements: [] }, 1, {
      occupants: {},
      neighbours,
    });

    expect(breakdown.port).toBeGreaterThan(0.3);
    expect(breakdown.port).toBeLessThanOrEqual(0.7);
  });

  it("returns zeros for an occupied vertex", () => {
    const board = createTestBoard();
    const engine = new ScoringEngine();

    const breakdown = engine.evaluateVertex(board, { id: "human", settlements: [3] }, 0, {
      occupants: { 0: "human" },
      neighbours,
    });

    expect(breakdown.production).toBe(0);
    expect(breakdown.diversity).toBe(0);
    expect(breakdown.synergy).toBe(0);
    expect(breakdown.port).toBe(0);
    expect(breakdown.road).toBe(0);
  });

  it("rewards adding a second ore settlement", () => {
    const board = createOwBoard();
    const engine = new ScoringEngine();
    const owNeighbours: NeighbourTable = {
      0: [2, 1],
      1: [0, 3],
      2: [0, 3],
      3: [1, 2],
    };

    const firstOre = engine.evaluateVertex(board, { id: "human", settlements: [] }, 0, {
      occupants: {},
      neighbours: owNeighbours,
    });

    const secondOre = engine.evaluateVertex(board, { id: "human", settlements: [2] }, 1, {
      occupants: {},
      neighbours: owNeighbours,
    });

    expect(secondOre.production).toBeGreaterThan(firstOre.production);
    expect(secondOre.synergy).toBeGreaterThan(firstOre.synergy);
  });
});
