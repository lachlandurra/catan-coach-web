import { buildDefaultBoard, buildNeighbourTable, isVertexLegal } from "@core/board";
import { runPlacementMonteCarlo } from "@core/scoring";

type PlayerId = "human" | "computer";

describe("runPlacementMonteCarlo", () => {
  const createSequence = (): PlayerId[] => ["human", "computer", "computer", "human"];

  it("simulates follow-up placements and returns outlook data", () => {
    const board = buildDefaultBoard(70);
    const sequence = createSequence();

    const summary = runPlacementMonteCarlo<PlayerId>({
      board,
      occupants: {},
      players: [
        { id: "human", settlements: [] },
        { id: "computer", settlements: [] },
      ],
      sequence,
      placementsCompleted: 0,
      currentPlayer: "human",
      candidateVertex: board.vertices[0]!.id,
      iterations: 24,
      random: () => 0.5,
    });

    expect(summary.samples).toBe(24);
    expect(summary.playerSummaries).toHaveLength(2);

    const humanSummary = summary.playerSummaries.find((entry) => entry.playerId === "human");
    expect(humanSummary).toBeDefined();
    expect(humanSummary?.totalProduction).toBeGreaterThan(0);

    expect(summary.followUps.length).toBeGreaterThan(0);
    expect(summary.followUps[0]?.probability).toBeGreaterThan(0);
    expect(summary.portAccessProbability).toBeGreaterThanOrEqual(0);
    expect(summary.portAccessProbability).toBeLessThanOrEqual(1);
  });

  it("handles the terminal placement without additional follow-ups", () => {
    const board = buildDefaultBoard(70);
    const neighbours = buildNeighbourTable(board);
    const vertexIdSet = new Set(board.vertices.map((vertex) => vertex.id));

    const occupants: Record<number, PlayerId> = {};
    const settlements: Record<PlayerId, number[]> = { human: [], computer: [] };

    const assignLegalVertex = (owner: PlayerId): number => {
      const vertex = board.vertices.find((entry) =>
        isVertexLegal(entry.id, occupants, neighbours, vertexIdSet),
      );
      if (!vertex) {
        throw new Error("No legal vertex available for test setup");
      }
      occupants[vertex.id] = owner;
      settlements[owner].push(vertex.id);
      return vertex.id;
    };

    // Simulate the first three placements (human, computer, computer)
    assignLegalVertex("human");
    assignLegalVertex("computer");
    assignLegalVertex("computer");

    const candidate = board.vertices.find((entry) =>
      isVertexLegal(entry.id, occupants, neighbours, vertexIdSet),
    );
    if (!candidate) {
      throw new Error("Unable to find legal terminal candidate for test");
    }

    const summary = runPlacementMonteCarlo<PlayerId>({
      board,
      occupants,
      players: [
        { id: "human", settlements: [...settlements.human] },
        { id: "computer", settlements: [...settlements.computer] },
      ],
      sequence: createSequence(),
      placementsCompleted: 3,
      currentPlayer: "human",
      candidateVertex: candidate.id,
      iterations: 12,
      random: () => 0.4,
      neighbours,
    });

    expect(summary.samples).toBe(12);
    expect(summary.followUps).toHaveLength(0);
    const humanSummary = summary.playerSummaries.find((entry) => entry.playerId === "human");
    expect(humanSummary).toBeDefined();
    expect(humanSummary?.totalProduction).toBeGreaterThan(0);
    expect(summary.portAccessProbability).toBeGreaterThanOrEqual(0);
    expect(summary.portAccessProbability).toBeLessThanOrEqual(1);
  });
});
