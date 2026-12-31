const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xa5cce9, 0.000125);
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.35, 26000);
const renderer = new THREE.WebGLRenderer({ canvas: threeCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if (THREE.ACESFilmicToneMapping) {
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
}
const hemiLight = new THREE.HemisphereLight(0xd8ecff, 0x3f5e42, 0.82);
scene.add(hemiLight);
const sunOffset = new THREE.Vector3(-420, 620, 380);
const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.48);
sunLight.position.copy(sunOffset);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 60;
sunLight.shadow.camera.far = 2200;
sunLight.shadow.bias = -0.0004;
const sd = 240;
sunLight.shadow.camera.left = -sd;
sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;
sunLight.shadow.camera.bottom = -sd;
scene.add(sunLight);
scene.add(sunLight.target);
const fillLight = new THREE.DirectionalLight(0x7cc4fa, 0.28);
fillLight.position.set(400, 120, 600);
scene.add(fillLight);
function createRunwayTextures() {
const w = 2048, h = 512;
const c = document.createElement('canvas');
c.width = w; c.height = h;
const ctx = c.getContext('2d');
const b = document.createElement('canvas');
b.width = w; b.height = h;
const bCtx = b.getContext('2d');
ctx.fillStyle = '#252a31';
ctx.fillRect(0, 0, w, h);
bCtx.fillStyle = '#808080';
bCtx.fillRect(0, 0, w, h);
for (let y = 0; y < h; y += 6) {
const s = 34 + Math.floor(Math.random() * 14);
ctx.fillStyle = `rgba(${s},${s + 2},${s + 5},0.35)`;
ctx.fillRect(0, y, w, 6);
}
for (let i = 0; i < 42000; i++) {
const gx = Math.random() * w;
const gy = Math.random() * h;
const shade = 28 + Math.floor(Math.random() * 32);
ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
ctx.fillRect(gx, gy, 2, 2);
const bv = 90 + Math.floor(Math.random() * 75);
bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
bCtx.fillRect(gx, gy, 2, 2);
}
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
ctx.fillStyle = 'rgba(232,238,244,0.92)';
ctx.fillRect(0, 18, w, 10);
ctx.fillRect(0, h - 28, w, 10);
const keysCount = 12;
const keyH = 22, gap = 12;
const startY = (h - (keysCount * keyH + (keysCount - 1) * gap)) / 2;
for (let i = 0; i < keysCount; i++) {
const ky = startY + i * (keyH + gap);
ctx.fillRect(22, ky, 98, keyH);
ctx.fillRect(w - 120, ky, 98, keyH);
}
ctx.save();
ctx.font = 'bold 124px sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.translate(212, h / 2); ctx.rotate(Math.PI / 2);
ctx.fillText('09', 0, 0);
ctx.restore();
ctx.save();
ctx.font = 'bold 124px sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.translate(w - 212, h / 2); ctx.rotate(-Math.PI / 2);
ctx.fillText('27', 0, 0);
ctx.restore();
ctx.fillRect(326, 82, 128, 52);
ctx.fillRect(326, h - 134, 128, 52);
ctx.fillRect(w - 454, 82, 128, 52);
ctx.fillRect(w - 454, h - 134, 128, 52);
for (const bx of [490, 560, 640, w - 532, w - 602, w - 682]) {
ctx.fillRect(bx, 118, 42, 15);
ctx.fillRect(bx, 142, 42, 15);
ctx.fillRect(bx, h - 133, 42, 15);
ctx.fillRect(bx, h - 157, 42, 15);
}
for (let cx = 290; cx < w - 290; cx += 90) {
ctx.fillRect(cx, h / 2 - 5, 50, 10);
}
const map = new THREE.CanvasTexture(c);
map.anisotropy = 8;
const bumpMap = new THREE.CanvasTexture(b);
return { map, bumpMap };
}
function createGrassTexture() {
const s = 512;
const c = document.createElement('canvas');
c.width = s; c.height = s;
const ctx = c.getContext('2d');
ctx.fillStyle = '#3b6437';
ctx.fillRect(0, 0, s, s);
for (let i = 0; i < 600; i++) {
const x = Math.random() * s;
const y = Math.random() * s;
const r = 8 + Math.random() * 28;
const g = 82 + Math.floor(Math.random() * 44);
ctx.fillStyle = `rgba(${Math.floor(g * 0.62)}, ${g}, ${Math.floor(g * 0.5)}, 0.18)`;
ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
for (let i = 0; i < 9000; i++) {
ctx.fillStyle = Math.random() > 0.5 ? 'rgba(110,145,82,0.22)' : 'rgba(38,62,34,0.22)';
ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
}
const tex = new THREE.CanvasTexture(c);
tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
tex.repeat.set(36, 36);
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
tex.repeat.set(40, 40);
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
if (Math.random() > 0.35) {
ctx.fillStyle = 'rgba(254, 243, 199, 0.28)';
ctx.fillRect(x + 3, y, 10, 18);
}
}
}
ctx.fillStyle = '#cbd5e1';
ctx.fillRect(0, 0, w, 12);
ctx.fillRect(0, h - 14, w, 14);
return new THREE.CanvasTexture(c);
}
function createFuselageLiveryTexture() {
const w = 1024, h = 512;
const c = document.createElement('canvas');
c.width = w; c.height = h;
const ctx = c.getContext('2d');
ctx.fillStyle = '#f3f6fa';
ctx.fillRect(0, 0, w, h);
ctx.fillStyle = '#d3dbe3';
ctx.fillRect(0, h * 0.62, w, h * 0.38);
ctx.fillStyle = '#0c4a6e';
ctx.fillRect(0, h * 0.49, w, 24);
ctx.fillStyle = '#0ea5e9';
ctx.fillRect(0, h * 0.535, w, 12);
ctx.fillStyle = '#f97316';
ctx.fillRect(0, h * 0.56, w, 5);
ctx.fillStyle = '#0f2942';
for (let x = 150; x < 860; x += 22) {
if (x > 460 && x < 500) continue; // overwing gap visual
ctx.beginPath();
ctx.roundRect ? ctx.roundRect(x, h * 0.40, 10, 16, 4) : ctx.fillRect(x, h * 0.40, 10, 16);
ctx.fill();
}
ctx.strokeStyle = '#64748b';
ctx.lineWidth = 3;
ctx.strokeRect(110, h * 0.36, 28, 72);
ctx.strokeRect(875, h * 0.36, 28, 72);
ctx.fillStyle = '#1e293b';
ctx.font = 'bold 20px sans-serif';
ctx.fillText('EC-GML', 760, h * 0.35);
const tex = new THREE.CanvasTexture(c);
tex.anisotropy = 4;
return tex;
}
let waterMesh = null;
let waterBumpTex = null;
let radarDish = null;
const papiLights = [];
const alsLights = [];
const clouds = [];
function createSkyDome() {
const c = document.createElement('canvas');
c.width = 64; c.height = 256;
const ctx = c.getContext('2d');
const grad = ctx.createLinearGradient(0, 0, 0, 256);
grad.addColorStop(0.0, '#0a2b5e');
grad.addColorStop(0.28, '#2368ae');
grad.addColorStop(0.47, '#7ab8e8');
grad.addColorStop(0.54, '#dceefb');
grad.addColorStop(0.60, '#a6cde8');
grad.addColorStop(1.0, '#12314e');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 64, 256);
const tex = new THREE.CanvasTexture(c);
const sky = new THREE.Mesh(
new THREE.SphereGeometry(19000, 32, 24),
new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
);
scene.add(sky);
const sunDisk = new THREE.Mesh(
new THREE.SphereGeometry(320, 18, 18),
new THREE.MeshBasicMaterial({ color: 0xfff8dc, fog: false })
);
sunDisk.position.set(-7200, 8600, 5800);
scene.add(sunDisk);
}
createSkyDome();
function buildEnvironment() {
waterBumpTex = createWaterBumpTexture();
const waterGeo = new THREE.PlaneGeometry(28000, 28000, 16, 16);
waterGeo.rotateX(-Math.PI / 2);
const waterMat = new THREE.MeshStandardMaterial({
color: 0x0a537b,
roughness: 0.16,
metalness: 0.52,
bumpMap: waterBumpTex,
bumpScale: 0.45
});
waterMesh = new THREE.Mesh(waterGeo, waterMat);
waterMesh.position.y = -4.2;
waterMesh.receiveShadow = true;
scene.add(waterMesh);
const tGeo = new THREE.PlaneGeometry(11000, 7200, 110, 72);
tGeo.rotateX(-Math.PI / 2);
const pos = tGeo.attributes.position;
const colors = [];
const cSand = new THREE.Color(0xc2b280);
const cGrass = new THREE.Color(0x3f6e3c);
const cHill = new THREE.Color(0x2d5432);
const cRock = new THREE.Color(0x636b67);
const cSnow = new THREE.Color(0xeef3f7);
for (let i = 0; i < pos.count; i++) {
const vx = pos.getX(i);
const vz = pos.getZ(i) - 650; // center terrain slightly north so coast is visible on south
pos.setZ(i, vz);
const inRunwayX = Math.max(0, Math.abs(vx) - 1650);
const inRunwayZ = Math.max(0, Math.abs(vz + 80) - 420);
const flatDist = Math.hypot(inRunwayX, inRunwayZ);
const h1 = Math.sin(vx * 0.0014 + 0.5) * Math.cos(vz * 0.0016) * 260;
const h2 = Math.sin(vx * 0.0031 - 1.2) * Math.sin(vz * 0.0029 + 0.7) * 95;
const h3 = Math.cos(vx * 0.0068 + vz * 0.0052) * 32;
let rawH = Math.max(0, h1 + h2 + h3 + 110);
let coastFactor = 1.0;
if (vz > 340) coastFactor = Math.max(0, 1 - (vz - 340) / 360);
if (vx < -1750) coastFactor *= Math.max(0, 1 - (-1750 - vx) / 480);
const northBoost = vz < -750 ? Math.min(2.6, (-750 - vz) / 1100) : 0.15;
let h = rawH * northBoost * coastFactor;
const blend = Math.min(1, Math.max(0, (flatDist - 60) / 380));
let finalY = (-0.18) * (1 - blend) + (h - 5.5) * blend;
if (vz > 680 || vx < -2250) finalY = -8.5; // underwater shelf
pos.setY(i, finalY);
let col = cGrass;
if (finalY < 0.8 && blend > 0.3) col = cSand;
else if (finalY > 360) col = cSnow;
else if (finalY > 210) col = cRock;
else if (finalY > 65) col = cHill;
colors.push(col.r, col.g, col.b);
}
tGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
tGeo.computeVertexNormals();
const tMat = new THREE.MeshStandardMaterial({
map: createGrassTexture(),
vertexColors: true,
roughness: 0.94,
metalness: 0.02
});
const terrain = new THREE.Mesh(tGeo, tMat);
terrain.receiveShadow = true;
scene.add(terrain);
const rwyTex = createRunwayTextures();
const rwyGeo = new THREE.PlaneGeometry(RUNWAY.length, RUNWAY.width);
rwyGeo.rotateX(-Math.PI / 2);
const rwyMat = new THREE.MeshStandardMaterial({
map: rwyTex.map,
bumpMap: rwyTex.bumpMap,
bumpScale: 0.12,
roughness: 0.82,
metalness: 0.04
});
const rwyMesh = new THREE.Mesh(rwyGeo, rwyMat);
rwyMesh.position.set(0, 0.04, 0);
rwyMesh.receiveShadow = true;
scene.add(rwyMesh);
const apronMat = new THREE.MeshStandardMaterial({ color: 0x3b424b, roughness: 0.88 });
const taxiMain = new THREE.Mesh(new THREE.PlaneGeometry(1950, 26), apronMat);
taxiMain.rotation.x = -Math.PI / 2;
taxiMain.position.set(-40, 0.02, -88);
taxiMain.receiveShadow = true;
scene.add(taxiMain);
for (const tx of [-960, -260, 420, 960]) {
const conn = new THREE.Mesh(new THREE.PlaneGeometry(24, 72), apronMat);
conn.rotation.x = -Math.PI / 2;
conn.position.set(tx, 0.02, -48);
conn.receiveShadow = true;
scene.add(conn);
const hs = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.4), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
hs.rotation.x = -Math.PI / 2;
hs.position.set(tx, 0.05, -42);
scene.add(hs);
}
const ramp = new THREE.Mesh(new THREE.PlaneGeometry(880, 145), apronMat);
ramp.rotation.x = -Math.PI / 2;
ramp.position.set(90, 0.02, -168);
ramp.receiveShadow = true;
scene.add(ramp);
const yellowLine = new THREE.Mesh(
new THREE.PlaneGeometry(1920, 0.75),
new THREE.MeshBasicMaterial({ color: 0xfacc15 })
);
yellowLine.rotation.x = -Math.PI / 2;
yellowLine.position.set(-40, 0.04, -88);
scene.add(yellowLine);
const towerGroup = new THREE.Group();
towerGroup.position.set(160, 0, -210);
const towerShaft = new THREE.Mesh(
new THREE.CylinderGeometry(7.2, 10.5, 44, 12),
new THREE.MeshStandardMaterial({ color: 0xdbe3ea, roughness: 0.65 })
);
towerShaft.position.y = 22;
towerShaft.castShadow = true;
towerGroup.add(towerShaft);
const towerCab = new THREE.Mesh(
new THREE.CylinderGeometry(14.5, 9.8, 11.5, 12),
new THREE.MeshStandardMaterial({ color: 0x0f2a3f, roughness: 0.14, metalness: 0.78 })
);
towerCab.position.y = 48;
towerCab.castShadow = true;
towerGroup.add(towerCab);
const towerRoof = new THREE.Mesh(
new THREE.CylinderGeometry(16, 15, 2.5, 12),
new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
);
towerRoof.position.y = 55;
towerGroup.add(towerRoof);
radarDish = new THREE.Mesh(
new THREE.BoxGeometry(11, 2.4, 1.3),
new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 })
);
radarDish.position.y = 58.2;
towerGroup.add(radarDish);
scene.add(towerGroup);
const termMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.55 });
const termBody = new THREE.Mesh(new THREE.BoxGeometry(250, 22, 58), termMat);
termBody.position.set(-40, 11, -240);
termBody.castShadow = true;
termBody.receiveShadow = true;
scene.add(termBody);
const termFacade = new THREE.Mesh(
new THREE.PlaneGeometry(244, 18),
new THREE.MeshStandardMaterial({ map: createTerminalFacadeTexture(), roughness: 0.2, metalness: 0.55 })
);
termFacade.position.set(-40, 10, -210.5);
scene.add(termFacade);
for (const jx of [-120, -40, 40]) {
const jb = new THREE.Mesh(new THREE.BoxGeometry(6, 5.2, 28), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
jb.position.set(jx, 9.5, -196);
jb.castShadow = true;
scene.add(jb);
}
const hangarMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.58, metalness: 0.28 });
const doorMat = new THREE.MeshStandardMaterial({ map: createMetalDoorTexture(), roughness: 0.65, metalness: 0.35 });
for (const hx of [285, 370, 455]) {
const hBody = new THREE.Mesh(new THREE.BoxGeometry(68, 22, 54), hangarMat);
hBody.position.set(hx, 11, -235);
hBody.castShadow = true;
scene.add(hBody);
const hRoof = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 68, 16, 1, false, 0, Math.PI), hangarMat);
hRoof.rotation.z = Math.PI / 2;
hRoof.position.set(hx, 22, -235);
scene.add(hRoof);
const hDoor = new THREE.Mesh(new THREE.PlaneGeometry(58, 17), doorMat);
hDoor.position.set(hx, 8.6, -207.8);
scene.add(hDoor);
}
const lightGeo = new THREE.SphereGeometry(0.9, 6, 6);
const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfffce8 });
const amberMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
const greenMat = new THREE.MeshBasicMaterial({ color: 0x00ff66 });
const redMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
for (let x = -1260; x <= 1260; x += 80) {
const mat = x > 650 ? amberMat : whiteMat;
for (const side of [-28, 28]) {
const l = new THREE.Mesh(lightGeo, mat);
l.position.set(x, 0.7, side);
scene.add(l);
}
}
for (let z = -24; z <= 24; z += 6) {
const gl = new THREE.Mesh(lightGeo, greenMat);
gl.position.set(-1295, 0.7, z);
scene.add(gl);
const rl = new THREE.Mesh(lightGeo, redMat);
rl.position.set(1295, 0.7, z);
scene.add(rl);
}
for (let i = 1; i <= 15; i++) {
const x = -1295 - i * 48;
const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const l = new THREE.Mesh(new THREE.SphereGeometry(1.45, 8, 8), mat);
l.position.set(x, 1.0, 0);
scene.add(l);
alsLights.push(mat);
if (i % 3 === 0) {
for (const z of [-12, 12]) {
const sl = new THREE.Mesh(lightGeo, whiteMat);
sl.position.set(x, 1.0, z);
scene.add(sl);
}
}
}
const papiAngles = [3.5, 3.17, 2.83, 2.5];
for (let i = 0; i < 4; i++) {
const zPos = -36 - i * 7.5;
const box = new THREE.Mesh(
new THREE.BoxGeometry(2.6, 1.4, 2.6),
new THREE.MeshStandardMaterial({ color: 0x1e293b })
);
box.position.set(RUNWAY.aimingX, 0.7, zPos);
scene.add(box);
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.85, 10, 10), bulbMat);
bulb.position.set(RUNWAY.aimingX - 1.6, 1.2, zPos);
scene.add(bulb);
papiLights.push({ mat: bulbMat, thresholdDeg: papiAngles[i] });
}
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x264e2e, roughness: 0.92 });
const trunkGeo = new THREE.CylinderGeometry(0.55, 0.85, 6, 5);
const leafGeo = new THREE.ConeGeometry(4.5, 14, 6);
for (let i = 0; i < 110; i++) {
const tx = -1650 + Math.random() * 3300;
const tz = Math.random() > 0.3 ? (-300 - Math.random() * 190) : (100 + Math.random() * 220);
if (tx > -190 && tx < 520 && tz < -110) continue;
const tree = new THREE.Group();
const s = 0.72 + Math.random() * 0.75;
tree.scale.set(s, s, s);
const tr = new THREE.Mesh(trunkGeo, trunkMat);
tr.position.y = 3;
tree.add(tr);
const lf = new THREE.Mesh(leafGeo, leafMat);
lf.position.y = 11;
tree.add(lf);
tree.position.set(tx, 0, tz);
scene.add(tree);
}
const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
for (let i = 0; i < 42; i++) {
const cg = new THREE.Group();
const puffs = 3 + Math.floor(Math.random() * 4);
for (let p = 0; p < puffs; p++) {
const puff = new THREE.Mesh(
new THREE.DodecahedronGeometry(40 + Math.random() * 52, 1),
cloudMat
);
puff.position.set((p - 1.5) * 48 + (Math.random() - 0.5) * 28, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 38);
puff.scale.set(1.5, 0.45, 1.05);
cg.add(puff);
}
cg.position.set(-9200 + Math.random() * 15500, 480 + Math.random() * 680, -2800 + Math.random() * 5600);
scene.add(cg);
clouds.push(cg);
}
}
buildEnvironment();
