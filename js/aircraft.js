const aircraft = new THREE.Group();
aircraft.rotation.order = 'YZX';
scene.add(aircraft);
const acParts = {
wingGroupL: null, wingGroupR: null,
aileronL: null, aileronR: null,
flapL: null, flapR: null,
spoilerL: null, spoilerR: null,
elevatorL: null, elevatorR: null,
rudder: null,
gearNose: null, gearMainL: null, gearMainR: null,
fanL: null, fanR: null,
exhaustL: null, exhaustR: null,
strobes: [],
landingBeam: null,
cockpitFrame: null
};
function buildAircraft() {
const liveryTex = createFuselageLiveryTexture();
const fuseMat = new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.28, metalness: 0.22 });
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.30, metalness: 0.20 });
const navyMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.34, metalness: 0.26 });
const accentMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 });
const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1f30, roughness: 0.08, metalness: 0.9 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
const fusePts = [
new THREE.Vector2(0.01, -19.8), // tail tip
new THREE.Vector2(0.45, -18.5),
new THREE.Vector2(1.25, -14.2),
new THREE.Vector2(1.82, -9.8),
new THREE.Vector2(1.92, -6.5),
new THREE.Vector2(1.92, 9.2),
new THREE.Vector2(1.78, 11.4),
new THREE.Vector2(1.42, 13.4),
new THREE.Vector2(0.88, 15.1),
new THREE.Vector2(0.28, 16.0),
new THREE.Vector2(0.01, 16.3)   // nose tip
];
const fuseGeo = new THREE.LatheGeometry(fusePts, 28);
fuseGeo.rotateZ(-Math.PI / 2); // Align lathe Y axis along +X
const fuse = new THREE.Mesh(fuseGeo, fuseMat);
fuse.position.set(0, 0.2, 0);
fuse.castShadow = true;
fuse.receiveShadow = true;
aircraft.add(fuse);
const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.95, 2.48), glassMat);
cockpit.position.set(12.6, 1.05, 0);
cockpit.rotation.z = -0.36;
aircraft.add(cockpit);
const fairing = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.5, 4.4), whiteMat);
fairing.position.set(0.5, -1.12, 0);
aircraft.add(fairing);
for (const side of [-1, 1]) {
const wg = new THREE.Group();
wg.position.set(1.2, -0.52, side * 1.9);
wg.rotation.x = side * 0.068; // dihedral
aircraft.add(wg);
if (side === -1) acParts.wingGroupL = wg; else acParts.wingGroupR = wg;
const wingIn = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.44, 7.6), whiteMat);
wingIn.position.set(-1.6, 0, side * 3.8);
wingIn.rotation.y = side * 0.32;
wingIn.castShadow = true;
wg.add(wingIn);
const wingOut = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.30, 8.8), whiteMat);
wingOut.position.set(-3.7, 0.1, side * 11.4);
wingOut.rotation.y = side * 0.38;
wingOut.castShadow = true;
wg.add(wingOut);
const winglet = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.65, 0.22), accentMat);
winglet.position.set(-5.7, 1.35, side * 15.6);
winglet.rotation.z = 0.26;
winglet.rotation.x = side * -0.18;
wg.add(winglet);
const nav = new THREE.Mesh(
new THREE.SphereGeometry(0.24, 8, 8),
new THREE.MeshBasicMaterial({ color: side === -1 ? 0xff2222 : 0x00ff66 })
);
nav.position.set(-5.0, 0.1, side * 15.7);
wg.add(nav);
const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
strobe.position.set(-5.6, 0.1, side * 15.75);
wg.add(strobe);
acParts.strobes.push(strobe);
const flap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 6.4), whiteMat);
flap.position.set(-4.3, -0.16, side * 4.3);
flap.rotation.y = side * 0.32;
wg.add(flap);
if (side === -1) acParts.flapL = flap; else acParts.flapR = flap;
const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 5.2), darkMetal);
spoiler.position.set(-3.2, 0.28, side * 4.3);
spoiler.rotation.y = side * 0.32;
wg.add(spoiler);
if (side === -1) acParts.spoilerL = spoiler; else acParts.spoilerR = spoiler;
const ail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 4.1), whiteMat);
ail.position.set(-5.9, 0.02, side * 12.1);
ail.rotation.y = side * 0.38;
wg.add(ail);
if (side === -1) acParts.aileronL = ail; else acParts.aileronR = ail;
const eng = new THREE.Group();
eng.position.set(1.5, -1.58, side * 5.6);
const pylon = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.44), darkMetal);
pylon.position.set(-0.6, 0.9, 0);
eng.add(pylon);
const casing = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 0.96, 4.3, 22), whiteMat);
casing.rotation.z = Math.PI / 2;
casing.castShadow = true;
eng.add(casing);
const lip = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.12, 10, 22), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
lip.rotation.y = Math.PI / 2;
lip.position.x = 2.08;
eng.add(lip);
const fanGroup = new THREE.Group();
fanGroup.position.x = 1.9;
const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 12), darkMetal);
spinner.rotation.z = -Math.PI / 2;
fanGroup.add(spinner);
const bladeGeo = new THREE.BoxGeometry(0.08, 0.86, 0.18);
for (let b = 0; b < 14; b++) {
const blade = new THREE.Mesh(bladeGeo, darkMetal);
const ang = (b / 14) * Math.PI * 2;
blade.position.set(0, Math.cos(ang) * 0.45, Math.sin(ang) * 0.45);
blade.rotation.x = ang;
blade.rotation.y = 0.35;
fanGroup.add(blade);
}
eng.add(fanGroup);
if (side === -1) acParts.fanL = fanGroup; else acParts.fanR = fanGroup;
const exhaust = new THREE.Mesh(
new THREE.ConeGeometry(0.82, 4.2, 12),
new THREE.MeshBasicMaterial({ color: 0xffa630, transparent: true, opacity: 0.0 })
);
exhaust.rotation.z = Math.PI / 2;
exhaust.position.x = -4.0;
eng.add(exhaust);
if (side === -1) acParts.exhaustL = exhaust; else acParts.exhaustR = exhaust;
wg.add(eng);
}
for (const side of [-1, 1]) {
const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.28, 6.4), whiteMat);
hStab.position.set(-16.8, 0.75, side * 3.15);
hStab.rotation.y = side * 0.38;
aircraft.add(hStab);
const elev = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 5.4), whiteMat);
elev.position.set(-18.1, 0.75, side * 3.15);
elev.rotation.y = side * 0.38;
aircraft.add(elev);
if (side === -1) acParts.elevatorL = elev; else acParts.elevatorR = elev;
}
const vShape = new THREE.Shape();
vShape.moveTo(0, 0);
vShape.lineTo(-4.8, 0);
vShape.lineTo(-7.3, 7.4);
vShape.lineTo(-4.4, 7.4);
vShape.closePath();
const vTail = new THREE.Mesh(
new THREE.ExtrudeGeometry(vShape, { depth: 0.38, bevelEnabled: false }),
navyMat
);
vTail.position.set(-12.6, 1.35, -0.19);
vTail.castShadow = true;
aircraft.add(vTail);
const rudder = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.1, 0.3), accentMat);
rudder.position.set(-19.1, 4.7, 0);
rudder.rotation.z = -0.3;
aircraft.add(rudder);
acParts.rudder = rudder;
const buildGear = (x, y, z, dualOffset) => {
const g = new THREE.Group();
g.position.set(x, y, z);
const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 2.05, 8), darkMetal);
strut.position.y = -0.92;
g.add(strut);
for (const dz of [-dualOffset, dualOffset]) {
const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.38, 16), tireMat);
wheel.rotation.x = Math.PI / 2;
wheel.position.set(0, -1.92, dz);
g.add(wheel);
}
aircraft.add(g);
return g;
};
acParts.gearNose = buildGear(11.2, -1.1, 0, 0.32);
acParts.gearMainL = buildGear(-0.8, -1.1, -2.65, 0.42);
acParts.gearMainR = buildGear(-0.8, -1.1, 2.65, 0.42);
const beamGeo = new THREE.ConeGeometry(9.5, 62, 16, 1, true);
beamGeo.rotateZ(Math.PI / 2);
const beam = new THREE.Mesh(
beamGeo,
new THREE.MeshBasicMaterial({ color: 0xfff8d6, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false })
);
beam.position.set(42, -1.9, 0);
aircraft.add(beam);
acParts.landingBeam = beam;
const beacon = new THREE.Mesh(
new THREE.SphereGeometry(0.24, 8, 8),
new THREE.MeshBasicMaterial({ color: 0xff1e1e })
);
beacon.position.set(1.0, 2.22, 0);
aircraft.add(beacon);
acParts.strobes.push(beacon);
}
buildAircraft();
const smokeParticles = [];
const smokeGeo = new THREE.SphereGeometry(1.0, 8, 8);
function spawnTireSmoke(x, y, z, amount = 1) {
for (let i = 0; i < Math.ceil(6 * amount); i++) {
const mat = new THREE.MeshBasicMaterial({
color: 0xf1f5f9,
transparent: true,
opacity: 0.62,
depthWrite: false
});
const m = new THREE.Mesh(smokeGeo, mat);
m.position.set(x + (Math.random() - 0.5) * 2.5, y + 0.4, z + (Math.random() - 0.5) * 1.4);
m.scale.setScalar(0.9 + Math.random() * 0.9);
scene.add(m);
smokeParticles.push({
mesh: m,
vx: (Math.random() - 0.5) * 5,
vy: 1.5 + Math.random() * 2.8,
vz: (Math.random() - 0.5) * 4,
life: 1.0
});
}
}
function updateSmoke(dt) {
for (let i = smokeParticles.length - 1; i >= 0; i--) {
const p = smokeParticles[i];
p.life -= dt * 0.85;
if (p.life <= 0) {
scene.remove(p.mesh);
p.mesh.material.dispose();
smokeParticles.splice(i, 1);
} else {
p.mesh.position.x += p.vx * dt;
p.mesh.position.y += p.vy * dt;
p.mesh.position.z += p.vz * dt;
p.mesh.scale.addScalar(dt * 3.8);
p.mesh.material.opacity = p.life * 0.55;
}
}
}
function loadMission(missionId) {
currentMissionId = missionId;
const m = MISSIONS[missionId] || MISSIONS.takeoff;
state.x = m.x; state.y = m.y; state.z = m.z;
state.pitch = m.pitch; state.roll = m.roll; state.yaw = m.yaw;
state.pitchRate = 0; state.rollRate = 0; state.yawRate = 0;
state.pitchTrim = m.trimDeg * (Math.PI / 180);
state.vx = Math.cos(m.yaw) * m.speed;
state.vy = m.speed > 10 ? -m.speed * Math.sin(0.052) : 0;
state.vz = -Math.sin(m.yaw) * m.speed;
state.throttle = m.throttle;
state.spool = Math.max(0.22, m.throttle);
state.rev = m.rev;
state.flapsIdx = m.flapsIdx;
state.flapAnim = FLAP_STAGES[m.flapsIdx].deg;
state.gearDown = m.gearDown;
state.gearAnim = m.gearDown ? 1 : 0;
state.spoilers = m.spoilers;
state.spoilerAnim = m.spoilers ? 1 : 0;
state.brakes = false;
state.onGround = m.y <= 3.5;
state.wasOnGround = state.onGround;
state.hasLeftGround = !state.onGround;
state.ias = m.speed;
state.groundSpeed = m.speed;
state.vs = state.vy;
state.aoa = 0; state.fpa = 0;
state.gLoad = 1.0; state.peakG = 1.0;
state.wingFlex = 0; state.wingFlexVel = 0;
state.oleoCompression = 0; state.oleoVel = 0;
state.camShake = 0;
state.stall = false; state.preStall = false; state.bankWarn = false;
state.windZ = m.windZ;
state.engineOut = m.engineOut;
state.touchdownData = null;
state.crashed = false; state.crashReason = '';
state.stopTimer = 0; state.tailstrike = false;
state.lastCalloutAlt = 9999; state.gpwsCooldown = 0;
ctrl.pitch = 0; ctrl.roll = 0; ctrl.rudder = 0;
updateControlsUI();
syncAircraftTransform();
AudioSys.init();
mode = 'playing';
menuOverlay.classList.remove('active');
pauseOverlay.classList.remove('active');
resultOverlay.classList.remove('active');
topBar.classList.add('active');
flightControls.classList.add('active');
alertBanner.className = '';
alertBanner.textContent = '';
if (missionId === 'crosswind') showToast('Viento cruzado 18 kt desde el sur. Alinea con Q/E antes del toque.');
else if (missionId === 'engineout') showToast('Motor derecho fuera (55% N1 máx). Controla guiñada y energía.');
else if (missionId === 'approach') showToast('Aproximación ILS 09 (Vref 137 kt). Prueba cámara Cabina/HUD (C) para ver el FPV.');
else showToast('Despegue libre: N1 100%, rota a 140 kt (pull S / ↓).');
}
