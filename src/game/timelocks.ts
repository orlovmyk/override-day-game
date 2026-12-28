export type TimelockPropId = "wall-thermostat" | "fire-extinguisher" | "left-door";
export interface Timelock {
  propId: TimelockPropId;
  code: string;
  minDay: number;
  maxElapsedSec: number;
  reward: number;
  flag: "thermostatJumperTaken" | "extinguisherJumperTaken" | "coolerJumperTaken";
}
export const TIMELOCKS: Record<TimelockPropId, Timelock> = {
  "wall-thermostat": { propId: "wall-thermostat", code: "d5:01:30", minDay: 5, maxElapsedSec: 90, reward: 1, flag: "thermostatJumperTaken" },
  "fire-extinguisher": { propId: "fire-extinguisher", code: "d7:01:00", minDay: 7, maxElapsedSec: 60, reward: 1, flag: "extinguisherJumperTaken" },
  "left-door": { propId: "left-door", code: "d8:00:30", minDay: 8, maxElapsedSec: 30, reward: 1, flag: "coolerJumperTaken" },
};
export const isTimelockProp = (id: string): id is TimelockPropId => id in TIMELOCKS;
