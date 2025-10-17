/**
 * @fileoverview SVG sub-layer for rendering harbour markers around the board.
 * Author: Lachlan Durra
 */
import { memo } from "react";
import type { HarbourSite, Vertex } from "@core/board";
import { HarbourMarker } from "./HarbourMarker";

type HarbourLayerProps = {
  harbours: HarbourSite[];
  vertices: Vertex[];
};

/** Draw all harbours for the board by delegating to HarbourMarker. */
export const HarbourLayer = memo(({ harbours, vertices }: HarbourLayerProps) => (
  <g>
    {harbours.map((harbour) => (
      <HarbourMarker key={`harbour-${harbour.id}`} harbour={harbour} vertices={vertices} />
    ))}
  </g>
));

HarbourLayer.displayName = "HarbourLayer";

export type { HarbourLayerProps };
