'use strict';

let scene = null;
let camera = null;
let renderer = null;
let worldGroup = null;
let aircraftGroup = null;
let sunLight = null;
let sunOffset = null;
let waterBumpTex = null;
let waterNormalTex = null;
let skyDome = null;
let radarDishes = [];
let beaconMeshes = [];
let cloudGroup = null;
let destMarker = null;
let waterMesh = null;

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbm(x, z) {
  const s1 = Math.sin(x * 0.00018 + Math.cos(z * 0.00015) * 1.4) * Math.cos(z * 0.00016);
  const s2 = Math.sin(x * 0.00041 - z * 0.00037) * 0.5;
  const s3 = Math.cos(x * 0.00095 + z * 0.00083) * 0.25;
  const s4 = Math.sin(x * 0.0021 - z * 0.0019) * 0.12;
  return s1 + s2 + s3 + s4;
}

function getRawTerrainHeight(x, z, mapDef) {
  const n = fbm(x, z);
  const r = Math.hypot(x, z);
  if (mapDef.terrainType === 'archipelago') {
    let h = -24 + n * 190;
    for (const ap of mapDef.airports) {
      const d = Math.hypot(x - ap.x, z - ap.z);
      if (d < 6200) {
        const island = Math.max(0, 1 - d / 6200);
        h = Math.max(h, -10 + Math.pow(island, 0.7) * 260 + n * 95 * island);
      }
    }
    const peak = Math.max(0, fbm(x + 9000, z - 7000)) * 520;
    h += peak * clamp((r - 2000) / 14000, 0, 1);
    return h;
  } else if (mapDef.terrainType === 'alpine') {
    const ridge = Math.abs(Math.sin(x * 0.00014 + z * 0.00011)) * 900;
    const valley = Math.cos(z * 0.00012 - x * 0.00009) * 320;
    return 440 + ridge + valley + n * 480 + Math.max(0, fbm(x * 1.4, z * 1.4)) * 420;
  } else {
    const base = 150 + n * 165;
    const mesaRaw = Math.sin(x * 0.00016) * Math.cos(z * 0.00019);
    const mesa = mesaRaw > 0.35 ? Math.min(340, (mesaRaw - 0.35) * 950) : 0;
    return base + mesa;
  }
}

// Convierte coordenadas del mundo a los ejes locales del aeropuerto:
// lx = distancia a lo largo de la pista, lz = distancia lateral.
// (World: X = cos(yaw), Z = -sin(yaw) para el rumbo; con yaw = headingToYaw(hdg).)
function worldToAirportLocal(x, z, ap) {
  const yaw = headingToYaw(ap.hdg);
  const fx = Math.cos(yaw), fz = -Math.sin(yaw);
  const dx = x - ap.x, dz = z - ap.z;
  return { lx: dx * fx + dz * fz, lz: dx * fz - dz * fx };
}

function getTerrainHeight(x, z, mapDef) {
  let h = getRawTerrainHeight(x, z, mapDef);
  for (const ap of mapDef.airports) {
    const loc = worldToAirportLocal(x, z, ap);
    const lx = loc.lx;
    const lz = loc.lz;
    // Meseta del aeródromo: cubre pista, calles de rodaje y plataforma
    const halfL = ap.len * 0.5 + 380;
    const halfW = Math.max(300, ap.wid * 5.2);
    const nx = Math.max(0, Math.abs(lx) - halfL);
    const nz = Math.max(0, Math.abs(lz) - halfW);
    const distOutside = Math.hypot(nx, nz);
    if (distOutside <= 0) {
      return ap.elev;
    }
    // La banda de transición se ensancha con el desnivel para que el terreno
    // baje/suba con una pendiente suave (nunca un escalón ni un corte vertical).
    const drop = Math.abs(getRawTerrainHeight(ap.x, ap.z, mapDef) - ap.elev);
    const blendDist = Math.max(1600, Math.min(9000, 900 + drop * 9));
    if (distOutside < blendDist) {
      const t = distOutside / blendDist;
      const smooth = t * t * (3 - 2 * t);
      h = lerp(ap.elev, h, smooth);
    }
  }
  return h;
}

function findAirportSurface(x, z, mapDef) {
  for (const ap of mapDef.airports) {
    const loc = worldToAirportLocal(x, z, ap);
    const lx = loc.lx;
    const lz = loc.lz;
    const onRunway = Math.abs(lx) <= ap.len * 0.5 + 25 && Math.abs(lz) <= ap.wid * 0.55;
    const onApron = Math.abs(lx) <= ap.len * 0.5 + 200 && Math.abs(lz) <= ap.wid * 3.0;
    if (onRunway || onApron) {
      return { airport: ap, onRunway, onApron, lx, lz };
    }
  }
  return null;
}

// Escala las UV de un plano para que la textura tile de forma uniforme en metros
function scaleUV(geo, tilesX, tilesY) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * tilesX, uv.getY(i) * tilesY);
  }
  return geo;
}

