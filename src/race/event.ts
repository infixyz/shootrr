import { headland, quarry } from "./track.ts";

export const bike = new URLSearchParams(location.search).get("race") === "bike";
export const course = bike ? headland : quarry;
export const eventName = bike ? "Beacon Coast GP" : "Quarry Grand Prix";
