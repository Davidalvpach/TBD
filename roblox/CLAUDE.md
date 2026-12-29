# Cuadrilla Lunar: plan del juego para Roblox

Lee esto entero antes de construir. Es un juego original. Habla siempre en español
con quien te lo pide, sin dar por hecho que sabe programar.

## Cómo trabajar

- Construye dentro de Roblox Studio con el servidor MCP `Roblox_Studio`.
- Antes de cambiar nada, mira qué hay en el proyecto abierto. Si no está vacío y no es
  este juego, detente y pregunta. No borres nada que no hayas creado tú.
- Ve **fase por fase**. Al acabar cada una: pruébala en modo de juego, lee la ventana
  Output, corrige los errores y resume qué probar a mano. Espera el visto bueno.
- No publiques el juego ni actives compras sin que te lo pidan.
- Guarda una copia de cada script en la carpeta `src/` de este proyecto, y anota en
  `PROGRESO.md` la fase actual y lo pendiente. Pide que guarden el proyecto en Studio.
- Usa solo piezas, mallas y scripts hechos por ti. Nada de la Toolbox: los modelos
  gratuitos pueden traer scripts ocultos.
- Di con claridad qué probaste y qué no.

## La idea en una frase

De 1 a 12 astronautas aterrizan en la Luna, recogen chatarra espacial, llenan la nave y
despegan antes de que la lluvia de meteoritos lo arrase todo.

## Una partida

| Momento | Duración | Qué pasa |
| --- | --- | --- |
| Base | 30 s | Tienda, trajes y ranking. Cuenta atrás visible |
| Aterrizaje | 8 s | La nave baja con todos dentro |
| Limpieza | 5 min | Recoger, volver a la nave y descargar |
| Alarma | último minuto | Cielo rojo, meteoritos frecuentes, música tensa, chatarra vale el doble |
| Despegue | 10 s | Quien no esté en la nave pierde la mitad de lo que lleva en la mochila |
| Resultados | 12 s | Créditos, mejor combo, quién aportó más y estrellas del equipo |

- **La mochila tiene límite.** Hay que decidir entre seguir recogiendo o volver.
- **Los créditos se cobran al descargar** en la compuerta de la nave.
- **Cuota del equipo:** 1.200 créditos por jugador. Al 100 %, 150 % y 200 % se ganan
  1, 2 y 3 estrellas: +0 %, +20 % y +50 % a lo ganado por todos.
- **No llegar a la cuota no quita nada**: solo no hay estrellas.
- Quien entra a mitad de partida aparece en la nave y juega.
- Con un solo jugador debe ser igual de divertido y posible.

## Reglas y números

Ponlos todos en `ReplicatedStorage/Config` (ModuleScript). Ningún número suelto en otros scripts.

### Chatarra
| id | Nombre | Valor | Peso en mochila | Frecuencia |
| --- | --- | --- | --- | --- |
| perno | Perno | 10 | 1 | 22 |
| lata | Lata | 15 | 1 | 30 |
| tubo | Tubo | 25 | 2 | 12 |
| bolsa | Bolsa de basura | 30 | 2 | 16 |
| panel | Panel solar roto | 50 | 3 | 12 |
| cohete | Pieza de cohete | 300 | 6 | 5 |
| satelite | Satélite roto | 600 | no cabe | 3 |
| fragmento | Fragmento de meteorito | 150 | 2 | solo tras impactos |

- El **satélite** no entra en la mochila: se arrastra. Una persona va al 35 % de su
  velocidad, dos al 70 % y tres o más al 100 %. Su valor va íntegro a cada persona que ayudó.
- Reparte unos 140 objetos, y repón hasta mantener 80. Los valiosos, más lejos de la nave.
- **Montones de polvo**: unos 200, dan 5 créditos directos y no ocupan mochila.

