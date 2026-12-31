'use strict';

let scene = null;
let camera = null;
let renderer = null;
let worldGroup = null;
let aircraftGroup = null;
let sunLight = null;
let sunOffset = null;
let waterBumpTex = null;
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

function getTerrainHeight(x, z, mapDef) {
  let h = getRawTerrainHeight(x, z, mapDef);
  for (const ap of mapDef.airports) {
    const yaw = headingToYaw(ap.hdg);
    const cos = Math.cos(-yaw);
    const sin = Math.sin(-yaw);
    const dx = x - ap.x;
    const dz = z - ap.z;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const halfL = ap.len * 0.5 + 320;
    const halfW = Math.max(260, ap.wid * 4.5);
    const nx = Math.max(0, Math.abs(lx) - halfL);
    const nz = Math.max(0, Math.abs(lz) - halfW);
    const distOutside = Math.hypot(nx, nz);
    const blendDist = 1150;
    if (distOutside <= 0) {
      return ap.elev;
    } else if (distOutside < blendDist) {
      const t = distOutside / blendDist;
      const smooth = t * t * (3 - 2 * t);
      h = lerp(ap.elev, h, smooth);
    }
  }
  return h;
}

function findAirportSurface(x, z, mapDef) {
  for (const ap of mapDef.airports) {
    const yaw = headingToYaw(ap.hdg);
    const cos = Math.cos(-yaw);
    const sin = Math.sin(-yaw);
    const dx = x - ap.x;
    const dz = z - ap.z;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const onRunway = Math.abs(lx) <= ap.len * 0.5 + 25 && Math.abs(lz) <= ap.wid * 0.55;
    const onApron = Math.abs(lx) <= ap.len * 0.5 + 200 && Math.abs(lz) <= ap.wid * 3.0;
    if (onRunway || onApron) {
      return { airport: ap, onRunway, onApron, lx, lz };
    }
  }
  return null;
}

function initThree() {
  const canvas = document.getElementById('three-canvas');
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.35, 92000);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  // Restore v1 high-quality soft shadows + ACES Filmic tone mapping
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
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

