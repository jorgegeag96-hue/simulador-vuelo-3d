'use strict';

let scene = null;
let camera = null;
let renderer = null;
let worldGroup = null;
let aircraftGroup = null;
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
  camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.5, 90000);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false;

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

function createRunwayTexture(ap) {
  const cw = 1024;
  const ch = 256;
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext('2d');

  ctx.fillStyle = ap.type === 'military' ? '#2c3036' : '#26292e';
  ctx.fillRect(0, 0, cw, ch);

  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(10, 12, cw - 20, 5);
  ctx.fillRect(10, ch - 17, cw - 20, 5);

  for (let i = 0; i < 6; i++) {
    const y = 32 + i * 32;
    ctx.fillRect(28, y, 42, 16);
    ctx.fillRect(cw - 70, y, 42, 16);
  }

  ctx.fillStyle = '#f8fafc';
  for (let x = 140; x < cw - 140; x += 56) {
    ctx.fillRect(x, ch / 2 - 4, 30, 8);
  }

  ctx.fillRect(150, 48, 56, 26);
  ctx.fillRect(150, ch - 74, 56, 26);
  ctx.fillRect(cw - 206, 48, 56, 26);
  ctx.fillRect(cw - 206, ch - 74, 56, 26);

  const num1 = String(Math.round(ap.hdg / 10) || 36).padStart(2, '0');
  const num2 = String(Math.round(normHeading(ap.hdg + 180) / 10) || 36).padStart(2, '0');
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.translate(110, ch / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(num1, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(cw - 110, ch / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(num2, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  return tex;
}

function createSkyDome(mapDef) {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#' + mapDef.skyTop.toString(16).padStart(6, '0'));
  grad.addColorStop(0.48, '#' + mapDef.skyMid.toString(16).padStart(6, '0'));
  grad.addColorStop(0.75, '#' + mapDef.skyBottom.toString(16).padStart(6, '0'));
  grad.addColorStop(1.0, '#' + mapDef.fogColor.toString(16).padStart(6, '0'));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(cv);
  const geo = new THREE.SphereGeometry(52000, 24, 16);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
  return new THREE.Mesh(geo, mat);
}

function buildAirportMesh(ap) {
  const g = new THREE.Group();
  const yaw = headingToYaw(ap.hdg);
  g.position.set(ap.x, ap.elev, ap.z);
  g.rotation.y = yaw;

  const padGeo = new THREE.PlaneGeometry(ap.len + 500, ap.wid * 6.5);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshLambertMaterial({ color: 0x3b4d38 });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.08;
  g.add(pad);

  const rwGeo = new THREE.PlaneGeometry(ap.len, ap.wid);
  rwGeo.rotateX(-Math.PI / 2);
  const rwMat = new THREE.MeshLambertMaterial({ map: createRunwayTexture(ap) });
  const rw = new THREE.Mesh(rwGeo, rwMat);
  rw.position.y = 0.3;
  g.add(rw);

  const twGeo = new THREE.PlaneGeometry(ap.len * 0.85, ap.wid * 0.45);
  twGeo.rotateX(-Math.PI / 2);
  const twMat = new THREE.MeshLambertMaterial({ color: 0x333942 });
  const tw = new THREE.Mesh(twGeo, twMat);
  tw.position.set(0, 0.25, ap.wid * 1.45);
  g.add(tw);

  const apGeo = new THREE.PlaneGeometry(420, 140);
  apGeo.rotateX(-Math.PI / 2);
  const apron = new THREE.Mesh(apGeo, twMat);
  apron.position.set(-ap.len * 0.12, 0.24, ap.wid * 2.4);
  g.add(apron);

  const whiteBulb = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const redBulb = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const greenBulb = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const lightGeo = new THREE.SphereGeometry(2.2, 6, 6);

  for (let x = -ap.len * 0.48; x <= ap.len * 0.48; x += 220) {
    const l1 = new THREE.Mesh(lightGeo, whiteBulb);
    l1.position.set(x, 1.4, ap.wid * 0.52);
    const l2 = new THREE.Mesh(lightGeo, whiteBulb);
    l2.position.set(x, 1.4, -ap.wid * 0.52);
    g.add(l1, l2);
  }
  for (let i = 1; i <= 5; i++) {
    const a1 = new THREE.Mesh(lightGeo, i === 1 ? greenBulb : redBulb);
    a1.position.set(-ap.len * 0.5 - i * 80, 1.5, 0);
    g.add(a1);
  }

  const towerMat = new THREE.MeshLambertMaterial({ color: ap.type === 'military' ? 0x64748b : 0xe2e8f0 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const tShaft = new THREE.Mesh(new THREE.BoxGeometry(16, 48, 16), towerMat);
  tShaft.position.set(ap.len * 0.08, 24, ap.wid * 3.1);
  const tCab = new THREE.Mesh(new THREE.CylinderGeometry(14, 11, 10, 8), glassMat);
  tCab.position.set(ap.len * 0.08, 52, ap.wid * 3.1);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.8, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  beacon.position.set(ap.len * 0.08, 60, ap.wid * 3.1);
  beaconMeshes.push(beacon);
  g.add(tShaft, tCab, beacon);

  if (ap.type === 'military') {
    const bunkerMat = new THREE.MeshLambertMaterial({ color: 0x57534e });
    for (let i = 0; i < 4; i++) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(62, 16, 38), bunkerMat);
      h.position.set(-ap.len * 0.28 + i * 110, 8, ap.wid * 2.8);
      g.add(h);
    }
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(12, 15, 22, 10), bunkerMat);
    domeBase.position.set(ap.len * 0.25, 11, -ap.wid * 2.4);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 12, 10), new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }));
    dome.position.set(ap.len * 0.25, 26, -ap.wid * 2.4);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 3), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    dish.position.set(ap.len * 0.25 + 45, 28, -ap.wid * 2.4);
    radarDishes.push(dish);
    g.add(domeBase, dome, dish);
  } else {
    const termMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
    const term = new THREE.Mesh(new THREE.BoxGeometry(190, 22, 54), termMat);
    term.position.set(-ap.len * 0.12, 11, ap.wid * 3.1);
    const hangarMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(74, 24, 52), hangarMat);
    h1.position.set(-ap.len * 0.34, 12, ap.wid * 2.9);
    const h2 = new THREE.Mesh(new THREE.BoxGeometry(74, 24, 52), hangarMat);
    h2.position.set(ap.len * 0.22, 12, ap.wid * 2.9);
    g.add(term, h1, h2);
  }

  return g;
}

