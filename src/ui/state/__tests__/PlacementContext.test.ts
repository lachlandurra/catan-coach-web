/**
 * @fileoverview Tests for placement reducer hover/selection state transitions.
 * Author: Lachlan Durra
 */
import { initialPlacementState, placementReducer, type PlacementState } from "../PlacementContext";

describe("placementReducer", () => {
  /** Helper that mirrors dispatching actions to the reducer. */
  const reduce = (state: PlacementState, action: Parameters<typeof placementReducer>[1]) =>
    placementReducer(state, action);

  it("updates the hovered vertex id", () => {
    const hovered = reduce(initialPlacementState, { type: "hover", vertexId: 3 });
    expect(hovered.hoveredVertexId).toBe(3);

    const cleared = reduce(hovered, { type: "hover", vertexId: null });
    expect(cleared.hoveredVertexId).toBeNull();
  });

  it("records the most recent selection", () => {
    const first = reduce(initialPlacementState, { type: "select", vertexId: 9 });
    const second = reduce(first, { type: "select", vertexId: 4 });
    expect(second.selectedVertexId).toBe(4);
  });

  it("clears placement data", () => {
    const populated: PlacementState = {
      hoveredVertexId: 2,
      selectedVertexId: 7,
    };
    const reset = reduce(populated, { type: "clear" });
    expect(reset).toEqual(initialPlacementState);
  });
});
