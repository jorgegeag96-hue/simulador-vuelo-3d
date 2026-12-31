// Texturas generadas por código y geometría de mayor definición
const detailCache = {};
const roundCache = {};

function detailCanvas(kind) {
  if (detailCache[kind]) return detailCache[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f4f4';
  x.fillRect(0, 0, 512, 512);
  const speck = (n, size, dark, light) => {
    for (let i = 0; i < n; i++) {
      x.fillStyle = i % 2 ? `rgba(0,0,0,${dark})` : `rgba(255,255,255,${light})`;
      x.fillRect(Math.random() * 512, Math.random() * 512, size, size);
    }
  };
  if (kind === 'panel') { // chapa de avión: juntas y remaches
    speck(2500, 2, 0.05, 0.2);
    x.fillStyle = 'rgba(40,50,60,0.28)';
    for (let i = 0; i < 512; i += 128) {
      x.fillRect(i, 0, 2, 512);
      x.fillRect(0, i, 512, 2);
      for (let j = 6; j < 512; j += 16) {
        x.fillRect(i + 6, j, 2, 2);
        x.fillRect(j, i + 6, 2, 2);
      }
    }
  } else if (kind === 'concrete') { // losas de hormigón y paneles de fachada
    speck(14000, 3, 0.13, 0.25);
    x.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 512; i += 170) {
      x.fillRect(i, 0, 3, 512);
      x.fillRect(0, i, 512, 3);
    }
  } else if (kind === 'asphalt') {
    speck(30000, 3, 0.35, 0.3);
  } else { // follaje, corteza y terreno
    speck(9000, 6, 0.3, 0.2);
  }
  detailCache[kind] = c;
  return c;
}

function detailTexture(kind, repeat) {
  const key = kind + repeat;
  if (!detailCache[key]) {
    const t = new THREE.CanvasTexture(detailCanvas(kind));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.encoding = renderer.outputEncoding;
    detailCache[key] = t;
  }
  return detailCache[key];
}

// Caja con esquinas redondeadas, para que los fuselajes no parezcan bloques
function roundedBox(w, h, d) {
  const key = [w, h, d].join();
  if (roundCache[key]) return roundCache[key];
  const geo = new THREE.BoxGeometry(w, h, d, 10, 10, 10);
  const r = Math.min(w, h, d) * 0.42;
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const half = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const min = half.clone().negate();
  const v = new THREE.Vector3(), inner = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    inner.copy(v).clamp(min, half);
    v.sub(inner).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(r).add(inner);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  roundCache[key] = geo;
  return geo;
}

function smoothGeometry(geo) {
  const p = geo.parameters;
  if (!p) return geo;
  if (geo.type === 'SphereGeometry' && p.widthSegments >= 8) {
    return new THREE.SphereGeometry(p.radius, 32, 24, p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  }
  if (p.radialSegments < 8 || p.radialSegments >= 32) return geo;
  if (geo.type === 'CylinderGeometry') {
    return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 32, 1, p.openEnded, p.thetaStart, p.thetaLength);
  }
  if (geo.type === 'ConeGeometry') {
    return new THREE.ConeGeometry(p.radius, p.height, 32, 1, p.openEnded, p.thetaStart, p.thetaLength);
  }
  return geo;
}

function upgradeDetail(root, isAircraft) {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const m = o.material;
    if (!m || !m.isMeshStandardMaterial) return;
    if (m.userData && (m.userData.isTerrain || m.userData.isWater)) return;
    if (m.map) { m.map.anisotropy = aniso; m.map.needsUpdate = true; return; }
    if (m.transparent) return;

    const type = o.geometry.type, p = o.geometry.parameters || {};
    o.geometry = smoothGeometry(o.geometry);
    if (isAircraft && type === 'BoxGeometry' && Math.min(p.width, p.height, p.depth) > 0.5) {
      o.geometry = roundedBox(p.width, p.height, p.depth);
    }

    const c = m.color, gray = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 0.08;
    let kind = 'concrete';
    if (isAircraft) kind = c.r + c.g + c.b < 0.4 ? 'asphalt' : 'panel';
    else if (c.g > c.r && c.g > c.b) kind = 'leaf';
    else if (gray && c.r < 0.35) kind = 'asphalt';
    else if (c.r > c.b * 1.5) kind = 'leaf';

    o.geometry.computeBoundingBox();
    const size = o.geometry.boundingBox.getSize(new THREE.Vector3());
    const tile = isAircraft ? 5 : 24;
    const repeat = clamp(Math.round(Math.max(size.x, size.y, size.z) / tile), 1, 64);
    m.map = detailTexture(kind, repeat);
    m.map.anisotropy = aniso;
    m.needsUpdate = true;
  });
}
