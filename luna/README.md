# Limpia la Luna

Juego web multijugador: los jugadores caminan por la Luna **a escala real**
(radio de 1.737,4 km, 37,9 millones de km²) y la limpian juntos. Cada metro
limpio da créditos para comprar mejores herramientas; algunas se pagan con dinero real.

## Cómo jugarlo

```bash
cd luna
npm install
npm start          # abre http://localhost:3000
```

Abre la página en dos pestañas para ver a dos astronautas a la vez.

Controles: **WASD** o flechas para moverte, **V** para cambiar entre primera y tercera persona, **Mayús** para correr, **espacio**
para saltar (con gravedad lunar), **arrastrar** para girar la cámara, **rueda**
para alejarte, **E** para encender o apagar la limpieza, **T** para la tienda.
En el móvil aparece un joystick.

Si la página se abre sin servidor (por ejemplo, como archivo estático), juega
sola en "modo sin conexión" con la misma lógica y guarda en el navegador.

## Cómo funciona la escala real

- **Cubo esférico**: la superficie se divide en 6 caras de 2.729.102 × 2.729.102
  celdas de ~1 m: unos **45 billones de celdas**.
- **Sectores de 64 × 64 celdas**: solo se guardan los que alguien limpió, con un
  bit por celda (512 bytes por sector). La Luna sin tocar no ocupa nada.
- **Relieve procedural**: el terreno (mares, colinas y cráteres de 5 m a 5 km)
  sale de una fórmula determinista, así todos ven la misma Luna sin descargarla.
  Las coordenadas de los lugares (Apolo 11, Tycho, el Polo Sur…) son reales; el relieve no.
- **Malla polar**: alrededor del jugador se dibuja una malla con vértices cada
  35 cm cerca y cada vez más separados hasta 40 km, así se ve el horizonte curvo de verdad.
- **Origen flotante**: la GPU trabaja con números de 32 bits, que no aguantan
  coordenadas de 1.737 km. Todo se dibuja relativo a un punto cercano al jugador.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `shared/moon.js` | Matemática de la Luna: celdas, sectores, relieve, lugares |
| `shared/game-core.js` | Reglas del juego: herramientas, créditos, compras, anti-trampas |
| `server.js` | Servidor: página, WebSocket, guardado en `data/world.json`, Stripe |
| `public/js/main.js` | Render 3D (Three.js), controles, interfaz |
| `public/js/terrain-build.js` | Construye la malla del terreno (en un Web Worker) |
| `public/js/net.js` | Conexión al servidor o modo sin conexión |

El servidor manda: comprueba que nadie se mueva más rápido de lo que permite su
herramienta, calcula él mismo qué celdas se limpiaron y solo entrega una
herramienta de pago cuando el proveedor de pagos lo confirma.

## Pagos

Sin configuración, los pagos son **simulados** (un botón "Simular pago", no se cobra nada).

Para cobrar de verdad con [Stripe Checkout](https://stripe.com/docs/payments/checkout):

```bash
STRIPE_SECRET_KEY=sk_test_... \
STRIPE_WEBHOOK_SECRET=whsec_... \
BASE_URL=https://tu-dominio.com \
npm start
```

y en el panel de Stripe crea un webhook hacia `https://tu-dominio.com/stripe/webhook`
con el evento `checkout.session.completed`. Esta parte está escrita pero
**todavía no se probó contra Stripe**: pruébala primero con claves de prueba (`sk_test_`).

## Antes de usarlo en serio

- **Cuentas**: hoy cada jugador se identifica con un código guardado en su
  navegador. Antes de cobrar dinero real hace falta inicio de sesión (correo, Google…).
- **Base de datos**: el mundo se guarda en un archivo JSON. Con muchos jugadores
  conviene pasar los sectores a una base de datos (PostgreSQL, Redis).
- **Alojamiento**: necesita un servidor Node con WebSocket (Render, Railway, Fly.io…).
  Un hosting solo de archivos estáticos sirve únicamente el modo sin conexión.
- **Legal**: impuestos de las ventas, términos de uso y reglas para menores de edad.
