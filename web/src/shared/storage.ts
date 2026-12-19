export const STORAGE_KEYS = {
  smackTheGrinch: "smack_the_grinch_scores_v1",
  elfSling: "elf_sling_scores_v1",
  reindeerDash: "reindeer_dash_scores_v1",
  jingleSleigh: "jingle_sleigh_scores_v1",
  nutcracker: "nutcracker_scores_v1",
  elfJump: "elf_jump_scores_v1",
  rudolphRun: "rudolph_run_scores_v1",
} as const;

export interface SmackHitEntry {
  dist: number;
  date: string;
}

export interface SmackScores {
  bestHit: number;
  bestTotal: number;
  topHits: SmackHitEntry[];
}

export const EMPTY_SMACK_SCORES: SmackScores = {
  bestHit: 0,
  bestTotal: 0,
  topHits: [],
};

export interface ElfSlingTopEntry {
  name: string;
  dist: number;
}

export interface ElfSlingScores {
  best: number;
  top: ElfSlingTopEntry[];
}

export const EMPTY_ELF_SLING_SCORES: ElfSlingScores = {
  best: 0,
  top: [],
};

export interface ReindeerDashTopEntry {
  score: number;
  bells: number;
  date: string;
}

export interface ReindeerDashScores {
  best: number;
  totalBells: number;
  top: ReindeerDashTopEntry[];
}

export const EMPTY_REINDEER_DASH_SCORES: ReindeerDashScores = {
  best: 0,
  totalBells: 0,
  top: [],
};

export function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSmackScores(): SmackScores {
  const parsed = readJsonStorage<Partial<SmackScores>>(STORAGE_KEYS.smackTheGrinch, EMPTY_SMACK_SCORES);
  return {
    bestHit: Number(parsed.bestHit) || 0,
    bestTotal: Number(parsed.bestTotal) || 0,
    topHits: Array.isArray(parsed.topHits)
      ? parsed.topHits
          .map((item) => ({
            dist: Number(item?.dist) || 0,
            date: String(item?.date ?? ""),
          }))
          .filter((item) => Number.isFinite(item.dist) && item.dist > 0)
      : [],
  };
}

export function saveSmackScores(scores: SmackScores): void {
  writeJsonStorage(STORAGE_KEYS.smackTheGrinch, scores);
}

export function resetSmackScores(): SmackScores {
  const empty: SmackScores = { bestHit: 0, bestTotal: 0, topHits: [] };
  saveSmackScores(empty);
  return empty;
}

export function loadElfSlingScores(): ElfSlingScores {
  const parsed = readJsonStorage<Partial<ElfSlingScores>>(
    STORAGE_KEYS.elfSling,
    EMPTY_ELF_SLING_SCORES
  );
  return {
    best: Number(parsed.best) || 0,
    top: Array.isArray(parsed.top)
      ? parsed.top
          .map((item) => ({
            name: String(item?.name ?? ""),
            dist: Number(item?.dist) || 0,
          }))
          .filter((item) => Number.isFinite(item.dist) && item.dist > 0)
      : [],
  };
}

export function saveElfSlingScores(scores: ElfSlingScores): void {
  writeJsonStorage(STORAGE_KEYS.elfSling, scores);
}

export function resetElfSlingScores(): ElfSlingScores {
  const empty: ElfSlingScores = { best: 0, top: [] };
  saveElfSlingScores(empty);
  return empty;
}

export function loadReindeerDashScores(): ReindeerDashScores {
  const parsed = readJsonStorage<Partial<ReindeerDashScores>>(
    STORAGE_KEYS.reindeerDash,
    EMPTY_REINDEER_DASH_SCORES
  );
  return {
    best: Number(parsed.best) || 0,
    totalBells: Number(parsed.totalBells) || 0,
    top: Array.isArray(parsed.top)
      ? parsed.top
          .map((item) => ({
            score: Number(item?.score) || 0,
            bells: Number(item?.bells) || 0,
            date: String(item?.date ?? ""),
          }))
          .filter((item) => Number.isFinite(item.score) && item.score > 0)
      : [],
  };
}

export function saveReindeerDashScores(scores: ReindeerDashScores): void {
  writeJsonStorage(STORAGE_KEYS.reindeerDash, scores);
}

export function resetReindeerDashScores(): ReindeerDashScores {
  const empty: ReindeerDashScores = { best: 0, totalBells: 0, top: [] };
  saveReindeerDashScores(empty);
  return empty;
}

export function mergeMigratedSmackScores(
  current: SmackScores,
  hash: string
): { scores: SmackScores; imported: boolean } {
  const match = hash.match(/^#migrate=([A-Za-z0-9+/=_-]+)$/);
  if (!match) {
    return { scores: current, imported: false };
  }

  try {
    const b64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr = decodeURIComponent(escape(atob(b64)));
    const incoming = JSON.parse(jsonStr) as Partial<SmackScores>;

    const merged: SmackScores = {
      bestHit: Math.max(current.bestHit, Number(incoming.bestHit) || 0),
      bestTotal: Math.max(current.bestTotal, Number(incoming.bestTotal) || 0),
      topHits: [...current.topHits],
    };

    if (Array.isArray(incoming.topHits)) {
      for (const item of incoming.topHits) {
        const dist = Number(item?.dist);
        const date = String(item?.date ?? "");
        if (!Number.isFinite(dist) || dist <= 0) continue;
        const dup = merged.topHits.some((e) => e.dist === dist && e.date === date);
        if (!dup) merged.topHits.push({ dist, date });
      }
      merged.topHits.sort((a, b) => b.dist - a.dist);
      merged.topHits = merged.topHits.slice(0, 5);
    }

    return { scores: merged, imported: true };
  } catch {
    return { scores: current, imported: false };
  }
}
