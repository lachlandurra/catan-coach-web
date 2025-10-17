import { HarbourType, ResourceType, type GameBoard, type NeighbourTable } from "@core/board";
import { PlacementSimulator, ScoringEngine } from "@core/scoring";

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

describe("PlacementSimulator", () => {
  const neighbours: NeighbourTable = {
    0: [1, 2, 3],
    1: [0],
    2: [0],
    3: [0],
  };

  it("ranks legal vertices using the scoring engine", () => {
    const board = createTestBoard();
    const simulator = new PlacementSimulator({
      board,
      players: [
        { id: "human", settlements: [] },
        { id: "computer", settlements: [] },
      ],
      occupants: {},
      scoringEngine: new ScoringEngine(),
      neighbours,
    });

    const ranked = simulator.rankVerticesForPlayer("human");

    expect(ranked).toHaveLength(4);
    expect(ranked[0]?.vertexId).toBe(0);
    expect(ranked[1]?.vertexId).toBe(1);
    expect(ranked[2]?.vertexId).toBe(2);
    expect(ranked[3]?.vertexId).toBe(3);

    const totals = ranked.map((entry) => entry.total);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
  });

  it("returns the best vertex id for convenience", () => {
    const board = createTestBoard();
    const simulator = new PlacementSimulator({
      board,
      players: [
        { id: "human", settlements: [] },
        { id: "computer", settlements: [] },
      ],
      occupants: {},
      scoringEngine: new ScoringEngine(),
      neighbours,
    });

    expect(simulator.chooseBestVertex("human")).toBe(0);
    expect(simulator.chooseBestVertex("computer")).toBe(0);
    expect(simulator.chooseBestVertex("unknown" as never)).toBe(-1);
  });
});
