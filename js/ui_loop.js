'use strict';

let lastTime = 0;
let toastTimer = null;
const keys = {};

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
}

function getActiveMission() {
  return MISSIONS.find(m => m.id === state.missionId) || MISSIONS[0];
}

function renderAircraftCards() {
  const wrap = document.getElementById('aircraft-list');
  wrap.innerHTML = '';
  for (const ac of AIRCRAFT_DEFS) {
    const btn = document.createElement('button');
    btn.className = 'select-card' + (state.acId === ac.id ? ' active' : '');
    btn.innerHTML = `
      <div class="sc-top">
        <span class="sc-title">${ac.name}</span>
        <span class="sc-tag ${ac.category}">${ac.tag}</span>
      </div>
      <div class="sc-desc">${ac.desc}</div>
      <div class="stat-bars">
        <span>VEL</span><div class="bar-bg"><div class="bar-fill" style="width:${ac.stats.speed}%"></div></div>
        <span>AGI</span><div class="bar-bg"><div class="bar-fill" style="width:${ac.stats.agility}%"></div></div>
        <span>ASC</span><div class="bar-bg"><div class="bar-fill" style="width:${ac.stats.climb}%"></div></div>
      </div>`;
    btn.onclick = () => {
      AudioSys.init();
      AudioSys.click();
      state.acId = ac.id;
      AudioSys.setAircraftType(ac.audioType);
      buildAircraftModel(ac);
      renderAircraftCards();
      syncThrottleUi(ac);
    };
    wrap.appendChild(btn);
  }
}

function renderMapCards() {
  const wrap = document.getElementById('map-list');
  wrap.innerHTML = '';
  for (const m of MAP_DEFS) {
    const btn = document.createElement('button');
    btn.className = 'select-card' + (state.mapId === m.id ? ' active' : '');
    btn.innerHTML = `
      <div class="sc-top">
        <span class="sc-title">${m.name}</span>
        <span class="sc-tag">${m.tag}</span>
      </div>
      <div class="sc-desc">${m.desc}</div>`;
    btn.onclick = () => {
      AudioSys.init();
      AudioSys.click();
      state.mapId = m.id;
      state.originId = m.airports[0].id;
      state.destId = m.airports[1].id;
      const validM = MISSIONS.find(mi => mi.mapId === m.id) || MISSIONS[0];
      state.missionId = validM.id;
      if (validM.originId) state.originId = validM.originId;
      if (validM.destId) state.destId = validM.destId;
      buildWorld(m);
      populateAirportSelects();
      renderMapCards();
      renderMissionCards();
    };
    wrap.appendChild(btn);
  }
}

function populateAirportSelects() {
  const mapDef = getMapById(state.mapId);
  const selO = document.getElementById('sel-origin');
  const selD = document.getElementById('sel-dest');
  selO.innerHTML = '';
  selD.innerHTML = '';
  for (const ap of mapDef.airports) {
    const label = `${ap.id} — ${ap.name} (${ap.type === 'military' ? 'MIL' : 'CIV'})`;
    const o1 = new Option(label, ap.id, false, ap.id === state.originId);
    const o2 = new Option(label, ap.id, false, ap.id === state.destId);
    selO.add(o1);
    selD.add(o2);
  }
  selO.onchange = () => { state.originId = selO.value; };
  selD.onchange = () => { state.destId = selD.value; };
}

function renderMissionCards() {
  const wrap = document.getElementById('mission-list');
  wrap.innerHTML = '';
  const list = MISSIONS.filter(m => m.mapId === 'any' || m.mapId === state.mapId);
  for (const mi of list) {
    const btn = document.createElement('button');
    btn.className = 'select-card' + (state.missionId === mi.id ? ' active' : '');
    btn.innerHTML = `
      <div class="sc-top">
        <span class="sc-title">${mi.name}</span>
        <span class="sc-tag">${mi.tag}</span>
      </div>
      <div class="sc-desc">${mi.desc}</div>`;
    btn.onclick = () => {
      AudioSys.init();
      AudioSys.click();
      state.missionId = mi.id;
      if (mi.originId) state.originId = mi.originId;
      if (mi.destId) state.destId = mi.destId;
      populateAirportSelects();
      renderMissionCards();
    };
    wrap.appendChild(btn);
  }
}

