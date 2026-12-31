'use strict';

/* ============================================================================
   Simulador de Vuelo 3D — entrada táctil y giroscopio (solo versión móvil)
   Se carga únicamente desde mobile.html: no afecta a la versión de escritorio.
   ========================================================================== */

// ---------- Giroscopio / inclinación del dispositivo ----------
const TiltInput = {
  enabled: false,
  available: false,
  needsPermission: false,
  sensitivity: 1.0,
  deadzone: 0.06,
  centerZero: true,      // usa la orientación actual como posición neutra
  pitchZero: 0,
  rollZero: 0,
  roll: 0,
  pitch: 0,
  _handler: null,
  _orientHandler: null,
  _lastOrientation: 'portrait',

  init() {
    if (typeof window === 'undefined') return;
    const has = ('DeviceOrientationEvent' in window) || ('ondeviceorientation' in window);
    this.available = has;
    this.needsPermission = !!(typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function');
  },

  request() {
    if (!this.available) return Promise.resolve(false);
    if (!this.needsPermission) return Promise.resolve(true);
    return DeviceOrientationEvent.requestPermission()
      .then((state) => state === 'granted')
      .catch(() => false);
  },

  start() {
    if (this.enabled) return;
    this.enabled = true;
    this._orientHandler = () => {
      const a = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      this._lastOrientation = (Math.abs(a) === 90 || Math.abs(a) === 270) ? 'landscape' : 'portrait';
    };
    window.addEventListener('orientationchange', this._orientHandler);
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', this._orientHandler);
    }
    this._handler = (e) => this._onOrientation(e);
    window.addEventListener('deviceorientation', this._handler, true);
    this.recenter();
  },

  stop() {
    if (!this.enabled) return;
    this.enabled = false;
    if (this._handler) window.removeEventListener('deviceorientation', this._handler, true);
    if (this._orientHandler) {
      window.removeEventListener('orientationchange', this._orientHandler);
      if (screen.orientation && screen.orientation.removeEventListener) {
        screen.orientation.removeEventListener('change', this._orientHandler);
      }
    }
    this._handler = null;
    this.roll = 0;
    this.pitch = 0;
    if (typeof state !== 'undefined' && state.controls) {
      state.controls.tiltRoll = 0;
      state.controls.tiltPitch = 0;
    }
  },

  recenter() {
    if (this.enabled) {
      this.pitchZero = this.pitch;
      this.rollZero = this.roll;
    } else {
      this.pitchZero = 0;
      this.rollZero = 0;
    }
    if (typeof showToast === 'function') showToast('Giroscopio centrado');
  },

  _clamp01(v) {
    return Math.max(-1, Math.min(1, v));
  },

  _shape(v) {
    const dz = this.deadzone;
    const sign = v < 0 ? -1 : 1;
    const mag = Math.max(0, Math.abs(v) - dz) / (1 - dz);
    return sign * this._clamp01(mag);
  },

  _onOrientation(e) {
    if (!this.enabled) return;
    const beta = (e.beta === null || e.beta === undefined) ? 0 : e.beta;   // cabeceo  (-180..180)
    const gamma = (e.gamma === null || e.gamma === undefined) ? 0 : e.gamma; // alabeo (-90..90)

    // En vertical el móvil queda casi perpendicular al suelo: se usa gamma para
    // alabeo (giro del teléfono) y beta-90 para cabeceo (inclinarlo adelante/atrás).
    // En horizontal se uses beta para cabeceo y gamma para alabeo.
    const landscape = this._lastOrientation === 'landscape';
    let pitchRaw, rollRaw;
    if (landscape) {
      pitchRaw = beta;
      rollRaw = gamma;
    } else {
      pitchRaw = beta - 90;
      rollRaw = gamma;
    }

    const pv = this.centerZero ? (pitchRaw - this.pitchZero) : pitchRaw;
    const rv = this.centerZero ? (rollRaw - this.rollZero) : rollRaw;

    // Rangos cómodos: ±32° de cabeceo y ±30° de alabeo a fondo.
    this.pitch = this._clamp01(pv / 32);
    this.roll = this._clamp01(rv / 30);

    const shapedPitch = this._shape(this.pitch) * this.sensitivity;
    const shapedRoll = this._shape(this.roll) * this.sensitivity;

    if (typeof state !== 'undefined' && state.controls) {
      // En la palanca el cabeceo positivo es morro ABAJO (misma convención que el joystick)
      state.controls.tiltPitch = this._clamp01(shapedPitch);
      state.controls.tiltRoll = this._clamp01(shapedRoll);
    }
  }
};

