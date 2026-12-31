// Detalles visuales y animaciones del aeropuerto
let airportAnims = [];

function decorateAirport(g, ap, mapDef, pad) {
  const desert = mapDef.terrainType === 'desert';
  const W = ap.wid, L = ap.len, mil = ap.type === 'military';
  const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6 }, extra));
  const basic = (color) => new THREE.MeshBasicMaterial({ color });
  const add = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (parent, sx, sy, sz, mat, x, y, z) => add(parent, new THREE.BoxGeometry(sx, sy, sz), mat, x, y, z);

  // Césped/arena con textura PBR real + franjas de siega suaves
  const baseName = desert ? 'sand' : (mapDef.terrainType === 'alpine' ? 'forest' : 'meadow');
  const baseTex = TexLib.get(baseName);
  const norTex = TexLib.get(baseName + '_nor');
  if (baseTex && baseTex.image && baseTex.image.width) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const tiles = 4;
    for (let i = 0; i < tiles; i++) {
      ctx.drawImage(baseTex.image, i * (512 / tiles), 0, 512 / tiles, 512);
    }
    // Franjas de siega (alternando luminosidad, como en aeródromos reales)
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(0,20,0,0.14)';
      ctx.fillRect(i * 32, 0, 32, 512);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.anisotropy = 8;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    pad.material.map = tex;
    if (norTex) pad.material.normalMap = TexLib.tiled(baseName + '_nor', 26, 26);
    pad.material.roughness = 0.95;
    pad.material.metalness = 0;
    pad.material.needsUpdate = true;
  } else {
    pad.material.map = baseTex;
  }
  pad.material.color.set(0xffffff);

  // Luces azules de rodaje (una sola malla para no perder rendimiento)
  const n = Math.floor(L * 0.82 / 40);
  const blue = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 6, 4), basic(0x3b82ff), n * 2);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n * 2; i++) {
    m4.setPosition(-L * 0.41 + Math.floor(i / 2) * 40, 0.8, -W * 1.8 + (i % 2 ? 14 : -14));
    blue.setMatrixAt(i, m4);
  }
  g.add(blue);

  // Puntos de espera amarillos antes de entrar a pista
  const yellow = basic(0xfacc15);
  for (const f of [-0.36, -0.1, 0.16, 0.36]) {
    for (const dz of [0, 2.4]) box(g, 24, 0.05, 0.8, yellow, L * f, 0.3, -W * 0.85 - dz);
  }

  // Destellos de aproximación que corren hacia la pista
  const flashes = [];
  for (let i = 1; i <= 10; i++) {
    flashes.push(add(g, new THREE.SphereGeometry(2.4, 6, 6), basic(0xffffff), -L * 0.5 - i * 60, 2.2, 0));
  }
  airportAnims.push((t) => {
    const k = 9 - (Math.floor(t * 18) % 14);
    flashes.forEach((f, i) => { f.visible = i === k; });
  });

  // Aviones estacionados
  const white = std(0xf1f5f9, { metalness: 0.35, roughness: 0.35 });
  const dark = std(0x1f2937);
  const tails = [0x1d4ed8, 0xdc2626, 0x0f766e];
  const parked = (x, z, color, s) => {
    const p = new THREE.Group();
    const paint = std(color);
    add(p, new THREE.CylinderGeometry(2, 2, 24, 16), white, 0, 4.2, 0).rotation.z = Math.PI / 2;
    add(p, new THREE.SphereGeometry(2, 14, 10), white, 12, 4.2, 0).scale.x = 2;
    const cone = add(p, new THREE.CylinderGeometry(2, 0.4, 7, 14), white, -15.5, 4.6, 0);
    cone.rotation.z = -Math.PI / 2;
    box(p, 1.6, 0.6, 3.2, dark, 14, 5.1, 0);
    for (const side of [-1, 1]) {
      box(p, 4, 0.35, 15, white, -1.5, 3.4, side * 8).rotation.y = side * 0.4;
      box(p, 2.4, 0.25, 6, white, -16, 4.8, side * 3.5).rotation.y = side * 0.4;
      add(p, new THREE.CylinderGeometry(1, 0.85, 3.8, 12), paint, 1.5, 2.2, side * 6).rotation.z = Math.PI / 2;
      add(p, new THREE.CylinderGeometry(0.7, 0.7, 0.6, 10), dark, -1, 0.9, side * 2.6).rotation.x = Math.PI / 2;
    }
    box(p, 4.5, 7, 0.35, paint, -16.5, 8.5, 0).rotation.z = 0.4;
    add(p, new THREE.CylinderGeometry(0.6, 0.6, 0.6, 10), dark, 10, 0.8, 0).rotation.x = Math.PI / 2;
    p.scale.setScalar(s);
    p.position.set(x, 0.2, z);
    p.rotation.y = Math.PI / 2;
    g.add(p);
  };
  const tx = -L * 0.08, tz = -W * 4.3;
  if (mil) {
    for (let i = 0; i < 4; i++) parked(-L * 0.22 + i * 95, -W * 3.2, 0x475569, 0.55);
  } else {
    [-70, 0, 70].forEach((dx, i) => parked(tx + dx, tz + 76, tails[i], 1));
  }

  // Camión de servicio recorriendo la calle de rodaje
  const truck = new THREE.Group();
  box(truck, 4, 3, 3, std(0xfacc15), 3, 2.2, 0);
  add(truck, new THREE.CylinderGeometry(1.6, 1.6, 7, 12), white, -2.5, 2.4, 0).rotation.z = Math.PI / 2;
  for (const x of [-4.5, -0.5, 3.5]) {
    add(truck, new THREE.CylinderGeometry(0.8, 0.8, 3.4, 10), dark, x, 0.8, 0).rotation.x = Math.PI / 2;
  }
  const lamp = add(truck, new THREE.SphereGeometry(0.5, 8, 6), basic(0xff8800), 3, 4.1, 0);
  g.add(truck);
  airportAnims.push((t) => {
    const a = t * 0.06;
    truck.position.set(Math.sin(a) * L * 0.36, 0.2, -W * 1.8 + 7);
    truck.rotation.y = Math.cos(a) >= 0 ? 0 : Math.PI;
    lamp.visible = Math.floor(t * 4) % 2 === 0;
  });

  // Manga de viento
  const sock = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const seg = add(sock, new THREE.CylinderGeometry(1.5 - i * 0.2, 1.7 - i * 0.2, 2.4, 12, 1, true),
      std(i % 2 ? 0xffffff : 0xf97316, { side: THREE.DoubleSide }), 1.2 + i * 2.4, 0, 0);
    seg.rotation.z = -Math.PI / 2;
  }
  sock.position.set(-L * 0.3, 12, W * 1.3);
  g.add(sock);
  box(g, 0.6, 12, 0.6, white, -L * 0.3, 6, W * 1.3);
  airportAnims.push((t) => {
    sock.rotation.y = Math.sin(t * 0.7) * 0.18;
    sock.rotation.z = -0.12 + Math.sin(t * 3.1) * 0.05;
  });

  // Torres de iluminación
  for (const dx of [-150, 150]) {
    box(g, 1.2, 30, 1.2, std(0x94a3b8), tx + dx, 15, tz + 40);
    box(g, 9, 2.4, 1.4, basic(0xfff7d6), tx + dx, 30, tz + 40);
  }

  // Techo de la terminal, aparcamiento y coches
  if (!mil) {
    box(g, 248, 2, 62, std(0x64748b, { metalness: 0.4 }), tx, 23, tz);
    for (let i = -4; i <= 4; i++) box(g, 10, 3, 8, std(0xcbd5e1), tx + i * 26, 25, tz - 8);
    box(g, 230, 0.2, 60, std(0x374151), tx, 0.3, tz - 68);
    const colors = [0xef4444, 0x2563eb, 0xe5e7eb, 0x111827, 0x9ca3af];
    for (let i = 0; i < 48; i++) {
      if (hash2(i, ap.x) < 0.22) continue;
      const x = tx - 104 + (i % 24) * 9, z = tz - 82 + Math.floor(i / 24) * 28;
      const paint = std(colors[i % 5], { metalness: 0.5, roughness: 0.3 });
      box(g, 4, 1.4, 8, paint, x, 1.4, z);
      box(g, 3.6, 1.2, 4, dark, x, 2.6, z);
    }
  }
}

function animateAirport(t) {
  for (const fn of airportAnims) fn(t);
}