function renderGuideTab(tabKey) {
  const body = document.getElementById('guide-body');
  const items = GUIDE_CONTENT[tabKey] || GUIDE_CONTENT.instruments;
  body.innerHTML = `<div class="guide-grid">${items.map(it =>
    `<div class="guide-item"><h4>${it.title}</h4><p>${it.text}</p></div>`
  ).join('')}</div>`;
  document.querySelectorAll('#guide-tabs .tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabKey);
  });
}

function openGuide() {
  AudioSys.init();
  AudioSys.click();
  document.getElementById('guide-overlay').classList.remove('hidden');
  renderGuideTab('instruments');
}

function closeGuide() {
  document.getElementById('guide-overlay').classList.add('hidden');
}

function startMission() {
  AudioSys.init();
  const mapDef = getMapById(state.mapId);
  const acDef = getAircraftById(state.acId);
  const mission = getActiveMission();
  if (mission.id !== 'free') {
    if (mission.originId) state.originId = mission.originId;
    if (mission.destId) state.destId = mission.destId;
  }
  buildWorld(mapDef);
  buildAircraftModel(acDef);
  AudioSys.setAircraftType(acDef.audioType);
  resetFlightState(mission, mapDef, acDef);
  state.mode = 'playing';
  document.getElementById('menu-overlay').classList.add('hidden');
  document.getElementById('pause-overlay').classList.add('hidden');
  document.getElementById('debrief-overlay').classList.add('hidden');
  syncThrottleUi(acDef);
  syncSystemButtons(acDef);
  const dest = getAirportById(mapDef, state.destId);
  showToast(`Rumbo a ${dest.id} (${dest.name})`);
}

function showDebrief(res) {
  state.mode = 'debrief';
  document.getElementById('debrief-grade').textContent = res.grade;
  document.getElementById('debrief-grade').style.color = res.success ? '#34d399' : '#f87171';
  document.getElementById('debrief-grade').style.borderColor = res.success ? '#34d399' : '#f87171';
  document.getElementById('debrief-title').textContent = res.title;
  document.getElementById('debrief-sub').textContent = res.sub;
  document.getElementById('debrief-stats').innerHTML = `
    <div class="dstat"><span>Tiempo</span><strong>${Math.round(state.missionTime)} s</strong></div>
    <div class="dstat"><span>Vel. Máx</span><strong>${state.maxSpeedReached} kt</strong></div>
    <div class="dstat"><span>Alt. Máx</span><strong>${state.maxAltReached} ft</strong></div>
    <div class="dstat"><span>Combustible</span><strong>${Math.round(state.fuel)}%</strong></div>
  `;
  document.getElementById('debrief-overlay').classList.remove('hidden');
}

function syncThrottleUi(acDef) {
  document.getElementById('thr-lbl').textContent = 'Acelerador';
  document.getElementById('btn-rev').style.display = acDef.hasRev ? 'inline-block' : 'none';
  document.getElementById('throttle-rev-line').style.display = acDef.hasRev ? 'block' : 'none';
  document.getElementById('throttle-rev-tag').style.display = acDef.hasRev ? 'block' : 'none';
  document.getElementById('btn-ab').style.display = acDef.hasAB ? 'inline-block' : 'none';
  document.getElementById('throttle-ab-zone').style.display = acDef.hasAB ? 'block' : 'none';
}

