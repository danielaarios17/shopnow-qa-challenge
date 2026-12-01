import { test, expect } from "@playwright/test";
import { login, resetData } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetData(request);
});

test("[BUG-09] order date is shown in Argentina time (order #2: 10/14/2026 23:30)", async ({ page }) => {
  // Order #2 was created at 2026-10-15T02:30Z = 10/14/2026 23:30 in Argentina (UTC-3)
  await login(page);
  await page.goto("/orders/2");
  await expect(page.getByTestId("order-date")).toHaveText("Date: 10/14/2026 · 23:30");

  await page.goto("/orders");
  await expect(page.getByTestId("order-row-2")).toContainText("10/14/2026");
});
