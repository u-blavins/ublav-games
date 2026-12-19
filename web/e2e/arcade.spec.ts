import { expect, test } from "@playwright/test";

test.describe("ublav Games Arcade", () => {
  test("home page shows seeded score, launches Smack the Grinch, and resets scores", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // Seed localStorage before loading
    await page.addInitScript(() => {
      if (!window.localStorage.getItem("e2e_seeded")) {
        window.localStorage.setItem(
          "smack_the_grinch_scores_v1",
          JSON.stringify({
            bestHit: 245.3,
            bestTotal: 612.4,
            topHits: [{ dist: 245.3, date: "Dec 19" }],
          })
        );
        window.localStorage.setItem("e2e_seeded", "1");
      }
    });

    await page.goto("/");

    // All 7 game cards and seeded best score are visible
    await expect(page.locator(".game-card")).toHaveCount(7);
    await expect(page.getByText("Best: 245.3m")).toBeVisible();

    // Navigate into Smack the Grinch
    await page.getByRole("link", { name: /Smack the Grinch/i }).click();
    await expect(page).toHaveURL(/\/smack-the-grinch/);

    const canvas = page.locator("canvas#game");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);

    await expect(page.locator(".pill", { hasText: "BEST" })).toContainText("245.3m");
    await expect(page.locator(".pill", { hasText: "TRY" })).toContainText("1 / 5");

    // Start jump with Space
    await page.keyboard.press("Space");
    await expect(page.locator(".prompt-title")).toHaveText("TAP NOW TO SMACK!");

    // Toggle sound button
    const soundBtn = page.getByRole("button", { name: "Toggle sound" });
    await expect(soundBtn).toHaveText("🔊");
    await soundBtn.click();
    await expect(soundBtn).toHaveText("🔇");

    // Open High Scores modal, verify seeded score, and reset
    await page.getByRole("button", { name: "Leaderboard" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator(".stat-val").first()).toHaveText("245.3m");

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator(".stat-val").first()).toHaveText("0.0m");
    await page.getByRole("button", { name: "Close" }).click();

    // Navigate back to Home and confirm reset persisted
    await page.getByRole("link", { name: /Back to ublav Games/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("Best: 0.0m").first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("launches Elf Sling, starts 1P match, swings and releases", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    await page.getByRole("link", { name: /Elf Sling/i }).click();
    await expect(page).toHaveURL(/\/elf-sling/);

    const canvas = page.locator("canvas#game");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);

    // Setup modal -> 1P -> Start
    await page.getByRole("button", { name: "1P" }).click();
    await page.getByRole("button", { name: "Start 4-Elf Match!" }).click();

    // Grab rope & release
    await page.getByRole("button", { name: "Grab the Rope!" }).click();
    const releaseBtn = page.getByRole("button", { name: /RELEASE!/i });
    await expect(releaseBtn).toBeVisible();
    await releaseBtn.dispatchEvent("pointerdown");
    await expect(releaseBtn).toBeHidden();

    // High scores modal open/close + back home
    await page.getByRole("button", { name: "High Scores" }).click();
    await expect(page.getByRole("dialog", { name: "Elf Sling Records" })).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    await page.getByRole("link", { name: /Back to ublav Games/i }).click();
    await expect(page).toHaveURL(/\/$/);

    expect(errors).toEqual([]);
  });
});
