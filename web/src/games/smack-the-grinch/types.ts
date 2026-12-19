export type GamePhase = "READY" | "FALLING" | "FLYING" | "LANDED";

export interface BaublePalette {
  main: string;
  hi: string;
  dark: string;
}

export interface Bauble {
  x: number;
  r: number;
  palette: BaublePalette;
  exploded: boolean;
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

export interface CandyCane {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  scale: number;
  life: number;
  maxLife: number;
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

export interface Tree {
  x: number;
  scale: number;
}

export interface GrinchState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  stuck: boolean;
  bounces: number;
  baublesHit: number;
  peakMeters: number;
}

export interface BatterState {
  x: number;
  swingProgress: number;
  swinging: boolean;
  swungThisTry: boolean;
}

export interface WorldState {
  width: number;
  height: number;
  phase: GamePhase;
  grinch: GrinchState;
  batter: BatterState;
  cameraX: number;
  cameraZoom: number;
  shakeTime: number;
  hitFlash: number;
  animTime: number;
  particles: Particle[];
  candyCanes: CandyCane[];
  baubles: Bauble[];
  popups: Popup[];
  snowflakes: Snowflake[];
  stars: Star[];
  trees: Tree[];
}

export type EngineEvent = "jump" | "baubleBoom" | "bounce" | "plop" | "landed";

export interface SwingOutcome {
  hit: boolean;
  quality: number;
}

export interface TryResult {
  dist: number;
  tag: string;
  meta: string;
  isNewBest: boolean;
  roundComplete: boolean;
}
