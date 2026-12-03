import * as quarry from "./quarry.ts";
import { gateBoxes, gateFloor, gateDistrict } from "./gate.ts";
export { rand, footprint, type Box } from "./quarry.ts";
export const gate =
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).get("map") === "gate";
export const boxes = gate ? gateBoxes : quarry.boxes;
export const floor = gate ? gateFloor : quarry.floor;
export const district = gate ? gateDistrict : quarry.district;
export const solids = boxes.filter((b) => b.solid);
export const tuning = {
  ...quarry.tuning,
  limit: gate ? 83 : quarry.tuning.limit,
};
