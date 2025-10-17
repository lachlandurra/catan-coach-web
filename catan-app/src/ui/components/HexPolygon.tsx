/**
 * @fileoverview Hex tile polygon renderer with resource-specific gradients.
 * Author: Lachlan Durra
 */
import { memo, useId, useMemo } from "react";
import { hexCorner } from "@core/geometry";
import type { HexTile as HexTileModel } from "@core/board";
import { ResourceType } from "@core/board/resource";

type HexPolygonProps = {
  tile: HexTileModel;
  hexRadius: number;
};

const RESOURCE_GRADIENT_STOPS: Record<ResourceType, Array<{ offset: string; color: string }>> = {
  [ResourceType.Wood]: [
    { offset: "0%", color: "#209E34" },
    { offset: "50%", color: "#179838" },
    { offset: "100%", color: "#078D40" },
  ],
  [ResourceType.Brick]: [
    { offset: "0%", color: "#EB7930" },
    { offset: "30%", color: "#E7702D" },
    { offset: "80%", color: "#DD5824" },
    { offset: "100%", color: "#D94F21" },
  ],
  [ResourceType.Desert]: [
    { offset: "0%", color: "#DBD497" },
    { offset: "40%", color: "#D4CC8E" },
    { offset: "100%", color: "#BFB675" },
  ],
  [ResourceType.Wheat]: [
    { offset: "0%", color: "#FFC640" },
    { offset: "20%", color: "#FCC337" },
    { offset: "60%", color: "#F2B91F" },
    { offset: "100%", color: "#E6AD00" },
  ],
  [ResourceType.Ore]: [
    { offset: "0%", color: "#B7BDB9" },
    { offset: "30%", color: "#AEB4B0" },
    { offset: "90%", color: "#969C98" },
    { offset: "100%", color: "#909692" },
  ],
  [ResourceType.Sheep]: [
    { offset: "0%", color: "#A4B800" },
    { offset: "30%", color: "#9BB705" },
    { offset: "90%", color: "#83B413" },
    { offset: "100%", color: "#7BAD1B" },
  ],
};

/** Draw a single hex tile polygon, including gradient definitions. */
export const HexPolygon = memo(({ tile, hexRadius }: HexPolygonProps) => {
  const polygonPoints = useMemo(
    () =>
      Array.from({ length: 6 }, (_, corner) => {
        const point = hexCorner(tile.centre, hexRadius, corner);
        return `${point.x},${point.y}`;
      }).join(" "),
    [tile, hexRadius],
  );

  const baseId = useId();
  const strokeGradientId = `${baseId}-stroke`;
  const fillGradientId = `${baseId}-fill`;
  const fillStops = RESOURCE_GRADIENT_STOPS[tile.resource];

  return (
    <g>
      <defs>
        <linearGradient id={strokeGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#deb887" />
          <stop offset="25%" stopColor="#cdaa7d" />
          <stop offset="50%" stopColor="#fff8dc" />
          <stop offset="75%" stopColor="#8b6914" />
          <stop offset="100%" stopColor="#fafafa" />
        </linearGradient>
        <radialGradient id={fillGradientId} cx="50%" cy="45%" r="85%">
          {fillStops.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
          ))}
        </radialGradient>
      </defs>
      <polygon
        points={polygonPoints}
        fill={`url(#${fillGradientId})`}
        stroke={`url(#${strokeGradientId})`}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    </g>
  );
});

HexPolygon.displayName = "HexPolygon";

export type { HexPolygonProps };
