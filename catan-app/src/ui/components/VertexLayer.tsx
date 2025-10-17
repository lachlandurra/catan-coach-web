/**
 * @fileoverview SVG vertex overlay that manages interaction states and settlement icons.
 * Author: Lachlan Durra
 */
import { memo, useId, useMemo } from "react";
import type { Vertex } from "@core/board";
import type { PlayerId } from "../state/usePlacementRound";

type VertexLayerProps = {
  vertices: Vertex[];
  hoveredVertexId?: number | null;
  selectedVertexId?: number | null;
  occupiedBy?: Record<number, PlayerId>;
  interactiveVertexIds?: number[];
  onHover?: (vertexId: number | null) => void;
  onSelect?: (vertexId: number) => void;
  vertexRadius?: number;
  selectedMarkerScale?: number;
};

const DEFAULT_RADIUS = 14;
const DEFAULT_SELECTED_MARKER_SCALE = 3;
const DEFAULT_PERIMETER = "rgba(60, 60, 60, 0.55)";
const HOVER_FILL = "#ffffff";
const SELECT_FILL = "var(--color-accent, rgba(255, 200, 80, 0.95))";
const SELECT_STROKE = "rgba(55, 55, 55, 0.75)";

/** Render clickable vertex markers and occupant houses for the board. */
export const VertexLayer = memo(
  ({
    vertices,
    hoveredVertexId = null,
    selectedVertexId = null,
    occupiedBy,
    interactiveVertexIds,
    onHover,
    onSelect,
    vertexRadius = DEFAULT_RADIUS,
    selectedMarkerScale = DEFAULT_SELECTED_MARKER_SCALE,
  }: VertexLayerProps) => {
    const gradientId = useId();
    const interactiveSet = useMemo(() => {
      if (!interactiveVertexIds) {
        return null;
      }
      return new Set(interactiveVertexIds);
    }, [interactiveVertexIds]);

    return (
      <g>
        <defs>
          <radialGradient id={gradientId} cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.75)" />
            <stop offset="55%" stopColor="rgba(255,255,255,0.25)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.1)" />
          </radialGradient>
        </defs>
        {vertices.map((vertex) => {
          const occupant = occupiedBy?.[vertex.id];
          const isInteractive = interactiveSet ? interactiveSet.has(vertex.id) : true;
          const showCircle = isInteractive && !occupant;
          const isHovered = showCircle && vertex.id === hoveredVertexId;
          const isSelected = showCircle && vertex.id === selectedVertexId;
          const fill = isSelected ? SELECT_FILL : isHovered ? HOVER_FILL : `url(#${gradientId})`;
          const stroke = isSelected ? SELECT_STROKE : DEFAULT_PERIMETER;
          const strokeWidth = isSelected ? 1.2 : 0.9;
          const houseSize = vertexRadius * selectedMarkerScale;

          const handleMouseEnter = () => {
            onHover?.(vertex.id);
          };

          const handleMouseLeave = () => {
            onHover?.(null);
          };

          const handleClick = () => {
            if (!showCircle) {
              return;
            }
            onSelect?.(vertex.id);
          };

          return (
            <g key={`vertex-${vertex.id}`}>
              {showCircle ? (
                <circle
                  cx={vertex.position.x}
                  cy={vertex.position.y}
                  r={vertexRadius}
                  fill={isSelected ? "transparent" : fill}
                  stroke={isSelected ? "transparent" : stroke}
                  strokeWidth={isSelected ? 0 : strokeWidth}
                  fillOpacity={isSelected ? 0 : isHovered ? 1 : undefined}
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  onClick={handleClick}
                  focusable={false}
                  aria-hidden="true"
                  style={{ cursor: "pointer", outline: "none" }}
                >
                  <title>{`Vertex ${vertex.id}`}</title>
                </circle>
              ) : null}
              {occupant ? (
                <image
                  href={occupant === "human" ? "/blueHouse.svg" : "/redHouse.svg"}
                  x={vertex.position.x - houseSize / 2}
                  y={vertex.position.y - houseSize / 2}
                  width={houseSize}
                  height={houseSize}
                  preserveAspectRatio="xMidYMid meet"
                  pointerEvents="none"
                />
              ) : null}
              {showCircle && isSelected ? (
                <image
                  href="/blueHouse.svg"
                  x={vertex.position.x - houseSize / 2}
                  y={vertex.position.y - houseSize / 2}
                  width={houseSize}
                  height={houseSize}
                  preserveAspectRatio="xMidYMid meet"
                  pointerEvents="none"
                />
              ) : null}
            </g>
          );
        })}
      </g>
    );
  },
);

VertexLayer.displayName = "VertexLayer";

export type { VertexLayerProps };