// ---------- Aspecto del panel de giroscopio ----------
function updateTiltPanel() {
  const panel = document.getElementById('tilt-panel');
  if (!panel) return;
  panel.classList.toggle('visible', TiltInput.enabled);
  const st = document.getElementById('tilt-state');
  if (st) {
    st.textContent = TiltInput.enabled ? 'GIRO ACTIVO' : 'GIRO APAGADO';
    st.className = 'tilt-state' + (TiltInput.enabled ? ' ok' : '');
  }
  const pBar = document.querySelector('#tilt-panel .tilt-axis.pitch i');
  const rBar = document.querySelector('#tilt-panel .tilt-axis.roll i');
  if (pBar) pBar.style.left = (50 + TiltInput.pitch * 50) + '%';
  if (rBar) rBar.style.left = (50 + TiltInput.roll * 50) + '%';
}

async function toggleTilt() {
  if (!TiltInput.available) {
    if (typeof showToast === 'function') showToast('Este dispositivo no tiene giroscopio disponible');
    return;
  }
  if (!TiltInput.enabled) {
    const ok = await TiltInput.request();
    if (!ok) {
      if (typeof showToast === 'function') showToast('Permiso de giroscopio denegado');
      return;
    }
    TiltInput.start();
    if (typeof showToast === 'function') showToast('Giroscopio activado: inclina el dispositivo para volar');
  } else {
    TiltInput.stop();
    if (typeof showToast === 'function') showToast('Giroscopio desactivado');
  }
  const btn = document.getElementById('btn-tilt');
  if (btn) btn.classList.toggle('activo', TiltInput.enabled);
  updateTiltPanel();
}

// ---------- Arranque de la capa móvil ----------
function initMobileUi() {
  document.documentElement.classList.add('mobile-ui');
  TiltInput.init();

  // Barra de controles: botón de giroscopio + panel
  const topRight = document.querySelector('#top-bar .top-group:last-child');
  if (topRight && !document.getElementById('btn-tilt')) {
    const btn = document.createElement('button');
    btn.className = 'icon-btn';
    btn.id = 'btn-tilt';
    btn.title = 'Activar giroscopio (inclina el dispositivo para volar)';
    btn.innerHTML = '🧭 Giro';
    btn.onclick = toggleTilt;
    topRight.insertBefore(btn, topRight.firstChild);
  }

  if (!document.getElementById('tilt-panel')) {
    const panel = document.createElement('div');
    panel.id = 'tilt-panel';
    panel.innerHTML = `
      <span class="tilt-state" id="tilt-state">GIRO APAGADO</span>
      <div class="tilt-axes">
        <div class="tilt-axis pitch" title="Cabeceo"><i></i></div>
        <div class="tilt-axis roll" title="Alabeo"><i></i></div>
      </div>
      <button class="mini-btn" id="btn-tilt-center" title="Usar la postura actual como neutro">Centrar</button>
      <button class="mini-btn" id="btn-tilt-off" title="Apagar giroscopio">Apagar</button>
    `;
    document.body.appendChild(panel);
    panel.querySelector('#btn-tilt-center').onclick = () => TiltInput.recenter();
    panel.querySelector('#btn-tilt-off').onclick = () => { if (TiltInput.enabled) toggleTilt(); };
  }

  // Botón de giroscopio del menú principal
  const menuTilt = document.getElementById('btn-tilt-menu');
  if (menuTilt) {
    menuTilt.onclick = () => { toggleTilt(); menuTilt.classList.toggle('activo', TiltInput.enabled); };
  }

  // Botón para ocultar/mostrar los mandos (pantalla despejada)
  if (topRight && !document.getElementById('btn-mandos')) {
    const btn = document.createElement('button');
    btn.className = 'icon-btn';
    btn.id = 'btn-mandos';
    btn.title = 'Ocultar o mostrar los mandos';
    btn.innerHTML = '🎛 Mandos';
    btn.onclick = () => {
      const hidden = document.documentElement.classList.toggle('mandos-ocultos');
      btn.classList.toggle('activo', hidden);
    };
    topRight.insertBefore(btn, topRight.firstChild);
  }

  // Evitar gestos del navegador que molesten durante el vuelo
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

  // Acelerador horizontal: el juego coloca la palanca con `bottom`, así que en
  // móvil se traduce a `left` (misma proporción) sin tocar el código compartido.
  const knob = document.getElementById('throttle-knob');
  if (knob) {
    let fixing = false;
    const placeKnob = () => {
      if (fixing) return;
      fixing = true;
      const thr = (typeof state !== 'undefined' && state.throttle) || 0;
      const pct = 18 + Math.max(0, Math.min(1, thr)) * 76;
      knob.style.left = pct + '%';
      knob.style.bottom = 'auto';
      knob.style.top = '-4px';
      knob.style.height = 'auto';
      fixing = false;
    };
    try { new MutationObserver(placeKnob).observe(knob, { attributes: true, attributeFilter: ['style'] }); } catch (e) {}
    placeKnob();
  }

  // El joystick contiene el desplazamiento de la página mientras se arrastra
  const pad = document.getElementById('joy-pad');
  if (pad) {
    pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    pad.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }

  updateTiltPanel();
  setInterval(updateTiltPanel, 80);
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initMobileUi);
  } else {
    initMobileUi();
  }
}
