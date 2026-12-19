import { expect, test } from "@playwright/test";

test("launches Jingle Sleigh, flaps to start, and opens scores modal", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await page.getByRole("link", { name: /Jingle Sleigh/i }).click();
  await expect(page).toHaveURL(/\/jingle-sleigh/);

  const canvas = page.locator("canvas#game");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);

  await expect(page.locator(".prompt-title")).toHaveText("🛷 Jingle Sleigh");
  await page.keyboard.press("Space");
  await expect(page.locator(".prompt")).toHaveClass(/hidden/);

  await page.getByRole("button", { name: "High Scores" }).click();
  await expect(page.getByRole("dialog", { name: "Jingle Sleigh Scores" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog", { name: "Jingle Sleigh Scores" })).toBeHidden();

  await page.getByRole("link", { name: /Back to ublav Games/i }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(errors).toEqual([]);
});
