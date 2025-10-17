/**
 * @fileoverview SVG rendering helpers for board chit tokens.
 * Author: Lachlan Durra
 */
import { memo, useMemo } from "react";
import type { Point2D } from "@core/geometry";

type PipOffsets = Array<{ x: number; y: number }>;

/** Layout constants for positioning chit numbers and pips relative to tile radius. */
export const CHIT_LAYOUT = Object.freeze({
  circleYOffsetFactor: 0.4,
  pipSpacingFactor: 0.28,
  pipVerticalOffsetFactor: 0.45,
  pipRadiusFactor: 0.09,
  numberYOffsetFactor: 0.1,
  numberFontSizeFactor: 1,
});

type ChitTokenProps = {
  tileId: number;
  centre: Point2D;
  chit: number;
  tokenRadius: number;
};

/** Compute pip offsets so dots remain evenly spaced inside the chit token. */
const pipOffsets = (pipCount: number, radius: number): PipOffsets => {
  if (pipCount <= 0) {
    return [];
  }

  if (pipCount === 1) {
    return [{ x: 0, y: 0 }];
  }

  const spacing = radius * CHIT_LAYOUT.pipSpacingFactor;
  const totalWidth = spacing * (pipCount - 1);

  return Array.from({ length: pipCount }, (_, index) => ({
    x: index * spacing - totalWidth / 2,
    y: 0,
  }));
};

/** Map chit values to the standard number of dots shown on the token. */
const chitToPipCount = (chit: number | null): number => {
  switch (chit) {
    case 2:
    case 12:
      return 1;
    case 3:
    case 11:
      return 2;
    case 4:
    case 10:
      return 3;
    case 5:
    case 9:
      return 4;
    case 6:
    case 8:
      return 5;
    default:
      return 0;
  }
};

/** Render a Settlers-style chit with number, pip markers, and contextual colouring. */
export const ChitToken = memo(({ tileId, centre, chit, tokenRadius }: ChitTokenProps) => {
  const pipCount = chitToPipCount(chit);
  const isRed = chit === 6 || chit === 8;
  const pipPositions = useMemo(() => pipOffsets(pipCount, tokenRadius), [pipCount, tokenRadius]);
  const circleCentre = useMemo(
    () => ({
      x: centre.x,
      y: centre.y + tokenRadius * CHIT_LAYOUT.circleYOffsetFactor,
    }),
    [centre.x, centre.y, tokenRadius],
  );

  return (
    <g>
      <circle
        cx={circleCentre.x}
        cy={circleCentre.y}
        r={tokenRadius}
        fill="rgba(255,255,255,0.92)"
        stroke={isRed ? "rgba(211,47,47,0.8)" : "rgba(0,0,0,0.6)"}
        strokeWidth={1.2}
      />
      <text
        x={circleCentre.x}
        y={circleCentre.y + tokenRadius * CHIT_LAYOUT.numberYOffsetFactor}
        textAnchor="middle"
        fontWeight="700"
        fill={isRed ? "rgba(211,47,47,0.9)" : "#1b1b1b"}
        fontSize={tokenRadius * CHIT_LAYOUT.numberFontSizeFactor}
      >
        {chit}
      </text>
      {pipCount > 0 ? (
        <g>
          {pipPositions.map((offset, index) => (
            <circle
              key={`pip-${tileId}-${index}`}
              cx={circleCentre.x + offset.x}
              cy={circleCentre.y + tokenRadius * CHIT_LAYOUT.pipVerticalOffsetFactor + offset.y}
              r={tokenRadius * CHIT_LAYOUT.pipRadiusFactor}
              fill={isRed ? "rgba(211,47,47,0.9)" : "#1b1b1b"}
            />
          ))}
        </g>
      ) : null}
    </g>
  );
});

ChitToken.displayName = "ChitToken";

export type { ChitTokenProps };
