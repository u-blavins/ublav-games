export type ElfSlingPhase =
  | "SETUP"
  | "TURN_WAIT"
  | "SWINGING"
  | "FLYING"
  | "LANDED"
  | "PODIUM";

export interface ElfPalette {
  color: string;
  hat: string;
  defaultName: string;
}

export interface ElfPlayer {
  name: string;
  isCpu: boolean;
  color: string;
  hat: string;
  dist: number;
}

export interface LandingFlag {
  x: number;
  name: string;
  dist: number;
  color: string;
}

export interface ElfBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  bounces: number;
  peakMeters: number;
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

export interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
}

export interface BgTree {
  x: number;
  scale: number;
}

export interface ElfSlingWorld {
  width: number;
  height: number;
  phase: ElfSlingPhase;
  timeLeft: number;
  theta: number;
  omega: number;
  lastSign: number;
  releaseAngleDeg: number;
  ropeBend: number;
  ropeSag: number;
  looseTheta: number;
  looseOmega: number;
  elf: ElfBody;
  cpuTargetTime: number;
  cpuTargetAngle: number;
  cameraX: number;
  cameraZoom: number;
  shakeTime: number;
  particles: Particle[];
  snowflakes: Snowflake[];
  stars: Star[];
  bgTrees: BgTree[];
  flags: LandingFlag[];
  animTime: number;
}

export type ElfSlingEvent = "whoosh" | "release" | "bounce" | "plop" | "landed";

export interface TurnResult {
  tag: string;
  dist: number;
  meta: string;
  isRecord: boolean;
  clearedTree: boolean;
}
