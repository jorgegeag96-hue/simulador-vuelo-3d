# Simulador de Vuelo 3D — v2.3 (Gráficos PBR + interfaz)

Simulador de vuelo 3D en el navegador, en español, con 5 aeronaves, 3 mapas grandes
y 4 aeródromos por mapa. Funciona con **Three.js r128** y no necesita compilación:
basta con abrir `index.html` desde un servidor estático.

## Novedades de la v2.2 — Realismo visual

### Materiales PBR reales
- **32 texturas CC0 de Poly Haven** (1K, albedo + normal + rugosidad) en `assets/textures/`,
  más texturas procedurales propias (nubes, normal de agua, ruido de detalle y ruido macro).
- **Terreno con mezcla por altura, pendiente y humedad**: hierba de valle, hierba seca,
  roca de ladera, arena de costa, nieve de cumbre y manto forestal, todo mezclado en el
  shader (`createTerrainMaterial`) y modulado con ruido macro para romper la repetición.
  El tipo de mezcla cambia según el mapa (archipiélago, alpino, desierto).
- **Pista de aeropuerto**: asfalto PBR (albedo + normal + rugosidad) con marcas pintadas
  superpuestas generadas a proporciones reales (umbral de 12 franjas, punto de mira,
  barras de zona de toma, eje discontinuo, designadores de pista y gomas de neumático).
- **Calles de rodaje y plataformas** con hormigón PBR; césped/arena del aeródromo con
  textura real y franjas de siega.
- **Agua** con mapa de normales animado y especular contenido.
- **Edificios**: terminal con fachada de vidrio iluminada, hangares con puertas metálicas,
  torre de control con radar giratorio y baliza luminosa.

### Cielo, luz y color
- **Pipeline de color correcto**: `outputEncoding = sRGB`, mapeo tonal ACES Filmic,
  texturas de color en espacio sRGB y mapas de datos en lineal, luces físicas.
- **Cielo por shader** con gradiente atmosférico, banda de azul, calima en el horizonte,
  halo solar y disco de sol; la cúpula sigue a la cámara.
- **Niebla exponencial** ajustada para dar profundidad y perspectiva aérea.
- **Nubes** volumétricas aproximadas: sprites con textura de cúmulo (sombreado superior
  claro / base azulada) que derivan con el viento.
- **Sombra direccional** de 4096 px (2048 en pantallas pequeñas) con PCF suave.

### Aeronaves y entorno
- Halos aditivos en luces de navegación y estroboscópicas.
- Bosques instanciados (una malla para troncos y otra para copas) con densidad por ruido,
  excluidos de pistas y plataformas.
- Viñeta cinematográfica, pantalla de carga con progreso real y HUD sin cambios de estilo.

## Novedades de la v2.3 — Interfaz y aterrizaje

### Maquetación de controles e instrumentos
- **Barra superior en dos filas**: telemetría arriba (reparto proporcional, sin saltos) y
  botones de vista debajo; ya no se pisan entre sí ni con el HUD.
- **Mandos inferiores en rejilla** (acelerador · docks · joystick táctil): los botones
  tienen rótulos cortos y `white-space: nowrap`, así que nunca se parten en dos líneas
  ni se desbordan. El ancho de los docks está limitado para no tocar el acelerador.
- **HUD que se adapta al espacio libre** (`getHudLayout`): mide la altura real ocupada por
  la barra superior y por los mandos, y coloca cinta de rumbo, cintas de velocidad y
  altitud, escalas, PFD y radar solo dentro de la franja libre. El PFD y el radar se
  escalan si hay poco alto.
- El banner de alerta y los avisos flotantes tienen su propia franja, así que tampoco
  tapan los instrumentos.
- Comprobado automáticamente (sin solapes de controles, nada fuera de pantalla, cero
  píxeles de HUD dentro de las zonas de interfaz) en 1280×720, 1024×576, 900×600 y 414×896.

### Aterrizaje: la misión se cierra al detenerse
- Al tomar tierra se registra el aeródromo y se entra en **fase de rodaje** (`landingPhase`):
  la misión **no** termina en el momento del contacto.
- El panel de "misión cumplida" solo aparece cuando el avión está **completamente
  detenido** (≤ 3 kt durante más de 0,8 s) en el aeropuerto de destino.
- Durante el rodaje se muestra el aviso «ATERRIZADO · RUEDA Y FRENA HASTA DETENERTE»,
  y si el avión despega de nuevo el rodaje se cancela.
- El informe final incluye la distancia de rodaje.

### Correcciones de física y geometría
- **Ejes de aeropuerto**: el aplanado del terreno, la detección de pista y la exclusión de
  árboles usaban una rotación invertida; ahora comparten `worldToAirportLocal`, con lo que
  la pista, las plataformas y la zona de aterrizaje coinciden con la malla visible.
- **Empuje reverso**: usaba el porcentaje de N1 como fracción de potencia (hacía frenar de
  golpe y luego empujar hacia atrás). Ahora aplica un 38 % de la potencia con signo negativo.
- La plataforma de césped del aeródromo se funde con el terreno mediante `alphaMap`,
  sin dejar un rectángulo visible.

## Estructura

```
index.html            Interfaz, overlays y orden de scripts
styles.css            Estilos (glassmorphism, viñeta, carga)
js/textures.js        TexLib: manifiesto, carga asíncrona, sRGB/lineal, anisotropía
js/data.js            Aeronaves, mapas, misiones y guía
js/detail.js          Texturas procedurales de respaldo, geometría suavizada
js/scene.js           Mundo: terreno PBR, cielo, agua, nubes, aeropuertos, bosques
js/airport_extra.js   Mobiliario y animaciones del aeropuerto
js/aircraft.js        Modelos, libreas, tren retráctil, superficies de mando
js/physics.js         Física de vuelo, autopiloto y cámaras
js/hud.js             HUD e instrumentos
js/ui_loop.js         Bucle principal, menús y carga inicial
js/audio.js           Audio procedural
js/core.js            Legado (no se carga desde index.html)
assets/textures/      Texturas PBR CC0 + procedurales
```

## Créditos

Texturas PBR de [Poly Haven](https://polyhaven.com) bajo licencia **CC0**.