function syncSystemButtons(acDef) {
  const gBtn = document.getElementById('btn-gear');
  gBtn.classList.toggle('on', state.gearDown);
  document.getElementById('dot-gear').className = 'dot ' + (state.gearDown ? 'green' : '');

  const fl = acDef.flaps[state.flapsIdx] || acDef.flaps[0];
  document.getElementById('flaps-val').textContent = fl.label;
  document.getElementById('btn-flaps').classList.toggle('on', state.flapsIdx > 0);

  document.getElementById('btn-spoilers').classList.toggle('warn-on', state.spoilers);
  document.getElementById('dot-spoilers').className = 'dot ' + (state.spoilers ? 'amber' : '');
  document.getElementById('btn-brake').classList.toggle('warn-on', state.braking);
  document.getElementById('btn-lights').classList.toggle('on', state.lightsOn);
  document.getElementById('dot-lights').className = 'dot ' + (state.lightsOn ? 'green' : '');

  document.getElementById('btn-rev').classList.toggle('on', state.revActive);
  document.getElementById('btn-ab').classList.toggle('on', state.abActive);

  document.getElementById('btn-ap').classList.toggle('on', state.ap.master);
  document.getElementById('dot-ap').className = 'dot ' + (state.ap.master ? 'cyan' : '');
  document.getElementById('btn-ap-nav').classList.toggle('on', state.ap.nav);
  document.getElementById('dot-ap-nav').className = 'dot ' + (state.ap.nav ? 'cyan' : '');
  document.getElementById('btn-ap-alt').classList.toggle('on', state.ap.alt);
  document.getElementById('dot-ap-alt').className = 'dot ' + (state.ap.alt ? 'cyan' : '');
  document.getElementById('btn-ap-spd').classList.toggle('on', state.ap.spd);
  document.getElementById('dot-ap-spd').className = 'dot ' + (state.ap.spd ? 'cyan' : '');
  document.getElementById('ap-alt-val').textContent = Math.round(state.ap.targetAltFt);
  document.getElementById('ap-spd-val').textContent = Math.round(state.ap.targetSpdKts);
}

function updateTelemetryDom(mapDef, acDef) {
  document.getElementById('tel-ias').textContent = Math.round(state.ias);
  document.getElementById('tel-alt').textContent = Math.round(state.altFt);
  const vs = Math.round(state.vsFpm);
  document.getElementById('tel-vs').textContent = (vs >= 0 ? '+' : '') + vs;
  document.getElementById('tel-hdg').textContent = String(Math.round(state.hdgDeg)).padStart(3, '0') + '°';
  document.getElementById('tel-eng-lbl').textContent = acDef.engLabel;
  document.getElementById('tel-n1').textContent = Math.round(state.n1) + '%';
  document.getElementById('tel-g').textContent = state.gLoad.toFixed(1);
  document.getElementById('tel-fuel').textContent = Math.round(state.fuel) + '%';
  document.getElementById('tel-wind').textContent = Math.round(Math.hypot(state.windX, state.windZ) * MS_TO_KTS) + ' kt';
  const dest = getAirportById(mapDef, state.destId);
  const distKm = getDistanceM(state.x, state.z, dest.x, dest.z) / 1000;
  document.getElementById('tel-dest').textContent = `${dest.id} ${distKm.toFixed(0)}k`;

  const pct = state.abActive && acDef.hasAB ? 100 : Math.round(state.throttle * 100);
  document.getElementById('thr-val').textContent = state.abActive ? 'AB!' : state.revActive ? 'REV' : pct + '%';
  document.getElementById('throttle-knob').style.bottom = (18 + clamp(state.throttle, 0, 1) * 76) + '%';
  document.getElementById('cam-label').textContent = CAMERAS[state.cameraIndex];

  // Alert banner
  const banner = document.getElementById('alert-banner');
  let alertTxt = '';
  let isWarn = false;
  if (state.stallWarn) alertTxt = '⚠ PÉRDIDA — STALL';
  else if (state.gpwsWarn) alertTxt = '⚠ GPWS: ' + state.gpwsWarn;
  else if (state.overspeedWarn) alertTxt = '⚠ EXCESO DE VELOCIDAD';
  else if (state.gearWarn) { alertTxt = '⚠ TREN DE ATERRIZAJE'; isWarn = true; }
  banner.textContent = alertTxt;
  banner.classList.toggle('show', !!alertTxt);
  banner.classList.toggle('warn', isWarn);
}

function toggleCamera() {
  AudioSys.init();
  AudioSys.click();
  state.cameraIndex = (state.cameraIndex + 1) % CAMERAS.length;
  showToast('Cámara: ' + CAMERAS[state.cameraIndex]);
}

function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    const mapDef = getMapById(state.mapId);
    const acDef = getAircraftById(state.acId);
    document.getElementById('pause-info').textContent = `${acDef.name} · ${mapDef.name} · ALT ${Math.round(state.altFt)} ft`;
    document.getElementById('pause-overlay').classList.remove('hidden');
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    document.getElementById('pause-overlay').classList.add('hidden');
  }
}

