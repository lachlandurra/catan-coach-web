/**
 * @fileoverview Composite hex tile renderer including resource icon and chit token.
 * Author: Lachlan Durra
 */
import { memo, useMemo } from "react";
import { hexCorner } from "@core/geometry";
import type { HexTile as HexTileModel } from "@core/board";
import { RESOURCE_ICON_PATHS } from "@core/board/resource";
import { ChitToken } from "./ChitToken";
import { HexPolygon } from "./HexPolygon";

/** Presentation tuning for resource icons anchored near the top vertex. */
export const RESOURCE_ICON_LAYOUT = Object.freeze({
  vertexMix: 0.6,
  verticalOffsetFactor: 0.15,
  fontSizeFactor: 0.75,
});

type HexTileProps = {
  tile: HexTileModel;
  hexRadius: number;
};

/** Render a single board tile with its resource art and optional chit token. */
export const HexTile = memo(({ tile, hexRadius }: HexTileProps) => {
  const { centre } = tile;
  const tokenRadius = useMemo(() => hexRadius * 0.33, [hexRadius]);
  const iconPosition = useMemo(() => {
    const topVertex = hexCorner(centre, hexRadius, 5);
    const mix = RESOURCE_ICON_LAYOUT.vertexMix;
    const verticalOffset = hexRadius * RESOURCE_ICON_LAYOUT.verticalOffsetFactor;
    return {
      x: topVertex.x * mix + centre.x * (1 - mix),
      y: topVertex.y * mix + centre.y * (1 - mix) + verticalOffset,
    };
  }, [centre, hexRadius]);

  const iconSize = useMemo(() => tokenRadius * 1.1, [tokenRadius]);
  const iconPath = RESOURCE_ICON_PATHS[tile.resource];

  return (
    <g>
      <HexPolygon tile={tile} hexRadius={hexRadius} />
      {iconPath ? (
        <image
          href={iconPath}
          x={iconPosition.x - iconSize / 2}
          y={iconPosition.y - iconSize / 2}
          width={iconSize}
          height={iconSize}
          preserveAspectRatio="xMidYMid meet"
          pointerEvents="none"
        />
      ) : null}
      {tile.chit !== null ? (
        <ChitToken tileId={tile.id} centre={centre} chit={tile.chit} tokenRadius={tokenRadius} />
      ) : null}
    </g>
  );
});

HexTile.displayName = "HexTile";

export type { HexTileProps };
