'use strict';

const AudioSys = {
  ctx: null,
  enabled: true,
  initialized: false,
  masterGain: null,
  engOsc1: null,
  engOsc2: null,
  engGain: null,
  windGain: null,
  windFilter: null,
  abGain: null,
  abFilter: null,
  alertCooldowns: {},
  lastCalloutAlt: 99999,
  currentAudioType: 'airliner',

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
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.36 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.engGain = this.ctx.createGain();
      this.engGain.gain.value = 0.0;
      this.engFilter = this.ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 420;
      this.engGain.connect(this.engFilter);
      this.engFilter.connect(this.masterGain);

      this.engOsc1 = this.ctx.createOscillator();
      this.engOsc1.type = 'sawtooth';
      this.engOsc1.frequency.value = 60;
      this.engOsc1.connect(this.engGain);
      this.engOsc1.start();

      this.engOsc2 = this.ctx.createOscillator();
      this.engOsc2.type = 'triangle';
      this.engOsc2.frequency.value = 180;
      this.engOsc2.connect(this.engGain);
      this.engOsc2.start();

      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 500;
      this.windFilter.Q.value = 0.8;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      const abSrc = this.ctx.createBufferSource();
      abSrc.buffer = noiseBuf;
      abSrc.loop = true;
      this.abFilter = this.ctx.createBiquadFilter();
      this.abFilter.type = 'lowpass';
      this.abFilter.frequency.value = 260;
      this.abGain = this.ctx.createGain();
      this.abGain.gain.value = 0;
      abSrc.connect(this.abFilter);
      this.abFilter.connect(this.abGain);
      this.abGain.connect(this.masterGain);
      abSrc.start();

      this.initialized = true;
      this.setAircraftType(this.currentAudioType);
    } catch (e) {
      this.initialized = false;
    }
  },

  setEnabled(on) {
    this.enabled = !!on;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.36 : 0, this.ctx.currentTime, 0.05);
    }
  },

  setAircraftType(type) {
    this.currentAudioType = type;
    if (!this.initialized || !this.engOsc1) return;
    if (type === 'prop') {
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'square';
    } else if (type === 'fighter') {
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'triangle';
    } else {
      this.engOsc1.type = 'triangle';
      this.engOsc2.type = 'sine';
    }
  },

  update(st, ac) {
    if (!this.initialized || !this.ctx || !this.enabled || st.mode !== 'playing') {
      if (this.engGain && this.ctx) {
        this.engGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        this.abGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    const now = this.ctx.currentTime;
    const pwr = st.engineOut ? 0 : clamp(st.n1 / 100, 0, 1.4);
    const cockpitDim = st.cameraIndex === 1 ? 0.58 : 1.0;

    if (ac.audioType === 'prop') {
      this.engOsc1.frequency.setTargetAtTime(42 + pwr * 78, now, 0.06);
      this.engOsc2.frequency.setTargetAtTime(84 + pwr * 156, now, 0.06);
      this.engFilter.frequency.setTargetAtTime(220 + pwr * 480, now, 0.08);
      this.engGain.gain.setTargetAtTime((0.06 + pwr * 0.12) * cockpitDim, now, 0.08);
      this.abGain.gain.setTargetAtTime(0, now, 0.08);
    } else if (ac.audioType === 'fighter') {
      this.engOsc1.frequency.setTargetAtTime(75 + pwr * 145, now, 0.06);
      this.engOsc2.frequency.setTargetAtTime(240 + pwr * 520, now, 0.06);
      this.engFilter.frequency.setTargetAtTime(380 + pwr * 1400, now, 0.08);
      this.engGain.gain.setTargetAtTime((0.05 + pwr * 0.12) * cockpitDim, now, 0.08);
      const abLvl = st.abActive && !st.engineOut ? 0.34 * cockpitDim : 0.09 * pwr * cockpitDim;
      this.abFilter.frequency.setTargetAtTime(st.abActive ? 520 : 210, now, 0.08);
      this.abGain.gain.setTargetAtTime(abLvl, now, 0.08);
    } else {
      this.engOsc1.frequency.setTargetAtTime(58 + pwr * 92, now, 0.08);
      this.engOsc2.frequency.setTargetAtTime(310 + pwr * 620, now, 0.08);
      this.engFilter.frequency.setTargetAtTime(340 + pwr * 900, now, 0.1);
      this.engGain.gain.setTargetAtTime((0.04 + pwr * 0.09) * cockpitDim, now, 0.1);
      this.abGain.gain.setTargetAtTime((st.revActive ? 0.22 : 0.04 * pwr) * cockpitDim, now, 0.08);
    }

    const spdFrac = clamp(st.ias / Math.max(120, ac.maxSpeedKts), 0, 1.2);
    this.windFilter.frequency.setTargetAtTime(280 + spdFrac * 1650, now, 0.08);
    this.windGain.gain.setTargetAtTime(spdFrac * 0.24 * cockpitDim, now, 0.08);

    if (st.stallWarn) this.playToneCooldown('stall', 440, 0.16, 0.36, 'sawtooth', 0.22);
    if (st.overspeedWarn) this.playToneCooldown('overspd', 1480, 0.06, 0.16, 'square', 0.12);
    if (st.gearWarn) this.playToneCooldown('gear', 680, 0.18, 0.55, 'triangle', 0.18);
    if (st.gpwsWarn === 'PULL UP') {
      this.playToneCooldown('gpws_pu', 920, 0.16, 0.65, 'sawtooth', 0.24);
      this.speakCooldown('pull_up', 'Pull up', 2.2);
    } else if (st.gpwsWarn === 'SINK RATE') {
      this.playToneCooldown('gpws_sr', 760, 0.14, 0.9, 'sawtooth', 0.18);
      this.speakCooldown('sink_rate', 'Sink rate', 2.8);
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

  playTone(freq, dur, type = 'sine', vol = 0.16, endFreq = null) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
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
      u.rate = 1.15;
      u.volume = 0.7;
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
    this.playTone(920, 0.04, 'triangle', 0.1, 640);
  },

  playGear() {
    this.playTone(145, 0.36, 'sawtooth', 0.11, 92);
  },

  playFlaps() {
    this.playTone(280, 0.22, 'triangle', 0.09, 340);
  },

  playTouchdown(hard = false) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    this.playTone(hard ? 75 : 110, 0.24, 'sawtooth', hard ? 0.3 : 0.18, 42);
    this.playTone(1800, 0.16, 'triangle', 0.12, 950);
  },

  playApDisconnect() {
    this.playTone(880, 0.12, 'sine', 0.2, 580);
    setTimeout(() => this.playTone(580, 0.16, 'sine', 0.18, 440), 130);
  },

  playSuccess() {
    this.playTone(523, 0.14, 'triangle', 0.18);
    setTimeout(() => this.playTone(659, 0.14, 'triangle', 0.18), 110);
    setTimeout(() => this.playTone(784, 0.28, 'triangle', 0.2), 220);
  },

  resetCallouts() {
    this.lastCalloutAlt = 99999;
  }
};