function initThree() {
  const canvas = document.getElementById('three-canvas');
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.35, 92000);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Gestión de color: salida sRGB + mapeo tonal fílmico (obligatorio con mapas sRGB)
  if (THREE.sRGBEncoding) {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }
  if (THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
  }
  renderer.physicallyCorrectLights = true;
  if (TexLib && TexLib.setMaxAnisotropy) {
    TexLib.setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
  }

  sunOffset = new THREE.Vector3(-420, 620, 380);
  worldGroup = new THREE.Group();
  scene.add(worldGroup);
  aircraftGroup = new THREE.Group();
  scene.add(aircraftGroup);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// Marcas de pista pintadas sobre fondo transparente (el asfalto real va debajo).
// La textura se dibuja con la misma relación de aspecto que la pista para que
// marcas, números y neumáticos no se deformen.
function createRunwayMarkingsTexture(ap) {
  const aspect = Math.max(2, Math.min(8, ap.len / ap.wid));
  const LONG = 2048;
  const w = LONG;
  const h = Math.round(LONG / aspect);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // px por metro (en ambos ejes)
  const px = w / ap.len;
  const cy = h / 2;
  const rwyHalf = h / 2;
  const white = 'rgba(240,244,248,0.92)';

  // --- Gomas de neumático en las dos zonas de toma ---
  for (const end of [0, 1]) {
    const tx = end === 0 ? 0.14 * w : 0.86 * w;
    for (let t = -3; t <= 3; t++) {
      const ty = cy + t * (0.055 * h);
      const gr = ctx.createLinearGradient(tx - 0.11 * w, 0, tx + 0.11 * w, 0);
      gr.addColorStop(0, 'rgba(8,8,10,0)');
      gr.addColorStop(0.3, 'rgba(8,8,10,0.5)');
      gr.addColorStop(0.65, 'rgba(8,8,10,0.34)');
      gr.addColorStop(1, 'rgba(8,8,10,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(tx - 0.11 * w, ty - 0.022 * h, 0.22 * w, 0.044 * h);
    }
  }

  // --- Líneas de borde (0.9 m) ---
  const edge = Math.max(3, 0.9 * px);
  const edgeInset = Math.max(1, 0.35 * h * 0.06);
  ctx.fillStyle = white;
  ctx.fillRect(0, edgeInset, w, edge);
  ctx.fillRect(0, h - edgeInset - edge, w, edge);

  // --- Franjas de umbral: 12 bandas por cabecera, 1.8 m de ancho, 30 m de largo ---
  const bands = 12;
  const bandW = 1.8 * px;
  const bandL = Math.min(0.30 * h, 30 * px);
  const bandGap = 1.8 * px;
  const totalH = bands * bandW + (bands - 1) * bandGap;
  const startY = cy - totalH / 2;
  for (let i = 0; i < bands; i++) {
    const y = startY + i * (bandW + bandGap);
    ctx.fillRect(2.5 * px, y, bandL, bandW);
    ctx.fillRect(w - 2.5 * px - bandL, y, bandL, bandW);
  }

  // --- Punto de mira: 45 m × 6 m ---
  const aimL = 45 * px;
  const aimW = Math.max(5, 6 * px);
  for (const ex of [7 * px, w - 7 * px - aimL]) {
    for (const ey of [rwyHalf * 0.52, h - rwyHalf * 0.52 - aimW]) {
      ctx.fillRect(ex, ey, aimL, aimW);
    }
  }

  // --- Barras de zona de toma: 3 pares, 22.5 m × 1.8 m ---
  const barL = 22.5 * px;
  const barW = Math.max(3, 1.8 * px);
  for (const side of [0, 1]) {
    for (let i = 0; i < 3; i++) {
      const bx = side === 0
        ? (60 + i * 10) * px
        : w - (60 + i * 10) * px - barL;
      for (const by of [rwyHalf * 0.30, rwyHalf * 0.52]) {
        ctx.fillRect(bx, by, barL, barW);
        ctx.fillRect(bx, h - by - barW, barL, barW);
      }
    }
  }

  // --- Eje de pista discontinuo: 30 m de trazo, 20 m de hueco ---
  const dashL = 30 * px;
  const dashGap = 20 * px;
  const dashStart = (60 + 40) * px;
  const dashEnd = w - dashStart;
  const dashW = Math.max(3, 0.9 * px);
  for (let x = dashStart; x < dashEnd - dashL; x += dashL + dashGap) {
    ctx.fillRect(x, cy - dashW / 2, dashL, dashW);
  }

  // --- Designadores de pista (30 m de alto junto a la cabecera) ---
  const numH = Math.min(h * 0.58, 30 * px);
  const num1 = String(Math.round(ap.hdg / 10) || 36).padStart(2, '0');
  const num2 = String(Math.round(normHeading(ap.hdg + 180) / 10) || 36).padStart(2, '0');
  ctx.fillStyle = white;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(numH) + 'px Arial, Helvetica, sans-serif';
  const numX = Math.min(w * 0.09, 55 * px);
  ctx.save();
  ctx.translate(numX, cy);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(num1, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(w - numX, cy);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(num2, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createTerrainDetailTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8d0c4';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 8 + Math.random() * 26;
    const v = 165 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 8000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(90,100,90,0.18)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.anisotropy = 4;
  return tex;
}

function createWaterBumpTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const len = 10 + Math.random() * 32;
    const lum = 100 + Math.floor(Math.random() * 100);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.26)`;
    ctx.fillRect(x, y, len, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  return tex;
}

function createMetalDoorTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? '#475569' : '#253142';
    ctx.fillRect(x, 0, 4, s);
  }
  ctx.strokeStyle = 'rgba(15,23,42,0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, s - 4, s - 4);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createTerminalFacadeTexture() {
  const w = 512, h = 128;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14324a';
  ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = 'rgba(148, 197, 255, 0.16)';
    ctx.fillRect(x, 0, 2, h);
    for (let y = 12; y < h - 16; y += 26) {
      if (Math.random() > 0.3) {
        ctx.fillStyle = 'rgba(254, 243, 199, 0.32)';
        ctx.fillRect(x + 3, y, 10, 18);
      }
    }
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 14, w, 14);
  const _t = new THREE.CanvasTexture(c);
  if (THREE.sRGBEncoding) _t.encoding = THREE.sRGBEncoding;
  return _t;
}

// Cielo con gradiente físico, sol y dispersión atmosférica
function createSkyDome(mapDef) {
  const g = new THREE.Group();
  const C = (hex) => (THREE.Color && THREE.Color.prototype.convertSRGBToLinear
    ? new THREE.Color(hex).convertSRGBToLinear()
    : new THREE.Color(hex));
  const uniforms = {
    uTop: { value: C(mapDef.skyTop) },
    uMid: { value: C(mapDef.skyMid) },
    uHorizon: { value: C(mapDef.skyBottom) },
    uGround: { value: C(mapDef.fogColor) },
    uSunColor: { value: C(mapDef.sunColor) },
    uSunDir: { value: sunOffset.clone().normalize() },
    uHaze: { value: 0.55 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: [
      'varying vec3 vDir;',
      'void main() {',
      '  vDir = position;',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vDir;',
      'uniform vec3 uTop, uMid, uHorizon, uGround, uSunColor, uSunDir;',
      'uniform float uHaze;',
      'void main() {',
      '  vec3 d = normalize(vDir);',
      '  float y = d.y;',
      '  vec3 col;',
      '  if (y >= 0.0) {',
      '    col = mix(uHorizon, uMid, smoothstep(0.0, 0.12, y));',
      '    col = mix(col, uTop, smoothstep(0.10, 0.62, y));',
      '  } else {',
      '    col = mix(uHorizon, uGround, smoothstep(0.0, -0.16, y));',
      '  }',
      '  float haze = 1.0 - smoothstep(0.0, 0.16, abs(y));',
      '  col = mix(col, uHorizon, haze * uHaze * 0.45);',
      '  float s = max(dot(d, normalize(uSunDir)), 0.0);',
      '  col += uSunColor * pow(s, 1200.0) * 4.0;',
      '  col += uSunColor * pow(s, 180.0) * 0.55;',
      '  col += uSunColor * pow(s, 18.0) * 0.10;',
      '  gl_FragColor = vec4(col, 1.0);',
      '  #include <tonemapping_fragment>',
      '  gl_FragColor = linearToOutputTexel(gl_FragColor);',
      '}'
    ].join('\n')
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(56000, 40, 24), mat);
  sky.renderOrder = -1;
  g.add(sky);
  g.userData.uniforms = uniforms;
  return g;
}

// Terreno: mezcla de texturas PBR por altura, pendiente y nivel del agua
function createTerrainMaterial(mapDef) {
  const cfg = {
    archipelago: { grass: 'meadow', rock: 'mossrock', sand: 'sand', snow: 'snow', dry: 'dry', dryAmt: 0.10, snowLine: 880, forest: 0.22 },
    alpine:      { grass: 'meadow', rock: 'rock', sand: 'sand', snow: 'snow', dry: 'forest', dryAmt: 0.20, snowLine: 1020, forest: 0.45 },
    desert:      { grass: 'wgrass', rock: 'redground', sand: 'sand', snow: 'snow', dry: 'dry', dryAmt: 0.55, snowLine: 6200, forest: 0.0 }
  }[mapDef.terrainType] || { grass: 'meadow', rock: 'rock', sand: 'sand', snow: 'snow', dry: 'dry', dryAmt: 0.2, snowLine: 900, forest: 0.3 };

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0 });
  mat.userData.isTerrain = true;

  const frag = [
    '{',
    '  vec3 wpos = vWPos;',
    '  float h = wpos.y;',
    '  float slope = 1.0 - clamp(vWNormal.y, 0.0, 1.0);',
    '  float det = texture2D(tDetail, wpos.xz / uDetailScale).r;',
    '  vec3 midN = texture2D(tMacro, wpos.xz / 38.0 + vec2(0.31, 0.77)).rgb;',
    '  float mid = midN.b;',
    '  vec3 mac = texture2D(tMacro, wpos.xz / uMacroScale).rgb;',
    '  float macro = mac.g;',
    // Hierba de valle + hierba seca/espesa mezcladas con ruido de baja frecuencia
    '  vec3 grass = texture2D(tGrass, wpos.xz / uGrassScale).rgb;',
    '  vec3 grass2 = texture2D(tGrass, wpos.xz / (uGrassScale * 2.63) + vec2(0.37, 0.71)).rgb;',
    '  grass = mix(grass, grass2, 0.35);',
    '  vec3 alt = texture2D(tDry, wpos.xz / uDryScale).rgb;',
    '  grass = mix(grass, alt, uForestMix * smoothstep(0.35, 0.85, macro));',
    // Roca de ladera, arena de costa y nieve de cumbres
    '  vec3 rock = texture2D(tRock, wpos.xz / uRockScale).rgb;',
    '  vec3 sand = texture2D(tSand, wpos.xz / uSandScale).rgb;',
    '  vec3 snow = texture2D(tSnow, wpos.xz / uSnowScale).rgb;',
    '  float wSnow = smoothstep(uSnowLine - 90.0, uSnowLine + 130.0, h + (det - 0.5) * 260.0);',
    '  float wSand = (1.0 - smoothstep(uWaterLevel + 1.5, uWaterLevel + 26.0, h));',
    '  float wRock = smoothstep(0.09, 0.42, slope) + smoothstep(0.25, 0.6, 1.0 - macro) * 0.35;',
    '  wRock = clamp(wRock, 0.0, 1.0);',
    '  vec3 col = grass;',
    '  col = mix(col, alt, uDryAmount * (1.0 - wSnow) * (1.0 - wSand));',
    '  col = mix(col, rock, wRock);',
    '  col = mix(col, sand, wSand * (1.0 - wRock * 0.8));',
    '  col = mix(col, snow, wSnow * (1.0 - wRock * 0.45));',
    // Variación de luminosidad: manchas macro + grano fino para romper la repetición
    '  col *= (0.86 + 0.30 * mid);',
    // Manto forestal: manchas oscuras de vegetación densa (se ve desde el aire)
    '  float forestMask = smoothstep(0.46, 0.68, mid * 0.55 + macro * 0.45) * uForestCover;',
    '  forestMask *= (1.0 - wSnow) * (1.0 - wSand) * (1.0 - wRock * 0.85) * (1.0 - smoothstep(0.55, 0.9, slope));',
    '  vec3 canopy = texture2D(tGrass, wpos.xz / (uGrassScale * 0.42)).rgb;',
    '  canopy = canopy * vec3(0.36, 0.60, 0.30) * (0.85 + 0.35 * det);',
    '  col = mix(col, canopy, forestMask);',
    '  float lum = 0.80 + 0.28 * macro + 0.16 * (det - 0.5);',
    '  col *= lum;',
    '  diffuseColor.rgb = col;',
    '}'
  ].join('\n');

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tGrass = { value: TexLib.get(cfg.grass) };
    shader.uniforms.tRock = { value: TexLib.get(cfg.rock) };
    shader.uniforms.tSand = { value: TexLib.get(cfg.sand) };
    shader.uniforms.tSnow = { value: TexLib.get(cfg.snow) };
    shader.uniforms.tDry = { value: TexLib.get(cfg.dry) };
    shader.uniforms.tDetail = { value: TexLib.get('detail') };
    shader.uniforms.tMacro = { value: TexLib.get('macro') };
    shader.uniforms.uGrassScale = { value: 9.0 };
    shader.uniforms.uRockScale = { value: 16.0 };
    shader.uniforms.uSandScale = { value: 14.0 };
    shader.uniforms.uSnowScale = { value: 18.0 };
    shader.uniforms.uDryScale = { value: 11.0 };
    shader.uniforms.uDetailScale = { value: 1.9 };
    shader.uniforms.uMacroScale = { value: 620.0 };
    shader.uniforms.uSnowLine = { value: cfg.snowLine };
    shader.uniforms.uWaterLevel = { value: mapDef.waterLevel };
    shader.uniforms.uDryAmount = { value: cfg.dryAmt };
    shader.uniforms.uForestMix = { value: cfg.forest };
    shader.uniforms.uForestCover = { value: mapDef.terrainType === 'desert' ? 0.0 : (mapDef.terrainType === 'alpine' ? 0.85 : 0.75) };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vWNormal = normalize(mat3(modelMatrix) * objectNormal);');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vWPos;',
        'varying vec3 vWNormal;',
        'uniform sampler2D tGrass;',
        'uniform sampler2D tRock;',
        'uniform sampler2D tSand;',
        'uniform sampler2D tSnow;',
        'uniform sampler2D tDry;',
        'uniform sampler2D tDetail;',
        'uniform sampler2D tMacro;',
        'uniform float uGrassScale, uRockScale, uSandScale, uSnowScale, uDryScale;',
        'uniform float uDetailScale, uMacroScale, uSnowLine, uWaterLevel, uDryAmount, uForestMix, uForestCover;'
      ].join('\n'))
      .replace('#include <map_fragment>', frag);
  };
  return mat;
}

// Fundido en los bordes de la plataforma del aeródromo para que se integre
// en el terreno sin dejar un rectángulo visible.
function createPadFadeTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  // degradado blanco en el centro que se apaga hacia los bordes
  const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S * 0.52);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.72, '#ffffff');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // suavizado direccional para que el borde largo no quede circular
  const edge = ctx.createLinearGradient(0, 0, 0, S);
  edge.addColorStop(0, 'rgba(0,0,0,0.85)');
  edge.addColorStop(0.10, 'rgba(0,0,0,0)');
  edge.addColorStop(0.90, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.85)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function buildAirportMesh(ap, mapDef) {
  const g = new THREE.Group();
  const yaw = headingToYaw(ap.hdg);
  g.position.set(ap.x, ap.elev, ap.z);
  g.rotation.y = yaw;

  const desert = mapDef.terrainType === 'desert';
  const padTex = desert ? TexLib.get('sand') : (mapDef.terrainType === 'alpine' ? TexLib.get('forest') : TexLib.get('meadow'));
  const padW = ap.len + 560, padH = ap.wid * 7.2;

  // Base de hierba/arena con textura real
  const padGeo = new THREE.PlaneGeometry(padW, padH);
  scaleUV(padGeo, padW / 22, padH / 22);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshStandardMaterial({
    map: padTex,
    roughness: 0.95,
    metalness: 0.0,
    color: 0xd8dfcd,
    alphaMap: createPadFadeTexture(),
    transparent: true,
    depthWrite: false
  });
  padMat.userData.isPad = true;
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.08;
  pad.renderOrder = -1;
  pad.receiveShadow = true;
  g.add(pad);

  // Pista: asfalto PBR + marcas pintadas superpuestas
  const rwGeo = new THREE.PlaneGeometry(ap.len, ap.wid);
  scaleUV(rwGeo, ap.len / 15, ap.wid / 15);
  rwGeo.rotateX(-Math.PI / 2);
  const rwMat = new THREE.MeshStandardMaterial({
    map: TexLib.get('runway'),
    normalMap: TexLib.get('asphalt_nor'),
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: TexLib.get('asphalt_rgh'),
    roughness: 1.0,
    metalness: 0.02
  });
  const rw = new THREE.Mesh(rwGeo, rwMat);
  rw.position.y = 0.28;
  rw.receiveShadow = true;
  g.add(rw);

  const markGeo = new THREE.PlaneGeometry(ap.len, ap.wid);
  markGeo.rotateX(-Math.PI / 2);
  const mkKey = 'mk_' + ap.id;
  const markCache = (createRunwayMarkingsTexture._cache = createRunwayMarkingsTexture._cache || {});
  let markMat = markCache[mkKey];
  if (!markMat) {
    markMat = new THREE.MeshStandardMaterial({
      map: createRunwayMarkingsTexture(ap),
      transparent: true,
      roughness: 0.85,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    markCache[mkKey] = markMat;
  }
  const marks = new THREE.Mesh(markGeo, markMat);
  marks.position.y = 0.32;
  marks.receiveShadow = true;
  g.add(marks);

  // Calles de rodaje y apron con hormigón
  const concTex = TexLib.get('concrete');
  const concNor = TexLib.get('concrete_nor');
  const concRgh = TexLib.get('concrete_rgh');
  const apronMat = new THREE.MeshStandardMaterial({
    map: concTex, normalMap: concNor, roughnessMap: concRgh,
    normalScale: new THREE.Vector2(0.4, 0.4), roughness: 1.0, metalness: 0.02
  });
  const addSlab = (w, h, x, y, z, rx, rz) => {
    const geo = new THREE.PlaneGeometry(w, h);
    scaleUV(geo, w / rx, h / rx);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, apronMat);
    m.rotation.y = rz || 0;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  addSlab(ap.len * 0.82, 26, 0, 0.22, -ap.wid * 1.8, 12, 0);
  addSlab(520, 145, -ap.len * 0.05, 0.22, -ap.wid * 3.1, 12, 0);
  for (const frac of [-0.36, -0.1, 0.16, 0.36]) {
    addSlab(24, ap.wid * 1.3, ap.len * frac, 0.22, -ap.wid * 1.15, 12, 0);
  }

  // Línea amarilla de calle de rodaje
  const yLine = new THREE.Mesh(new THREE.PlaneGeometry(ap.len * 0.8, 0.8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  yLine.rotation.x = -Math.PI / 2;
  yLine.position.set(0, 0.27, -ap.wid * 1.8);
  g.add(yLine);

  // Luces de pista, aproximación y PAPI
  const whiteBulb = new THREE.MeshBasicMaterial({ color: 0xfffce8 });
  const amberBulb = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
  const greenBulb = new THREE.MeshBasicMaterial({ color: 0x00ff66 });
  const redBulb = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const lGeo = new THREE.SphereGeometry(1.1, 6, 6);

  for (let x = -ap.len * 0.48; x <= ap.len * 0.48; x += 120) {
    const mat = x > ap.len * 0.25 ? amberBulb : whiteBulb;
    const l1 = new THREE.Mesh(lGeo, mat); l1.position.set(x, 0.9, ap.wid * 0.54);
    const l2 = new THREE.Mesh(lGeo, mat); l2.position.set(x, 0.9, -ap.wid * 0.54);
    g.add(l1, l2);
  }
  for (let i = 1; i <= 5; i++) {
    const al = new THREE.Mesh(new THREE.SphereGeometry(1.6, 6, 6), i === 1 ? greenBulb : redBulb);
    al.position.set(-ap.len * 0.5 - i * 45, 1.2, 0);
    g.add(al);
  }
  for (let i = 0; i < 4; i++) {
    const pb = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 8), i < 2 ? whiteBulb : redBulb);
    pb.position.set(-ap.len * 0.36, 1.3, -ap.wid * 0.72 - i * 7.5);
    g.add(pb);
  }

  // Torre de control con radar giratorio y baliza luminosa
  const tGroup = new THREE.Group();
  tGroup.position.set(ap.len * 0.08, 0, -ap.wid * 3.8);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 10.5, 44, 12),
    new THREE.MeshStandardMaterial({ color: ap.type === 'military' ? 0x64748b : 0xdbe3ea, roughness: 0.65 })
  );
  shaft.position.y = 22; shaft.castShadow = true;
  const cab = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 9.8, 11.5, 12),
    new THREE.MeshStandardMaterial({ color: 0x0f2a3f, roughness: 0.14, metalness: 0.78 })
  );
  cab.position.y = 48; cab.castShadow = true;
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 15, 2.5, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  roof.position.y = 55;
  const dish = new THREE.Mesh(
    new THREE.BoxGeometry(11, 2.4, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 })
  );
  dish.position.y = 58.2;
  radarDishes.push(dish);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), redBulb);
  beacon.position.y = 62;
  beaconMeshes.push(beacon);
  const beaconGlow = makeGlowSprite(0xff3333, 26, 0.9);
  beaconGlow.position.y = 62;
  tGroup.add(beaconGlow);
  tGroup.add(shaft, cab, roof, dish, beacon);
  g.add(tGroup);

  // Terminal / hangares
  const doorMat = new THREE.MeshStandardMaterial({ map: createMetalDoorTexture(), roughness: 0.65, metalness: 0.35 });
  const hangarMat = new THREE.MeshStandardMaterial({ color: ap.type === 'military' ? 0x6b7280 : 0xcbd5e1, roughness: 0.58, metalness: 0.28 });

  if (ap.type === 'military') {
    for (let i = 0; i < 4; i++) {
      const hx = -ap.len * 0.22 + i * 95;
      const body = new THREE.Mesh(new THREE.BoxGeometry(64, 18, 46), hangarMat);
      body.position.set(hx, 9, -ap.wid * 4.2); body.castShadow = true;
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 64, 16, 1, false, 0, Math.PI), hangarMat);
      arch.rotation.z = Math.PI / 2; arch.position.set(hx, 18, -ap.wid * 4.2);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(54, 15), doorMat);
      door.position.set(hx, 7.5, -ap.wid * 4.2 + 23.2);
      g.add(body, arch, door);
    }
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(12, 15, 22, 10), hangarMat);
    domeBase.position.set(ap.len * 0.26, 11, ap.wid * 2.5);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    dome.position.set(ap.len * 0.26, 26, ap.wid * 2.5);
    g.add(domeBase, dome);
  } else {
    const termBody = new THREE.Mesh(
      new THREE.BoxGeometry(240, 22, 56),
      new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.55 })
    );
    termBody.position.set(-ap.len * 0.08, 11, -ap.wid * 4.3); termBody.castShadow = true;
    const facade = new THREE.Mesh(
      new THREE.PlaneGeometry(234, 18),
      new THREE.MeshStandardMaterial({ map: createTerminalFacadeTexture(), roughness: 0.2, metalness: 0.55 })
    );
    facade.position.set(-ap.len * 0.08, 10, -ap.wid * 4.3 + 28.3);
    g.add(termBody, facade);
    for (let j = -1; j <= 1; j++) {
      const jb = new THREE.Mesh(new THREE.BoxGeometry(6, 5.2, 28), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
      jb.position.set(-ap.len * 0.08 + j * 70, 9.5, -ap.wid * 4.3 + 42);
      g.add(jb);
    }
    for (const hx of [ap.len * 0.16, ap.len * 0.25]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(68, 22, 54), hangarMat);
      body.position.set(hx, 11, -ap.wid * 4.3); body.castShadow = true;
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 68, 16, 1, false, 0, Math.PI), hangarMat);
      roof.rotation.z = Math.PI / 2; roof.position.set(hx, 22, -ap.wid * 4.3);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(58, 17), doorMat);
      door.position.set(hx, 8.6, -ap.wid * 4.3 + 27.2);
      g.add(body, roof, door);
    }
  }

  // Árboles alrededor de aeropuertos no desérticos
  if (!desert) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e });
    const leafMat = new THREE.MeshStandardMaterial({ color: mapDef.terrainType === 'alpine' ? 0x1e462a : 0x264e2e, roughness: 0.92 });
    const tGeo = new THREE.CylinderGeometry(0.6, 0.9, 6, 5);
    const lGeo = new THREE.ConeGeometry(4.8, 15, 6);
    for (let i = 0; i < 42; i++) {
      const tx = (hash2(i + ap.x, 2.1) - 0.5) * (ap.len + 600);
      const tz = i % 2 === 0 ? (ap.wid * 1.9 + hash2(i, 7.3) * 180) : (-ap.wid * 4.3 - 110 - hash2(i, 4.9) * 160);
      const tree = new THREE.Group();
      const s = 0.78 + hash2(i, 9.2) * 0.7;
      tree.scale.set(s, s, s);
      const tr = new THREE.Mesh(tGeo, trunkMat); tr.position.y = 3;
      const lf = new THREE.Mesh(lGeo, leafMat); lf.position.y = 11;
      tree.add(tr, lf);
      tree.position.set(tx, 0, tz);
      g.add(tree);
    }
  }

  decorateAirport(g, ap, mapDef, pad);
  return g;
}

function buildWorld(mapDef) {
  while (worldGroup.children.length > 0) {
    worldGroup.remove(worldGroup.children[0]);
  }
  radarDishes = [];
  beaconMeshes = [];
  airportAnims = [];

  // Los colores de datos (data.js) están en sRGB: hay que pasarlos a lineal
  const linCol = (hex) => {
    const c = new THREE.Color(hex);
    if (c.convertSRGBToLinear) c.convertSRGBToLinear();
    return c;
  };
  scene.background = linCol(mapDef.fogColor);
  // Niebla atmosférica: algo más densa que la base para dar profundidad real
  scene.fog = new THREE.FogExp2(linCol(mapDef.fogColor), mapDef.fogDensity * 1.6);

  const hemi = new THREE.HemisphereLight(0xd8ecff, 0x3f5e42, 0.58);
  sunLight = new THREE.DirectionalLight(mapDef.sunColor, 2.05);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = window.innerWidth > 1000 ? 4096 : 2048;
  sunLight.shadow.mapSize.height = window.innerWidth > 1000 ? 4096 : 2048;
  sunLight.shadow.camera.near = 60;
  sunLight.shadow.camera.far = 2200;
  sunLight.shadow.bias = -0.0004;
  const sd = 260;
  sunLight.shadow.camera.left = -sd;
  sunLight.shadow.camera.right = sd;
  sunLight.shadow.camera.top = sd;
  sunLight.shadow.camera.bottom = -sd;
  const fillLight = new THREE.DirectionalLight(0x7cc4fa, 0.30);
  fillLight.position.set(400, 120, 600);
  worldGroup.add(hemi, sunLight, sunLight.target, fillLight);

  skyDome = createSkyDome(mapDef);
  worldGroup.add(skyDome);

  // Terreno con material PBR mezclado por altura y pendiente
  const segs = 160;
  const geo = new THREE.PlaneGeometry(mapDef.size, mapDef.size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i), mapDef));
  }
  geo.computeVertexNormals();
  const terrainMat = createTerrainMaterial(mapDef);
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // Agua con mapa normal y reflejos del sol
  if (mapDef.waterLevel > -20) {
    waterNormalTex = TexLib.get('water_nor');
    if (waterNormalTex) {
      waterNormalTex.wrapS = waterNormalTex.wrapT = THREE.RepeatWrapping;
      waterNormalTex.repeat.set(mapDef.size / 320, mapDef.size / 320);
    }
    const wGeo = new THREE.PlaneGeometry(mapDef.size * 1.4, mapDef.size * 1.4, 16, 16);
    wGeo.rotateX(-Math.PI / 2);
    const waterCol = new THREE.Color(mapDef.waterColor);
    if (waterCol.convertSRGBToLinear) waterCol.convertSRGBToLinear();
    const wMat = new THREE.MeshStandardMaterial({
      color: waterCol,
      roughness: 0.16,
      metalness: 0.0,
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(1.15, 1.15)
    });
    wMat.userData.isWater = true;
    waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.y = mapDef.waterLevel;
    waterMesh.receiveShadow = true;
    worldGroup.add(waterMesh);
  } else {
    waterMesh = null;
    waterNormalTex = null;
  }

  for (const ap of mapDef.airports) {
    worldGroup.add(buildAirportMesh(ap, mapDef));
  }

  // Bosques instanciados (una malla para troncos y otra para copas: 2 draw calls)
  const treeTarget = mapDef.terrainType === 'desert' ? 0 : 5200;
  const snowLimit = { archipelago: 880, alpine: 1020, desert: 9999 }[mapDef.terrainType] || 900;
  if (treeTarget > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.8, 8, 5);
    trunkGeo.translate(0, 4, 0);
    const crownGeo = new THREE.ConeGeometry(4.4, 15, 7);
    crownGeo.translate(0, 14, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.96, metalness: 0.0 });
    const crownMat = new THREE.MeshStandardMaterial({
      color: mapDef.terrainType === 'alpine' ? 0x1d4a2b : 0x255c30,
      roughness: 0.94, metalness: 0.0
    });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTarget);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeTarget);
    crowns.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(treeTarget * 3), 3);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let n = 0;
    for (let i = 0; i < treeTarget * 7 && n < treeTarget; i++) {
      const x = (hash2(i * 1.73 + 11.3, 3.1) - 0.5) * mapDef.size * 0.8;
      const z = (hash2(i * 2.31 + 5.9, 7.7) - 0.5) * mapDef.size * 0.8;
      const h = getTerrainHeight(x, z, mapDef);
      if (h < mapDef.waterLevel + 9 || h > snowLimit) continue;
      // densidad por ruido: bosques en manchas, no árboles sueltos
      const dens = fbm(x * 2.2, z * 2.2) * 0.5 + 0.5;
      if (dens < 0.44) continue;
      let blocked = false;
      for (const ap of mapDef.airports) {
        const loc = worldToAirportLocal(x, z, ap);
        if (Math.abs(loc.lx) < ap.len * 0.5 + 160 && Math.abs(loc.lz) < ap.wid * 4.6 + 150) { blocked = true; break; }
      }
      if (blocked) continue;
      const sc = 0.95 + hash2(i, 5.5) * 1.25;
      dummy.position.set(x, h, z);
      dummy.scale.set(sc, sc * (0.82 + hash2(i, 9.2) * 0.55), sc);
      dummy.rotation.y = hash2(i, 2.4) * 6.283;
      dummy.updateMatrix();
      trunks.setMatrixAt(n, dummy.matrix);
      crowns.setMatrixAt(n, dummy.matrix);
      const tint = 0.78 + hash2(i, 6.7) * 0.42;
      col.setRGB(tint * 0.94, tint, tint * 0.9);
      crowns.setColorAt(n, col);
      n++;
    }
    trunks.count = n;
    crowns.count = n;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.frustumCulled = false;
    crowns.frustumCulled = false;
    worldGroup.add(trunks, crowns);
  }

  // Nubes como sprites suaves con sombreado horneado
  cloudGroup = new THREE.Group();
  const cloudTexs = [TexLib.get('cloud_0'), TexLib.get('cloud_1'), TexLib.get('cloud_2')].filter(Boolean);
  const baseAlt = mapDef.terrainType === 'alpine' ? 2500 : 1250;
  if (cloudTexs.length) {
    for (let i = 0; i < 34; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTexs[i % cloudTexs.length],
        transparent: true,
        opacity: 0.62 + hash2(i, 3.3) * 0.3,
        depthWrite: false,
        rotation: hash2(i, 5.5) * Math.PI * 2,
        fog: true
      });
      const sp = new THREE.Sprite(mat);
      const w = 3800 + hash2(i, 2.2) * 5200;
      sp.scale.set(w, w * (0.30 + hash2(i, 6.1) * 0.18), 1);
      sp.position.set(
        (hash2(i, 1.3) - 0.5) * mapDef.size * 0.95,
        baseAlt + hash2(i, 8.1) * 1300,
        (hash2(i, 4.7) - 0.5) * mapDef.size * 0.95
      );
      sp.userData.drift = 2.5 + hash2(i, 9.4) * 3.5;
      cloudGroup.add(sp);
    }
  }
  worldGroup.add(cloudGroup);

  destMarker = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(40, 120, 4200, 12, 1, true);
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false
  });
  const pillar = new THREE.Mesh(pillarGeo, pillarMat);
  pillar.position.y = 2100;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(280, 16, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.7 })
  );
  ring.rotation.x = Math.PI / 2; ring.position.y = 220;
  destMarker.add(pillar, ring);
  worldGroup.add(destMarker);
  upgradeDetail(worldGroup, false);
}

function updateEnvironmentVisuals(dt, mapDef, destAp) {
  animateAirport(state.simTime);
  for (const d of radarDishes) d.rotation.y += dt * 1.1;
  const blink = Math.floor(state.simTime * 2.2) % 2 === 0;
  for (const b of beaconMeshes) b.visible = blink;
  if (cloudGroup) {
    for (const c of cloudGroup.children) {
      c.position.x += dt * (c.userData.drift || 3);
      if (c.position.x > mapDef.size * 0.5) c.position.x = -mapDef.size * 0.5;
    }
  }
  if (waterNormalTex) {
    waterNormalTex.offset.x = (waterNormalTex.offset.x + dt * 0.012) % 1;
    waterNormalTex.offset.y = (waterNormalTex.offset.y + dt * 0.008) % 1;
  }
  // El cielo sigue a la cámara para mantener el horizonte
  if (skyDome && camera) {
    skyDome.position.copy(camera.position);
  }
  if (sunLight && sunOffset) {
    sunLight.position.set(state.x + sunOffset.x, state.y + sunOffset.y, state.z + sunOffset.z);
    sunLight.target.position.set(state.x, state.y, state.z);
  }
  if (destMarker && destAp) {
    destMarker.position.set(destAp.x, destAp.elev, destAp.z);
    destMarker.rotation.y += dt * 0.7;
  }
}
