import { expect, test } from "@playwright/test";

test("submits the login form and follows the authenticated workspace route", async ({ page }) => {
  await page.route("**/api/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        token: "e2e-token",
        refreshToken: "e2e-refresh-token",
        user: {
          id: "e2e-individual",
          email: "individual@example.com",
          name: "E2E Individual",
          role: "individual",
          school_id: null,
          individual_account_id: "e2e-account",
          is_super_admin: 0,
        },
      }),
    });
  });

  await page.goto("/login");
  const loginForm = page.getByRole("form", { name: /sign in to eduflow pro/i });
  await loginForm.getByLabel("Neural ID").fill("individual@example.com");
  await loginForm.getByLabel("Access Key").fill("correct-horse-battery-staple");
  await loginForm.getByRole("button", { name: /initialize session/i }).click();

  await expect(page).toHaveURL(/\/i\/home\/overview$/);
});