function buildWorld(mapDef) {
  while (worldGroup.children.length > 0) {
    worldGroup.remove(worldGroup.children[0]);
  }
  radarDishes = [];
  beaconMeshes = [];

  scene.background = new THREE.Color(mapDef.fogColor);
  scene.fog = new THREE.FogExp2(mapDef.fogColor, mapDef.fogDensity);

  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.85);
  const sun = new THREE.DirectionalLight(mapDef.sunColor, 1.05);
  sun.position.set(16000, 22000, -14000);
  worldGroup.add(hemi, sun);

  worldGroup.add(createSkyDome(mapDef));

  const segs = 96;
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
      else if (h < 14) c.setHex(0xd6c391);
      else if (h < 170) c.setHex(0x2f6f3e);
      else if (h < 310) c.setHex(0x4d5c4c);
      else c.setHex(0x64748b);
    } else if (mapDef.terrainType === 'alpine') {
      if (h < mapDef.waterLevel + 5) c.setHex(0x164e63);
      else if (h < 680) c.setHex(0x2d5a3c);
      else if (h < 1060) c.setHex(0x475569);
      else if (h < 1260) c.setHex(0x94a3b8);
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
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  worldGroup.add(terrainMesh);

  if (mapDef.waterLevel > -20) {
    const wGeo = new THREE.PlaneGeometry(mapDef.size * 1.4, mapDef.size * 1.4);
    wGeo.rotateX(-Math.PI / 2);
    const wMat = new THREE.MeshPhongMaterial({
      color: mapDef.waterColor,
      shininess: 65,
      transparent: true,
      opacity: 0.88
    });
    waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.y = mapDef.waterLevel;
    worldGroup.add(waterMesh);
  } else {
    waterMesh = null;
  }

  for (const ap of mapDef.airports) {
    worldGroup.add(buildAirportMesh(ap));
  }

  cloudGroup = new THREE.Group();
  const clMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.58 });
  const clGeo = new THREE.DodecahedronGeometry(1, 0);
  const baseAlt = mapDef.terrainType === 'alpine' ? 2400 : 1800;
  for (let i = 0; i < 65; i++) {
    const cluster = new THREE.Group();
    const cx = (hash2(i, 1.3) - 0.5) * mapDef.size * 0.88;
    const cz = (hash2(i, 4.7) - 0.5) * mapDef.size * 0.88;
    const cy = baseAlt + hash2(i, 8.1) * 1600;
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(clGeo, clMat);
      const sx = 240 + hash2(i + j, 2.2) * 340;
      const sy = 60 + hash2(i + j, 5.5) * 80;
      puff.scale.set(sx, sy, sx * 0.8);
      puff.position.set((j - 1) * 210, (j % 2) * 35, (j - 1) * 90);
      cluster.add(puff);
    }
    cluster.position.set(cx, cy, cz);
    cloudGroup.add(cluster);
  }
  worldGroup.add(cloudGroup);

  destMarker = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(40, 120, 4200, 12, 1, true);
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const pillar = new THREE.Mesh(pillarGeo, pillarMat);
  pillar.position.y = 2100;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(280, 16, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 220;
  destMarker.add(pillar, ring);
  worldGroup.add(destMarker);
}

function updateEnvironmentVisuals(dt, mapDef, destAp) {
  for (const d of radarDishes) d.rotation.y += dt * 1.4;
  const blink = Math.floor(state.simTime * 2.2) % 2 === 0;
  for (const b of beaconMeshes) b.visible = blink;
  if (cloudGroup) {
    for (const c of cloudGroup.children) {
      c.position.x += dt * 4.2;
      if (c.position.x > mapDef.size * 0.48) c.position.x = -mapDef.size * 0.48;
    }
  }
  if (destMarker && destAp) {
    destMarker.position.set(destAp.x, destAp.elev, destAp.z);
    destMarker.rotation.y += dt * 0.7;
  }
}