### Herramientas
| id | Nombre | Alcance (studs) | Mochila | Velocidad | Precio |
| --- | --- | --- | --- | --- | --- |
| escoba | Escoba lunar | 6 | 12 | 18 | 0 |
| aspiradora | Aspiradora de regolito | 10 | 20 | 20 | 3.000 |
| barredora | Barredora lunar (vehículo) | 16 | 45 | 34 | 40.000 |
| dron | Dron limpiador | 26 | 70 | 38 | 400.000 |

La herramienta recoge sola lo que entra en su alcance; no hay que hacer clic en cada objeto.

### Mejoras permanentes
Precio del nivel siguiente = `base * k ^ nivelActual`, redondeado a 50.

| id | Nombre | Niveles | base | k | Efecto por nivel |
| --- | --- | --- | --- | --- | --- |
| cabezal | Cabezal ancho | 6 | 400 | 2,6 | +8 % de alcance |
| botas | Servomotores | 6 | 300 | 2,6 | +8 % de velocidad |
| saco | Mochila grande | 6 | 500 | 2,6 | +20 % de capacidad |
| propulsor | Propulsor | 5 | 350 | 2,4 | +25 % de combustible |

### Combo
Recoger otro objeto antes de 7 s alarga la racha. Multiplicador =
`min(3, 1 + floor(racha / 4) * 0.25)`. Se aplica al valor de cada objeto al recogerlo.
El polvo mantiene la racha viva, pero no la aumenta.

### Rangos (por experiencia; 1 crédito ganado = 1 XP)
0 Recluta · 600 Cadete · 2.500 Explorador lunar · 8.000 Especialista · 25.000 Piloto ·
80.000 Oficial · 250.000 Comandante · 900.000 Capitanía de flota · 4.000.000 Leyenda lunar

### Trajes (se desbloquean con el rango; el número es el rango, desde 0)
| id | Nombre | Rango | Tela | Sombra | Franja |
| --- | --- | --- | --- | --- | --- |
| clasico | Clásico | 0 | EEEBE4 | D6D2C8 | FF7A1A |
| rescate | Rescate | 1 | E8622A | C24A1A | F4F1E8 |
| oceano | Océano | 2 | 2F6FB3 | 24568C | FFD23F |
| bosque | Invernadero | 3 | 4D8A57 | 3A6B43 | F2EFE6 |
| carbon | Carbón | 4 | 34383F | 25282D | 35E0D0 |
| carmin | Carmín | 5 | B3243A | 86182A | F2EFE6 |
| oro | Lámina de oro | 7 | D8A63A | B0832A | 1C1E22 |

### Contratos
Tres activos por persona. Al cumplir uno llega otro distinto. Tipos: recoger N objetos,
N de un tipo, combo de 8/12/16, ayudar a descargar un satélite, recoger 2/3/5 fragmentos,
despegar con la mochila vacía. Premio de 250 a 1.500 según dificultad y herramienta.

### Movimiento y meteoritos
- Gravedad de `Workspace` en torno a 45, para saltos altos y lentos sin que desespere.
- **Propulsor**: mantener el botón de saltar en el aire. 2,2 s de combustible, se recarga
  en el suelo en 1,6 s.
- **Meteoritos**: círculo rojo en el suelo 2 s antes. Radio de 14 studs. No matan: lanzan
  por los aires y tiran al suelo un tercio de la mochila, que cualquiera puede recoger.
  Dejan de 1 a 3 fragmentos. Uno cada 12 s, y cada 2,5 s durante la alarma.
- Nunca caen a menos de 60 studs de la nave.

## Estilo

- Luna realista de noche: suelo gris, cráteres, rocas, sombras largas, cielo negro con
  estrellas y la Tierra. Chatarra de colores vivos que resalte de lejos.
- `Terrain` para cráteres y colinas, con ruido (`math.noise`) y semilla distinta por
  partida. Mapa de unos 700 × 700 studs. Rocas en los bordes para no salirse.
- Iluminación con sombras, `Bloom`, `ColorCorrection` (sombras frías, luces cálidas) y
  `Atmosphere` mínima o ninguna.
- Zona central con el módulo del Apolo 11 y su bandera, como decorado protegido.
- Naranja FF7A1A para lo importante, paneles casi negros, texto claro y grande.

