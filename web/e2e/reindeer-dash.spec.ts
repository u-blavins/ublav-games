import { expect, test } from "@playwright/test";

test("launches Reindeer Dash, hops forward, and opens scores modal", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await page.getByRole("link", { name: /Reindeer Dash/i }).click();
  await expect(page).toHaveURL(/\/reindeer-dash/);

  const canvas = page.locator("canvas#game");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);

  await expect(page.locator(".prompt-title")).toHaveText("🦌 Reindeer Dash");
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".prompt")).toHaveClass(/hidden/);
  await expect(page.locator(".pill", { hasText: "SCORE" })).toContainText("1");

  await page.getByRole("button", { name: "High Scores" }).click();
  await expect(page.getByRole("dialog", { name: "Reindeer Dash Scores" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("link", { name: /Back to ublav Games/i }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(errors).toEqual([]);
});
