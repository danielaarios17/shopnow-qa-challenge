import { test, expect } from "@playwright/test";
import { resetData } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetData(request);
});

async function addBackpackAndOpenCart(page: import("@playwright/test").Page) {
  await page.goto("/product/4"); // Urban backpack, $39.90
  await page.getByTestId("add-to-cart").click();
  await page.goto("/cart");
}

test("[BUG-05] only one coupon can be applied, even after reloading the cart", async ({ page }) => {
  await addBackpackAndOpenCart(page);
  await page.getByTestId("coupon-input").fill("FLOCK10");
  await page.getByTestId("coupon-apply").click();
  await expect(page.getByTestId("coupon-applied")).toHaveCount(1);

  await page.reload();
  await page.getByTestId("coupon-input").fill("BIENVENIDA15");
  await page.getByTestId("coupon-apply").click();

  await expect(page.getByTestId("coupon-error")).toBeVisible();
  await expect(page.getByTestId("coupon-applied")).toHaveCount(1);
  await expect(page.getByTestId("cart-discount")).toHaveText("-$3.99");
});

test("[BUG-06] a coupon typed in lowercase applies the same discount (UI)", async ({ page }) => {
  await addBackpackAndOpenCart(page);
  await page.getByTestId("coupon-input").fill("flock10");
  await page.getByTestId("coupon-apply").click();

  await expect(page.getByTestId("coupon-applied")).toContainText("10%");
  await expect(page.getByTestId("cart-discount")).toHaveText("-$3.99");
  await expect(page.getByTestId("cart-total")).toHaveText("$35.91");
});

test("[BUG-06] coupon validation is case-insensitive (API)", async ({ request }) => {
  for (const code of ["flock10", "Flock10", "bienvenida15"]) {
    const res = await request.post("/api/coupons/validate", { data: { code } });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.percent, code).toBe(code.toLowerCase() === "flock10" ? 10 : 15);
  }
});
