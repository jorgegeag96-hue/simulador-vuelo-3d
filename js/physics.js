function getGlideSlopeAngleDeg() {
const dx = RUNWAY.aimingX - state.x;
if (dx <= 20) return 3.0;
return Math.atan2(state.y, dx) * (180 / Math.PI);
}
function stepPhysics(dt) {
if (mode !== 'playing' || state.crashed) return;
let pIn = touchInput.pitch + (gyro.enabled ? gyro.pitch : 0);
let rIn = touchInput.roll + (gyro.enabled ? gyro.roll : 0);
let yIn = 0;
if (keys['KeyW'] || keys['ArrowUp']) pIn -= 1;
if (keys['KeyS'] || keys['ArrowDown']) pIn += 1;
if (keys['KeyA'] || keys['ArrowLeft']) rIn -= 1;
if (keys['KeyD'] || keys['ArrowRight']) rIn += 1;
if (keys['KeyQ']) yIn += 1;
if (keys['KeyE']) yIn -= 1;
if (keys['KeyZ']) {
state.pitchTrim = Math.max(-0.08, state.pitchTrim - dt * 0.05);
updateTrimUI();
}
if (keys['KeyX']) {
state.pitchTrim = Math.min(0.12, state.pitchTrim + dt * 0.05);
updateTrimUI();
}
if (keys['ShiftLeft'] || keys['ShiftRight'] || keys['Equal'] || keys['NumpadAdd']) {
state.throttle = Math.min(1, state.throttle + dt * 0.52);
updateThrottleUI();
}
if (keys['ControlLeft'] || keys['ControlRight'] || keys['Minus'] || keys['NumpadSubtract']) {
state.throttle = Math.max(0, state.throttle - dt * 0.52);
updateThrottleUI();
}
const brakeActive = state.brakes || keys['Space'];
if (keys['Space']) btnBrake.classList.add('brake-active');
else if (!state.brakes) btnBrake.classList.remove('brake-active');
pIn = Math.max(-1, Math.min(1, pIn));
rIn = Math.max(-1, Math.min(1, rIn));
yIn = Math.max(-1, Math.min(1, yIn));
ctrl.pitch += (pIn - ctrl.pitch) * Math.min(1, dt * 6.0);
ctrl.roll += (rIn - ctrl.roll) * Math.min(1, dt * 6.2);
ctrl.rudder += (yIn - ctrl.rudder) * Math.min(1, dt * 6.0);
const flapTarget = FLAP_STAGES[state.flapsIdx].deg;
state.flapAnim += (flapTarget - state.flapAnim) * Math.min(1, dt * 2.2);
state.gearAnim += ((state.gearDown ? 1 : 0) - state.gearAnim) * Math.min(1, dt * 1.6);
state.spoilerAnim += ((state.spoilers ? 1 : 0) - state.spoilerAnim) * Math.min(1, dt * 4.5);
const targetN1 = Math.max(0.22, state.throttle);
const spoolRate = targetN1 > state.spool ? 0.52 : 0.68;
state.spool += (targetN1 - state.spool) * Math.min(1, dt * spoolRate * 2.2);
const cosY = Math.cos(state.yaw), sinY = Math.sin(state.yaw);
const cosP = Math.cos(state.pitch), sinP = Math.sin(state.pitch);
const fwdX = cosY * cosP, fwdY = sinP, fwdZ = -sinY * cosP;
const airVx = state.vx;
const airVy = state.vy;
const airVz = state.vz - state.windZ;
const airSpeed = Math.sqrt(airVx * airVx + airVy * airVy + airVz * airVz);
state.ias = airSpeed;
state.groundSpeed = Math.sqrt(state.vx * state.vx + state.vz * state.vz);
const airKts = airSpeed * 1.94384;
const horizAir = Math.sqrt(airVx * airVx + airVz * airVz);
const fpa = horizAir > 4 ? Math.atan2(airVy, horizAir) : state.pitch;
state.fpa = fpa;
const aoa = Math.max(-0.45, Math.min(0.45, state.pitch - fpa));
state.aoa = aoa;
const flap = FLAP_STAGES[state.flapsIdx];
if (state.onGround) {
const pitchAuth = Math.max(0, Math.min(1, (airKts - 110) / 36));
const targetPR = (ctrl.pitch * 0.48) * pitchAuth;
state.pitchRate += (targetPR - state.pitchRate) * Math.min(1, dt * 4.5);
state.pitch += state.pitchRate * dt;
state.pitch = Math.max(-0.03, Math.min(0.27, state.pitch));
state.rollRate *= Math.max(0, 1 - dt * 8);
state.roll *= Math.max(0, 1 - dt * 7);
const steer = ctrl.rudder * 0.58 - ctrl.roll * 0.25;
const steerAuth = Math.min(1, state.groundSpeed / 14);
const targetYR = steer * steerAuth * 0.72;
state.yawRate += (targetYR - state.yawRate) * Math.min(1, dt * 5.0);
state.yaw += state.yawRate * dt;
if (state.pitch * (180 / Math.PI) > 11.8 && !state.tailstrike) {
state.tailstrike = true;
showToast('⚠️ ¡Tailstrike! Ángulo de cabeceo excesivo en pista.');
}
} else {
const airAuth = Math.max(0.22, Math.min(1.0, airSpeed / 64));
const trimError = (state.pitchTrim - (state.pitch - fpa) * 0.25) * 0.14;
const flapPitchMoment = flap.noseDown * (state.flapAnim / 40) * 0.15;
const targetPR = (ctrl.pitch * 0.56 + trimError + flapPitchMoment) * airAuth;
state.pitchRate += (targetPR - state.pitchRate) * Math.min(1, dt * 3.8);
state.pitch += state.pitchRate * dt;
state.pitch = Math.max(-0.55, Math.min(0.48, state.pitch));
const targetRR = ctrl.roll * 0.92 * airAuth;
state.rollRate += (targetRR - state.rollRate) * Math.min(1, dt * 4.2);
state.roll += state.rollRate * dt;
state.roll = Math.max(-0.98, Math.min(0.98, state.roll));
if (Math.abs(ctrl.roll) < 0.04) {
state.roll *= Math.max(0, 1 - dt * 0.18);
}
const turnRate = -9.81 * Math.tan(state.roll) / Math.max(42, airSpeed);
const engineYawPull = (state.engineOut && state.spool > 0.25) ? -0.025 * state.spool : 0;
const targetYR = turnRate * 0.92 + ctrl.rudder * 0.36 + engineYawPull;
state.yawRate += (targetYR - state.yawRate) * Math.min(1, dt * 3.4);
state.yaw += state.yawRate * dt;
}
const mass = 66000;
const g = 9.81;
const rho = 1.225;
const wingArea = 122;
const critAoA = 0.27;
const stallSpeedKts = flap.stallKts;
let cl = 0.14 + aoa * 4.65 + flap.cl * (state.flapAnim / Math.max(1, flap.deg || 1));
if (flap.deg === 0) cl = 0.14 + aoa * 4.65;
let isStall = false;
let isPreStall = false;
if (!state.onGround && airSpeed > 20) {
if (aoa > critAoA || airKts < stallSpeedKts) {
isStall = true;
cl *= 0.62;
state.pitch -= 0.18 * dt; // stall nose drop
state.camShake = Math.max(state.camShake, 0.22);
} else if (aoa > critAoA - 0.05 || airKts < stallSpeedKts + 10) {
isPreStall = true;
state.camShake = Math.max(state.camShake, 0.08);
}
}
state.stall = isStall;
state.preStall = isPreStall;
const groundHeight = state.gearDown ? 3.2 : 1.35;
const agl = Math.max(0, state.y - groundHeight);
const groundEffect = 1 + 0.19 * Math.max(0, 1 - agl / 20);
const q = 0.5 * rho * airSpeed * airSpeed;
const lift = q * wingArea * Math.max(0, cl) * groundEffect;
const cd0 = 0.025;
const gearCD = state.gearAnim * 0.024;
const spoilerCD = state.spoilerAnim * 0.072;
const inducedCD = (cl * cl) / (Math.PI * 9.1 * 0.82);
const drag = q * wingArea * (cd0 + flap.cd + gearCD + spoilerCD + inducedCD);
const maxThrust = state.engineOut ? 132000 : 240000;
let thrust = ((state.spool - 0.22) / 0.78) * maxThrust;
thrust = Math.max(0, thrust);
if (state.rev && state.onGround && state.ias > 7) {
thrust = -Math.max(0.38, state.spool) * maxThrust * 0.60;
}
let ax = (thrust * fwdX) / mass;
let ay = (thrust * fwdY) / mass - g;
let az = (thrust * fwdZ) / mass;
const cosR = Math.cos(state.roll), sinR = Math.sin(state.roll);
const liftUp = lift * cosR;
const liftLat = lift * sinR;
ay += liftUp / mass;
ax += (sinY * liftLat) / mass;
az += (cosY * liftLat) / mass;
if (airSpeed > 0.5) {
const da = drag / mass;
ax -= (airVx / airSpeed) * da;
ay -= (airVy / airSpeed) * da;
az -= (airVz / airSpeed) * da;
}
if (!state.onGround && airSpeed > 22) {
const tVx = Math.cos(state.yaw) * airSpeed;
const tVz = -Math.sin(state.yaw) * airSpeed;
ax += (tVx - airVx) * 0.44;
az += (tVz - airVz) * 0.44;
}
if (state.onGround) {
const onRwy = Math.abs(state.z) < (RUNWAY.width * 0.5 + 3) &&
state.x >= -RUNWAY.length * 0.5 - 20 &&
state.x <= RUNWAY.length * 0.5 + 20;
let fric = onRwy ? 0.017 : 0.14;
if (brakeActive) fric += 0.29;
if (state.spoilerAnim > 0.3) fric += 0.10;
if (state.groundSpeed > 0.25) {
const fAcc = fric * g;
ax -= (state.vx / state.groundSpeed) * fAcc;
az -= (state.vz / state.groundSpeed) * fAcc;
state.camShake = Math.max(state.camShake, Math.min(0.11, state.groundSpeed / 820));
} else if (thrust < 18000 && brakeActive) {
state.vx = 0; state.vz = 0; ax = 0; az = 0;
}
const gs = Math.sqrt(state.vx * state.vx + state.vz * state.vz);
state.vx += (Math.cos(state.yaw) * gs - state.vx) * Math.min(1, dt * 6.5);
state.vz += (-Math.sin(state.yaw) * gs - state.vz) * Math.min(1, dt * 6.5);
}
state.vx += ax * dt;
state.vy += ay * dt;
state.vz += az * dt;
const targetG = state.onGround ? 1.0 : Math.max(0.1, Math.min(4.0, liftUp / (mass * g)));
state.gLoad += (targetG - state.gLoad) * Math.min(1, dt * 7);
const flexTarget = (state.gLoad - 1.0) * 0.055;
state.wingFlexVel += ((flexTarget - state.wingFlex) * 38 - state.wingFlexVel * 5.2) * dt;
state.wingFlex += state.wingFlexVel * dt;
state.oleoVel += (-state.oleoCompression * 45 - state.oleoVel * 7.5) * dt;
state.oleoCompression = Math.max(0, Math.min(0.65, state.oleoCompression + state.oleoVel * dt));
state.camShake *= Math.max(0, 1 - dt * 4.2);
state.x += state.vx * dt;
state.y += state.vy * dt;
state.z += state.vz * dt;
state.vs = state.vy;
const altFt = Math.round((state.y - groundHeight) * 3.28084);
state.gpwsCooldown = Math.max(0, state.gpwsCooldown - dt);
if (!state.onGround && state.vs < -1.0 && state.x > -2400 && state.gpwsCooldown <= 0) {
const thresholds = [
{ ft: 100, msg: '100' },
{ ft: 50, msg: '50' },
{ ft: 30, msg: '30' },
{ ft: 20, msg: '20' },
{ ft: 10, msg: 'Retard' }
];
for (const th of thresholds) {
if (state.lastCalloutAlt > th.ft && altFt <= th.ft) {
AudioSys.playGPWSCallout(th.msg);
state.lastCalloutAlt = th.ft;
state.gpwsCooldown = 0.55;
break;
}
}
}
state.wasOnGround = state.onGround;
if (state.y <= groundHeight) {
const impactVy = state.vy;
state.y = groundHeight;
if (state.vy < 0) state.vy = 0;
state.onGround = true;
if (!state.wasOnGround) {
const fpm = Math.abs(impactVy * 196.85);
const touchG = 1.0 + fpm / 310;
state.peakG = Math.max(state.peakG, touchG);
state.gLoad = touchG;
state.oleoCompression = Math.min(0.62, fpm / 750);
state.wingFlexVel -= Math.min(0.9, fpm / 600);
state.camShake = Math.min(0.85, fpm / 550);
AudioSys.playTouchdown(fpm / 430);
spawnTireSmoke(state.x - 0.8, 0.2, state.z - 2.65, fpm / 220);
spawnTireSmoke(state.x - 0.8, 0.2, state.z + 2.65, fpm / 220);
const inRunway = state.x >= RUNWAY.thresholdX - 60 &&
state.x <= RUNWAY.endX + 40 &&
Math.abs(state.z) <= RUNWAY.width * 0.5 + 3;
if (!state.gearDown) {
triggerCrash('¡Aterrizaje sin tren de aterrizaje (panzazo)!');
return;
}
if (fpm > 920) {
triggerCrash(`¡Impacto severo (${Math.round(fpm)} fpm)! Colapso del tren de aterrizaje.`);
return;
}
if (Math.abs(state.roll * 180 / Math.PI) > 18) {
triggerCrash('¡Alabeo excesivo al tocar pista! Golpe de ala.');
return;
}
if (!inRunway) {
triggerCrash('¡Aterrizaje fuera de la pista!');
return;
}
if (fpm > 480 && fpm <= 920) {
state.vy = Math.abs(impactVy) * 0.26;
state.onGround = false;
}
if (!state.touchdownData && state.hasLeftGround) {
state.touchdownData = {
fpm: -Math.round(fpm),
speedKts: Math.round(airKts),
g: Number(touchG.toFixed(2)),
distFromThreshold: Math.max(0, Math.round(state.x - RUNWAY.thresholdX)),
offsetM: Number(Math.abs(state.z).toFixed(1)),
pitchDeg: Number((state.pitch * 180 / Math.PI).toFixed(1)),
bankDeg: Number(Math.abs(state.roll * 180 / Math.PI).toFixed(1)),
tailstrike: state.tailstrike
};
showToast(`Toque: -${Math.round(fpm)} fpm · ${state.touchdownData.speedKts} kt — ¡Spoilers, Frenos y REV!`);
}
}
} else {
state.onGround = false;
if (state.y > groundHeight + 5) state.hasLeftGround = true;
}
state.bankWarn = !state.onGround && state.y < 60 && Math.abs(state.roll * 180 / Math.PI) > 18;
if (state.onGround && state.touchdownData) {
if (state.x > RUNWAY.endX + 45) {
triggerCrash('¡Excursión de pista! No frenaste a tiempo antes del final.');
return;
}
if (Math.abs(state.z) > RUNWAY.width * 0.5 + 18) {
triggerCrash('¡Salida lateral de pista!');
return;
}
if (state.groundSpeed < 2.2) {
state.stopTimer += dt;
if (state.stopTimer > 1.0) showLandingCard(state.touchdownData);
} else {
state.stopTimer = 0;
}
}
}
function triggerCrash(reason) {
state.crashed = true;
state.crashReason = reason;
mode = 'ended';
AudioSys.playTouchdown(1.25);
const data = state.touchdownData || {
fpm: Math.round(state.vs * 196.85),
speedKts: Math.round(state.ias * 1.94384),
g: Number(Math.max(3.6, state.peakG).toFixed(2)),
distFromThreshold: Math.max(0, Math.round(state.x - RUNWAY.thresholdX)),
offsetM: Number(Math.abs(state.z).toFixed(1)),
pitchDeg: Number((state.pitch * 180 / Math.PI).toFixed(1)),
bankDeg: Number(Math.abs(state.roll * 180 / Math.PI).toFixed(1)),
tailstrike: state.tailstrike
};
showLandingCard(data, reason);
}
function showLandingCard(td, crashReason = '') {
mode = 'ended';
topBar.classList.remove('active');
flightControls.classList.remove('active');
alertBanner.className = '';
let grade = 'S', title = '¡Aterrizaje de mantequilla!', sub = 'Aeronave detenida con seguridad en pista 09.';
const reasons = [];
if (crashReason) {
grade = 'F'; title = 'Aterrizaje fallido'; sub = crashReason;
reasons.push(crashReason);
} else {
let score = 100;
const absFpm = Math.abs(td.fpm);
if (absFpm > 500) { score -= 35; reasons.push(`Toma dura (${td.fpm} fpm).`); }
else if (absFpm > 300) { score -= 18; reasons.push(`Descenso algo firme (${td.fpm} fpm).`); }
else if (absFpm < 160) { reasons.push(`Excelente suavidad al tocar (${td.fpm} fpm).`); }
if (td.offsetM > 10) { score -= 22; reasons.push(`Desviación importante del eje (${td.offsetM} m).`); }
else if (td.offsetM > 4.5) { score -= 10; reasons.push(`Ligeramente fuera del eje (${td.offsetM} m).`); }
else { reasons.push(`Alineación precisa con el eje central (${td.offsetM} m).`); }
if (td.distFromThreshold < 120) { score -= 14; reasons.push('Toque muy cerca de la cabecera.'); }
else if (td.distFromThreshold > 900) { score -= 22; reasons.push('Toque largo en la pista.'); }
else { reasons.push(`Dentro de la zona de toma (${td.distFromThreshold} m desde cabecera).`); }
if (td.bankDeg > 8) { score -= 15; reasons.push(`Alabeo elevado al toque (${td.bankDeg}°).`); }
if (td.pitchDeg < 0.5) { score -= 12; reasons.push('Poco flare: riesgo en el tren delantero.'); }
if (td.tailstrike) { score -= 20; reasons.push('Penalización por roce de cola (tailstrike).'); }
if (score >= 90) { grade = 'S'; title = '¡Aterrizaje de mantequilla!'; }
else if (score >= 78) { grade = 'A'; title = 'Aterrizaje sobresaliente'; }
else if (score >= 62) { grade = 'B'; title = 'Buen aterrizaje'; }
else if (score >= 45) { grade = 'C'; title = 'Aterrizaje brusco pero seguro'; }
else { grade = 'D'; title = 'Al límite de seguridad'; }
}
const gradeEl = document.getElementById('res-grade');
gradeEl.className = `grade-badge grade-${grade}`;
gradeEl.textContent = grade === 'F' ? 'FALLO' : grade;
document.getElementById('res-mission-badge').textContent = MISSIONS[currentMissionId].name;
document.getElementById('res-title').textContent = title;
document.getElementById('res-subtitle').textContent = sub;
document.getElementById('res-fpm').textContent = `${td.fpm} fpm`;
document.getElementById('res-speed').textContent = `${td.speedKts} kt`;
document.getElementById('res-g').textContent = `${td.g} G`;
document.getElementById('res-dist').textContent = `${td.distFromThreshold} m`;
document.getElementById('res-offset').textContent = `${td.offsetM} m`;
document.getElementById('res-pitch').textContent = `${td.pitchDeg >= 0 ? '+' : ''}${td.pitchDeg}°`;
const ul = document.getElementById('res-reasons');
ul.innerHTML = '';
for (const r of reasons) {
const li = document.createElement('li');
li.textContent = r;
ul.appendChild(li);
}
resultOverlay.classList.add('active');
}
const camTargetPos = new THREE.Vector3();
const camLookAt = new THREE.Vector3();
function syncAircraftTransform() {
const oleoY = state.onGround ? -state.oleoCompression : 0;
aircraft.position.set(state.x, state.y + oleoY, state.z);
aircraft.rotation.set(state.roll, state.yaw, state.pitch);
sunLight.position.set(state.x + sunOffset.x, state.y + sunOffset.y, state.z + sunOffset.z);
sunLight.target.position.set(state.x, state.y, state.z);
if (acParts.wingGroupL) acParts.wingGroupL.rotation.x = -0.068 - state.wingFlex;
if (acParts.wingGroupR) acParts.wingGroupR.rotation.x = 0.068 + state.wingFlex;
const flapRad = state.flapAnim * (Math.PI / 180) * 0.85;
if (acParts.flapL) acParts.flapL.rotation.z = flapRad;
if (acParts.flapR) acParts.flapR.rotation.z = flapRad;
const spRad = -state.spoilerAnim * 0.72;
if (acParts.spoilerL) acParts.spoilerL.rotation.z = spRad;
if (acParts.spoilerR) acParts.spoilerR.rotation.z = spRad;
if (acParts.aileronL) acParts.aileronL.rotation.z = -ctrl.roll * 0.44;
if (acParts.aileronR) acParts.aileronR.rotation.z = ctrl.roll * 0.44;
if (acParts.elevatorL) acParts.elevatorL.rotation.z = -ctrl.pitch * 0.42;
if (acParts.elevatorR) acParts.elevatorR.rotation.z = -ctrl.pitch * 0.42;
if (acParts.rudder) acParts.rudder.rotation.y = ctrl.rudder * 0.42;
const gScale = Math.max(0.01, state.gearAnim * (1 - state.oleoCompression * 0.35));
for (const g of [acParts.gearNose, acParts.gearMainL, acParts.gearMainR]) {
if (!g) continue;
g.visible = state.gearAnim > 0.05;
g.scale.y = gScale;
g.rotation.z = (1 - state.gearAnim) * 1.38;
}
const fanSpin = 28 * state.spool + 3;
if (acParts.fanL) acParts.fanL.rotation.x += fanSpin * 0.016;
if (acParts.fanR) acParts.fanR.rotation.x += (state.engineOut ? 0.15 : fanSpin) * 0.016;
const exOpacity = state.spool > 0.25 ? Math.min(0.58, (state.spool - 0.22) * 0.65) : 0;
if (acParts.exhaustL) {
acParts.exhaustL.material.opacity = exOpacity;
acParts.exhaustL.material.color.setHex(state.rev && state.onGround ? 0x38bdf8 : 0xffa630);
acParts.exhaustL.scale.set(1, 0.5 + state.spool * 1.0, 1);
}
if (acParts.exhaustR) {
acParts.exhaustR.material.opacity = state.engineOut ? 0 : exOpacity;
acParts.exhaustR.material.color.setHex(state.rev && state.onGround ? 0x38bdf8 : 0xffa630);
acParts.exhaustR.scale.set(1, 0.5 + state.spool * 1.0, 1);
}
if (acParts.landingBeam) acParts.landingBeam.visible = state.gearDown;
const blinkOn = Math.floor(simTime * 2.4) % 2 === 0;
for (const s of acParts.strobes) s.visible = blinkOn;
}
function updateEnvironmentVisuals(dt) {
if (radarDish) radarDish.rotation.y += dt * 1.1;
const gsDeg = getGlideSlopeAngleDeg();
for (const p of papiLights) {
p.mat.color.setHex(gsDeg >= p.thresholdDeg ? 0xffffff : 0xff2222);
}
const rabbitIdx = Math.floor((simTime * 18) % alsLights.length);
for (let i = 0; i < alsLights.length; i++) {
const dist = (alsLights.length - 1 - i);
alsLights[i].color.setHex(dist === rabbitIdx ? 0x7dd3fc : 0xfff8dc);
}
for (const c of clouds) {
c.position.x += dt * 3.8;
if (c.position.x > 6800) c.position.x = -9200;
}
if (waterBumpTex) {
waterBumpTex.offset.x = (waterBumpTex.offset.x + dt * 0.018) % 1;
waterBumpTex.offset.y = (waterBumpTex.offset.y + dt * 0.012) % 1;
}
}
function updateCamera(dt) {
if (mode === 'menu') {
menuAngle += dt * 0.11;
const dist = 54;
camera.position.set(
state.x + Math.cos(menuAngle) * dist,
state.y + 13 + Math.sin(menuAngle * 0.5) * 4,
state.z + Math.sin(menuAngle) * dist
);
camera.lookAt(state.x + 8, state.y + 1, state.z);
return;
}
const fwd = new THREE.Vector3(1, 0, 0).applyEuler(aircraft.rotation);
const up = new THREE.Vector3(0, 1, 0).applyEuler(aircraft.rotation);
const shakeX = (Math.random() - 0.5) * state.camShake * 0.55;
const shakeY = (Math.random() - 0.5) * state.camShake * 0.55;
if (cameraIndex === 0) {
camTargetPos.copy(aircraft.position)
.addScaledVector(fwd, -48)
.addScaledVector(new THREE.Vector3(0, 1, 0), 13.5);
camera.position.lerp(camTargetPos, Math.min(1, dt * 6.5));
camera.position.x += shakeX;
camera.position.y += shakeY;
camLookAt.copy(aircraft.position).addScaledVector(fwd, 15);
camera.lookAt(camLookAt);
camera.fov = 56 + Math.min(11, state.ias * 0.09);
camera.updateProjectionMatrix();
} else if (cameraIndex === 1) {
const eye = new THREE.Vector3(11.7, 1.55, 0).applyEuler(aircraft.rotation).add(aircraft.position);
camera.position.copy(eye);
camera.position.x += shakeX * 0.25;
camera.position.y += shakeY * 0.25;
camLookAt.copy(eye).addScaledVector(fwd, 140).addScaledVector(up, -1.6);
camera.lookAt(camLookAt);
camera.fov = 62;
camera.updateProjectionMatrix();
} else if (cameraIndex === 2) {
camera.position.set(160, 52, -195);
camera.lookAt(aircraft.position);
const dist = camera.position.distanceTo(aircraft.position);
camera.fov = Math.max(15, Math.min(54, 1850 / Math.max(40, dist)));
camera.updateProjectionMatrix();
} else {
const wEye = new THREE.Vector3(3.5, 1.85, 12.6).applyEuler(aircraft.rotation).add(aircraft.position);
const wLook = new THREE.Vector3(-0.6, -1.7, 2.2).applyEuler(aircraft.rotation).add(aircraft.position);
camera.position.copy(wEye);
camera.lookAt(wLook);
camera.fov = 56;
camera.updateProjectionMatrix();
}
}
