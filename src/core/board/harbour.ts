/**
 * @fileoverview Harbour metadata including trade ratios and resource imagery.
 * Author: Lachlan Durra
 */
import { ResourceType, RESOURCE_ICON_PATHS } from "./resource";

export enum HarbourType {
  Generic3to1 = "generic-3to1",
  Brick2to1 = "brick-2to1",
  Wood2to1 = "wood-2to1",
  Sheep2to1 = "sheep-2to1",
  Wheat2to1 = "wheat-2to1",
  Ore2to1 = "ore-2to1",
}

export const HARBOUR_LABEL: Record<HarbourType, string> = {
  [HarbourType.Generic3to1]: "3:1",
  [HarbourType.Brick2to1]: "2:1",
  [HarbourType.Wood2to1]: "2:1",
  [HarbourType.Sheep2to1]: "2:1",
  [HarbourType.Wheat2to1]: "2:1",
  [HarbourType.Ore2to1]: "2:1",
};

const HARBOUR_RESOURCE: Partial<Record<HarbourType, ResourceType>> = {
  [HarbourType.Brick2to1]: ResourceType.Brick,
  [HarbourType.Wood2to1]: ResourceType.Wood,
  [HarbourType.Sheep2to1]: ResourceType.Sheep,
  [HarbourType.Wheat2to1]: ResourceType.Wheat,
  [HarbourType.Ore2to1]: ResourceType.Ore,
};

export const HARBOUR_ICON_PATH: Partial<Record<HarbourType, string>> = {
  [HarbourType.Brick2to1]: RESOURCE_ICON_PATHS[ResourceType.Brick] ?? "",
  [HarbourType.Wood2to1]: RESOURCE_ICON_PATHS[ResourceType.Wood] ?? "",
  [HarbourType.Sheep2to1]: RESOURCE_ICON_PATHS[ResourceType.Sheep] ?? "",
  [HarbourType.Wheat2to1]: RESOURCE_ICON_PATHS[ResourceType.Wheat] ?? "",
  [HarbourType.Ore2to1]: RESOURCE_ICON_PATHS[ResourceType.Ore] ?? "",
  [HarbourType.Generic3to1]: "/question.svg",
};

/**
 * Resolve the specific resource that a harbour specialises in trading, if any.
 */
export const harbourResourceType = (type: HarbourType): ResourceType | null =>
  HARBOUR_RESOURCE[type] ?? null;
