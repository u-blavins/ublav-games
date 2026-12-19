export type ReindeerPhase = "READY" | "PLAYING" | "DEAD";
export type Direction = "up" | "down" | "left" | "right";
export type VehicleStyle = "sleigh" | "truck" | "plow";

export interface Vehicle {
  x: number;
  len: number;
  style: VehicleStyle;
}

export interface Floe {
  x: number;
  len: number;
}

export interface SnowLane {
  row: number;
  type: "snow";
  obstacles: Set<number>;
  bellCol: number | null;
}

export interface RoadLane {
  row: number;
  type: "road";
  dir: 1 | -1;
  speed: number;
  vehicles: Vehicle[];
  bellCol: number | null;
}

export interface RiverLane {
  row: number;
  type: "river";
  dir: 1 | -1;
  speed: number;
  floes: Floe[];
  bellCol: null;
}

export interface RailLane {
  row: number;
  type: "rail";
  dir: 1 | -1;
  interval: number;
  timer: number;
  warning: boolean;
  trainX: number;
  trainActive: boolean;
  bellCol: number | null;
}

export type Lane = SnowLane | RoadLane | RiverLane | RailLane;

export interface PlayerState {
  col: number;
  row: number;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  hopT: number;
  facing: Direction;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
}

export interface DeathInfo {
  reason: string;
  isWater: boolean;
}

export type ReindeerEvent = "hop" | "bell" | "trainBell" | "splash" | "crash";

export interface ReindeerWorld {
  width: number;
  height: number;
  tileSize: number;
  phase: ReindeerPhase;
  score: number;
  runBells: number;
  cameraRow: number;
  maxRowGenerated: number;
  lanes: Map<number, Lane>;
  player: PlayerState;
  particles: Particle[];
  snowflakes: Snowflake[];
  animTime: number;
}
