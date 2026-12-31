'use strict';

// Realistic noise-based aviation audio engine (ZERO piercing continuous oscillators)
const AudioSys = {
  ctx: null,
  enabled: true,
  initialized: false,
  masterGain: null,
  masterComp: null,
  masterShelf: null,

  // Layered noise engine nodes
  rumbleFilter: null,
  rumbleGain: null,
  textureFilter: null,
  textureGain: null,
  abFilter: null,
  abGain: null,
  windFilter: null,
  windGain: null,

  // Sub-audible / bass LFO for piston blade-pass modulation ONLY (24-85 Hz)
  propLfo: null,
  propLfoGain: null,

  alertCooldowns: {},
  lastCalloutAlt: 99999,
  currentAudioType: 'airliner',

  createBrownNoiseBuffer(ctx, durationSec = 3) {
    const bufSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.024 * white) / 1.024;
      out[i] = last * 3.2;
    }
    // Gentle loop crossfade (first/last 1024 samples) to prevent seam clicks
    const fade = Math.min(1024, Math.floor(bufSize / 8));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      out[bufSize - fade + i] = out[bufSize - fade + i] * (1 - t) + out[i] * t;
    }
    return buffer;
  },

  createPinkNoiseBuffer(ctx, durationSec = 3) {
    const bufSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
      b6 = white * 0.115926;
    }
    const fade = Math.min(1024, Math.floor(bufSize / 8));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      out[bufSize - fade + i] = out[bufSize - fade + i] * (1 - t) + out[i] * t;
    }
    return buffer;
  },

  createSoftSaturationCurve(amount = 3.0) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  },

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();

      // Master safety chain: gentle low-pass shelf + DynamicsCompressor -> masterGain
      this.masterShelf = this.ctx.createBiquadFilter();
      this.masterShelf.type = 'lowpass';
      this.masterShelf.frequency.value = 1450;
      this.masterShelf.Q.value = 0.55;

      this.masterComp = this.ctx.createDynamicsCompressor();
      this.masterComp.threshold.value = -16;
      this.masterComp.knee.value = 18;
      this.masterComp.ratio.value = 3.2;
      this.masterComp.attack.value = 0.012;
      this.masterComp.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.42 : 0;

      this.masterShelf.connect(this.masterComp);
      this.masterComp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const brownBuf = this.createBrownNoiseBuffer(this.ctx, 3);
      const pinkBuf = this.createPinkNoiseBuffer(this.ctx, 3);

      // 1. Deep brown-noise core rumble (prop / turbofan / jet exhaust base)
      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = brownBuf;
      rumbleSrc.loop = true;
      this.rumbleFilter = this.ctx.createBiquadFilter();
      this.rumbleFilter.type = 'lowpass';
      this.rumbleFilter.frequency.value = 120;
      this.rumbleFilter.Q.value = 0.7;
      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0;
      rumbleSrc.connect(this.rumbleFilter);
      this.rumbleFilter.connect(this.rumbleGain);
      this.rumbleGain.connect(this.masterShelf);
      rumbleSrc.start();

      // Subtle low-frequency blade-pass LFO strictly for piston prop (24-85 Hz)
      this.propLfo = this.ctx.createOscillator();
      this.propLfo.type = 'sine';
      this.propLfo.frequency.value = 34;
      this.propLfoGain = this.ctx.createGain();
      this.propLfoGain.gain.value = 0; // 0 for jets, active only for prop
      this.propLfo.connect(this.propLfoGain);
      this.propLfoGain.connect(this.rumbleGain.gain);
      this.propLfo.start();

      // 2. Warm pink-noise broadband air/fan texture
      const texSrc = this.ctx.createBufferSource();
      texSrc.buffer = pinkBuf;
      texSrc.loop = true;
      this.textureFilter = this.ctx.createBiquadFilter();
      this.textureFilter.type = 'bandpass';
      this.textureFilter.frequency.value = 260;
      this.textureFilter.Q.value = 0.55;
      this.textureGain = this.ctx.createGain();
      this.textureGain.gain.value = 0;
      texSrc.connect(this.textureFilter);
      this.textureFilter.connect(this.textureGain);
      this.textureGain.connect(this.masterShelf);
      texSrc.start();

      // 3. Heavy afterburner / reverse-thrust roar layer (saturated brown noise)
      const abSrc = this.ctx.createBufferSource();
      abSrc.buffer = brownBuf;
      abSrc.loop = true;
      this.abFilter = this.ctx.createBiquadFilter();
      this.abFilter.type = 'lowpass';
      this.abFilter.frequency.value = 220;
      this.abFilter.Q.value = 0.85;
      const abShape = this.ctx.createWaveShaper();
      abShape.curve = this.createSoftSaturationCurve(2.6);
      this.abGain = this.ctx.createGain();
      this.abGain.gain.value = 0;
      abSrc.connect(this.abFilter);
      this.abFilter.connect(abShape);
      abShape.connect(this.abGain);
      this.abGain.connect(this.masterShelf);
      abSrc.start();

      // 4. Smooth airy wind-rush layer (pink noise bandpass)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = pinkBuf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 320;
      this.windFilter.Q.value = 0.45;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterShelf);
      windSrc.start();

      this.initialized = true;
      this.setAircraftType(this.currentAudioType);
    } catch (e) {
      this.initialized = false;
    }
  },

  setEnabled(on) {
    this.enabled = !!on;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.42 : 0, this.ctx.currentTime, 0.06);
    }
  },

  setAircraftType(type) {
    this.currentAudioType = type;
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (type !== 'prop' && this.propLfoGain) {
      this.propLfoGain.gain.setTargetAtTime(0, now, 0.08);
    }
  },

  silenceAll(tau = 0.09) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.rumbleGain) this.rumbleGain.gain.setTargetAtTime(0, now, tau);
    if (this.propLfoGain) this.propLfoGain.gain.setTargetAtTime(0, now, tau);
    if (this.textureGain) this.textureGain.gain.setTargetAtTime(0, now, tau);
    if (this.abGain) this.abGain.gain.setTargetAtTime(0, now, tau);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, tau);
  },

  update(st, ac) {
    if (!this.initialized || !this.ctx || !this.enabled || st.mode !== 'playing') {
      this.silenceAll(0.09);
      return;
    }

    const now = this.ctx.currentTime;
    const pwr = st.engineOut ? 0 : clamp((st.n1 - 12) / 90, 0, 1.35);
    const cockpitDim = st.cameraIndex === 1 ? 0.62 : 1.0;

    if (ac.audioType === 'prop') {
      // Cessna 172: warm deep piston rumble + soft 28-85 Hz blade-pass modulation
      const rpmFreq = 28 + Math.min(1, pwr) * 57;
      this.propLfo.frequency.setTargetAtTime(rpmFreq, now, 0.08);
      this.rumbleFilter.frequency.setTargetAtTime(75 + pwr * 105, now, 0.09);
      this.rumbleFilter.Q.setTargetAtTime(0.85, now, 0.1);
      const baseRumble = st.engineOut ? 0 : (0.14 + pwr * 0.24) * cockpitDim;
      this.rumbleGain.gain.setTargetAtTime(baseRumble, now, 0.09);
      this.propLfoGain.gain.setTargetAtTime(st.engineOut ? 0 : baseRumble * 0.24, now, 0.09);

      // Gentle airflow / exhaust hiss
      this.textureFilter.frequency.setTargetAtTime(160 + pwr * 260, now, 0.1);
      this.textureFilter.Q.setTargetAtTime(0.55, now, 0.1);
      this.textureGain.gain.setTargetAtTime(st.engineOut ? 0 : (0.025 + pwr * 0.065) * cockpitDim, now, 0.1);
      this.abGain.gain.setTargetAtTime(0, now, 0.08);
    } else if (ac.audioType === 'fighter') {
      // F-16C / F-22: powerful deep jet exhaust roar + mid-band textured roar + AB crackle
      this.propLfoGain.gain.setTargetAtTime(0, now, 0.08);
      const abOn = !!(st.abActive && !st.engineOut);
      this.rumbleFilter.frequency.setTargetAtTime(60 + pwr * 340 + (abOn ? 80 : 0), now, 0.09);
      this.rumbleFilter.Q.setTargetAtTime(0.75, now, 0.1);
      this.rumbleGain.gain.setTargetAtTime(st.engineOut ? 0 : (0.12 + pwr * 0.30) * cockpitDim, now, 0.09);

      this.textureFilter.frequency.setTargetAtTime(200 + pwr * 620 + (abOn ? 100 : 0), now, 0.1);
      this.textureFilter.Q.setTargetAtTime(0.6, now, 0.1);
      this.textureGain.gain.setTargetAtTime(st.engineOut ? 0 : (0.04 + pwr * 0.16) * cockpitDim, now, 0.1);

      this.abFilter.frequency.setTargetAtTime(abOn ? 360 : 140, now, 0.09);
      this.abGain.gain.setTargetAtTime(abOn ? 0.34 * cockpitDim : 0, now, 0.09);
    } else {
      // A320neo: smooth deep broadband turbofan roar (75-380 Hz) + soft fan air-rush (160-520 Hz)
      this.propLfoGain.gain.setTargetAtTime(0, now, 0.08);
      const revOn = !!(st.revActive && !st.engineOut);
      this.rumbleFilter.frequency.setTargetAtTime(75 + pwr * 290 + (revOn ? 45 : 0), now, 0.12);
      this.rumbleFilter.Q.setTargetAtTime(0.65, now, 0.12);
      this.rumbleGain.gain.setTargetAtTime(st.engineOut ? 0 : (0.10 + pwr * 0.28) * cockpitDim, now, 0.12);

      this.textureFilter.frequency.setTargetAtTime(160 + pwr * 340, now, 0.12);
      this.textureFilter.Q.setTargetAtTime(0.5, now, 0.12);
      this.textureGain.gain.setTargetAtTime(st.engineOut ? 0 : (0.03 + pwr * 0.095) * cockpitDim, now, 0.12);

      this.abFilter.frequency.setTargetAtTime(revOn ? 290 : 120, now, 0.1);
      this.abGain.gain.setTargetAtTime(revOn ? 0.26 * cockpitDim : 0, now, 0.1);
    }

    // Smooth airy wind rush scaling gently with IAS (never harsh)
    const spdFrac = clamp(st.ias / Math.max(120, ac.maxSpeedKts), 0, 1.15);
    this.windFilter.frequency.setTargetAtTime(200 + spdFrac * 480, now, 0.12);
    this.windGain.gain.setTargetAtTime(spdFrac * 0.16 * cockpitDim, now, 0.12);

    // Gentle rounded alerts with sensible cooldowns (never piercing)
    if (st.stallWarn) this.playToneCooldown('stall', 310, 0.22, 0.65, 'triangle', 0.09);
    if (st.overspeedWarn) this.playToneCooldown('overspd', 680, 0.08, 0.35, 'sine', 0.06);
    if (st.gearWarn) this.playToneCooldown('gear', 420, 0.20, 0.90, 'sine', 0.075);
    if (st.gpwsWarn === 'PULL UP') {
      this.playToneCooldown('gpws_pu', 460, 0.22, 0.95, 'triangle', 0.095);
      this.speakCooldown('pull_up', 'Pull up', 2.8);
    } else if (st.gpwsWarn === 'SINK RATE') {
      this.playToneCooldown('gpws_sr', 390, 0.18, 1.2, 'sine', 0.08);
      this.speakCooldown('sink_rate', 'Sink rate', 3.2);
    }

    if (!st.onGround && st.vsFpm < -80) {
      const marks = [500, 100, 50, 10];
      for (const m of marks) {
        if (this.lastCalloutAlt > m && st.aglFt <= m) {
          this.speak(String(m));
          break;
        }
      }
    }
    this.lastCalloutAlt = st.aglFt;
  },

  // Rounded envelope tone helper (fade-in + smooth exponential decay to avoid clicks)
  playTone(freq, dur, type = 'sine', vol = 0.09, endFreq = null) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const attack = Math.min(0.018, dur * 0.25);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type === 'sawtooth' || type === 'square' ? 'triangle' : type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(this.masterComp || this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  },

  playToneCooldown(key, freq, dur, cooldownSec, type, vol) {
    const now = performance.now() / 1000;
    if (now - (this.alertCooldowns[key] || 0) < cooldownSec) return;
    this.alertCooldowns[key] = now;
    this.playTone(freq, dur, type, vol);
  },

  speak(text) {
    if (!this.enabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 1.1;
      u.volume = 0.52;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  },

  speakCooldown(key, text, cooldownSec) {
    const now = performance.now() / 1000;
    if (now - (this.alertCooldowns['sp_' + key] || 0) < cooldownSec) return;
    this.alertCooldowns['sp_' + key] = now;
    this.speak(text);
  },

  click() {
    this.playTone(540, 0.045, 'sine', 0.055, 420);
  },

  playGear() {
    this.playTone(115, 0.34, 'triangle', 0.085, 72);
  },

  playFlaps() {
    this.playTone(210, 0.22, 'sine', 0.06, 250);
  },

  playTouchdown(hard = false) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    this.playTone(hard ? 68 : 95, 0.26, 'triangle', hard ? 0.16 : 0.11, 38);
    this.playTone(240, 0.16, 'sine', 0.06, 110);
  },

  playApDisconnect() {
    this.playTone(520, 0.12, 'sine', 0.095, 410);
    setTimeout(() => this.playTone(410, 0.16, 'sine', 0.085, 330), 140);
  },

  playSuccess() {
    this.playTone(440, 0.14, 'sine', 0.09);
    setTimeout(() => this.playTone(554, 0.14, 'sine', 0.09), 115);
    setTimeout(() => this.playTone(659, 0.28, 'sine', 0.10), 230);
  },

  resetCallouts() {
    this.lastCalloutAlt = 99999;
    this.alertCooldowns = {};
    this.silenceAll(0.05);
  }
};
