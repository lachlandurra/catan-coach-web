/**
 * @fileoverview Shared React context for tracking hovered and selected placement vertices.
 * Author: Lachlan Durra
 */
"use client";

import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from "react";

export type PlacementState = {
  hoveredVertexId: number | null;
  selectedVertexId: number | null;
};

type PlacementAction =
  | { type: "hover"; vertexId: number | null }
  | { type: "select"; vertexId: number }
  | { type: "clear" };

export const initialPlacementState: PlacementState = {
  hoveredVertexId: null,
  selectedVertexId: null,
};

/** Reducer that tracks hover/selection transitions on the placement board. */
export const placementReducer = (
  state: PlacementState,
  action: PlacementAction,
): PlacementState => {
  switch (action.type) {
    case "hover":
      return {
        ...state,
        hoveredVertexId: action.vertexId,
      };
    case "select":
      return {
        ...state,
        selectedVertexId: action.vertexId,
      };
    case "clear":
      return initialPlacementState;
    default:
      return state;
  }
};

type PlacementContextValue = {
  state: PlacementState;
  hoverVertex: (vertexId: number | null) => void;
  selectVertex: (vertexId: number) => void;
  clearSelection: () => void;
};

const PlacementContext = createContext<PlacementContextValue | null>(null);

type PlacementProviderProps = {
  children: ReactNode;
};

/** Provide placement state and actions to descendant components. */
export const PlacementProvider = ({ children }: PlacementProviderProps) => {
  const [state, dispatch] = useReducer(placementReducer, initialPlacementState);

  const hoverVertex = useCallback(
    (vertexId: number | null) => {
      dispatch({ type: "hover", vertexId });
    },
    [dispatch],
  );

  const selectVertex = useCallback(
    (vertexId: number) => {
      dispatch({ type: "select", vertexId });
    },
    [dispatch],
  );

  const clearSelection = useCallback(() => {
    dispatch({ type: "clear" });
  }, [dispatch]);

  const value = useMemo<PlacementContextValue>(
    () => ({ state, hoverVertex, selectVertex, clearSelection }),
    [state, hoverVertex, selectVertex, clearSelection],
  );

  return <PlacementContext.Provider value={value}>{children}</PlacementContext.Provider>;
};

/** Hook that requires an active provider and exposes placement state/actions. */
export const usePlacement = (): PlacementContextValue => {
  const context = useContext(PlacementContext);
  if (!context) {
    throw new Error("usePlacement must be used within a PlacementProvider");
  }
  return context;
};

/** Optional variant that returns null instead of throwing when no provider is present. */
export const usePlacementOptional = (): PlacementContextValue | null =>
  useContext(PlacementContext);

export type PlacementContextValueType = PlacementContextValue;

export default PlacementProvider;
