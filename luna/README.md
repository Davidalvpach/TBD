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
para saltar (mantenlo pulsado para volar con el propulsor), **Q** para el escáner de
basura valiosa, **M** para el sonido, **arrastrar** para girar la cámara, **rueda**
para alejarte, **E** para encender o apagar la limpieza, **T** para la base (herramientas, mejoras, trajes, ranking y ayuda),
**G** para el menú de gestos (o **1** a **7** directamente) y **O** para la vista orbital.
En el móvil aparece un joystick.

## Qué hay en la Luna

- **Basura en 3D**: latas, pernos, bolsas, tubos, paneles solares rotos, piezas de
  cohete y satélites. Cada sector de 64 × 64 m tiene su basura, siempre la misma,
  generada por fórmula (no se guarda en ningún sitio). Al limpiar su celda, el
  objeto sale volando hacia quien lo recogió y da créditos según su valor
  (de 10 por un perno a 600 por un satélite).
- **Sitios históricos** en sus coordenadas reales: Apolo 11, 12, 14, 15, 16 y 17,
  Lunojod 1, Chang'e 3, Chang'e 4 (cara oculta) y Chandrayaan-3 (cerca del polo
  sur). Cada uno tiene su modelo (módulo de descenso, bandera, vehículo lunar,
  experimentos, huellas, rovers), reflectores para verlo aunque sea de noche y una
  ficha con su historia. Dentro de 75 m no se limpia: es zona protegida, como
  recomienda la NASA. La primera visita a cada sitio da 1.000 créditos.
- **Lluvias de meteoritos**: cada 4 a 7 minutos empieza una cerca de algún
  jugador. Una columna de luz marca la zona; dentro, limpiar vale el doble. Los
  meteoritos caen con estela, ensucian otra vez el suelo donde impactan y dejan
  fragmentos brillantes que valen de 80 a 200 créditos.
- **Vista orbital**: la Luna entera desde el espacio, con cuadros de 1° que se
  iluminan donde alguien ha limpiado, los astronautas conectados, los sitios
  históricos (se puede viajar tocándolos) y la lluvia de meteoritos activa.
- **Gestos y bailes**: saludar, aplaudir, señalar, baile robot, paso lunar, giro
  con escoba y sentarse. Los demás jugadores los ven.

## Progreso

- **Combos**: cada objeto recogido antes de 7 segundos alarga la racha; el
  multiplicador sube 0,25 cada 4 objetos, hasta ×3.
- **Contratos**: siempre hay tres activos (limpiar área, recoger basura, combos,
  fragmentos, visitar sitios). Se puede cambiar uno por minuto.
- **Rangos**: todo lo ganado suma experiencia, de Recluta a Leyenda lunar. Seis rangos
  desbloquean trajes.
- **Mejoras**: radio, velocidad, imán para la basura y combustible del propulsor.

Las cifras están en `shared/progress.js`. Las partidas guardadas antes de estos
cambios siguen funcionando.

## Gráficos

Sombras del Sol, grano del regolito a tres escalas, huellas y rodadas (en un mapa de
48 m alrededor del jugador), rocas fijas en cada sector, reflejos en metal y visores,
marcas de impacto, Vía Láctea y resplandor en alto rango dinámico. Además:

- **Rugosidad**: mapa hecho con ruido, en el suelo y en todos los objetos.
- **HDRI**: panorámica calculada para cada lugar, con el Sol y la Tierra en su sitio.
- **Sombras suaves** (PCSS): nítidas junto al objeto, difusas al alejarse.
- **Oclusión ambiental**, **luz volumétrica** en el polvo, **desenfoque de movimiento**
  y **etalonaje de color**. El desenfoque y la luz avanzada se apagan en Base → Ayuda.
 Si el juego baja
de unos 34 cuadros por segundo, reduce la calidad por pasos. El sonido se genera por
código, sin archivos.

Si la página se abre sin servidor (por ejemplo, como archivo estático), juega
sola en "modo sin conexión" con la misma lógica y guarda en el navegador.

## Cómo funciona la escala real

- **Cubo esférico**: la superficie se divide en 6 caras de 2.729.102 × 2.729.102
  celdas de ~1 m: unos **45 billones de celdas**.
- **Sectores de 64 × 64 celdas**: solo se guardan los que alguien limpió, con un
  bit por celda (512 bytes por sector). La Luna sin tocar no ocupa nada.
- **Relieve procedural**: el terreno (mares, colinas y cráteres de 1 m a más de 100 km)
  sale de una fórmula determinista, así todos ven la misma Luna sin descargarla.
  Las coordenadas de los lugares (Apolo 11, Tycho, el Polo Sur…) son reales; el relieve no.
- **Ruido procedural**: gradiente (Perlin) en varias octavas. Con crestas para las
  cordilleras, con coordenadas deformadas para las costas de los mares y con cráteres de
  bordes irregulares, fondo plano, pico central y rayos. En la GPU, otro ruido rompe la
  repetición del suelo de cerca y varía su relieve y su color.
- **Malla polar**: alrededor del jugador se dibuja una malla con vértices cada
  35 cm cerca y cada vez más separados hasta 40 km, así se ve el horizonte curvo de verdad.
- **Origen flotante**: la GPU trabaja con números de 32 bits, que no aguantan
  coordenadas de 1.737 km. Todo se dibuja relativo a un punto cercano al jugador.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `shared/moon.js` | Matemática de la Luna: celdas, sectores, relieve, lugares |
| `shared/world.js` | Sitios históricos, basura, zonas protegidas, gestos |
| `shared/game-core.js` | Reglas del juego: herramientas, créditos, compras, meteoritos, anti-trampas |
| `shared/progress.js` | Rangos, trajes, mejoras, combos y contratos |
| `server.js` | Servidor: página, WebSocket, guardado en `data/world.json`, Stripe |
| `public/js/main.js` | Render 3D (Three.js), controles, interfaz |
| `public/js/astronaut.js` | Astronauta articulado, herramientas, animaciones y gestos |
| `public/js/viewmodel.js` | Manos y herramienta en primera persona |
| `public/js/debris.js` | Basura en 3D (instancias) y su animación al recogerla |
| `public/js/sites.js` | Modelos de los sitios históricos |
| `public/js/meteors.js` | Meteoritos, impactos y fragmentos |
| `public/js/orbit.js` | Vista orbital |
| `public/js/ground.js` | Material del suelo: relieve fino, huellas, zonas limpias, impactos |
| `public/js/rocks.js` | Rocas del paisaje y su colisión |
| `public/js/sky.js` | Estrellas, Vía Láctea, Sol y Tierra |
| `public/js/post.js` | Oclusión, luz volumétrica, desenfoque, resplandor y color final |
| `public/js/shadows.js` | Sombras suaves |
| `public/js/mats.js`, `util.js` | Materiales, rugosidad, HDRI y ruido |
| `public/js/hud.js` | Brújula, contratos, combo, rango y marcas del escáner |
| `public/js/audio.js` | Efectos y música ambiental |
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
