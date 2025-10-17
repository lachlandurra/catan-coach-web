"use client";

/**
 * @fileoverview SVG canvas wrapper for rendering the board, harbours, and vertices.
 * Author: Lachlan Durra
 */

import { memo, useCallback, useMemo } from "react";
import { hexCorner } from "@core/geometry";
import type { GameBoard } from "@core/board";

import { HarbourLayer } from "./HarbourLayer";
import { HexTile } from "./HexTile";
import { VertexLayer } from "./VertexLayer";
import { usePlacementOptional } from "../state/PlacementContext";
import type { PlayerId } from "../state/usePlacementRound";

type HexBoardCanvasProps = {
  board: GameBoard;
  padding?: number;
  onVertexHover?: (vertexId: number | null) => void;
  onVertexSelect?: (vertexId: number) => void;
  occupiedBy?: Record<number, PlayerId>;
  interactiveVertexIds?: number[];
  vertexRadius?: number;
  selectedMarkerScale?: number;
  zoom?: number;
};

type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

/** Compute the bounding box around tiles, vertices, and harbours. */
const computeBounds = (board: GameBoard): Bounds => {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  board.tiles.forEach((tile) => {
    for (let corner = 0; corner < 6; corner += 1) {
      const point = hexCorner(tile.centre, board.hexRadius, corner);
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
  });

  board.vertices.forEach((vertex) => {
    minX = Math.min(minX, vertex.position.x);
    maxX = Math.max(maxX, vertex.position.x);
    minY = Math.min(minY, vertex.position.y);
    maxY = Math.max(maxY, vertex.position.y);
  });

  board.harbours.forEach((harbour) => {
    minX = Math.min(minX, harbour.position.x);
    maxX = Math.max(maxX, harbour.position.x);
    minY = Math.min(minY, harbour.position.y);
    maxY = Math.max(maxY, harbour.position.y);
  });

  return { minX, maxX, minY, maxY };
};

/** Internal component that handles viewport maths before delegating to layers. */
const HexBoardCanvasComponent = ({
  board,
  padding = 48,
  onVertexHover,
  onVertexSelect,
  occupiedBy,
  interactiveVertexIds,
  vertexRadius,
  selectedMarkerScale,
  zoom = 0.85,
}: HexBoardCanvasProps) => {
  const bounds = useMemo(() => computeBounds(board), [board]);
  const width = bounds.maxX - bounds.minX + padding * 2;
  const height = bounds.maxY - bounds.minY + padding * 2;

  const translateX = padding - bounds.minX;
  const translateY = padding - bounds.minY;

  const placement = usePlacementOptional();
  const hoveredVertexId = placement?.state.hoveredVertexId ?? null;
  const selectedVertexId = placement?.state.selectedVertexId ?? null;

  const interactiveSet = useMemo(() => {
    if (!interactiveVertexIds) {
      return null;
    }
    return new Set(interactiveVertexIds);
  }, [interactiveVertexIds]);

  const handleVertexHover = useCallback(
    (vertexId: number | null) => {
      placement?.hoverVertex(vertexId);
      onVertexHover?.(vertexId);
    },
    [placement, onVertexHover],
  );

  const handleVertexSelect = useCallback(
    (vertexId: number) => {
      if (interactiveSet && !interactiveSet.has(vertexId)) {
        return;
      }
      onVertexSelect?.(vertexId);
    },
    [interactiveSet, onVertexSelect],
  );

  const zoomFactor = zoom > 0 ? zoom : 1;
  const viewWidth = width / zoomFactor;
  const viewHeight = height / zoomFactor;
  const viewX = -(viewWidth - width) / 2;
  const viewY = -(viewHeight - height) / 2;

  return (
    <svg
      role="img"
      aria-label="Catan board"
      width="100%"
      viewBox={`${viewX} ${viewY} ${viewWidth} ${viewHeight}`}
      style={{ width: "100%", height: "auto", maxWidth: "100%" }}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x={viewX} y={viewY} width={viewWidth} height={viewHeight} fill="#D4B3B3" />
      <g transform={`translate(${translateX}, ${translateY})`}>
        {board.tiles.map((tile) => (
          <HexTile key={`tile-${tile.id}`} tile={tile} hexRadius={board.hexRadius} />
        ))}
        <HarbourLayer harbours={board.harbours} vertices={board.vertices} />
        <VertexLayer
          vertices={board.vertices}
          hoveredVertexId={hoveredVertexId}
          selectedVertexId={selectedVertexId}
          occupiedBy={occupiedBy}
          interactiveVertexIds={interactiveVertexIds}
          onHover={handleVertexHover}
          onSelect={handleVertexSelect}
          vertexRadius={vertexRadius}
          selectedMarkerScale={selectedMarkerScale}
        />
      </g>
    </svg>
  );
};

export const HexBoardCanvas = memo(HexBoardCanvasComponent);

export default HexBoardCanvas;