function createRunwayTextures(ap) {
  const w = 2048, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas');
  b.width = w; b.height = h;
  const bCtx = b.getContext('2d');

  ctx.fillStyle = ap.type === 'military' ? '#282d35' : '#232830';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Asphalt longitudinal wear bands
  for (let y = 0; y < h; y += 6) {
    const s = 34 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgba(${s},${s + 2},${s + 5},0.34)`;
    ctx.fillRect(0, y, w, 6);
  }
  // Fine surface grain & bump map
  for (let i = 0; i < 24000; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    const shade = 28 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
    ctx.fillRect(gx, gy, 2, 2);
    const bv = 92 + Math.floor(Math.random() * 72);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(gx, gy, 2, 2);
  }
  // Realistic rubber tire skid marks at both touchdown zones
  for (const side of [0, 1]) {
    const tx = side === 0 ? w * 0.145 : w * 0.855;
    for (let track = -2; track <= 2; track++) {
      const ty = h / 2 + track * 34;
      const gr = ctx.createLinearGradient(tx - 190, 0, tx + 210, 0);
      gr.addColorStop(0, 'rgba(8,8,10,0)');
      gr.addColorStop(0.35, 'rgba(8,8,10,0.48)');
      gr.addColorStop(0.7, 'rgba(8,8,10,0.38)');
      gr.addColorStop(1, 'rgba(8,8,10,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(tx - 190, ty - 14, 400, 28);
    }
  }
  // Crisp white edge lines
  ctx.fillStyle = 'rgba(235,240,245,0.92)';
  ctx.fillRect(0, 18, w, 10);
  ctx.fillRect(0, h - 28, w, 10);

  // 12 piano keys on each threshold
  const keysCount = 12;
  const keyH = 22, gap = 12;
  const startY = (h - (keysCount * keyH + (keysCount - 1) * gap)) / 2;
  for (let i = 0; i < keysCount; i++) {
    const ky = startY + i * (keyH + gap);
    ctx.fillRect(22, ky, 98, keyH);
    ctx.fillRect(w - 120, ky, 98, keyH);
  }
  // Aiming point blocks
  ctx.fillRect(326, 82, 128, 52);
  ctx.fillRect(326, h - 134, 128, 52);
  ctx.fillRect(w - 454, 82, 128, 52);
  ctx.fillRect(w - 454, h - 134, 128, 52);
  // Touchdown zone bars
  for (const bx of [490, 560, 640, w - 532, w - 602, w - 682]) {
    ctx.fillRect(bx, 118, 42, 15);
    ctx.fillRect(bx, 142, 42, 15);
    ctx.fillRect(bx, h - 133, 42, 15);
    ctx.fillRect(bx, h - 157, 42, 15);
  }
  // Centerline dashes
  for (let cx = 290; cx < w - 290; cx += 90) {
    ctx.fillRect(cx, h / 2 - 5, 50, 10);
  }
  // Runway designator numbers
  const num1 = String(Math.round(ap.hdg / 10) || 36).padStart(2, '0');
  const num2 = String(Math.round(normHeading(ap.hdg + 180) / 10) || 36).padStart(2, '0');
  ctx.font = 'bold 124px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save(); ctx.translate(212, h / 2); ctx.rotate(Math.PI / 2); ctx.fillText(num1, 0, 0); ctx.restore();
  ctx.save(); ctx.translate(w - 212, h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(num2, 0, 0); ctx.restore();

  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  return { map, bumpMap };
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
  return new THREE.CanvasTexture(c);
}

function createSkyDome(mapDef) {
  const g = new THREE.Group();
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const ctx = cv.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#' + mapDef.skyTop.toString(16).padStart(6, '0'));
  grad.addColorStop(0.32, '#' + mapDef.skyMid.toString(16).padStart(6, '0'));
  grad.addColorStop(0.49, '#' + mapDef.skyBottom.toString(16).padStart(6, '0'));
  grad.addColorStop(0.60, '#' + mapDef.fogColor.toString(16).padStart(6, '0'));
  grad.addColorStop(1.0, '#12314e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(cv);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(56000, 32, 24),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
  g.add(sky);

  // Restore glowing sun disk from v1
  const sunDisk = new THREE.Mesh(
    new THREE.SphereGeometry(950, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff8dc, fog: false })
  );
  sunDisk.position.set(-22000, 26000, 18000);
  g.add(sunDisk);
  return g;
}

function buildAirportMesh(ap, mapDef) {
  const g = new THREE.Group();
  const yaw = headingToYaw(ap.hdg);
  g.position.set(ap.x, ap.elev, ap.z);
  g.rotation.y = yaw;

  // Textured apron/grass base pad
  const padGeo = new THREE.PlaneGeometry(ap.len + 560, ap.wid * 7.2);
  padGeo.rotateX(-Math.PI / 2);
  const padCol = mapDef.terrainType === 'desert' ? 0xb89c78 : 0x3f603a;
  const pad = new THREE.Mesh(padGeo, new THREE.MeshStandardMaterial({ color: padCol, roughness: 0.94 }));
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  g.add(pad);

  // High-res PBR runway texture + bumpMap + tire marks
  const rwyTex = createRunwayTextures(ap);
  const rwGeo = new THREE.PlaneGeometry(ap.len, ap.wid);
  rwGeo.rotateX(-Math.PI / 2);
  const rwMat = new THREE.MeshStandardMaterial({
    map: rwyTex.map,
    bumpMap: rwyTex.bumpMap,
    bumpScale: 0.14,
    roughness: 0.8,
    metalness: 0.05
  });
  const rw = new THREE.Mesh(rwGeo, rwMat);
  rw.position.y = 0.28;
  rw.receiveShadow = true;
  g.add(rw);

  // Taxiway + connectors + yellow centerline
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x3b424b, roughness: 0.88 });
  const tw = new THREE.Mesh(new THREE.PlaneGeometry(ap.len * 0.82, 26), apronMat);
  tw.rotation.x = -Math.PI / 2;
  tw.position.set(0, 0.22, -ap.wid * 1.8);
  tw.receiveShadow = true;
  g.add(tw);

  const yLine = new THREE.Mesh(new THREE.PlaneGeometry(ap.len * 0.8, 0.8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  yLine.rotation.x = -Math.PI / 2;
  yLine.position.set(0, 0.26, -ap.wid * 1.8);
  g.add(yLine);

  const ramp = new THREE.Mesh(new THREE.PlaneGeometry(520, 145), apronMat);
  ramp.rotation.x = -Math.PI / 2;
  ramp.position.set(-ap.len * 0.05, 0.22, -ap.wid * 3.1);
  ramp.receiveShadow = true;
  g.add(ramp);

  for (const frac of [-0.36, -0.1, 0.16, 0.36]) {
    const conn = new THREE.Mesh(new THREE.PlaneGeometry(24, ap.wid * 1.3), apronMat);
    conn.rotation.x = -Math.PI / 2;
    conn.position.set(ap.len * frac, 0.22, -ap.wid * 1.15);
    conn.receiveShadow = true;
    g.add(conn);
  }

  // Runway edge, threshold, approach & PAPI lights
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
  for (let i = 1; i <= 10; i++) {
    const al = new THREE.Mesh(new THREE.SphereGeometry(1.6, 6, 6), i === 1 ? greenBulb : redBulb);
    al.position.set(-ap.len * 0.5 - i * 60, 1.2, 0);
    g.add(al);
  }
  for (let i = 0; i < 4; i++) {
    const pb = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 8), i < 2 ? whiteBulb : redBulb);
    pb.position.set(-ap.len * 0.36, 1.3, -ap.wid * 0.72 - i * 7.5);
    g.add(pb);
  }

  // Control tower (v1 style cylindrical cab + rotating radar dish)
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
  tGroup.add(shaft, cab, roof, dish, beacon);
  g.add(tGroup);

  // Terminal / Hangars with corrugated doors & lit window facade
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

  // Surrounding trees around non-desert airports (v1 pine trees!)
  if (mapDef.terrainType !== 'desert') {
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

  scene.background = new THREE.Color(mapDef.fogColor);
  scene.fog = new THREE.FogExp2(mapDef.fogColor, mapDef.fogDensity);

  // Restore v1 3-point atmospheric lighting with soft shadow map
  const hemi = new THREE.HemisphereLight(0xd8ecff, 0x3f5e42, 0.85);
  sunLight = new THREE.DirectionalLight(mapDef.sunColor, 1.48);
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
  const fillLight = new THREE.DirectionalLight(0x7cc4fa, 0.3);
  fillLight.position.set(400, 120, 600);
  worldGroup.add(hemi, sunLight, sunLight.target, fillLight);

  worldGroup.add(createSkyDome(mapDef));

  // Detailed PBR terrain with grain texture blended with vertex colors
  const segs = 128;
  const geo = new THREE.PlaneGeometry(mapDef.size, mapDef.size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = getTerrainHeight(x, z, mapDef);
    pos.setY(i, h);

    if (mapDef.terrainType === 'archipelago') {
      if (h < 1) c.setHex(0x0c4a6e);
      else if (h < 16) c.setHex(0xc2b280);
      else if (h < 170) c.setHex(0x3f6e3c);
      else if (h < 310) c.setHex(0x2d5432);
      else if (h < 450) c.setHex(0x636b67);
      else c.setHex(0xeef3f7);
    } else if (mapDef.terrainType === 'alpine') {
      if (h < mapDef.waterLevel + 5) c.setHex(0x164e63);
      else if (h < 680) c.setHex(0x2d5a3c);
      else if (h < 1040) c.setHex(0x52606d);
      else if (h < 1220) c.setHex(0x94a3b8);
      else c.setHex(0xf1f5f9);
    } else {
      if (h < 155) c.setHex(0xd6c7a9);
      else if (h < 250) c.setHex(0xc2936b);
      else if (h < 360) c.setHex(0xa85532);
      else c.setHex(0x7c3e26);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: createTerrainDetailTexture(),
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // Restore v1 shimmering reflective water with animated bump map
  if (mapDef.waterLevel > -20) {
    waterBumpTex = createWaterBumpTexture();
    const wGeo = new THREE.PlaneGeometry(mapDef.size * 1.4, mapDef.size * 1.4, 16, 16);
    wGeo.rotateX(-Math.PI / 2);
    const wMat = new THREE.MeshStandardMaterial({
      color: mapDef.waterColor,
      roughness: 0.16,
      metalness: 0.52,
      bumpMap: waterBumpTex,
      bumpScale: 0.45
    });
    waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.y = mapDef.waterLevel;
    waterMesh.receiveShadow = true;
    worldGroup.add(waterMesh);
  } else {
    waterMesh = null;
    waterBumpTex = null;
  }

  for (const ap of mapDef.airports) {
    worldGroup.add(buildAirportMesh(ap, mapDef));
  }

  // Fluffy multi-puff clouds (v1 style)
  cloudGroup = new THREE.Group();
  const clMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  const baseAlt = mapDef.terrainType === 'alpine' ? 2300 : 1450;
  for (let i = 0; i < 65; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const r = 130 + hash2(i + p, 2.2) * 190;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), clMat);
      puff.position.set((p - 1.2) * 150, (hash2(i, p) - 0.5) * 45, (hash2(p, i) - 0.5) * 90);
      puff.scale.set(1.55, 0.42, 1.05);
      cg.add(puff);
    }
    cg.position.set(
      (hash2(i, 1.3) - 0.5) * mapDef.size * 0.88,
      baseAlt + hash2(i, 8.1) * 1500,
      (hash2(i, 4.7) - 0.5) * mapDef.size * 0.88
    );
    cloudGroup.add(cg);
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
      c.position.x += dt * 3.8;
      if (c.position.x > mapDef.size * 0.48) c.position.x = -mapDef.size * 0.48;
    }
  }
  if (waterBumpTex) {
    waterBumpTex.offset.x = (waterBumpTex.offset.x + dt * 0.018) % 1;
    waterBumpTex.offset.y = (waterBumpTex.offset.y + dt * 0.012) % 1;
  }
  // Keep crisp directional shadow frustum centered on the player aircraft
  if (sunLight && sunOffset) {
    sunLight.position.set(state.x + sunOffset.x, state.y + sunOffset.y, state.z + sunOffset.z);
    sunLight.target.position.set(state.x, state.y, state.z);
  }
  if (destMarker && destAp) {
    destMarker.position.set(destAp.x, destAp.elev, destAp.z);
    destMarker.rotation.y += dt * 0.7;
  }
}
