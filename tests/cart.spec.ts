import { test, expect } from "@playwright/test";
import { resetData } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetData(request);
});

test("the cart total is calculated correctly", async ({ page }) => {
  await page.goto("/product/1");
  await page.getByTestId("quantity-select").selectOption("2");
  await page.getByTestId("add-to-cart").click();
  await page.goto("/cart");
  await expect(page.getByTestId("cart-line-1")).toBeVisible();
  // Original test only checked visibility; it now checks the actual value (2 x $8.35)
  await expect(page.getByTestId("cart-total")).toHaveText("$16.70");
});

test("[BUG-07] a product added from the catalog stays in the cart after reloading", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("quick-add-3").click();
  await expect(page.getByTestId("catalog-message")).toBeVisible();

  await page.goto("/cart");
  await expect(page.getByTestId("cart-line-3")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("cart-line-3")).toBeVisible();
});

test("[BUG-08] line totals are rounded correctly (3 x $8.35 = $25.05)", async ({ page }) => {
  await page.goto("/product/1");
  await page.getByTestId("quantity-select").selectOption("3");
  await page.getByTestId("add-to-cart").click();
  await page.goto("/cart");
  await expect(page.getByTestId("cart-line-total-1")).toHaveText("$25.05");
  await expect(page.getByTestId("cart-total")).toHaveText("$25.05");
});
