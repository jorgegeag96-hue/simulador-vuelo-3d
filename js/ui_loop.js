function drawHUD() {
const w = hudCanvas.width;
const h = hudCanvas.height;
hudCtx.clearRect(0, 0, w, h);
if (mode !== 'playing') return;
const kts = Math.round(state.ias * 1.94384);
const altFt = Math.max(0, Math.round((state.y - 3.2) * 3.28084));
const vsFpm = Math.round(state.vs * 196.85);
const hdgDeg = Math.round((90 - state.yaw * 180 / Math.PI + 3600) % 360);
const windKts = Math.round(Math.abs(state.windZ) * 1.94384);
telIas.textContent = `${kts} kt`;
telAlt.textContent = `${altFt} ft`;
telVs.textContent = `${vsFpm >= 0 ? '+' : ''}${vsFpm}`;
telVs.className = 'tel-val ' + (vsFpm < -600 ? 'red' : (vsFpm < -350 ? 'amber' : ''));
telHdg.textContent = `${String(hdgDeg).padStart(3, '0')}°`;
telN1.textContent = `${Math.round(state.spool * 100)}%`;
telG.textContent = `${state.gLoad.toFixed(1)}`;
telWind.textContent = windKts > 0 ? `${windKts} kt ⇄` : 'Calma';
if (state.stall && !state.onGround) {
alertBanner.className = 'stall';
alertBanner.textContent = '⚠ STALL — BAJA EL MORRO / +N1';
} else if (state.bankWarn) {
alertBanner.className = 'warning';
alertBanner.textContent = '⚠ BANK ANGLE — ALABEO ALTO';
} else if (!state.gearDown && !state.onGround && altFt < 600 && state.vs < -1) {
alertBanner.className = 'warning';
alertBanner.textContent = '⚠ TOO LOW — TREN ARRIBA';
} else {
alertBanner.className = '';
alertBanner.textContent = '';
}
if (cameraIndex === 1) {
const cx = w / 2, cy = h / 2;
hudCtx.save();
hudCtx.fillStyle = 'rgba(10, 14, 20, 0.88)';
hudCtx.beginPath();
hudCtx.moveTo(0, h);
hudCtx.lineTo(0, h * 0.78);
hudCtx.quadraticCurveTo(cx, h * 0.69, w, h * 0.78);
hudCtx.lineTo(w, h);
hudCtx.closePath();
hudCtx.fill();
hudCtx.strokeStyle = 'rgba(12, 18, 26, 0.85)';
hudCtx.lineWidth = Math.max(12, w * 0.015);
hudCtx.beginPath();
hudCtx.moveTo(w * 0.08, 0); hudCtx.lineTo(0, h * 0.78);
hudCtx.moveTo(w * 0.92, 0); hudCtx.lineTo(w, h * 0.78);
hudCtx.stroke();
hudCtx.restore();
const hudCol = state.stall ? '#f87171' : '#34d399';
hudCtx.save();
hudCtx.strokeStyle = hudCol;
hudCtx.fillStyle = hudCol;
hudCtx.lineWidth = 2;
hudCtx.font = 'bold 13px ui-monospace, Menlo, monospace';
hudCtx.textAlign = 'center';
hudCtx.save();
hudCtx.beginPath();
hudCtx.rect(cx - 175, cy - 145, 350, 290);
hudCtx.clip();
hudCtx.translate(cx, cy);
hudCtx.rotate(-state.roll);
const pxPerDeg = 7.0;
const pitchDeg = state.pitch * (180 / Math.PI);
const offsetY = pitchDeg * pxPerDeg;
hudCtx.beginPath();
hudCtx.moveTo(-150, offsetY); hudCtx.lineTo(-34, offsetY);
hudCtx.moveTo(34, offsetY); hudCtx.lineTo(150, offsetY);
hudCtx.stroke();
for (let d = -20; d <= 20; d += 5) {
if (d === 0) continue;
const y = offsetY - d * pxPerDeg;
const half = Math.abs(d) % 10 === 0 ? 54 : 30;
hudCtx.setLineDash(d < 0 ? [6, 4] : []);
hudCtx.beginPath();
hudCtx.moveTo(-half, y); hudCtx.lineTo(-14, y);
hudCtx.moveTo(14, y); hudCtx.lineTo(half, y);
hudCtx.stroke();
hudCtx.setLineDash([]);
hudCtx.fillText(`${d}`, -half - 16, y + 4);
hudCtx.fillText(`${d}`, half + 16, y + 4);
}
const aoaDeg = state.aoa * (180 / Math.PI);
const fpmY = aoaDeg * pxPerDeg;
hudCtx.strokeStyle = '#a7f3d0';
hudCtx.beginPath();
hudCtx.arc(0, fpmY, 8, 0, Math.PI * 2);
hudCtx.moveTo(-18, fpmY); hudCtx.lineTo(-8, fpmY);
hudCtx.moveTo(8, fpmY); hudCtx.lineTo(18, fpmY);
hudCtx.moveTo(0, fpmY - 8); hudCtx.lineTo(0, fpmY - 15);
hudCtx.stroke();
hudCtx.restore();
hudCtx.beginPath();
hudCtx.moveTo(cx - 26, cy); hudCtx.lineTo(cx - 9, cy); hudCtx.lineTo(cx - 9, cy + 7);
hudCtx.moveTo(cx + 26, cy); hudCtx.lineTo(cx + 9, cy); hudCtx.lineTo(cx + 9, cy + 7);
hudCtx.stroke();
hudCtx.strokeRect(cx - 220, cy - 19, 68, 38);
hudCtx.fillText(`${kts}`, cx - 186, cy + 5);
hudCtx.fillText('KTS', cx - 186, cy - 28);
hudCtx.strokeRect(cx + 152, cy - 19, 76, 38);
hudCtx.fillText(`${altFt}`, cx + 190, cy + 5);
hudCtx.fillText('FT', cx + 190, cy - 28);
hudCtx.strokeRect(cx - 34, cy - 176, 68, 26);
hudCtx.fillText(`${String(hdgDeg).padStart(3, '0')}°`, cx, cy - 158);
hudCtx.font = 'bold 11px ui-monospace, Menlo, monospace';
hudCtx.fillStyle = '#bae6fd';
hudCtx.fillText(
`N1 ${Math.round(state.spool * 100)}%   FLAP ${FLAP_STAGES[state.flapsIdx].label}   GEAR ${state.gearDown ? 'DN' : 'UP'}   TRIM ${(state.pitchTrim * 180 / Math.PI).toFixed(1)}°`,
cx,
cy + 162
);
if (state.x < RUNWAY.aimingX && state.x > -10000) {
const gsErr = getGlideSlopeAngleDeg() - 3.0;
const locErr = state.z / Math.max(400, RUNWAY.aimingX - state.x) * 40;
const gsY = cy + Math.max(-72, Math.min(72, gsErr * 36));
hudCtx.strokeStyle = '#38bdf8';
hudCtx.beginPath(); hudCtx.moveTo(cx + 126, cy - 72); hudCtx.lineTo(cx + 126, cy + 72); hudCtx.stroke();
hudCtx.fillStyle = '#fbbf24';
hudCtx.beginPath(); hudCtx.arc(cx + 126, gsY, 5, 0, Math.PI * 2); hudCtx.fill();
const locX = cx - Math.max(-82, Math.min(82, locErr * 30));
hudCtx.strokeStyle = '#38bdf8';
hudCtx.beginPath(); hudCtx.moveTo(cx - 82, cy + 126); hudCtx.lineTo(cx + 82, cy + 126); hudCtx.stroke();
hudCtx.fillStyle = '#fbbf24';
hudCtx.beginPath(); hudCtx.arc(locX, cy + 126, 5, 0, Math.PI * 2); hudCtx.fill();
}
hudCtx.restore();
} else if (!state.onGround && state.x < RUNWAY.aimingX && state.x > -9500) {
const distNm = ((RUNWAY.thresholdX - state.x) / 1852).toFixed(1);
const gsDeg = getGlideSlopeAngleDeg();
hudCtx.save();
hudCtx.font = 'bold 12px ui-monospace, Menlo, monospace';
hudCtx.textAlign = 'center';
hudCtx.fillStyle = 'rgba(8, 15, 26, 0.68)';
const bx = w / 2 - 116, by = 66;
if (hudCtx.roundRect) {
hudCtx.beginPath(); hudCtx.roundRect(bx, by, 232, 26, 8); hudCtx.fill();
} else {
hudCtx.fillRect(bx, by, 232, 26);
}
hudCtx.fillStyle = Math.abs(gsDeg - 3.0) < 0.45 ? '#34d399' : '#fbbf24';
hudCtx.fillText(`ILS 09 · ${distNm} NM · GS ${gsDeg.toFixed(1)}°`, w / 2, by + 17);
hudCtx.restore();
}
}
function updateThrottleUI() {
if (state.rev) {
thrVal.textContent = 'REV';
thrVal.classList.add('rev');
thrKnob.style.bottom = '10%';
} else {
thrVal.textContent = `${Math.round(state.throttle * 100)}%`;
thrVal.classList.remove('rev');
thrKnob.style.bottom = `${20 + state.throttle * 80}%`;
}
btnRev.classList.toggle('amber', state.rev);
}
function updateTrimUI() {
trimVal.textContent = `${(state.pitchTrim * 180 / Math.PI).toFixed(1)}°`;
}
function updateControlsUI() {
updateThrottleUI();
updateTrimUI();
btnGear.classList.toggle('on', state.gearDown);
dotGear.className = 'dot ' + (state.gearDown ? 'green' : 'amber');
flapsVal.textContent = FLAP_STAGES[state.flapsIdx].label;
btnSpoilers.classList.toggle('amber', state.spoilers);
dotSpoilers.className = 'dot ' + (state.spoilers ? 'amber' : '');
btnBrake.classList.toggle('brake-active', state.brakes);
camLabel.textContent = CAMERAS[cameraIndex];
}
window.addEventListener('keydown', (e) => {
if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
keys[e.code] = true;
if (mode === 'playing') {
if (e.code === 'KeyF') {
state.flapsIdx = (state.flapsIdx + 1) % FLAP_STAGES.length;
AudioSys.playFlapMotor();
updateControlsUI();
showToast(`Flaps: ${FLAP_STAGES[state.flapsIdx].label}`, 1200);
} else if (e.code === 'KeyG') {
state.gearDown = !state.gearDown;
AudioSys.playGearClunk(state.gearDown);
updateControlsUI();
showToast(state.gearDown ? 'Tren extendido' : 'Tren retraído', 1400);
} else if (e.code === 'KeyB') {
state.spoilers = !state.spoilers;
updateControlsUI();
showToast(state.spoilers ? 'Aerofrenos desplegados' : 'Aerofrenos retraídos', 1200);
} else if (e.code === 'KeyR') {
state.rev = !state.rev;
updateControlsUI();
showToast(state.rev ? 'Reversa armada' : 'Reversa desactivada', 1200);
} else if (e.code === 'KeyC') {
cameraIndex = (cameraIndex + 1) % CAMERAS.length;
updateControlsUI();
} else if (e.code === 'KeyP') {
togglePause();
}
} else if (mode === 'paused' && e.code === 'KeyP') {
togglePause();
}
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
document.querySelectorAll('.mission-card').forEach((card) => {
card.addEventListener('click', () => {
AudioSys.init();
loadMission(card.getAttribute('data-mission'));
});
});
document.getElementById('btn-cam').addEventListener('click', () => {
cameraIndex = (cameraIndex + 1) % CAMERAS.length;
updateControlsUI();
});
btnAudio.addEventListener('click', () => AudioSys.toggleMute());
btnMenuAudio.addEventListener('click', () => AudioSys.toggleMute());
function togglePause() {
if (mode === 'playing') {
mode = 'paused';
pauseOverlay.classList.add('active');
} else if (mode === 'paused') {
mode = 'playing';
pauseOverlay.classList.remove('active');
lastTime = performance.now();
}
}
document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-restart').addEventListener('click', () => loadMission(currentMissionId));
document.getElementById('btn-pause-restart').addEventListener('click', () => loadMission(currentMissionId));
document.getElementById('btn-res-retry').addEventListener('click', () => loadMission(currentMissionId));
function goToMenu() {
mode = 'menu';
topBar.classList.remove('active');
flightControls.classList.remove('active');
pauseOverlay.classList.remove('active');
resultOverlay.classList.remove('active');
menuOverlay.classList.add('active');
alertBanner.className = '';
}
document.getElementById('btn-menu').addEventListener('click', goToMenu);
document.getElementById('btn-pause-menu').addEventListener('click', goToMenu);
document.getElementById('btn-res-menu').addEventListener('click', goToMenu);
btnGear.addEventListener('click', () => {
state.gearDown = !state.gearDown;
AudioSys.playGearClunk(state.gearDown);
updateControlsUI();
});
btnFlaps.addEventListener('click', () => {
state.flapsIdx = (state.flapsIdx + 1) % FLAP_STAGES.length;
AudioSys.playFlapMotor();
updateControlsUI();
});
btnSpoilers.addEventListener('click', () => {
state.spoilers = !state.spoilers;
updateControlsUI();
});
btnRev.addEventListener('click', () => {
state.rev = !state.rev;
updateControlsUI();
});
document.getElementById('btn-trim-down').addEventListener('click', () => {
state.pitchTrim = Math.max(-0.08, state.pitchTrim - 0.01);
updateTrimUI();
});
document.getElementById('btn-trim-up').addEventListener('click', () => {
state.pitchTrim = Math.min(0.12, state.pitchTrim + 0.01);
updateTrimUI();
});
btnBrake.addEventListener('pointerdown', (e) => {
e.preventDefault();
state.brakes = true;
btnBrake.classList.add('brake-active');
});
window.addEventListener('pointerup', () => {
if (state.brakes) {
state.brakes = false;
btnBrake.classList.remove('brake-active');
}
});
let thrDragging = false;
function handleThrottlePointer(clientY) {
const rect = thrTrack.getBoundingClientRect();
let ratio = (rect.bottom - clientY) / rect.height;
ratio = Math.max(0, Math.min(1, ratio));
if (ratio < 0.2) {
state.rev = true;
state.throttle = (0.2 - ratio) / 0.2;
} else {
state.rev = false;
state.throttle = (ratio - 0.2) / 0.8;
}
updateThrottleUI();
}
thrTrack.addEventListener('pointerdown', (e) => {
e.preventDefault();
thrDragging = true;
thrTrack.setPointerCapture(e.pointerId);
handleThrottlePointer(e.clientY);
});
thrTrack.addEventListener('pointermove', (e) => { if (thrDragging) handleThrottlePointer(e.clientY); });
thrTrack.addEventListener('pointerup', () => { thrDragging = false; });
thrTrack.addEventListener('pointercancel', () => { thrDragging = false; });
let yokeDragging = false;
function updateYoke(clientX, clientY) {
const rect = yokePad.getBoundingClientRect();
const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
const maxR = rect.width * 0.36;
let dx = clientX - cx, dy = clientY - cy;
const dist = Math.hypot(dx, dy);
if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
yokeKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
touchInput.roll = dx / maxR;
touchInput.pitch = dy / maxR;
}
yokePad.addEventListener('pointerdown', (e) => {
e.preventDefault();
yokeDragging = true;
yokePad.setPointerCapture(e.pointerId);
updateYoke(e.clientX, e.clientY);
});
yokePad.addEventListener('pointermove', (e) => { if (yokeDragging) updateYoke(e.clientX, e.clientY); });
const resetYoke = () => {
yokeDragging = false;
touchInput.roll = 0; touchInput.pitch = 0;
yokeKnob.style.transform = 'translate(-50%, -50%)';
};
yokePad.addEventListener('pointerup', resetYoke);
yokePad.addEventListener('pointercancel', resetYoke);
function onDeviceOrientation(e) {
if (e.beta === null || e.gamma === null) return;
gyro.hasReading = true;
gyro.beta = e.beta; gyro.gamma = e.gamma;
if (!gyro.enabled) return;
let dPitch = (gyro.beta - gyro.beta0) / 28;
let dRoll = (gyro.gamma - gyro.gamma0) / 30;
const orient = (screen.orientation && typeof screen.orientation.angle === 'number')
? screen.orientation.angle
: (typeof window.orientation === 'number' ? window.orientation : 0);
if (orient === 90) { const t = dPitch; dPitch = -dRoll; dRoll = t; }
else if (orient === -90 || orient === 270) { const t = dPitch; dPitch = dRoll; dRoll = -t; }
gyro.pitch = Math.max(-1, Math.min(1, dPitch));
gyro.roll = Math.max(-1, Math.min(1, dRoll));
}
btnGyro.addEventListener('click', async () => {
if (gyro.enabled) {
gyro.enabled = false;
gyro.pitch = 0; gyro.roll = 0;
btnGyro.textContent = 'Activar giroscopio';
btnGyro.classList.remove('active');
btnGyroCal.style.display = 'none';
showToast('Giroscopio desactivado.');
return;
}
if (typeof DeviceOrientationEvent === 'undefined') {
showToast('Giroscopio no compatible en este dispositivo. Usa el mando táctil o teclado.');
return;
}
try {
if (typeof DeviceOrientationEvent.requestPermission === 'function') {
const perm = await DeviceOrientationEvent.requestPermission();
if (perm !== 'granted') { showToast('Permiso de giroscopio denegado.'); return; }
}
window.addEventListener('deviceorientation', onDeviceOrientation);
gyro.enabled = true;
gyro.beta0 = gyro.hasReading ? gyro.beta : 0;
gyro.gamma0 = gyro.hasReading ? gyro.gamma : 0;
btnGyro.textContent = 'Giroscopio ON';
btnGyro.classList.add('active');
btnGyroCal.style.display = 'inline-block';
showToast('Giroscopio activado. Pulsa "Calibrar neutro" para ajustar tu postura.');
setTimeout(() => {
if (gyro.enabled && !gyro.hasReading) {
showToast('No se detectan sensores de inclinación (usa teclado o mando táctil).');
}
}, 1500);
} catch (err) {
showToast('No se pudo activar el giroscopio en este navegador.');
}
});
btnGyroCal.addEventListener('click', () => {
gyro.beta0 = gyro.beta; gyro.gamma0 = gyro.gamma;
showToast('Posición neutra calibrada.');
});
function handleResize() {
const w = window.innerWidth, h = window.innerHeight;
camera.aspect = w / h;
camera.updateProjectionMatrix();
renderer.setSize(w, h);
hudCanvas.width = w;
hudCanvas.height = h;
}
window.addEventListener('resize', handleResize);
handleResize();
function animate(now) {
requestAnimationFrame(animate);
if (!lastTime) lastTime = now;
const dt = Math.min((now - lastTime) / 1000, 0.05);
lastTime = now;
simTime += dt;
if (mode === 'playing') {
stepPhysics(dt * 0.5);
stepPhysics(dt * 0.5);
syncAircraftTransform();
}
updateSmoke(dt);
updateEnvironmentVisuals(dt);
updateCamera(dt);
AudioSys.update(dt);
drawHUD();
renderer.render(scene, camera);
}
syncAircraftTransform();
updateControlsUI();
requestAnimationFrame(animate);
