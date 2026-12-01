# Bugs found

Ordenados por prioridad (más importante primero). Todos fueron reproducidos en el entorno local (`npm run dev`) por UI y/o API, y cada uno tiene un test automatizado que hoy falla.

| ID | Título | Severidad | Prioridad | Fuente |
|---|---|---|---|---|
| BUG-01 | El pago muestra "falló" pero el cobro y la orden se crean | Critical | P1 | Reporte 1 |
| BUG-02 | Un usuario puede ver el detalle de órdenes de otro usuario | Critical | P1 | Encontrado por mí |
| BUG-03 | El checkout acepta cantidades negativas o cero (totales negativos) | Critical | P1 | Encontrado por mí |
| BUG-04 | El checkout permite comprar más que el stock disponible | High | P1 | Encontrado por mí |
| BUG-05 | Se puede aplicar más de un cupón por compra | High | P2 | Encontrado por mí |
| BUG-06 | Cupón en minúsculas se acepta pero aplica 0% | High | P2 | Reporte 2 |
| BUG-07 | Productos agregados desde el catálogo desaparecen al recargar | High | P2 | Reporte 3 |
| BUG-08 | Error de redondeo en el total por producto (3 × $8.35 = $25.04) | Medium | P2 | Encontrado por mí |
| BUG-09 | La fecha de la orden no está en hora de Argentina | Medium | P3 | Encontrado por mí |
| BUG-10 | Nombres/direcciones con tildes o ñ son rechazados | Medium | P3 | Encontrado por mí |

---

## BUG-01 — El pago muestra "falló" pero el cobro y la orden se crean

- **Source:** user report 1
- **Type:** Integration
- **Severity:** Critical
- **Priority:** P1 — el usuario es cobrado sin confirmación, y si reintenta (lo que el mensaje le pide) se le cobra dos veces. Impacto directo en dinero y confianza.
- **Preconditions:** usuario logueado (Ana). Carrito con total mayor a $100.
- **Steps to reproduce:**
  1. Ir a `/product/8` (Ergonomic chair, $129.00) → "Add to cart".
  2. Ir a Checkout, completar nombre `Ana Garcia`, dirección `1234 Corrientes Ave`, tarjeta `4242424242424242`.
  3. Clic en "Pay" y esperar.
  4. Ir a "My payments" / "My orders".
- **Expected result:** se muestra la orden creada ("Thanks for your purchase!") y un único pago.
- **Actual result:** a los ~3 s aparece "We couldn't process your payment. Please try again.", pero en "My payments" figura el pago de $129.00 aprobado y en "My orders" la orden. El carrito no se vacía; si el usuario vuelve a pagar, se genera un segundo cobro.
- **Evidence:** con totales ≤ $100 el pago responde en ~0.7 s y funciona; con totales > $100 el servidor tarda ~4 s.
- **Automated test:** `tests/checkout.spec.ts` → `[BUG-01]`
- **Root cause in the code (optional):** `app/web/src/pages/Checkout.tsx` aborta la request a los 3 s (`PAYMENT_TIMEOUT_MS = 3000`), mientras que `app/server/api.ts` espera 4 s cuando `total > 100`. El servidor no se entera del abort y crea pago y orden igual. Además no hay idempotencia para evitar el doble cobro.

## BUG-02 — Un usuario puede ver el detalle de órdenes de otro usuario

- **Source:** found by me
- **Type:** Security
- **Severity:** Critical
- **Priority:** P1 — expone datos personales (nombre, dirección, compras) de cualquier cliente con solo cambiar el número en la URL (IDOR).
- **Preconditions:** logueado como Ana. La orden #3 pertenece a Bruno.
- **Steps to reproduce:**
  1. Loguearse como `ana@shopnow.test`.
  2. Abrir `http://localhost:4321/orders/3` (o `GET /api/orders/3`).
- **Expected result:** `404` (o `403`) / "Order not found."
- **Actual result:** `200` con la orden de Bruno: "Bruno Diaz, 742 Evergreen St, Rosario", Mechanical keyboard, $80.91. (`GET /api/orders` sí filtra bien; solo falla el detalle.)
- **Automated test:** `tests/checkout.spec.ts` → `[BUG-02]`
- **Root cause in the code (optional):** `GET /orders/:id` en `app/server/api.ts` busca la orden por id sin verificar `order.userId === user.id`.

## BUG-03 — El checkout acepta cantidades negativas o cero

