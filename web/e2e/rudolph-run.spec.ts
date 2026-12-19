import { expect, test } from "@playwright/test";

test("launches Rudolph Run, starts sprint, and opens scores modal", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await page.getByRole("link", { name: /Rudolph Run/i }).click();
  await expect(page).toHaveURL(/\/rudolph-run/);

  const canvas = page.locator("canvas#game");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);

  await expect(page.locator(".prompt-title")).toHaveText("🦌 Rudolph Run");
  await page.keyboard.press("Space");
  await expect(page.locator(".prompt")).toHaveClass(/hidden/);

  await page.getByRole("button", { name: "High Scores" }).click();
  await expect(page.getByRole("dialog", { name: "Rudolph Run Records" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("link", { name: /Back to ublav Games/i }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(errors).toEqual([]);
});
