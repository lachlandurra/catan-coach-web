/**
 * @fileoverview Resource definitions including palette colours and icon paths.
 * Author: Lachlan Durra
 */
export enum ResourceType {
  Brick = "brick",
  Wood = "wood",
  Ore = "ore",
  Sheep = "sheep",
  Wheat = "wheat",
  Desert = "desert",
}

/** CSS custom property names that colour-match each resource token. */
export const RESOURCE_COLOURS: Record<ResourceType, string> = {
  [ResourceType.Brick]: "var(--color-resource-brick)",
  [ResourceType.Wood]: "var(--color-resource-wood)",
  [ResourceType.Ore]: "var(--color-resource-ore)",
  [ResourceType.Sheep]: "var(--color-resource-sheep)",
  [ResourceType.Wheat]: "var(--color-resource-wheat)",
  [ResourceType.Desert]: "var(--color-resource-desert)",
};

/** SVG fill colours used to render each resource type. */
export const RESOURCE_ICON_PATHS: Record<ResourceType, string | null> = {
  [ResourceType.Brick]: "/brick.svg",
  [ResourceType.Wood]: "/wood.svg",
  [ResourceType.Ore]: "/ore.svg",
  [ResourceType.Sheep]: "/sheep.svg",
  [ResourceType.Wheat]: "/wheat.svg",
  [ResourceType.Desert]: null,
};