function bindEvents() {
  // Buttons
  document.getElementById('btn-start').onclick = startMission;
  document.getElementById('btn-cam').onclick = toggleCamera;
  document.getElementById('btn-pfd').onclick = () => {
    state.pfdVisible = !state.pfdVisible;
    showToast(state.pfdVisible ? 'PFD Airbus activo' : 'PFD oculto');
  };
  document.getElementById('btn-radar-mode').onclick = () => {
    state.radarMode = state.radarMode === 'track' ? 'north' : 'track';
    document.getElementById('radar-mode-lbl').textContent = state.radarMode === 'track' ? 'TRK' : 'NTH';
    showToast(state.radarMode === 'track' ? 'Radar: Track-Up (dinámico)' : 'Radar: North-Up');
  };
  document.getElementById('btn-radar-rng').onclick = () => {
    const ranges = [10, 20, 40];
    const next = ranges[(ranges.indexOf(state.radarRangeKm) + 1) % ranges.length];
    state.radarRangeKm = next;
    document.getElementById('radar-rng-lbl').textContent = next + 'k';
    showToast(`Radar rango: ${next} km`);
  };
  document.getElementById('btn-guide').onclick = openGuide;
  document.getElementById('btn-menu-guide').onclick = openGuide;
  document.getElementById('btn-pause-guide').onclick = openGuide;
  document.getElementById('btn-guide-close').onclick = closeGuide;
  document.getElementById('btn-pause').onclick = togglePause;
  document.getElementById('btn-resume').onclick = togglePause;
  document.getElementById('btn-restart').onclick = startMission;
  document.getElementById('btn-pause-restart').onclick = startMission;
  document.getElementById('btn-debrief-retry').onclick = startMission;

  document.getElementById('btn-debrief-next').onclick = () => {
    const mapMissions = MISSIONS.filter(m => m.mapId === state.mapId);
    const idx = mapMissions.findIndex(m => m.id === state.missionId);
    const next = mapMissions[(idx + 1) % mapMissions.length] || MISSIONS[0];
    state.missionId = next.id;
    startMission();
  };

  const goMenu = () => {
    state.mode = 'menu';
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('debrief-overlay').classList.add('hidden');
    document.getElementById('menu-overlay').classList.remove('hidden');
  };
  document.getElementById('btn-menu').onclick = goMenu;
  document.getElementById('btn-pause-menu').onclick = goMenu;
  document.getElementById('btn-debrief-menu').onclick = goMenu;

  document.getElementById('btn-audio').onclick = () => {
    AudioSys.init();
    AudioSys.setEnabled(!AudioSys.enabled);
    document.getElementById('btn-audio').textContent = AudioSys.enabled ? '🔊' : '🔇';
  };

  // System buttons
  document.getElementById('btn-gear').onclick = () => {
    const ac = getAircraftById(state.acId);
    if (!ac.hasRetractGear) return showToast('Tren fijo en esta aeronave');
    AudioSys.init(); AudioSys.playGear();
    state.gearDown = !state.gearDown;
    syncSystemButtons(ac);
  };
  document.getElementById('btn-flaps').onclick = () => {
    const ac = getAircraftById(state.acId);
    AudioSys.init(); AudioSys.playFlaps();
    state.flapsIdx = (state.flapsIdx + 1) % ac.flaps.length;
    syncSystemButtons(ac);
  };
  document.getElementById('btn-spoilers').onclick = () => {
    AudioSys.init(); AudioSys.click();
    state.spoilers = !state.spoilers;
    syncSystemButtons(getAircraftById(state.acId));
  };
  document.getElementById('btn-brake').onclick = () => {
    state.braking = !state.braking;
    syncSystemButtons(getAircraftById(state.acId));
  };
  document.getElementById('btn-lights').onclick = () => {
    AudioSys.init(); AudioSys.click();
    state.lightsOn = !state.lightsOn;
    syncSystemButtons(getAircraftById(state.acId));
  };
  document.getElementById('btn-rev').onclick = () => {
    const ac = getAircraftById(state.acId);
    if (!ac.hasRev) return;
    AudioSys.init(); AudioSys.click();
    state.revActive = !state.revActive;
    syncSystemButtons(ac);
  };
  document.getElementById('btn-ab').onclick = () => {
    const ac = getAircraftById(state.acId);
    if (!ac.hasAB) return;
    AudioSys.init(); AudioSys.click();
    state.abActive = !state.abActive;
    if (state.abActive) state.throttle = 1.0;
    syncSystemButtons(ac);
  };
  document.getElementById('btn-trim-dn').onclick = () => {
    state.trimDeg = clamp(state.trimDeg - 1, -10, 10);
    showToast(`Trim ${state.trimDeg.toFixed(1)}°`);
  };
  document.getElementById('btn-trim-up').onclick = () => {
    state.trimDeg = clamp(state.trimDeg + 1, -10, 10);
    showToast(`Trim ${state.trimDeg.toFixed(1)}°`);
  };

  // Autopilot toggles
  document.getElementById('btn-ap').onclick = () => {
    AudioSys.init(); AudioSys.click();
    state.ap.master = !state.ap.master;
    if (state.ap.master) {
      state.ap.targetAltFt = Math.max(500, Math.round(state.altFt / 100) * 100);
      state.ap.targetSpdKts = Math.round(state.ias);
      if (!state.ap.nav && !state.ap.alt && !state.ap.spd) {
        state.ap.nav = true; state.ap.alt = true; state.ap.spd = true;
      }
      showToast('AP MASTER ACTIVO');
    } else {
      AudioSys.playApDisconnect();
    }
    syncSystemButtons(getAircraftById(state.acId));
  };
  document.getElementById('btn-ap-nav').onclick = () => {
    state.ap.nav = !state.ap.nav;
    syncSystemButtons(getAircraftById(state.acId));
  };
  document.getElementById('btn-ap-alt').onclick = () => {
    state.ap.alt = !state.ap.alt;
    if (state.ap.alt) state.ap.targetAltFt = Math.max(500, Math.round(state.altFt / 100) * 100);
    syncSystemButtons(getAircraftById(state.acId));
  };
  document.getElementById('btn-ap-spd').onclick = () => {
    state.ap.spd = !state.ap.spd;
    if (state.ap.spd) state.ap.targetSpdKts = Math.max(70, Math.round(state.ias));
    syncSystemButtons(getAircraftById(state.acId));
  };

  // Guide tabs
  document.querySelectorAll('#guide-tabs .tab-btn').forEach(btn => {
    btn.onclick = () => renderGuideTab(btn.dataset.tab);
  });

  // Throttle drag
  const track = document.getElementById('throttle-track');
  let draggingThr = false;
  const setThrFromEvent = (e) => {
    const rect = track.getBoundingClientRect();
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    const t = clamp(1 - (cy - rect.top) / rect.height, 0, 1);
    state.throttle = clamp((t - 0.1) / 0.85, 0, 1);
    if (state.throttle < 0.92) state.abActive = false;
  };
  track.addEventListener('pointerdown', (e) => { draggingThr = true; setThrFromEvent(e); track.setPointerCapture(e.pointerId); });
  track.addEventListener('pointermove', (e) => { if (draggingThr) setThrFromEvent(e); });
  track.addEventListener('pointerup', () => { draggingThr = false; });

  // Touch joystick
  const pad = document.getElementById('joy-pad');
  const knob = document.getElementById('joy-knob');
  let joyActive = false;
  const setJoy = (e) => {
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const tx = e.touches ? e.touches[0].clientX : e.clientX;
    const ty = e.touches ? e.touches[0].clientY : e.clientY;
    const maxR = 36;
    const dx = clamp(tx - cx, -maxR, maxR);
    const dy = clamp(ty - cy, -maxR, maxR);
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    state.controls.joyRoll = dx / maxR;
    state.controls.joyPitch = dy / maxR;
  };
  pad.addEventListener('pointerdown', (e) => { joyActive = true; setJoy(e); pad.setPointerCapture(e.pointerId); });
  pad.addEventListener('pointermove', (e) => { if (joyActive) setJoy(e); });
  pad.addEventListener('pointerup', () => {
    joyActive = false;
    knob.style.transform = 'translate(0px, 0px)';
    state.controls.joyRoll = 0;
    state.controls.joyPitch = 0;
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'c') toggleCamera();
    else if (k === 'i') document.getElementById('btn-pfd').click();
    else if (k === 't') document.getElementById('btn-radar-mode').click();
    else if (k === 'u') document.getElementById('btn-radar-rng').click();
    else if (k === 'p') togglePause();
    else if (k === 'h') {
      const g = document.getElementById('guide-overlay');
      if (g.classList.contains('hidden')) openGuide();
      else closeGuide();
    } else if (k === 'm') document.getElementById('btn-audio').click();
    else if (k === 'g') document.getElementById('btn-gear').click();
    else if (k === 'f') document.getElementById('btn-flaps').click();
    else if (k === 'r') document.getElementById('btn-rev').click();
    else if (k === 'k') document.getElementById('btn-ab').click();
    else if (k === 'l') document.getElementById('btn-lights').click();
    else if (k === 'z') document.getElementById('btn-ap').click();
    else if (k === 'n') document.getElementById('btn-ap-nav').click();
    else if (k === 'v') document.getElementById('btn-ap-alt').click();
    else if (k === 'x') document.getElementById('btn-ap-spd').click();
    else if (k === '[') document.getElementById('btn-trim-dn').click();
    else if (k === ']') document.getElementById('btn-trim-up').click();
    else if (k === ' ') { state.braking = true; e.preventDefault(); }
    else if (k === 'b') state.braking = true;
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if (k === ' ' || k === 'b') state.braking = false;
  });
}

