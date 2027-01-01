import type React from "react";
import type { IconName } from "../schema";
import { Bandage } from "./Bandage";
import { IvDrip } from "./IvDrip";
import type { IconProps } from "./shared";
import { Stethoscope } from "./Stethoscope";
import { TestTube } from "./TestTube";

/** Icon registry. Add an entry here and to `ICON_NAMES` in the schema. */
export const ICONS: Record<IconName, React.FC<IconProps>> = {
  stethoscope: Stethoscope,
  ivDrip: IvDrip,
  testTube: TestTube,
  bandage: Bandage,
};
