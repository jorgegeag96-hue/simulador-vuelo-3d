'use strict';

// Biblioteca de texturas PBR (Poly Haven, CC0) + texturas procedurales de respaldo.
// Todas se cargan de forma asíncrona antes de construir el mundo.
const TexLib = {
  tex: {},
  ready: false,
  maxAniso: 8,
  manifest: {
    // Terreno
    grass:      { url: 'assets/textures/grass_ground_diff.jpg', tile: true },
    grass_nor:  { url: 'assets/textures/grass_ground_normal.jpg', tile: true },
    grass_rgh:  { url: 'assets/textures/grass_ground_rough.jpg', tile: true },
    agrass:     { url: 'assets/textures/aerial_grass_rock_diff.jpg', tile: true },
    agrass_nor: { url: 'assets/textures/aerial_grass_rock_normal.jpg', tile: true },
    forest:     { url: 'assets/textures/forest_ground_04_diff.jpg', tile: true },
    forest_nor: { url: 'assets/textures/forest_ground_04_normal.jpg', tile: true },
    sand:       { url: 'assets/textures/aerial_sand_diff.jpg', tile: true },
    sand_nor:   { url: 'assets/textures/aerial_sand_normal.jpg', tile: true },
    redground:  { url: 'assets/textures/cracked_red_ground_diff.jpg', tile: true },
    redground_nor: { url: 'assets/textures/cracked_red_ground_normal.jpg', tile: true },
    snow:       { url: 'assets/textures/snow_01_diff.jpg', tile: true },
    snow_nor:   { url: 'assets/textures/snow_01_normal.jpg', tile: true },
    rock:       { url: 'assets/textures/rock_face_diff.jpg', tile: true },
    rock_nor:   { url: 'assets/textures/rock_face_normal.jpg', tile: true },
    dry:        { url: 'assets/textures/dry_ground_01_diff.jpg', tile: true },
    wgrass:     { url: 'assets/textures/withered_grass_diff.jpg', tile: true },
    wgrass_nor: { url: 'assets/textures/withered_grass_normal.jpg', tile: true },
    leafy:      { url: 'assets/textures/leafy_grass_diff.jpg', tile: true },
    leafy_nor:  { url: 'assets/textures/leafy_grass_normal.jpg', tile: true },
    leafy_rgh:  { url: 'assets/textures/leafy_grass_rough.jpg', tile: true },
    sparse:     { url: 'assets/textures/sparse_grass_diff.jpg', tile: true },
    rock_rgh:   { url: 'assets/textures/rock_face_rough.jpg', tile: true },
    agrass_rgh: { url: 'assets/textures/agrass_rough.jpg', tile: true },
    sand_rgh:   { url: 'assets/textures/sand_rough.jpg', tile: true },
    snow_rgh:   { url: 'assets/textures/snow_rough.jpg', tile: true },
    dry_rgh:    { url: 'assets/textures/dry_rough.jpg', tile: true },
    redground_rgh: { url: 'assets/textures/redground_rough.jpg', tile: true },
    forest_rgh: { url: 'assets/textures/forest_rough.jpg', tile: true },
    meadow:     { url: 'assets/textures/meadow_diff.jpg', tile: true },
    meadow_nor: { url: 'assets/textures/leafy_grass_normal.jpg', tile: true },
    meadow_rgh: { url: 'assets/textures/leafy_grass_rough.jpg', tile: true },
    mossrock:   { url: 'assets/textures/mossrock_diff.jpg', tile: true },
    mossrock_rgh: { url: 'assets/textures/rock_face_rough.jpg', tile: true },
    runway:     { url: 'assets/textures/runway_diff.jpg', tile: true },
    macro:      { url: 'assets/textures/macro_noise.png', tile: true },
    // Aeropuerto
    asphalt:    { url: 'assets/textures/asphalt_01_diff.jpg', tile: true },
    asphalt_nor: { url: 'assets/textures/asphalt_01_normal.jpg', tile: true },
    asphalt_rgh: { url: 'assets/textures/asphalt_01_rough.jpg', tile: true },
    concrete:   { url: 'assets/textures/concrete_diff.jpg', tile: true },
    concrete_nor: { url: 'assets/textures/concrete_normal.jpg', tile: true },
    concrete_rgh: { url: 'assets/textures/concrete_rough.jpg', tile: true },
    gravel:     { url: 'assets/textures/gravel_diff.jpg', tile: true },
    gravel_nor: { url: 'assets/textures/gravel_normal.jpg', tile: true },
    // Agua / cielo / utilidades
    water_nor:  { url: 'assets/textures/water_normal.png', tile: true },
    cloud_0:    { url: 'assets/textures/cloud_0.png', tile: false },
    cloud_1:    { url: 'assets/textures/cloud_1.png', tile: false },
    cloud_2:    { url: 'assets/textures/cloud_2.png', tile: false },
    glow:       { url: 'assets/textures/glow.png', tile: false },
    detail:     { url: 'assets/textures/detail_noise.png', tile: true }
  },

  // Los mapas de color son sRGB; los de datos (normal/roughness/ruido) son lineales
  isColorMap(name) {
    return !/(_nor|_rgh)$/.test(name) && name !== 'detail' && name !== 'macro' && name !== 'water_nor';
  },

  _prep(t, def, name) {
    if (def.tile) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    } else {
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    }
    t.anisotropy = this.maxAniso;
    // Gestión de color: espacio sRGB correcto para los mapas de albedo
    if (THREE.sRGBEncoding && name && this.isColorMap(name)) {
      t.encoding = THREE.sRGBEncoding;
    } else if (THREE.LinearEncoding) {
      t.encoding = THREE.LinearEncoding;
    }
    t.needsUpdate = true;
    return t;
  },

  _fallbackCanvas(draw) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    draw(x, 256);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  },

  _fallback(name) {
    if (name === 'glow') {
      return this._fallbackCanvas((x, s) => {
        const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, s, s);
      });
    }
    if (name.indexOf('cloud') === 0) {
      return this._fallbackCanvas((x, s) => {
        x.clearRect(0, 0, s, s);
        for (let i = 0; i < 14; i++) {
          const cx = s * (0.25 + Math.random() * 0.5);
          const cy = s * (0.35 + Math.random() * 0.3);
          const r = s * (0.08 + Math.random() * 0.14);
          const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
          g.addColorStop(0, 'rgba(255,255,255,0.5)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g;
          x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
        }
      });
    }
    if (name === 'water_nor') {
      return this._fallbackCanvas((x, s) => {
        x.fillStyle = '#8080ff';
        x.fillRect(0, 0, s, s);
      });
    }
    const base = {
      grass: '#5d7a3a', agrass: '#6d7a52', forest: '#4a5a35', sand: '#c9b483',
      redground: '#9c4f2f', snow: '#eef2f6', rock: '#7a756e', dry: '#b09268',
      wgrass: '#9a8f57', asphalt: '#33383f', concrete: '#9aa0a6', gravel: '#8b8578'
    };
    let col = '#808080';
    for (const k in base) if (name.indexOf(k) === 0) col = base[k];
    return this._fallbackCanvas((x, s) => {
      x.fillStyle = col;
      x.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        const v = Math.floor(Math.random() * 70);
        x.fillStyle = `rgba(${v},${v},${v},0.25)`;
        x.fillRect(Math.random() * s, Math.random() * s, 2, 2);
      }
    });
  },

  loadAll(onProgress) {
    const loader = new THREE.TextureLoader();
    const names = Object.keys(this.manifest);
    let done = 0;
    const jobs = names.map(name => new Promise(resolve => {
      const def = this.manifest[name];
      loader.load(
        def.url,
        t => { this.tex[name] = this._prep(t, def, name); done++; onProgress && onProgress(done / names.length, name); resolve(); },
        undefined,
        () => {
          const fb = this._fallback(name);
          this.tex[name] = this._prep(fb, def, name);
          done++; onProgress && onProgress(done / names.length, name); resolve();
        }
      );
    }));
    return Promise.all(jobs).then(() => { this.ready = true; });
  },

  get(name) {
    return this.tex[name] || null;
  },

  // Textura repetida con el número de losetas indicado
  tiled(name, repX, repY) {
    const t = this.get(name);
    if (!t) return null;
    const c = t.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(repX, repY);
    c.needsUpdate = true;
    return c;
  },

  setMaxAnisotropy(v) {
    this.maxAniso = v;
    for (const k in this.tex) {
      const t = this.tex[k];
      if (t && t.isTexture) { t.anisotropy = v; t.needsUpdate = true; }
    }
  }
};

// Sprite de brillo aditivo (luces de navegación, faros, balizas)
function makeGlowSprite(colorHex, scale, opacity) {
  const tex = TexLib.get('glow');
  const mat = new THREE.SpriteMaterial({
    map: tex || undefined,
    color: colorHex,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: opacity === undefined ? 0.85 : opacity
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}
