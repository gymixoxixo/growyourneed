import { expect, test } from "@playwright/test";

test("redirects public root navigation to login", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("form", { name: /sign in to eduflow pro/i })).toBeVisible();
});
