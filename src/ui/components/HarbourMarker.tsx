/**
 * @fileoverview Renders individual harbour trade markers around the board edge.
 * Author: Lachlan Durra
 */
import { memo } from "react";
import type { HarbourSite, Vertex } from "@core/board";
import { HARBOUR_LABEL, HARBOUR_ICON_PATH } from "@core/board/harbour";

type HarbourMarkerProps = {
  harbour: HarbourSite;
  vertices: Vertex[];
};

/** Draw a harbour badge, labelling the trade rate and linking to coastal vertices. */
export const HarbourMarker = memo(({ harbour, vertices }: HarbourMarkerProps) => {
  const [aId, bId] = harbour.coastalVertices;
  const vertexA = vertices[aId];
  const vertexB = vertices[bId];
  if (!vertexA || !vertexB) {
    return null;
  }

  const iconPath = HARBOUR_ICON_PATH[harbour.type];
  const iconSize = 16;
  const labelY = harbour.position.y + 12;
  const iconY = harbour.position.y - iconSize * 0.5;

  return (
    <g>
      <line
        x1={harbour.position.x}
        y1={harbour.position.y}
        x2={vertexA.position.x}
        y2={vertexA.position.y}
        stroke="rgba(202,164,114,0.95)"
        strokeWidth={6}
      />
      <line
        x1={harbour.position.x}
        y1={harbour.position.y}
        x2={vertexB.position.x}
        y2={vertexB.position.y}
        stroke="rgba(202,164,114,0.95)"
        strokeWidth={6}
      />
      <circle
        cx={harbour.position.x}
        cy={harbour.position.y}
        r={22}
        fill="rgba(255,255,255,0.96)"
        stroke="none"
      />
      {iconPath ? (
        <image
          href={iconPath}
          x={harbour.position.x - iconSize / 2}
          y={iconY - iconSize / 2}
          width={iconSize}
          height={iconSize}
          preserveAspectRatio="xMidYMid meet"
          pointerEvents="none"
        />
      ) : null}
      <text x={harbour.position.x} y={labelY} textAnchor="middle" fontSize={13} fill="#353535">
        {HARBOUR_LABEL[harbour.type]}
      </text>
    </g>
  );
});

HarbourMarker.displayName = "HarbourMarker";

export type { HarbourMarkerProps };
