import { expect, test } from "@playwright/test";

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

  await page.getByRole("button", { name: "1P" }).click();
  await page.getByRole("button", { name: "Start 4-Elf Match!" }).click();

  await page.getByRole("button", { name: "Grab the Rope!" }).click();
  const releaseBtn = page.getByRole("button", { name: /RELEASE!/i });
  await expect(releaseBtn).toBeVisible();
  await releaseBtn.dispatchEvent("pointerdown");
  await expect(releaseBtn).toBeHidden();

  await page.getByRole("button", { name: "High Scores" }).click();
  await expect(page.getByRole("dialog", { name: "Elf Sling Records" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("link", { name: /Back to ublav Games/i }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(errors).toEqual([]);
});
