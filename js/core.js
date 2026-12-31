'use strict';
const RUNWAY = {
length: 2600,
width: 50,
thresholdX: -1250,
aimingX: -950,
endX: 1280,
elevation: 0
};
const FLAP_STAGES = [
{ label: '0°', deg: 0, cl: 0.0, cd: 0.0, noseDown: 0.0, stallKts: 112 },
{ label: '15°', deg: 15, cl: 0.36, cd: 0.028, noseDown: -0.025, stallKts: 103 },
{ label: '30°', deg: 30, cl: 0.64, cd: 0.058, noseDown: -0.045, stallKts: 97 },
{ label: 'FULL', deg: 40, cl: 0.88, cd: 0.098, noseDown: -0.06, stallKts: 93 }
];
const CAMERAS = ['Persecución', 'Cabina / HUD', 'Torre', 'Ala / Tren'];
const MISSIONS = {
takeoff: {
name: 'Despegue libre',
windZ: 0,
engineOut: false,
x: -1160, y: 3.2, z: 0,
speed: 0,
pitch: 0, roll: 0, yaw: 0,
throttle: 0,
trimDeg: 1.5,
gearDown: true,
flapsIdx: 1,
spoilers: false,
rev: false
},
approach: {
name: 'Aproximación final',
windZ: 0,
engineOut: false,
x: -7400, y: 342, z: 0,
speed: 70.5, // ~137 kts Vref
pitch: 0.045, roll: 0, yaw: 0,
throttle: 0.48,
trimDeg: 2.2,
gearDown: true,
flapsIdx: 2,
spoilers: false,
rev: false
},
crosswind: {
name: 'Viento cruzado',
windZ: -9.3, // ~18 kt from South pushing North (-Z)
engineOut: false,
x: -7200, y: 332, z: 42,
speed: 72.5, // ~141 kts
pitch: 0.045, roll: 0, yaw: -0.11, // pre-crabbed
throttle: 0.50,
trimDeg: 2.2,
gearDown: true,
flapsIdx: 2,
spoilers: false,
rev: false
},
engineout: {
name: 'Fallo de motor',
windZ: -3.0,
engineOut: true,
x: -6900, y: 320, z: -18,
speed: 74.5, // ~145 kts
pitch: 0.035, roll: 0, yaw: 0,
throttle: 0.68,
trimDeg: 2.0,
gearDown: true,
flapsIdx: 1,
spoilers: false,
rev: false
}
};
let mode = 'menu';
let currentMissionId = 'takeoff';
let cameraIndex = 0;
let lastTime = 0;
let simTime = 0;
let menuAngle = 0;
const state = {
x: -1160, y: 3.2, z: 0,
vx: 0, vy: 0, vz: 0,
pitch: 0, roll: 0, yaw: 0,
pitchRate: 0, rollRate: 0, yawRate: 0,
pitchTrim: 0.026, // radians
throttle: 0,
spool: 0.22,
rev: false,
flapsIdx: 1,
flapAnim: 15,
gearDown: true,
gearAnim: 1,
spoilers: false,
spoilerAnim: 0,
brakes: false,
onGround: true,
wasOnGround: true,
hasLeftGround: false,
ias: 0,
groundSpeed: 0,
vs: 0,
aoa: 0,
fpa: 0, // flight path angle (rad)
gLoad: 1.0,
peakG: 1.0,
wingFlex: 0,
wingFlexVel: 0,
oleoCompression: 0,
oleoVel: 0,
camShake: 0,
stall: false,
preStall: false,
bankWarn: false,
windZ: 0,
engineOut: false,
touchdownData: null,
crashed: false,
crashReason: '',
stopTimer: 0,
tailstrike: false,
lastCalloutAlt: 9999,
gpwsCooldown: 0
};
const keys = {};
const touchInput = { pitch: 0, roll: 0 };
const gyro = {
enabled: false,
beta0: 0, gamma0: 0,
beta: 0, gamma: 0,
pitch: 0, roll: 0,
hasReading: false
};
const ctrl = { pitch: 0, roll: 0, rudder: 0 };
const threeCanvas = document.getElementById('three-canvas');
const hudCanvas = document.getElementById('hud-canvas');
const hudCtx = hudCanvas.getContext('2d');
const topBar = document.getElementById('top-bar');
const flightControls = document.getElementById('flight-controls');
const menuOverlay = document.getElementById('menu-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const resultOverlay = document.getElementById('result-overlay');
const alertBanner = document.getElementById('alert-banner');
const toastEl = document.getElementById('toast');
const telIas = document.getElementById('tel-ias');
const telAlt = document.getElementById('tel-alt');
const telVs = document.getElementById('tel-vs');
const telHdg = document.getElementById('tel-hdg');
const telN1 = document.getElementById('tel-n1');
const telG = document.getElementById('tel-g');
const telWind = document.getElementById('tel-wind');
const camLabel = document.getElementById('cam-label');
const thrVal = document.getElementById('thr-val');
const thrKnob = document.getElementById('throttle-knob');
const thrTrack = document.getElementById('throttle-track');
const btnRev = document.getElementById('btn-rev');
const btnGear = document.getElementById('btn-gear');
const dotGear = document.getElementById('dot-gear');
const btnFlaps = document.getElementById('btn-flaps');
const flapsVal = document.getElementById('flaps-val');
const btnSpoilers = document.getElementById('btn-spoilers');
const dotSpoilers = document.getElementById('dot-spoilers');
const btnBrake = document.getElementById('btn-brake');
const trimVal = document.getElementById('trim-val');
const btnAudio = document.getElementById('btn-audio');
const btnMenuAudio = document.getElementById('btn-menu-audio');
const btnGyro = document.getElementById('btn-gyro');
const btnGyroCal = document.getElementById('btn-gyro-cal');
const yokePad = document.getElementById('yoke-pad');
const yokeKnob = document.getElementById('yoke-knob');
let toastTimer = null;
function showToast(msg, duration = 2600) {
toastEl.textContent = msg;
toastEl.classList.add('show');
if (toastTimer) clearTimeout(toastTimer);
toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}
const AudioSys = {
ctx: null,
muted: false,
initialized: false,
masterGain: null,
jetNoiseGain: null,
jetFilter: null,
n1Osc: null,
n1Gain: null,
n2Osc: null,
n2Gain: null,
windGain: null,
windFilter: null,
revGain: null,
stallOsc: null,
stallGain: null,
shakerGain: null,
stallPhase: 0,
createNoiseBuffer(ctx) {
const len = ctx.sampleRate * 2;
const buf = ctx.createBuffer(1, len, ctx.sampleRate);
const data = buf.getChannelData(0);
let lastOut = 0;
for (let i = 0; i < len; i++) {
const white = Math.random() * 2 - 1;
data[i] = (lastOut + 0.038 * white) / 1.038;
lastOut = data[i];
data[i] *= 2.8;
}
return buf;
},
init() {
if (this.initialized) {
if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
return;
}
const AudioCtx = window.AudioContext || window.webkitAudioContext;
if (!AudioCtx) return;
try {
this.ctx = new AudioCtx();
this.masterGain = this.ctx.createGain();
this.masterGain.gain.value = this.muted ? 0 : 0.44;
this.masterGain.connect(this.ctx.destination);
const noiseBuf = this.createNoiseBuffer(this.ctx);
const jetSrc = this.ctx.createBufferSource();
jetSrc.buffer = noiseBuf;
jetSrc.loop = true;
this.jetFilter = this.ctx.createBiquadFilter();
this.jetFilter.type = 'lowpass';
this.jetFilter.frequency.value = 160;
this.jetNoiseGain = this.ctx.createGain();
this.jetNoiseGain.gain.value = 0;
jetSrc.connect(this.jetFilter);
this.jetFilter.connect(this.jetNoiseGain);
this.jetNoiseGain.connect(this.masterGain);
jetSrc.start();
this.n1Osc = this.ctx.createOscillator();
this.n1Osc.type = 'sawtooth';
this.n1Osc.frequency.value = 180;
const n1Filter = this.ctx.createBiquadFilter();
n1Filter.type = 'bandpass';
n1Filter.frequency.value = 420;
n1Filter.Q.value = 3.2;
this.n1Gain = this.ctx.createGain();
this.n1Gain.gain.value = 0;
this.n1Osc.connect(n1Filter);
n1Filter.connect(this.n1Gain);
this.n1Gain.connect(this.masterGain);
this.n1Osc.start();
this.n2Osc = this.ctx.createOscillator();
this.n2Osc.type = 'sine';
this.n2Osc.frequency.value = 920;
this.n2Gain = this.ctx.createGain();
this.n2Gain.gain.value = 0;
this.n2Osc.connect(this.n2Gain);
this.n2Gain.connect(this.masterGain);
this.n2Osc.start();
const windSrc = this.ctx.createBufferSource();
windSrc.buffer = noiseBuf;
windSrc.loop = true;
this.windFilter = this.ctx.createBiquadFilter();
this.windFilter.type = 'bandpass';
this.windFilter.frequency.value = 500;
this.windFilter.Q.value = 0.7;
this.windGain = this.ctx.createGain();
this.windGain.gain.value = 0;
windSrc.connect(this.windFilter);
this.windFilter.connect(this.windGain);
this.windGain.connect(this.masterGain);
windSrc.start();
const revSrc = this.ctx.createBufferSource();
revSrc.buffer = noiseBuf;
revSrc.loop = true;
const revFilter = this.ctx.createBiquadFilter();
revFilter.type = 'lowpass';
revFilter.frequency.value = 380;
this.revGain = this.ctx.createGain();
this.revGain.gain.value = 0;
revSrc.connect(revFilter);
revFilter.connect(this.revGain);
this.revGain.connect(this.masterGain);
revSrc.start();
this.stallOsc = this.ctx.createOscillator();
this.stallOsc.type = 'sawtooth';
this.stallOsc.frequency.value = 420;
const stF = this.ctx.createBiquadFilter();
stF.type = 'lowpass';
stF.frequency.value = 1100;
this.stallGain = this.ctx.createGain();
this.stallGain.gain.value = 0;
this.stallOsc.connect(stF);
stF.connect(this.stallGain);
this.stallGain.connect(this.masterGain);
this.stallOsc.start();
const shakerSrc = this.ctx.createBufferSource();
shakerSrc.buffer = noiseBuf;
shakerSrc.loop = true;
const shF = this.ctx.createBiquadFilter();
shF.type = 'bandpass';
shF.frequency.value = 85;
shF.Q.value = 2.0;
this.shakerGain = this.ctx.createGain();
this.shakerGain.gain.value = 0;
shakerSrc.connect(shF);
shF.connect(this.shakerGain);
this.shakerGain.connect(this.masterGain);
shakerSrc.start();
this.initialized = true;
} catch (e) {}
},
setMuted(m) {
this.muted = m;
if (this.masterGain && this.ctx) {
this.masterGain.gain.setTargetAtTime(m ? 0 : 0.44, this.ctx.currentTime, 0.06);
}
btnAudio.textContent = m ? '🔇 Mute' : '🔊 Audio';
btnMenuAudio.textContent = m ? '🔇 Sonido off' : '🔊 Sonido activo';
},
toggleMute() {
this.init();
this.setMuted(!this.muted);
},
update(dt) {
if (!this.initialized || !this.ctx) return;
const t = this.ctx.currentTime;
if (mode !== 'playing') {
this.jetNoiseGain.gain.setTargetAtTime(0.02, t, 0.15);
this.n1Gain.gain.setTargetAtTime(0, t, 0.1);
this.n2Gain.gain.setTargetAtTime(0, t, 0.1);
this.windGain.gain.setTargetAtTime(0.01, t, 0.15);
this.revGain.gain.setTargetAtTime(0, t, 0.1);
this.stallGain.gain.setTargetAtTime(0, t, 0.05);
this.shakerGain.gain.setTargetAtTime(0, t, 0.05);
return;
}
const n1 = Math.max(0.18, Math.min(1.02, state.spool));
const spdFactor = Math.min(1.2, state.ias / 95);
const revActive = state.rev && state.onGround && state.ias > 8;
const inCockpit = cameraIndex === 1;
const extMult = inCockpit ? 0.55 : 1.0;
this.jetFilter.frequency.setTargetAtTime(110 + n1 * 560 + (revActive ? 240 : 0), t, 0.08);
this.jetNoiseGain.gain.setTargetAtTime((0.06 + n1 * 0.44) * extMult, t, 0.08);
this.n1Osc.frequency.setTargetAtTime(115 + n1 * 290, t, 0.08);
this.n1Gain.gain.setTargetAtTime((0.012 + n1 * 0.048) * extMult, t, 0.08);
this.n2Osc.frequency.setTargetAtTime(640 + n1 * 960, t, 0.1);
this.n2Gain.gain.setTargetAtTime((0.004 + n1 * 0.016) * (inCockpit ? 0.4 : 1.0), t, 0.1);
this.windFilter.frequency.setTargetAtTime(280 + spdFactor * 980, t, 0.1);
this.windGain.gain.setTargetAtTime(spdFactor * spdFactor * (state.gearDown ? 0.34 : 0.25), t, 0.1);
this.revGain.gain.setTargetAtTime(revActive ? 0.52 * (0.4 + 0.6 * n1) : 0, t, 0.08);
if (state.stall && !state.onGround && !state.crashed) {
this.stallPhase += dt;
const beep = (Math.sin(this.stallPhase * 19) > 0) ? 0.11 : 0.0;
this.stallGain.gain.setTargetAtTime(beep, t, 0.015);
this.shakerGain.gain.setTargetAtTime(0.28, t, 0.03);
} else if (state.preStall && !state.onGround) {
this.stallGain.gain.setTargetAtTime(0, t, 0.03);
this.shakerGain.gain.setTargetAtTime(0.14, t, 0.05);
} else {
this.stallGain.gain.setTargetAtTime(0, t, 0.03);
this.shakerGain.gain.setTargetAtTime(0, t, 0.05);
}
},
playGearClunk(down) {
if (!this.initialized || this.muted || !this.ctx) return;
const t = this.ctx.currentTime;
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'triangle';
osc.frequency.setValueAtTime(down ? 175 : 130, t);
osc.frequency.exponentialRampToValueAtTime(down ? 55 : 220, t + 0.42);
gain.gain.setValueAtTime(0.26, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
osc.connect(gain);
gain.connect(this.masterGain);
osc.start(t);
osc.stop(t + 0.5);
},
playFlapMotor() {
if (!this.initialized || this.muted || !this.ctx) return;
const t = this.ctx.currentTime;
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'sine';
osc.frequency.setValueAtTime(310, t);
osc.frequency.linearRampToValueAtTime(340, t + 0.35);
gain.gain.setValueAtTime(0.06, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
osc.connect(gain);
gain.connect(this.masterGain);
osc.start(t);
osc.stop(t + 0.42);
},
playTouchdown(intensity) {
if (!this.initialized || this.muted || !this.ctx) return;
const t = this.ctx.currentTime;
const vol = Math.min(0.95, Math.max(0.22, intensity));
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'triangle';
osc.frequency.setValueAtTime(108, t);
osc.frequency.exponentialRampToValueAtTime(28, t + 0.34);
gain.gain.setValueAtTime(vol * 0.85, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
osc.connect(gain);
gain.connect(this.masterGain);
osc.start(t);
osc.stop(t + 0.4);
const chirp = this.ctx.createOscillator();
const cGain = this.ctx.createGain();
chirp.type = 'sawtooth';
chirp.frequency.setValueAtTime(2100, t);
chirp.frequency.exponentialRampToValueAtTime(920, t + 0.16);
cGain.gain.setValueAtTime(vol * 0.13, t);
cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
chirp.connect(cGain);
cGain.connect(this.masterGain);
chirp.start(t);
chirp.stop(t + 0.2);
},
playGPWSCallout(text) {
if (this.muted) return;
try {
if ('speechSynthesis' in window) {
window.speechSynthesis.cancel();
const u = new SpeechSynthesisUtterance(text);
u.lang = 'en-US';
u.rate = 1.18;
u.pitch = 0.88;
u.volume = 0.85;
window.speechSynthesis.speak(u);
return;
}
} catch (e) {}
if (!this.initialized || !this.ctx) return;
const t = this.ctx.currentTime;
const osc = this.ctx.createOscillator();
const gain = this.ctx.createGain();
osc.type = 'sine';
osc.frequency.value = text === 'Retard' ? 660 : 880;
gain.gain.setValueAtTime(0.08, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
osc.connect(gain);
gain.connect(this.masterGain);
osc.start(t);
osc.stop(t + 0.2);
}
};
