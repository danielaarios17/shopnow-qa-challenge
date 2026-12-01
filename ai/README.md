# AI usage

## Tools and models

- **Claude (Anthropic, modelo Claude Opus 5.5)**, en la app de Claude, en modo agente: con acceso a una terminal en la nube y, con mi permiso, a la carpeta del repo en mi computadora.

## What I delegated to AI

- **Preparación del entorno:** me guió para crear la cuenta de GitHub, configurar Git, practicar clone/commit/push con un repo de prueba y levantar la app.
- **Exploración:** leer `SPEC.md`, `USER_REPORTS.md`, `docs/API.md` y el código de `app/` para proponer hipótesis de bugs y encontrar la causa raíz probable.
- **Pruebas por API:** ejecutar requests (`curl`) contra la app local para confirmar cada hipótesis (cupones, IDOR, stock, cantidades negativas, fechas, tildes).
- **Automatización:** escribir los tests de Playwright de `tests/` siguiendo las reglas del README (ID del bug en el nombre, `resetData` en `beforeEach`, `data-testid`, sin `test.fail`/`skip`).
- **Redacción:** borradores de `BUGS.md`, `ANALYSIS.md` y este archivo.

## What I verified and how

- **Reproducción manual en la UI (hecha por mí, sin IA):**
  - BUG-02: logueada como Ana abrí `/orders/3` y vi la orden de Bruno (nombre y dirección).
  - BUG-05: apliqué `FLOCK10`, recargué y pude aplicar `BIENVENIDA15`: quedaron los dos cupones.
  - BUG-08: 3 × Ceramic mug ($8.35) muestra $25.04 en vez de $25.05.
  - Reporte 3 / BUG-07: agregué distintos productos con "Add" desde el catálogo y al recargar el carrito se borran todos; pasa con cualquier producto.
  - BUG-09: la orden #2 muestra 10/15/2026 23:30, cuando en hora de Argentina es 10/14/2026 23:30.
- **Resto de los bugs (incluidos los reportes 1 y 2):** los verifiqué con la evidencia de los tests en el reporte HTML de Playwright (`npx playwright show-report`), revisando el valor esperado vs. el recibido de cada uno, y con las requests a la API que ejecutó la IA. Los bugs de API (BUG-03, BUG-04, BUG-10) no se pueden reproducir desde la UI porque la interfaz limita esos valores.
- **Los tests detectan el bug de verdad:** corrí `npm test` contra la app original → los 12 tests con `[BUG-xx]` **fallan** y los 2 existentes pasan. Revisé que cada uno falle por el motivo esperado (ej. `Expected "$25.05" / Received "$25.04"`, `Expected 404 / Received 200`), no por un error del test.
- **Los tests pasan cuando el bug se arregla:** la IA aplicó correcciones mínimas en una **copia aparte** de la app (sin tocar `app/` de este repo) y la suite completa pasó (14/14). Así confirmé que los tests sirven como regresión y no están mal planteados.
- **Datos de la spec:** verifiqué a mano los cálculos esperados (ej. 3 × $8.35 = $25.05; 10% de $39.90 = $3.99; 02:30 UTC = 23:30 del día anterior en Argentina).

## What I discarded or corrected from the output, and why

- **Primer test de BUG-01 descartado:** la primera versión esperaba a que el botón "Pay" volviera a habilitarse; eso fallaba también con el bug corregido (porque la página navega a la orden y el botón ya no existe). Se reescribió para esperar el mensaje de éxito de la orden.
- **No modificar `playwright.config.ts`:** para correr los tests en el entorno de la IA hacía falta otra ruta de navegador; se usó un config temporal fuera del repo, en vez de cambiar el del proyecto (regla del README).
- **No arreglar el código de `app/` en el repo:** la extensión opcional era posible, pero prioricé entregar antes (el tiempo cuenta). Las correcciones de prueba quedaron solo en la copia aparte; la causa raíz está documentada en `BUGS.md`.
- **Descartado como bug:** el email de confirmación. No se puede verificar en el entorno local, así que quedó como pregunta para el PO en vez de reportarlo.
- **Prioridades:** revisé las severidades propuestas y dejé arriba lo que afecta dinero y datos personales (doble cobro, IDOR, totales negativos, stock), por encima de lo visual (fechas, redondeo).

## Evidence

- Resultado de `npm test` sobre la app original: 12 tests de bugs fallando, 2 tests existentes pasando.
- Resultado sobre la copia con correcciones: 14/14 pasando.
- Ejemplo de request/response de BUG-02:
  ```
  GET /api/orders/3   (logueada como Ana)
  200 {"id":3,"userId":2, ... "shipping":{"name":"Bruno Diaz","address":"742 Evergreen St, Rosario"}}
  ```