function pollKeyboard(dt) {
  let p = 0, r = 0, y = 0;
  if (keys['s'] || keys['arrowdown']) p += 1;
  if (keys['w'] || keys['arrowup']) p -= 1;
  if (keys['d'] || keys['arrowright']) r += 1;
  if (keys['a'] || keys['arrowleft']) r -= 1;
  if (keys['e']) y += 1;
  if (keys['q']) y -= 1;
  state.controls.pitch = p;
  state.controls.roll = r;
  state.controls.yaw = y;

  if (keys['shift']) state.throttle = clamp(state.throttle + dt * 0.65, 0, 1);
  if (keys['control']) state.throttle = clamp(state.throttle - dt * 0.65, 0, 1);
}

function frame(ts) {
  requestAnimationFrame(frame);
  if (!lastTime) lastTime = ts;
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTime) / 1000));
  lastTime = ts;

  const mapDef = getMapById(state.mapId);
  const acDef = getAircraftById(state.acId);
  const destAp = getAirportById(mapDef, state.destId);

  if (state.mode === 'playing') {
    pollKeyboard(dt);
    stepPhysics(dt, mapDef, acDef);
    syncSystemButtons(acDef);
    updateTelemetryDom(mapDef, acDef);
  }
  updateAircraftVisuals(dt, acDef);
  updateEnvironmentVisuals(dt, mapDef, destAp);
  updateCamera(dt, mapDef, acDef);
  AudioSys.update(state, acDef);
  renderer.render(scene, camera);
  renderHud(mapDef, acDef);
}