- **Source:** found by me
- **Type:** Logic / Security
- **Severity:** Critical
- **Priority:** P1 — permite crear órdenes con total negativo y aumentar el stock artificialmente.
- **Preconditions:** logueado (sesión `sid`).
- **Steps to reproduce:**
  1. `POST /api/checkout` con `items: [{ "productId": 1, "quantity": -2 }]`, datos de envío y tarjeta válidos.
- **Expected result:** `400` (la spec dice cantidad mínima 1).
- **Actual result:** `201`, orden con `subtotal: -16.7`, `total: -16.7`, pago "approved" por -$16.70 y el stock del producto sube de 25 a 27. Con `quantity: 0` también crea la orden.
- **Automated test:** `tests/checkout.spec.ts` → `[BUG-03]`
- **Root cause in the code (optional):** `POST /checkout` hace `Number(item.quantity)` sin validar que sea entero ≥ 1. La UI limita la cantidad, pero el servidor no.

## BUG-04 — El checkout permite comprar más que el stock disponible

- **Source:** found by me
- **Type:** Logic / Data
- **Severity:** High
- **Priority:** P1 — se venden productos que no existen; el stock queda negativo. La spec y la API (`409 out of stock`) dicen que no debería pasar.
- **Preconditions:** logueado. Bluetooth headphones (id 2) tiene stock 3.
- **Steps to reproduce:**
  1. API: `POST /api/checkout` con `{ productId: 2, quantity: 10 }`.
  2. (También por UI: en `/product/2` agregar 3 unidades dos veces → el carrito queda con 6.)
  3. `GET /api/products/2`.
- **Expected result:** `409` y stock sin cambios (3).
- **Actual result:** `201`, orden por 10 unidades y `stock: -7`.
- **Automated test:** `tests/checkout.spec.ts` → `[BUG-04]`
- **Root cause in the code (optional):** `POST /checkout` nunca compara `quantity` con `product.stock`; en el front, `mergeItem` (`app/web/src/cart.tsx`) suma cantidades sin tope de stock.

## BUG-05 — Se puede aplicar más de un cupón por compra

- **Source:** found by me
- **Type:** Logic
- **Severity:** High
- **Priority:** P2 — pérdida de ingresos (10% + 15% = 25% de descuento), contradice explícitamente la spec ("only one per purchase").
- **Preconditions:** carrito con un producto (ej. Urban backpack, $39.90).
- **Steps to reproduce (UI):**
  1. En el carrito aplicar `FLOCK10` → aparece "Coupon FLOCK10 applied (10%)".
  2. Recargar la página (F5).
  3. Aplicar `BIENVENIDA15`.
- **Steps to reproduce (API):** `POST /api/checkout` con `coupons: ["FLOCK10", "BIENVENIDA15"]`.
- **Expected result:** error "Only one coupon can be used per purchase." / `400`.
- **Actual result:** quedan dos cupones aplicados y descuento de 25%. Por API la orden se crea con `201` y ambos cupones.
- **Automated test:** `tests/coupons.spec.ts` y `tests/checkout.spec.ts` → `[BUG-05]`
- **Root cause in the code (optional):** el front usa `couponAppliedRef` (se reinicia al recargar) en vez de mirar los cupones guardados; el servidor no limita la cantidad de cupones.

## BUG-06 — Cupón en minúsculas se acepta pero aplica 0%

- **Source:** user report 2
- **Type:** Logic
- **Severity:** High
- **Priority:** P2 — el cliente cree que tiene descuento y no lo recibe; reclamos a soporte. La spec dice que los códigos no distinguen mayúsculas.
- **Preconditions:** carrito con Urban backpack ($39.90).
- **Steps to reproduce:**
  1. En el carrito escribir `flock10` → "Apply".
- **Expected result:** "Coupon applied (10%)", Discount -$3.99, Total $35.91 (igual que con `FLOCK10`).
- **Actual result:** "Coupon flock10 applied (0%)", Discount -$0.00, Total $39.90. API: `POST /api/coupons/validate {"code":"flock10"}` → `{"code":"flock10","percent":0}`.
- **Automated test:** `tests/coupons.spec.ts` → `[BUG-06]` (UI y API)
- **Root cause in the code (optional):** `findCoupon` en `app/server/api.ts` encuentra la clave sin importar mayúsculas, pero busca el porcentaje con el texto tipeado (`COUPONS[typed]`) en vez de con la clave encontrada.

