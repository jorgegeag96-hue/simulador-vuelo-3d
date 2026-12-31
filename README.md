# Simulador de Vuelo 3D — v2.2 (Gráficos PBR)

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