function setLoadingProgress(p) {
  const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
  const fill = document.getElementById('load-fill');
  const label = document.getElementById('load-pct');
  if (fill) fill.style.width = pct + '%';
  if (label) label.textContent = pct + '%';
}

function hideLoading() {
  const el = document.getElementById('loading');
  if (el) {
    el.classList.add('hidden');
    el.style.display = 'none';
  }
}

function initApp() {
  endMissionCallback = showDebrief;
  initThree();
  initHud();
  initCameraVectors();

  // Carga de texturas PBR antes de construir el mundo (con pantalla de carga)
  const boot = () => {
    const mapDef = getMapById(state.mapId);
    const acDef = getAircraftById(state.acId);
    buildWorld(mapDef);
    buildAircraftModel(acDef);
    bindEvents();
    resetFlightState(getActiveMission(), mapDef, acDef);
    renderAircraftCards();
    renderMapCards();
    populateAirportSelects();
    renderMissionCards();
    syncThrottleUi(acDef);
    hideLoading();
    requestAnimationFrame(frame);
  };

  if (typeof TexLib !== 'undefined' && TexLib.loadAll) {
    TexLib.loadAll((p) => setLoadingProgress(p)).then(() => {
      if (TexLib.setMaxAnisotropy && renderer) {
        TexLib.setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
      }
      setLoadingProgress(1);
      boot();
    }).catch(() => boot());
  } else {
    boot();
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', initApp);
}
