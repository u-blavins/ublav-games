export type RudolphPhase = "READY" | "PLAYING" | "DEAD";

export type GroundObstacleKind = "snowman" | "gifts" | "ice";
export type AerialObstacleKind = "robin" | "biplane" | "comet";
export type ObstacleKind = GroundObstacleKind | AerialObstacleKind;

export interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  aerial: boolean;
  double?: boolean;
  wingPhase?: number;
}

export interface Treat {
  x: number;
  y: number;
  collected: boolean;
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

export interface Popup {
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
}

export interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
}

export interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
}

export interface RudolphState {
  x: number;
  y: number;
  vy: number;
  onGround: boolean;
  duckHeld: boolean;
  duckTimer: number;
  runPhase: number;
}

export type RudolphEvent = "jump" | "duck" | "treat" | "milestone" | "crash";

export interface DeathInfo {
  reason: string;
  finalDistance: number;
}

export interface RudolphRunTopEntry {
  score: number;
  treats: number;
  date: string;
}

export interface RudolphRunScores {
  best: number;
  totalTreats: number;
  top: RudolphRunTopEntry[];
}

export const EMPTY_RUDOLPH_RUN_SCORES: RudolphRunScores = {
  best: 0,
  totalTreats: 0,
  top: [],
};

export interface RudolphWorld {
  width: number;
  height: number;
  phase: RudolphPhase;
  distance: number;
  lastMilestone: number;
  runTreats: number;
  speed: number;
  scrollX: number;
  animTime: number;
  shakeTime: number;
  nextSpawnIn: number;
  deadLockTimer: number;
  rudolph: RudolphState;
  obstacles: Obstacle[];
  treats: Treat[];
  particles: Particle[];
  popups: Popup[];
  snowflakes: Snowflake[];
  stars: Star[];
}
