import { expect, test } from "@playwright/test";

test("loads the public login page", async ({ page }) => {
  await page.goto("/login");

  await expect(page).toHaveTitle(/EduFlow Pro/i);
  await expect(page.getByRole("form", { name: /sign in to eduflow pro/i })).toBeVisible();
});
