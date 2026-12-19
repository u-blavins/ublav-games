export type GamePhase = "AIM" | "FLYING" | "SETTLING" | "LEVEL_CLEAR" | "GAME_OVER";

export type BlockMaterial = "wood" | "ice" | "stone";

export interface BaubleStyle {
  main: string;
  hi: string;
  dark: string;
}

export interface BaubleTrailPoint {
  x: number;
  y: number;
}

export interface ActiveBauble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  style: BaubleStyle;
  trail: BaubleTrailPoint[];
  hitCount: number;
}

export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  material: BlockMaterial;
  static: boolean;
  hp: number;
  broken: boolean;
}

export interface Nutcracker {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  coat: string;
  knocked: boolean;
  fade: number;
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

export interface WorldState {
  level: number;
  ammoLeft: number;
  runToppled: number;
  totalLevelNutcrackers: number;
  phase: GamePhase;
  settleTimer: number;
  dragging: boolean;
  pullX: number;
  pullY: number;
  animTime: number;
  shakeTime: number;
  activeBauble: ActiveBauble | null;
  blocks: Block[];
  nutcrackers: Nutcracker[];
  particles: Particle[];
  popups: Popup[];
  stars: Star[];
  snowflakes: Snowflake[];
}

export type NutcrackerEvent = "launch" | "hitWood" | "hitStone" | "crack" | "win" | "fail";

export interface NutcrackerTopEntry {
  level: number;
  toppled: number;
  date: string;
}

export interface NutcrackerScores {
  bestLevel: number;
  totalToppled: number;
  top: NutcrackerTopEntry[];
}
