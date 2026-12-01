import { test, expect, type APIRequestContext } from "@playwright/test";
import { login, resetData, USERS } from "./helpers";

const SHIPPING = { name: "Ana Garcia", address: "1234 Corrientes Ave" };
const CARD = { number: "4242424242424242" };

async function apiLogin(request: APIRequestContext, user = USERS.ana) {
  const res = await request.post("/api/login", { data: user });
  expect(res.ok()).toBeTruthy();
}

test.beforeEach(async ({ request }) => {
  await resetData(request);
});

test("[BUG-01] a purchase over $100 that gets charged shows the order, not a payment error", async ({ page }) => {
  test.setTimeout(45_000);
  await login(page);
  await page.goto("/product/8"); // Ergonomic chair, $129.00
  await page.getByTestId("add-to-cart").click();
  await page.goto("/checkout");
  await page.getByTestId("shipping-name").fill(SHIPPING.name);
  await page.getByTestId("shipping-address").fill(SHIPPING.address);
  await page.getByTestId("card-number").fill(CARD.number);
  await page.getByTestId("pay-button").click();

  // The simulated processor takes ~4 s for totals over $100. The UI must wait for it
  // and show the created order instead of a "payment failed" error.
  await expect(page.getByTestId("order-success")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("checkout-error")).toHaveCount(0);

  // Exactly one charge for this purchase
  const payments = await (await page.request.get("/api/payments")).json();
  expect(payments.filter((p: { amount: number }) => p.amount === 129)).toHaveLength(1);
});

test("[BUG-02] a user cannot see another user's order detail", async ({ request }) => {
  await apiLogin(request, USERS.ana);
  const res = await request.get("/api/orders/3"); // order #3 belongs to Bruno
  expect([403, 404]).toContain(res.status());
});

test("[BUG-03] checkout rejects zero or negative quantities", async ({ request }) => {
  await apiLogin(request);
  for (const quantity of [-2, 0]) {
    const res = await request.post("/api/checkout", {
      data: { items: [{ productId: 1, quantity }], coupons: [], shipping: SHIPPING, card: CARD },
    });
    expect(res.status(), `quantity ${quantity}`).toBe(400);
  }
});

test("[BUG-04] checkout rejects buying more than the available stock", async ({ request }) => {
  await apiLogin(request);
  const res = await request.post("/api/checkout", {
    data: { items: [{ productId: 2, quantity: 10 }], coupons: [], shipping: SHIPPING, card: CARD }, // stock is 3
  });
  expect(res.status()).toBe(409);
  const product = await (await request.get("/api/products/2")).json();
  expect(product.stock).toBe(3);
});

test("[BUG-05] checkout accepts only one coupon per purchase (API)", async ({ request }) => {
  await apiLogin(request);
  const res = await request.post("/api/checkout", {
    data: { items: [{ productId: 4, quantity: 1 }], coupons: ["FLOCK10", "BIENVENIDA15"], shipping: SHIPPING, card: CARD },
  });
  expect(res.status()).toBe(400);
});

test("[BUG-10] checkout accepts names and addresses with accents and ñ", async ({ request }) => {
  await apiLogin(request);
  const res = await request.post("/api/checkout", {
    data: {
      items: [{ productId: 1, quantity: 1 }],
      coupons: [],
      shipping: { name: "Ana García", address: "Av. Peña 1234, Córdoba" },
      card: CARD,
    },
  });
  expect(res.status()).toBe(201);
});
