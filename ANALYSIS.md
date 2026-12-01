# Spec analysis

## Questions for the PO (prioritized)

1. **Pagos lentos / timeouts:** si el procesador tarda, ¿cuánto debe esperar la UI? Si se corta la espera, ¿qué ve el usuario y cómo evitamos el doble cobro al reintentar? (Relacionado con BUG-01.)
2. **Stock:** ¿el stock se valida al agregar al carrito, al pagar, o en ambos? ¿Se reserva stock mientras el producto está en el carrito? ¿Qué pasa si dos usuarios compran la última unidad a la vez?
3. **Cupones:** ¿el descuento se calcula antes o después de impuestos/envío? ¿Los cupones tienen vencimiento, monto mínimo o límite de usos por usuario? ¿Se puede reutilizar el mismo cupón en compras distintas?
4. **Carrito y login:** el carrito persiste en el navegador; ¿debe asociarse al usuario (verlo desde otro dispositivo)? ¿Qué pasa con el carrito al hacer logout o al loguearse con otro usuario?
5. **Email de confirmación:** ¿qué contenido debe tener, cuándo se envía (al aprobar el pago o al crear la orden) y qué pasa si falla el envío?
6. **Validación de datos de envío:** ¿qué caracteres se aceptan en nombre y dirección (tildes, ñ, números)? ¿Hay largo mínimo/máximo? ¿Se valida la tarjeta (Luhn, vencimiento, CVV) o solo los 16 dígitos?
7. **Cantidades:** ¿hay un máximo por producto además del stock? (La página de detalle ofrece como máximo 10.)
8. **Pagos rechazados:** ¿se debe registrar el intento rechazado en "My payments"? ¿Qué estados de pago existen (approved, declined, pending, refunded)?
9. **Búsqueda:** ¿busca solo por nombre o también por descripción? ¿Debe tolerar tildes y mayúsculas?
10. **Moneda y redondeo:** "dólares con dos decimales": ¿el redondeo es por línea o sobre el total? ¿Redondeo estándar (half-up)?

## Ambiguities found

- "Users can't buy more than the available stock": no dice en qué momento se valida ni qué mensaje se muestra.
- "Only one coupon per purchase": no define qué pasa si el usuario recarga o vuelve al carrito con un cupón aplicado, ni si el cupón persiste junto con el carrito.
- "The discount is a percentage of the subtotal": no aclara cómo se redondea el descuento (ej. 10% de $8.35 = $0.835).
- "The cart persists even if the user closes the browser": no aclara si es por dispositivo o por cuenta.
- "If the user isn't logged in, they must log in before paying": no dice si después del login vuelve al checkout con el carrito intacto (hoy sí vuelve).
- "The payment is processed and the order is created": no define el orden ni qué pasa si una de las dos partes falla.
- "Dates and times are shown in Argentina time": no define el formato (la app usa MM/DD/YYYY, formato de EE.UU., poco natural para Argentina).
- "My payments": no define qué columnas mostrar ni si incluye pagos rechazados.

## Assumptions I make to move forward

- La cantidad mínima por producto es 1 y debe ser un número entero; el servidor debe validarla aunque la UI ya la limite.
- El stock se valida como mínimo al confirmar el pago (la API documenta `409 out of stock`).
- Solo un cupón por compra, validado también en el servidor (no solo en la UI).
- Los códigos de cupón no distinguen mayúsculas y aplican el mismo porcentaje.
- Un usuario solo puede ver sus propias órdenes y pagos.
- Los nombres y direcciones pueden tener tildes y ñ (clientes en Argentina).
- El redondeo de montos es al centavo más cercano (half-up).
- La fecha y la hora de las órdenes se muestran ambas en hora de Argentina (UTC-3).
- El email de confirmación no es verificable en este entorno local, así que no lo testeé.
