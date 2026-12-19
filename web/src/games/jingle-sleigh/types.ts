export type JingleSleighPhase = "READY" | "PLAYING" | "DEAD";

export type ObstacleStyle = "chimney" | "tree";

export interface SleighState {
  x: number;
  y: number;
  vy: number;
  rot: number;
}

export interface Gift {
  y: number;
  collected: boolean;
  color: string;
}

export interface Obstacle {
  x: number;
  w: number;
  gapTop: number;
  gapBot: number;
  passed: boolean;
  style: ObstacleStyle;
  gift: Gift | null;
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

export interface House {
  x: number;
  w: number;
  h: number;
  lit: boolean;
}

export interface DeathInfo {
  reason: string;
}

export type JingleSleighEvent = "flap" | "score" | "gift" | "crash";

export interface JingleSleighTopEntry {
  score: number;
  gifts: number;
  date: string;
}

export interface JingleSleighScores {
  best: number;
  totalGifts: number;
  top: JingleSleighTopEntry[];
}

export interface JingleSleighWorld {
  width: number;
  height: number;
  phase: JingleSleighPhase;
  score: number;
  runGifts: number;
  scrollX: number;
  animTime: number;
  shakeTime: number;
  flashAlpha: number;
  deadLockTimer: number;
  sleigh: SleighState;
  obstacles: Obstacle[];
  particles: Particle[];
  popups: Popup[];
  snowflakes: Snowflake[];
  stars: Star[];
  houses: House[];
}