## BUG-07 — Productos agregados desde el catálogo desaparecen al recargar

- **Source:** user report 3
- **Type:** Data
- **Severity:** High
- **Priority:** P2 — "Add" del catálogo es el camino más rápido de compra; perder el carrito reduce conversión. La spec dice que el carrito persiste aunque se cierre el navegador.
- **Preconditions:** carrito vacío.
- **Steps to reproduce:**
  1. En `/` hacer clic en "Add" de Basic T-shirt → "Cart (1)".
  2. Ir a Cart → la remera aparece.
  3. Recargar (F5).
- **Expected result:** la remera sigue en el carrito.
- **Actual result:** el carrito queda vacío. Pasa con cualquier producto agregado con "Add" desde el catálogo (probado con varios). Si el producto se agrega desde la página de detalle ("Add to cart") sí persiste.
- **Automated test:** `tests/cart.spec.ts` → `[BUG-07]`
- **Root cause in the code (optional):** `Catalog.tsx` usa `cart.setItems(...)` directamente, que no guarda en `localStorage`; la página de detalle usa `cart.add`, que sí lo hace.

## BUG-08 — Error de redondeo en el total por producto

- **Source:** found by me
- **Type:** Logic
- **Severity:** Medium
- **Priority:** P2 — diferencias de centavos en carrito, orden y pago; afecta conciliación contable.
- **Steps to reproduce:**
  1. `/product/1` (Ceramic mug, $8.35) → cantidad 3 → "Add to cart" → Cart.
- **Expected result:** total de línea y total $25.05.
- **Actual result:** $25.04. Otro ejemplo: 3 × Urban backpack ($39.90) = $119.69 en vez de $119.70.
- **Automated test:** `tests/cart.spec.ts` → `[BUG-08]`
- **Root cause in the code (optional):** `lineTotal` en `app/shared/money.ts` usa `Math.floor` sobre un número de punto flotante (8.35 × 3 = 25.0499999…). Debería redondear (`Math.round`) o trabajar en centavos.

## BUG-09 — La fecha de la orden no está en hora de Argentina

- **Source:** found by me
- **Type:** UI / Logic
- **Severity:** Medium
- **Priority:** P3 — dato incorrecto visible para el cliente, pero no afecta dinero. Solo pasa con órdenes hechas entre las 21:00 y las 23:59 (hora AR).
- **Preconditions:** logueado como Ana. Orden #2 creada el `2026-10-15T02:30Z` (= 14/10 23:30 en Argentina).
- **Steps to reproduce:**
  1. Abrir "My orders" y luego la orden #2.
- **Expected result:** `Date: 10/14/2026 · 23:30`.
- **Actual result:** `Date: 10/15/2026 · 23:30` (fecha en UTC, hora en Argentina: mezcla las dos).
- **Automated test:** `tests/orders.spec.ts` → `[BUG-09]`
- **Root cause in the code (optional):** `formatOrderDate` en `app/server/api.ts` toma la fecha cortando el string ISO (UTC) y la hora con `Intl` en zona Argentina.

## BUG-10 — Nombres/direcciones con tildes o ñ son rechazados

- **Source:** found by me
- **Type:** Logic / UI
- **Severity:** Medium
- **Priority:** P3 — impide comprar a clientes con nombres comunes en Argentina ("García", "Peña", "Córdoba"), y el mensaje de error es confuso. *Supuesto:* asumo que deben aceptarse; si el PO confirma que solo se aceptan caracteres ASCII, sigue siendo un bug de mensaje de error.
- **Steps to reproduce:**
  1. Checkout con nombre `Ana García` y dirección `Av. Peña 1234, Córdoba`.
- **Expected result:** la orden se crea.
- **Actual result:** `400` "Please fill in the shipping details." aunque los campos están completos.
- **Automated test:** `tests/checkout.spec.ts` → `[BUG-10]`
- **Root cause in the code (optional):** regex `SAFE_TEXT = /^[A-Za-z0-9 .,#/-]+$/` en `app/server/api.ts`.

---

## Observaciones adicionales (no reportadas como bug)

- **Email de confirmación:** no es verificable en este entorno local; la UI muestra "We sent you a confirmation email" pero no hay forma de comprobarlo. Queda como pregunta para el PO (ver `ANALYSIS.md`).
- **Test existente `cart.spec.ts`:** el test original "the cart total is calculated correctly" solo verificaba que el total fuera *visible*, no su *valor*. Lo reforcé para que valide `$16.70`.