## Interfaz

- Arriba al centro: tiempo y barra de la cuota del equipo.
- Izquierda: tres contratos. Derecha: créditos y rango.
- Abajo: mochila (llena/total) y combustible. Aviso grande de "MOCHILA LLENA".
- Combo grande y animado. Flecha que siempre señala la nave.
- Cómoda en celular: botones grandes, nada tapa los controles táctiles, respeta la zona segura.
- Prueba a 1920 × 1080 y en el emulador de celular.

## Arquitectura

```
ReplicatedStorage/  Config, Formulas (combo, precios, rangos), Remotes/
ServerScriptService/ Main, y módulos: Rondas, Mapa, Chatarra, Jugadores (datos),
                     Herramientas, Contratos, Meteoritos, Tienda, Ranking
StarterPlayerScripts/ Hud, Efectos, Propulsor, CamaraYSonido
StarterGui/         pantallas
```

- **El servidor decide todo**: qué se recoge, cuánto vale, compras y descargas. El
  cliente solo pide y muestra. Nunca aceptes del cliente cantidades, precios ni créditos.
- Valida cada RemoteEvent: tipos, distancia al objeto, propiedad y límite de llamadas.
- El propulsor y el movimiento los controla el cliente; el servidor vigila velocidades
  absurdas con margen amplio y corrige la posición, sin expulsar.
- La recogida la calcula el servidor unas 8 veces por segundo por proximidad, con una
  cuadrícula, sin recorrer toda la chatarra por cada persona.
- Chatarra anclada, sin colisión y sin física. Animaciones y partículas, en el cliente.
- Escribe en Luau con `--!strict` donde se pueda y `task.*` en lugar de `wait`.

### Guardado
- `DataStoreService`, una entrada por persona con versión: créditos, xp, herramientas,
  herramienta en uso, mejoras, traje, contratos y estadísticas.
- `UpdateAsync`, reintentos con espera creciente, guardado cada 2 minutos, al salir y en
  `BindToClose`. Bloqueo de sesión para no duplicar datos entre servidores.
- Si la carga falla, avisa y **no guardes encima**.
- En Studio, el guardado necesita que el juego esté publicado en privado y activar el
  acceso a las API en la configuración. Hasta entonces usa datos en memoria y dilo.
- Ranking mundial con `OrderedDataStore`: chatarra total entregada.

## Fases

1. **Núcleo jugable.** Config, mapa con cráteres, nave con compuerta, chatarra con piezas
   simples, escoba, mochila, descarga, créditos y HUD mínimo. *Listo cuando: se puede
   recoger, llenar la mochila y cobrar, sin errores en Output.*
2. **Partida completa.** Fases de la ronda, cuota, estrellas, alarma, meteoritos,
   despegue y resultados, en bucle. *Listo cuando: dos partidas seguidas terminan solas.*
3. **Cooperación y movimiento.** Satélites arrastrados entre varios, propulsor, combo y
   flecha a la nave. *Listo cuando: funciona con 2 jugadores en un servidor local.*
4. **Progreso.** Tienda, herramientas, mejoras, rangos, trajes, contratos y guardado.
   *Listo cuando: al salir y entrar se conserva todo.*
5. **Pulido.** Modelos detallados, astronauta, luz, sonido, efectos, aterrizaje y
   despegue animados, tutorial de 30 s y celular. Sonidos: solo de la biblioteca oficial de Roblox.
6. **Salida.** Prueba con 8 o más personas, rendimiento en celular, icono y descripción.
   Las compras con Robux, solo si se piden, con `ProcessReceipt` y nada que dé ventaja injusta.

Comprueba en cada fase las reglas con pruebas de servidor: combo, precios, límite de
mochila, compra sin créditos, recogida a distancia y descarga doble.

## Equilibrio esperado

Una persona nueva con escoba debería ganar entre 1.500 y 2.500 créditos en su primera
partida: compra una o dos mejoras enseguida y la aspiradora en la segunda o tercera. Son
estimaciones sin probar: mídelo en la fase 4 y ajusta Config.
