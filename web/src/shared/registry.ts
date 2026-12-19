import { loadSmackScores, readJsonStorage, STORAGE_KEYS } from "./storage";

export interface GameEntry {
  slug: string;
  title: string;
  emoji: string;
  badge: string;
  artClass: string;
  description: string;
  implemented: boolean;
  getBestLabel: () => string;
}

export const GAMES: GameEntry[] = [
  {
    slug: "smack-the-grinch",
    title: "Smack the Grinch",
    emoji: "🎄",
    badge: "Play Now",
    artClass: "grinch-art",
    description:
      "Launch the Grinch off Mt. Crumpit with Santa's giant candy-cane bat. Time your swing, rack up bounces, and beat your 5-try high score!",
    implemented: true,
    getBestLabel: () => {
      const { bestHit } = loadSmackScores();
      return `Best: ${bestHit.toFixed(1)}m`;
    },
  },
  {
    slug: "elf-sling",
    title: "Elf Sling",
    emoji: "🧝",
    badge: "1–4P",
    artClass: "elf-art",
    description:
      "4-player turn-based rope swing! Pump in rhythm to build speed, release on the upswing, and fly past the 150m Christmas Tree to win the podium.",
    implemented: false,
    getBestLabel: () => {
      const data = readJsonStorage<{ best?: number }>(STORAGE_KEYS.elfSling, {});
      const best = Number(data.best) || 0;
      return `Best: ${best.toFixed(1)}m`;
    },
  },
  {
    slug: "reindeer-dash",
    title: "Reindeer Dash",
    emoji: "🦌",
    badge: "Arcade",
    artClass: "reindeer-art",
    description:
      "Hop Rudolph across snowy North Pole roads, floating river logs, and the Polar Express! Collect golden bells and dodge traffic as far as you can.",
    implemented: false,
    getBestLabel: () => {
      const data = readJsonStorage<{ best?: number }>(STORAGE_KEYS.reindeerDash, {});
      const best = Number(data.best) || 0;
      return `Best: ${best}`;
    },
  },
  {
    slug: "jingle-sleigh",
    title: "Jingle Sleigh",
    emoji: "🛷",
    badge: "Arcade",
    artClass: "sleigh-art",
    description:
      "Fly Santa's sleigh through the starry Christmas night! Tap to soar between candy-cane towers, snowy chimneys, and floating presents.",
    implemented: false,
    getBestLabel: () => {
      const data = readJsonStorage<{ best?: number }>(STORAGE_KEYS.jingleSleigh, {});
      const best = Number(data.best) || 0;
      return `Best: ${best}`;
    },
  },
  {
    slug: "nutcracker",
    title: "Nutcracker",
    emoji: "🪖",
    badge: "Arcade",
    artClass: "nutcracker-art",
    description:
      "Slingshot glossy Christmas baubles into towering stacks of Nutcrackers! You get 3 baubles per level — topple 3, then 5, and climb as high as you can.",
    implemented: false,
    getBestLabel: () => {
      const data = readJsonStorage<{ bestLevel?: number }>(STORAGE_KEYS.nutcracker, {});
      const bestLv = Number(data.bestLevel) || 1;
      return `Best: Lv ${bestLv}`;
    },
  },
  {
    slug: "elf-jump",
    title: "Elf Jump",
    emoji: "🍬",
    badge: "Arcade",
    artClass: "elfjump-art",
    description:
      "Bounce an elf sky-high up the North Pole on candy canes! Watch out for moving peppermint canes and frosted canes that snap in half after one jump.",
    implemented: false,
    getBestLabel: () => {
      const data = readJsonStorage<{ best?: number }>(STORAGE_KEYS.elfJump, {});
      const bestM = Number(data.best) || 0;
      return `Best: ${bestM}m`;
    },
  },
  {
    slug: "rudolph-run",
    title: "Rudolph Run",
    emoji: "🔴",
    badge: "New",
    artClass: "rudolph-art",
    description:
      "Endless Christmas sprint! Swipe up to leap over snowmen, gift stacks, and ice spikes — swipe down to duck under Christmas robins, toy biplanes, and bauble comets.",
    implemented: false,
    getBestLabel: () => {
      const data = readJsonStorage<{ best?: number }>(STORAGE_KEYS.rudolphRun, {});
      const bestM = Number(data.best) || 0;
      return `Best: ${bestM}m`;
    },
  },
];
