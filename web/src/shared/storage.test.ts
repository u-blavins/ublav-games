import { beforeEach, describe, expect, it } from "vitest";
import {
  EMPTY_SMACK_SCORES,
  loadSmackScores,
  mergeMigratedSmackScores,
  resetSmackScores,
  saveSmackScores,
  STORAGE_KEYS,
} from "./storage";

describe("storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns empty defaults when localStorage has no entry", () => {
    expect(loadSmackScores()).toEqual(EMPTY_SMACK_SCORES);
  });

  it("saves, loads, and resets Smack the Grinch scores", () => {
    const sample = {
      bestHit: 245.3,
      bestTotal: 812.5,
      topHits: [{ dist: 245.3, date: "Dec 19" }],
    };
    saveSmackScores(sample);
    expect(loadSmackScores()).toEqual(sample);

    resetSmackScores();
    expect(loadSmackScores()).toEqual(EMPTY_SMACK_SCORES);
  });

  it("falls back safely on malformed JSON in localStorage", () => {
    window.localStorage.setItem(STORAGE_KEYS.smackTheGrinch, "{not-valid-json");
    expect(loadSmackScores()).toEqual(EMPTY_SMACK_SCORES);
  });

  it("merges #migrate= scores, deduplicates, and caps topHits at 5", () => {
    const incoming = {
      bestHit: 310.4,
      bestTotal: 900,
      topHits: [
        { dist: 310.4, date: "Dec 18" },
        { dist: 200, date: "Dec 17" },
        { dist: 150, date: "Dec 16" },
        { dist: 120, date: "Dec 15" },
      ],
    };
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(incoming))));
    const current = {
      bestHit: 245.3,
      bestTotal: 700,
      topHits: [
        { dist: 245.3, date: "Dec 19" },
        { dist: 200, date: "Dec 17" }, // duplicate
        { dist: 180, date: "Dec 14" },
      ],
    };

    const { scores, imported } = mergeMigratedSmackScores(current, `#migrate=${encoded}`);
    expect(imported).toBe(true);
    expect(scores.bestHit).toBe(310.4);
    expect(scores.bestTotal).toBe(900);
    expect(scores.topHits).toHaveLength(5);
    expect(scores.topHits.map((h) => h.dist)).toEqual([310.4, 245.3, 200, 180, 150]);
  });

  it("ignores malformed #migrate= hashes", () => {
    const current = { bestHit: 100, bestTotal: 200, topHits: [{ dist: 100, date: "Dec 19" }] };
    const { scores, imported } = mergeMigratedSmackScores(current, "#migrate=%%%bad%%%");
    expect(imported).toBe(false);
    expect(scores).toEqual(current);
  });
});
