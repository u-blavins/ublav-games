export type GameState = "PLAYING" | "DEAD";

export type PlatformType = "static" | "moving" | "breakable";

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  type: PlatformType;
  vx: number;
  hasSpring: boolean;
  broken: boolean;
  springPop: number;
}

export interface BrokenHalf {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  life: number;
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

export interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
}

export interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
}

export interface ElfState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  squash: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  pointerDir: -1 | 0 | 1;
}

export interface WorldState {
  width: number;
  height: number;
  colScale: number;
  colOffX: number;
  viewH: number;
  state: GameState;
  hasMoved: boolean;
  score: number;
  runJumps: number;
  cameraY: number;
  startY: number;
  highestPlatY: number;
  animTime: number;
  elf: ElfState;
  platforms: Platform[];
  brokenHalves: BrokenHalf[];
  particles: Particle[];
  popups: Popup[];
  stars: Star[];
  snowflakes: Snowflake[];
}

export type EngineEvent = "bounce" | "snap" | "boost" | "fall";

export interface ElfJumpTopEntry {
  score: number;
  date: string;
}

export interface ElfJumpScores {
  best: number;
  totalJumps: number;
  top: ElfJumpTopEntry[];
}
