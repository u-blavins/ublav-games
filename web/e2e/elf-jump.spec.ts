import { expect, test } from "@playwright/test";

test("launches Elf Jump, starts on key/tap, opens/closes High Scores modal, and returns home", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await page.getByRole("link", { name: /Elf Jump/i }).click();
  await expect(page).toHaveURL(/\/elf-jump/);

  const canvas = page.locator("canvas#game");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);

  await expect(page.locator(".prompt-title")).toHaveText("🧝 Elf Jump");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".prompt")).toHaveClass(/hidden/);

  await page.getByRole("button", { name: "Leaderboard" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("heading", { name: /Elf Jump Records/i })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("link", { name: /Back to ublav Games/i }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(errors).toEqual([]);
});
