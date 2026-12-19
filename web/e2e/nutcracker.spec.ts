import { expect, test } from "@playwright/test";

test("home page navigates to Nutcracker, checks canvas and modals, and returns home with zero errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.addInitScript(() => {
    if (!window.localStorage.getItem("e2e_seeded")) {
      window.localStorage.setItem(
        "nutcracker_scores_v1",
        JSON.stringify({
          bestLevel: 3,
          totalToppled: 14,
          top: [{ level: 3, toppled: 8, date: "Dec 19" }],
        })
      );
      window.localStorage.setItem("e2e_seeded", "1");
    }
  });

  await page.goto("/");

  await page.getByRole("link", { name: /Nutcracker/i }).click();
  await expect(page).toHaveURL(/\/nutcracker/);

  const canvas = page.locator("canvas#game");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);

  await expect(page.locator("#hud-level")).toHaveText("3");
  await expect(page.locator("#hud-best")).toHaveText("Lv 3");

  // Open and close Level Select modal
  await page.getByRole("button", { name: "Select Level" }).click();
  const levelsDialog = page.getByRole("dialog", { name: "Select Level" });
  await expect(levelsDialog).toBeVisible();
  await expect(levelsDialog.locator(".level-tile")).toHaveCount(3);
  await levelsDialog.getByRole("button", { name: "Close" }).click();
  await expect(levelsDialog).toBeHidden();

  // Open and close High Scores modal
  await page.getByRole("button", { name: "High Scores" }).click();
  const scoresDialog = page.getByRole("dialog", { name: "Nutcracker Records" });
  await expect(scoresDialog).toBeVisible();
  await expect(scoresDialog.locator("#stat-best")).toHaveText("Lv 3");
  await expect(scoresDialog.locator("#stat-toppled")).toHaveText("14");
  await scoresDialog.getByRole("button", { name: "Back to Game" }).click();
  await expect(scoresDialog).toBeHidden();

  // Navigate back to home
  await page.getByRole("link", { name: /Back to ublav Games/i }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(errors).toEqual([]);
});
