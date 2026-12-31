'use strict';

let hudCanvas = null;
let hudCtx = null;

function initHud() {
  hudCanvas = document.getElementById('hud-canvas');
  hudCtx = hudCanvas.getContext('2d');
  resizeHud();
  window.addEventListener('resize', resizeHud);
}

function resizeHud() {
  if (!hudCanvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  hudCanvas.width = window.innerWidth * dpr;
  hudCanvas.height = window.innerHeight * dpr;
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getIlsFreq(apId) {
  let hash = 0;
  for (let i = 0; i < apId.length; i++) hash = (hash * 31 + apId.charCodeAt(i)) % 95;
  const dec = ((hash % 19) * 5); // .00 to .90
  const mhz = 108 + (hash % 4);
  return `${mhz}.${String(dec).padStart(2, '0')}`;
}

function computeIlsDeviation(destAp) {
  const dx = state.x - destAp.x;
  const dz = state.z - destAp.z;
  const distM = Math.hypot(dx, dz);
  const brgToAp = getBearingDeg(state.x, state.z, destAp.x, destAp.z);
  const locErrDeg = angleDiffDeg(brgToAp, destAp.hdg);
  const locDots = clamp(locErrDeg / 2.5, -2.0, 2.0);

  const elevDiffM = state.y - destAp.elev;
  const distHoriz = Math.max(50, distM);
  const angleToApDeg = radToDeg(Math.atan2(elevDiffM, distHoriz));
  const gsTargetDeg = 3.0;
  const gsDots = clamp((gsTargetDeg - angleToApDeg) / 0.7, -2.0, 2.0);

  const active = distM < 18000 && Math.abs(angleDiffDeg(brgToAp, destAp.hdg)) < 65;
  return {
    active,
    distM,
    distNm: distM / 1852,
    brgToAp,
    locDots,
    gsDots,
    freq: getIlsFreq(destAp.id)
  };
}

// Convert world coordinates (wx, wz) to dynamic radar pixel coordinates centered on aircraft
function getRadarPoint(wx, wz, cx, cy, size, rangeM, hdgDeg, mode) {
  const dx = wx - state.x;
  const dz = wz - state.z;
  const pxPerM = (size * 0.45) / rangeM;
  if (mode === 'track') {
    const theta = degToRad(hdgDeg);
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    // Rotate world delta so aircraft heading points straight UP (-y)
    const rx = dx * cos + dz * sin;
    const ry = -dx * sin + dz * cos;
    return { x: cx + rx * pxPerM, y: cy + ry * pxPerM };
  }
  return { x: cx + dx * pxPerM, y: cy + dz * pxPerM };
}


// Mide las zonas ocupadas por la interfaz (barra superior y mandos inferiores)
// para colocar los instrumentos del HUD solo en el espacio libre.
function getHudLayout() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const topEl = document.getElementById('top-bar');
  const ctrlEl = document.getElementById('flight-controls');
  let topY = 12;
  if (topEl) {
    const r = topEl.getBoundingClientRect();
    if (r.height > 0) topY = Math.max(topY, r.bottom);
  }
  let botY = H - 12;
  if (ctrlEl) {
    const r = ctrlEl.getBoundingClientRect();
    if (r.height > 0) botY = Math.min(botY, r.top);
  }
  const bandTop = topY + 8;          // inicio de la zona de vuelo
  const alertBand = 30;              // franja del banner de alerta
  const toastBand = 32;              // franja de avisos
  const headingY = bandTop + alertBand + toastBand;
  const contentTop = headingY + 30;  // debajo de la cinta de rumbo
  const contentBottom = Math.max(contentTop + 110, botY - 8);
  return {
    W, H, bandTop, headingY, contentTop, contentBottom,
    contentH: contentBottom - contentTop
  };
}

// Coloca el banner de alerta y el aviso dentro de su franja, sin pisar el HUD
function syncOverlayPositions(L) {
  const banner = document.getElementById('alert-banner');
  const toast = document.getElementById('toast');
  if (banner) banner.style.top = (L.bandTop) + 'px';
  if (toast) toast.style.top = (L.bandTop + 32) + 'px';
}

function drawTape(ctx, x, y, w, h, value, step, pxPerUnit, align, label, color, opts = {}) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 20, 0.50)';
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.32)';
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const cy = y + h / 2;
  if (opts.stallVal) {
    const sy = cy - (opts.stallVal - value) * pxPerUnit;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.fillRect(align === 'right' ? x + w - 5 : x, sy, 5, y + h - sy);
  }
  if (opts.vneVal) {
    const vy = cy - (opts.vneVal - value) * pxPerUnit;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.fillRect(align === 'right' ? x + w - 5 : x, y, 5, Math.max(0, vy - y));
  }

  const startVal = Math.floor((value - (h / 2) / pxPerUnit) / step) * step;
  const endVal = Math.ceil((value + (h / 2) / pxPerUnit) / step) * step;
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textBaseline = 'middle';

  for (let v = startVal; v <= endVal; v += step) {
    if (opts.minZero && v < 0) continue;
    const ty = cy - (v - value) * pxPerUnit;
    if (align === 'right') {
      ctx.beginPath(); ctx.moveTo(x + w - 9, ty); ctx.lineTo(x + w, ty); ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(String(v), x + w - 13, ty);
    } else {
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + 9, ty); ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(String(v), x + 13, ty);
    }
  }

  if (typeof opts.targetVal === 'number') {
    const by = clamp(cy - (opts.targetVal - value) * pxPerUnit, y + 6, y + h - 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(align === 'right' ? x + w - 7 : x, by - 4, 7, 8);
  }
  ctx.restore();

  const boxH = 24;
  const boxW = w + 8;
  const bx = align === 'right' ? x - 5 : x - 3;
  ctx.fillStyle = 'rgba(2, 6, 16, 0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.fillRect(bx, cy - boxH / 2, boxW, boxH);
  ctx.strokeRect(bx, cy - boxH / 2, boxW, boxH);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(value)), bx + boxW / 2, cy);

  ctx.fillStyle = color;
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText(label, x + w / 2, y - 8);
}

function drawHeadingTape(ctx, cx, y, w, h, hdgDeg, brgDeg, color) {
  ctx.save();
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(4, 10, 20, 0.50)';
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.32)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const pxPerDeg = 3.2;
  ctx.font = 'bold 10px monospace';
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const startD = Math.floor((hdgDeg - w / (2 * pxPerDeg)) / 10) * 10;
  const endD = Math.ceil((hdgDeg + w / (2 * pxPerDeg)) / 10) * 10;
  for (let d = startD; d <= endD; d += 10) {
    const tx = cx + (d - hdgDeg) * pxPerDeg;
    ctx.beginPath(); ctx.moveTo(tx, y + h - 7); ctx.lineTo(tx, y + h); ctx.stroke();
    const nd = normHeading(d);
    const lbl = nd === 0 ? 'N' : nd === 90 ? 'E' : nd === 180 ? 'S' : nd === 270 ? 'W' : String(nd).padStart(3, '0');
    ctx.fillText(lbl, tx, y + 3);
  }

  const diff = angleDiffDeg(brgDeg, hdgDeg);
  const bx = clamp(cx + diff * pxPerDeg, x + 8, x + w - 8);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(bx, y + h - 1);
  ctx.lineTo(bx - 5, y + h - 7);
  ctx.lineTo(bx, y + h - 13);
  ctx.lineTo(bx + 5, y + h - 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, y + h);
  ctx.lineTo(cx - 5, y + h + 6);
  ctx.lineTo(cx + 5, y + h + 6);
  ctx.closePath();
  ctx.fill();
}

function drawPitchLadder(ctx, cx, cy, color, radius) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-state.roll);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  const pxPerDeg = 4.0;
  const pitchDeg = radToDeg(state.pitch);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.3;
  ctx.font = 'bold 10px monospace';
  ctx.textBaseline = 'middle';

  const hy = pitchDeg * pxPerDeg;
  ctx.beginPath();
  ctx.moveTo(-radius, hy);
  ctx.lineTo(-22, hy);
  ctx.moveTo(22, hy);
  ctx.lineTo(radius, hy);
  ctx.stroke();

  for (let p = -40; p <= 40; p += 10) {
    if (p === 0) continue;
    const py = hy - p * pxPerDeg;
    if (Math.abs(py) > radius) continue;
    const hw = p > 0 ? 32 : 24;
    ctx.setLineDash(p < 0 ? [4, 4] : []);
    ctx.beginPath();
    ctx.moveTo(-hw, py); ctx.lineTo(-10, py);
    ctx.moveTo(10, py); ctx.lineTo(hw, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'right'; ctx.fillText(String(p), -hw - 4, py);
    ctx.textAlign = 'left'; ctx.fillText(String(p), hw + 4, py);
  }
  ctx.restore();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy); ctx.lineTo(cx - 5, cy); ctx.lineTo(cx - 5, cy + 4);
  ctx.moveTo(cx + 18, cy); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx + 5, cy + 4);
  ctx.stroke();
}

// Authentic Airbus A320-style Primary Flight Display (PFD)
function drawAirbusPFD(ctx, x, y, w, h, acDef, destAp, ils) {
  const s = w / 280; // design space 280 x 264
  const P = v => v * s;

  ctx.save();
  ctx.translate(x, y);

  // Outer bezel + dark display background
  ctx.fillStyle = '#05070a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.fill();
  ctx.stroke();

  // ---- 1. FMA (Flight Mode Annunciator) top strip ----
  const fmaH = P(36);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
  ctx.lineWidth = 0.8;
  const colW = w / 5;
  for (let c = 1; c < 5; c++) {
    ctx.beginPath();
    ctx.moveTo(colW * c, P(2));
    ctx.lineTo(colW * c, fmaH - P(2));
    ctx.stroke();
  }

  ctx.font = `bold ${Math.max(7, P(9.2))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Col 1: Thrust / Speed
  ctx.fillStyle = '#4ade80';
  const thrTxt = state.abActive ? 'TOGA' : (state.ap.master && state.ap.spd ? 'SPEED' : state.throttle > 0.85 ? 'THR CLB' : state.throttle < 0.08 ? 'IDLE' : 'THR');
  ctx.fillText(thrTxt, colW * 0.5, P(12));

  // Col 2: Vertical mode
  ctx.fillStyle = state.ap.master && state.ap.alt ? '#4ade80' : ils.active ? '#4ade80' : '#cbd5e1';
  ctx.fillText(ils.active && !state.ap.alt ? 'G/S' : state.ap.alt ? 'ALT' : 'V/S', colW * 1.5, P(12));

  // Col 3: Lateral mode
  ctx.fillStyle = state.ap.master && state.ap.nav ? '#4ade80' : ils.active ? '#4ade80' : '#cbd5e1';
  ctx.fillText(ils.active && !state.ap.nav ? 'LOC' : state.ap.nav ? 'NAV' : 'HDG', colW * 2.5, P(12));

  // Col 4: Approach capability
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(6, P(8))}px monospace`;
  if (ils.active) {
    ctx.fillText('CAT3', colW * 3.5, P(10));
    ctx.fillText('DUAL', colW * 3.5, P(20));
  } else {
    ctx.fillText(state.ap.master ? 'AUTO' : 'MAN', colW * 3.5, P(14));
  }

  // Col 5: AP / FD / A-THR
  ctx.font = `bold ${Math.max(6, P(7.6))}px monospace`;
  ctx.fillStyle = state.ap.master ? '#4ade80' : '#64748b';
  ctx.fillText(state.ap.master ? 'AP1+2' : 'AP OFF', colW * 4.5, P(9));
  ctx.fillStyle = '#ffffff';
  ctx.fillText('1 FD 2', colW * 4.5, P(18));
  ctx.fillStyle = state.ap.master && state.ap.spd ? '#4ade80' : '#94a3b8';
  ctx.fillText('A/THR', colW * 4.5, P(27));

  // ---- 2. Attitude Indicator (blue sky #0099ff / brown ground #8b4513) ----
  const ballCx = P(130);
  const ballCy = P(128);
  const ballR = P(66);
  const pitchPxPerDeg = P(2.55);

  ctx.save();
  ctx.beginPath();
  ctx.arc(ballCx, ballCy, ballR, 0, Math.PI * 2);
  ctx.clip();

  ctx.save();
  ctx.translate(ballCx, ballCy);
  ctx.rotate(-state.roll);
  const horizonOff = radToDeg(state.pitch) * pitchPxPerDeg;

  // Sky
  ctx.fillStyle = '#0099ff';
  ctx.fillRect(-ballR * 2.5, -ballR * 2.8, ballR * 5, ballR * 2.8 + horizonOff);
  // Ground
  ctx.fillStyle = '#8b4513';
  ctx.fillRect(-ballR * 2.5, horizonOff, ballR * 5, ballR * 3.2);
  // Horizon white line
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = P(1.6);
  ctx.beginPath();
  ctx.moveTo(-ballR * 2, horizonOff);
  ctx.lineTo(ballR * 2, horizonOff);
  ctx.stroke();

  // Pitch ladder ticks (5° minor, 10° labeled)
  ctx.font = `bold ${Math.max(6, P(8.5))}px monospace`;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  for (let deg = -30; deg <= 30; deg += 5) {
    if (deg === 0) continue;
    const py = horizonOff - deg * pitchPxPerDeg;
    if (Math.abs(py) > ballR * 1.1) continue;
    const isMajor = deg % 10 === 0;
    const hw = isMajor ? P(20) : P(8);
    ctx.lineWidth = P(1.2);
    ctx.beginPath();
    ctx.moveTo(-hw, py);
    ctx.lineTo(hw, py);
    ctx.stroke();
    if (isMajor) {
      const lbl = String(Math.abs(deg));
      ctx.textAlign = 'right';
      ctx.fillText(lbl, -hw - P(4), py);
      ctx.textAlign = 'left';
      ctx.fillText(lbl, hw + P(4), py);
    }
  }
  ctx.restore();

  // Radio altimeter green readout at bottom of attitude ball (AGL < 2500 ft)
  if (state.aglFt < 2500) {
    ctx.fillStyle = '#4ade80';
    ctx.font = `bold ${Math.max(8, P(12))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(String(Math.max(0, Math.round(state.aglFt / 10) * 10)), ballCx, ballCy + ballR - P(4));
  }

  // Green Flight Director (FD) crossbars guiding to AP/target pitch & bank
  const targetPitchDeg = state.ap.master && state.ap.alt
    ? clamp((state.ap.targetAltFt - state.altFt) * 0.015, -10, 12)
    : ils.active ? -3.0 : 0;
  const brgErr = angleDiffDeg(ils.brgToAp, state.hdgDeg);
  const targetBankDeg = state.ap.master && state.ap.nav ? clamp(brgErr * 1.4, -25, 25) : clamp(brgErr * 0.7, -20, 20);
  const fdX = ballCx + clamp((targetBankDeg - radToDeg(state.roll)) * P(1.1), -ballR * 0.55, ballR * 0.55);
  const fdY = ballCy - clamp((targetPitchDeg - radToDeg(state.pitch)) * P(1.8), -ballR * 0.55, ballR * 0.55);
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = P(2.0);
  ctx.beginPath();
  ctx.moveTo(fdX - P(22), fdY);
  ctx.lineTo(fdX + P(22), fdY);
  ctx.moveTo(fdX, fdY - P(22));
  ctx.lineTo(fdX, fdY + P(22));
  ctx.stroke();

  ctx.restore(); // end ball clip

  // Top bank angle arc & ticks
  const arcR = ballR + P(1.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = P(1.3);
  [-45, -30, -20, -10, 0, 10, 20, 30, 45].forEach(deg => {
    const a = degToRad(deg - 90);
    const len = deg % 30 === 0 ? P(7) : P(4);
    ctx.beginPath();
    ctx.moveTo(ballCx + Math.cos(a) * arcR, ballCy + Math.sin(a) * arcR);
    ctx.lineTo(ballCx + Math.cos(a) * (arcR + len), ballCy + Math.sin(a) * (arcR + len));
    ctx.stroke();
  });
  // Fixed top yellow reference triangle
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = P(1.3);
  ctx.beginPath();
  ctx.moveTo(ballCx, ballCy - arcR - P(1));
  ctx.lineTo(ballCx - P(4.5), ballCy - arcR - P(8));
  ctx.lineTo(ballCx + P(4.5), ballCy - arcR - P(8));
  ctx.closePath();
  ctx.stroke();
  // Moving yellow bank pointer triangle + slip/skid trapezoid
  ctx.save();
  ctx.translate(ballCx, ballCy);
  ctx.rotate(-state.roll);
  ctx.beginPath();
  ctx.moveTo(0, -arcR + P(2));
  ctx.lineTo(-P(4.5), -arcR + P(10));
  ctx.lineTo(P(4.5), -arcR + P(10));
  ctx.closePath();
  ctx.stroke();
  const slipOff = clamp(state.controls.yaw * P(8), -P(10), P(10));
  ctx.beginPath();
  ctx.moveTo(slipOff - P(4.5), -arcR + P(12));
  ctx.lineTo(slipOff + P(4.5), -arcR + P(12));
  ctx.lineTo(slipOff + P(6.5), -arcR + P(16));
  ctx.lineTo(slipOff - P(6.5), -arcR + P(16));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Fixed black-with-yellow-border Airbus wing symbols (|_  _|) + center square
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = P(1.5);
  // Left wing
  ctx.beginPath();
  ctx.moveTo(ballCx - P(46), ballCy - P(2.5));
  ctx.lineTo(ballCx - P(18), ballCy - P(2.5));
  ctx.lineTo(ballCx - P(18), ballCy + P(8));
  ctx.lineTo(ballCx - P(22), ballCy + P(8));
  ctx.lineTo(ballCx - P(22), ballCy + P(2));
  ctx.lineTo(ballCx - P(46), ballCy + P(2));
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Right wing
  ctx.beginPath();
  ctx.moveTo(ballCx + P(46), ballCy - P(2.5));
  ctx.lineTo(ballCx + P(18), ballCy - P(2.5));
  ctx.lineTo(ballCx + P(18), ballCy + P(8));
  ctx.lineTo(ballCx + P(22), ballCy + P(8));
  ctx.lineTo(ballCx + P(22), ballCy + P(2));
  ctx.lineTo(ballCx + P(46), ballCy + P(2));
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Center square
  ctx.fillRect(ballCx - P(3), ballCy - P(3), P(6), P(6));
  ctx.strokeRect(ballCx - P(3), ballCy - P(3), P(6), P(6));

  // ---- 3. ILS Deviation Scales (Magenta LOC bottom & G/S right) ----
  // LOC horizontal scale
  const locY = ballCy + ballR + P(16);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = P(1.1);
  for (let d = -2; d <= 2; d++) {
    const dx = ballCx + d * P(16);
    if (d === 0) {
      ctx.strokeStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(dx, locY - P(6)); ctx.lineTo(dx, locY + P(6)); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
    } else {
      ctx.beginPath(); ctx.arc(dx, locY, P(2.2), 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (ils.active) {
    const lx = ballCx + ils.locDots * P(16);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = P(1.5);
    ctx.beginPath();
    ctx.moveTo(lx, locY - P(6)); ctx.lineTo(lx + P(5), locY); ctx.lineTo(lx, locY + P(6)); ctx.lineTo(lx - P(5), locY);
    ctx.closePath(); ctx.stroke();
  }

  // G/S vertical scale (right of ball)
  const gsX = ballCx + ballR + P(10);
  for (let d = -2; d <= 2; d++) {
    const dy = ballCy + d * P(16);
    if (d === 0) {
      ctx.strokeStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(gsX - P(5), dy); ctx.lineTo(gsX + P(5), dy); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
    } else {
      ctx.beginPath(); ctx.arc(gsX, dy, P(2.2), 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (ils.active) {
    const gy = ballCy + ils.gsDots * P(16);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = P(1.5);
    ctx.beginPath();
    ctx.moveTo(gsX, gy - P(5)); ctx.lineTo(gsX + P(4.5), gy); ctx.lineTo(gsX, gy + P(5)); ctx.lineTo(gsX - P(4.5), gy);
    ctx.closePath(); ctx.stroke();
  }

  // ---- 4. Left Airspeed Tape ----
  const spdX = P(8);
  const spdY = P(64);
  const spdW = P(40);
  const spdH = P(130);
  const spdCy = spdY + spdH / 2;
  const spdPx = acDef.id === 'cessna' ? P(1.8) : P(0.95);
  const flap = acDef.flaps[state.flapsIdx] || acDef.flaps[0];

  ctx.save();
  ctx.fillStyle = '#5a626b';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = P(1.0);
  ctx.fillRect(spdX, spdY, spdW, spdH);
  ctx.strokeRect(spdX, spdY, spdW, spdH);
  ctx.beginPath(); ctx.rect(spdX, spdY, spdW, spdH); ctx.clip();

  // Red/black overspeed barber pole (>= VNE)
  const vneY = spdCy - (acDef.vneKts - state.ias) * spdPx;
  if (vneY > spdY) {
    for (let yy = spdY; yy < Math.min(spdY + spdH, vneY); yy += P(8)) {
      ctx.fillStyle = (Math.floor(yy / P(8)) % 2 === 0) ? '#ef4444' : '#000000';
      ctx.fillRect(spdX + spdW - P(5), yy, P(5), P(8));
    }
  }
  // Amber/red stall VLS band (<= stallKts)
  const vsY = spdCy - (flap.stallKts - state.ias) * spdPx;
  if (vsY < spdY + spdH) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(spdX + spdW - P(4), vsY, P(4), P(10));
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(spdX + spdW - P(4), vsY + P(10), P(4), Math.max(0, spdY + spdH - vsY));
  }

  // Scrolling speed ticks
  const spdStep = acDef.id === 'cessna' ? 10 : 20;
  const spdStart = Math.floor((state.ias - (spdH / 2) / spdPx) / spdStep) * spdStep;
  const spdEnd = Math.ceil((state.ias + (spdH / 2) / spdPx) / spdStep) * spdStep;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.font = `bold ${Math.max(6, P(8.5))}px monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = spdStart; v <= spdEnd; v += spdStep) {
    if (v < 0) continue;
    const ty = spdCy - (v - state.ias) * spdPx;
    ctx.beginPath(); ctx.moveTo(spdX + spdW - P(6), ty); ctx.lineTo(spdX + spdW, ty); ctx.stroke();
    if (v % (spdStep * 2) === 0) ctx.fillText(String(v), spdX + spdW - P(8), ty);
  }
  // Cyan target speed bug
  if (state.ap.spd) {
    const by = clamp(spdCy - (state.ap.targetSpdKts - state.ias) * spdPx, spdY + P(4), spdY + spdH - P(4));
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = P(1.6);
    ctx.beginPath();
    ctx.moveTo(spdX + spdW - P(6), by);
    ctx.lineTo(spdX + spdW + P(5), by - P(4));
    ctx.lineTo(spdX + spdW + P(5), by + P(4));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // Yellow speed pointer triangle
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(spdX + spdW - P(1), spdCy);
  ctx.lineTo(spdX + spdW + P(6), spdCy - P(3.5));
  ctx.lineTo(spdX + spdW + P(6), spdCy + P(3.5));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = P(1.4);
  ctx.beginPath();
  ctx.moveTo(spdX - P(4), spdCy);
  ctx.lineTo(spdX + P(10), spdCy);
  ctx.stroke();

  // ---- 5. Right Altitude Tape ----
  const altX = P(214);
  const altY = P(64);
  const altW = P(32);
  const altH = P(130);
  const altCy = altY + altH / 2;
  const altPx = P(0.11);

  // Cyan target altitude readout above tape
  ctx.fillStyle = '#22d3ee';
  ctx.font = `bold ${Math.max(7, P(9.2))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(Math.round(state.ap.targetAltFt)).padStart(4, '0'), altX + altW / 2, altY - P(2));

  ctx.save();
  ctx.fillStyle = '#5a626b';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = P(1.0);
  ctx.fillRect(altX, altY, altW, altH);
  ctx.strokeRect(altX, altY, altW, altH);
  ctx.beginPath(); ctx.rect(altX, altY, altW, altH); ctx.clip();

  const altStart = Math.floor((state.altFt - (altH / 2) / altPx) / 100) * 100;
  const altEnd = Math.ceil((state.altFt + (altH / 2) / altPx) / 100) * 100;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.font = `bold ${Math.max(6, P(8))}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let a = altStart; a <= altEnd; a += 100) {
    const ty = altCy - (a - state.altFt) * altPx;
    ctx.beginPath(); ctx.moveTo(altX + altW - P(5), ty); ctx.lineTo(altX + altW, ty); ctx.stroke();
    if (a % 500 === 0) {
      const flStr = String(Math.round(Math.max(0, a) / 100)).padStart(3, '0');
      ctx.fillText(flStr, altX + P(3), ty);
    }
  }
  ctx.restore();

  // Yellow-bordered green rolling altitude drum box
  const drumW = altW + P(12);
  const drumH = P(20);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = P(1.5);
  ctx.fillRect(altX - P(2), altCy - drumH / 2, drumW, drumH);
  ctx.strokeRect(altX - P(2), altCy - drumH / 2, drumW, drumH);
  const altRounded = Math.max(0, Math.round(state.altFt));
  const hundreds = String(Math.floor(altRounded / 100)).padStart(2, '0');
  const tens = String(Math.floor((altRounded % 100) / 20) * 20).padStart(2, '0');
  ctx.fillStyle = '#4ade80';
  ctx.font = `bold ${Math.max(8, P(11))}px monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(hundreds, altX + P(22), altCy);
  ctx.font = `bold ${Math.max(6, P(8))}px monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(tens, altX + P(24), altCy);

  // QNH 1013 readout below altitude tape
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `bold ${Math.max(6, P(8))}px monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('QNH', altX + P(12), altY + altH + P(6));
  ctx.fillStyle = '#22d3ee';
  ctx.textAlign = 'left';
  ctx.fillText('1013', altX + P(16), altY + altH + P(6));

  // ---- 6. Far-Right Trapezoidal VSI ----
  const vsiX = P(255);
  const vsiY = P(64);
  const vsiW = P(20);
  const vsiH = P(130);
  const vsiCy = vsiY + vsiH / 2;

  ctx.fillStyle = '#5a626b';
  ctx.beginPath();
  ctx.moveTo(vsiX, vsiY);
  ctx.lineTo(vsiX + vsiW, vsiY + P(18));
  ctx.lineTo(vsiX + vsiW, vsiY + vsiH - P(18));
  ctx.lineTo(vsiX, vsiY + vsiH);
  ctx.closePath();
  ctx.fill();

  const vsTicks = [
    { lbl: '6', fpm: 6000 }, { lbl: '2', fpm: 2000 }, { lbl: '1', fpm: 1000 },
    { lbl: '', fpm: 0 },
    { lbl: '1', fpm: -1000 }, { lbl: '2', fpm: -2000 }, { lbl: '6', fpm: -6000 }
  ];
  const fpmToOff = fpm => {
    const af = Math.abs(fpm);
    const sgn = Math.sign(fpm);
    if (af <= 1000) return sgn * (af / 1000) * P(24);
    if (af <= 2000) return sgn * (P(24) + ((af - 1000) / 1000) * P(16));
    return sgn * (P(40) + Math.min(1, (af - 2000) / 4000) * P(18));
  };
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(5, P(6.8))}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const t of vsTicks) {
    const ty = vsiCy - fpmToOff(t.fpm);
    if (t.lbl) ctx.fillText(t.lbl, vsiX + P(2), ty);
  }
  // Yellow zero bar
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = P(1.6);
  ctx.beginPath(); ctx.moveTo(vsiX - P(2), vsiCy); ctx.lineTo(vsiX + P(6), vsiCy); ctx.stroke();

  // Green VSI needle + numeric box
  const clampedVs = clamp(state.vsFpm, -6000, 6000);
  const tipY = vsiCy - fpmToOff(clampedVs);
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = P(1.8);
  ctx.beginPath();
  ctx.moveTo(vsiX + vsiW - P(2), vsiCy);
  ctx.lineTo(vsiX + P(2), tipY);
  ctx.stroke();
  if (Math.abs(state.vsFpm) >= 150) {
    const vsTxt = String(Math.min(99, Math.round(Math.abs(state.vsFpm) / 100))).padStart(2, '0');
    ctx.fillStyle = '#000000';
    ctx.fillRect(vsiX - P(1), tipY - P(5), P(14), P(9));
    ctx.fillStyle = '#4ade80';
    ctx.font = `bold ${Math.max(5, P(7))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(vsTxt, vsiX + P(6), tipY);
  }

  // ---- 7. Bottom Heading Tape ----
  const hdgX = P(72);
  const hdgY = P(228);
  const hdgW = P(116);
  const hdgH = P(26);
  const hdgPx = P(3.0);

  ctx.save();
  ctx.fillStyle = '#5a626b';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = P(1.0);
  ctx.fillRect(hdgX, hdgY, hdgW, hdgH);
  ctx.strokeRect(hdgX, hdgY, hdgW, hdgH);
  ctx.beginPath(); ctx.rect(hdgX, hdgY, hdgW, hdgH); ctx.clip();

  const hdgCx = hdgX + hdgW / 2;
  const hStart = Math.floor((state.hdgDeg - hdgW / (2 * hdgPx)) / 5) * 5;
  const hEnd = Math.ceil((state.hdgDeg + hdgW / (2 * hdgPx)) / 5) * 5;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.font = `bold ${Math.max(6, P(8.2))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  for (let d = hStart; d <= hEnd; d += 5) {
    const tx = hdgCx + (d - state.hdgDeg) * hdgPx;
    ctx.beginPath(); ctx.moveTo(tx, hdgY); ctx.lineTo(tx, hdgY + (d % 10 === 0 ? P(7) : P(4))); ctx.stroke();
    if (d % 10 === 0) {
      const nd = normHeading(d);
      ctx.fillText(String(Math.round(nd / 10)).padStart(2, '0'), tx, hdgY + hdgH - P(4));
    }
  }
  // Magenta bearing/ILS marker diamond
  const hDiff = angleDiffDeg(ils.brgToAp, state.hdgDeg);
  const hx = clamp(hdgCx + hDiff * hdgPx, hdgX + P(6), hdgX + hdgW - P(6));
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = P(1.5);
  ctx.beginPath();
  ctx.moveTo(hx, hdgY + P(10)); ctx.lineTo(hx + P(4), hdgY + P(16)); ctx.lineTo(hx, hdgY + P(22)); ctx.lineTo(hx - P(4), hdgY + P(16));
  ctx.closePath(); ctx.stroke();
  ctx.restore();

  // Yellow center lubber line
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = P(1.6);
  ctx.beginPath(); ctx.moveTo(hdgCx, hdgY - P(8)); ctx.lineTo(hdgCx, hdgY + P(5)); ctx.stroke();

  // ---- 8. Bottom-left ILS / Nav Info ----
  ctx.fillStyle = '#e879f9';
  ctx.font = `bold ${Math.max(6, P(8.5))}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(destAp.id, P(8), P(224));
  ctx.fillText(ils.freq, P(8), P(235));
  ctx.fillText(`${ils.distNm.toFixed(1)} NM`, P(8), P(246));

  ctx.restore();
}

// Dynamic Moving Map / Navigation Radar (Track-Up or North-Up)
function drawMinimap(ctx, W, H, mapDef, destAp, L) {
  // El radar se adapta a la altura libre: nunca invade los mandos
  const availH = L ? Math.max(80, L.contentH - 22) : 160;
  const size = Math.min(168, Math.max(96, W * 0.145), availH);
  const x = W - size - 14;
  const limit = L ? L.contentBottom : H - 14;
  const y = Math.max((L ? L.contentTop : 14) + 18, limit - size - 4);
  const cx = x + size / 2;
  const cy = y + size / 2;
  const rangeKm = state.radarRangeKm || 20;
  const rangeM = rangeKm * 1000;
  const isTrackUp = state.radarMode !== 'north';

  ctx.save();
  // Radar background
  ctx.fillStyle = mapDef.terrainType === 'archipelago'
    ? 'rgba(5, 28, 48, 0.88)'
    : mapDef.terrainType === 'alpine'
      ? 'rgba(14, 24, 38, 0.88)'
      : 'rgba(34, 22, 14, 0.88)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.fill();
  ctx.stroke();
  ctx.clip();

  // Subtle moving world coordinate grid (proves motion even over open water/desert!)
  const gridStepM = rangeM / 4;
  const startGx = Math.floor((state.x - rangeM * 1.4) / gridStepM) * gridStepM;
  const endGx = Math.ceil((state.x + rangeM * 1.4) / gridStepM) * gridStepM;
  const startGz = Math.floor((state.z - rangeM * 1.4) / gridStepM) * gridStepM;
  const endGz = Math.ceil((state.z + rangeM * 1.4) / gridStepM) * gridStepM;

  ctx.strokeStyle = 'rgba(148, 197, 255, 0.10)';
  ctx.lineWidth = 0.8;
  for (let gx = startGx; gx <= endGx; gx += gridStepM) {
    const p1 = getRadarPoint(gx, startGz, cx, cy, size, rangeM, state.hdgDeg, state.radarMode);
    const p2 = getRadarPoint(gx, endGz, cx, cy, size, rangeM, state.hdgDeg, state.radarMode);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  for (let gz = startGz; gz <= endGz; gz += gridStepM) {
    const p1 = getRadarPoint(startGx, gz, cx, cy, size, rangeM, state.hdgDeg, state.radarMode);
    const p2 = getRadarPoint(endGx, gz, cx, cy, size, rangeM, state.hdgDeg, state.radarMode);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }

  // Range rings
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.225, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2); ctx.stroke();

  // Gentle rotating radar sweep line
  const sweepA = (state.simTime * 1.35) % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweepA) * size * 0.45, cy + Math.sin(sweepA) * size * 0.45);
  ctx.stroke();

  // Rotating compass cardinals N/E/S/W
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cardinals = [
    { lbl: 'N', deg: 0, col: '#f87171' },
    { lbl: 'E', deg: 90, col: '#94a3b8' },
    { lbl: 'S', deg: 180, col: '#94a3b8' },
    { lbl: 'W', deg: 270, col: '#94a3b8' }
  ];
  for (const c of cardinals) {
    const relDeg = isTrackUp ? c.deg - state.hdgDeg : c.deg;
    const rad = degToRad(relDeg - 90);
    const rx = cx + Math.cos(rad) * (size * 0.43);
    const ry = cy + Math.sin(rad) * (size * 0.43);
    ctx.fillStyle = c.col;
    ctx.fillText(c.lbl, rx, ry);
  }

  // Active route dashed amber line from player center to destination
  const dPt = getRadarPoint(destAp.x, destAp.z, cx, cy, size, rangeM, state.hdgDeg, state.radarMode);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(dPt.x, dPt.y); ctx.stroke();
  ctx.setLineDash([]);

  // Airports + oriented runway strips
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  for (const ap of mapDef.airports) {
    const pt = getRadarPoint(ap.x, ap.z, cx, cy, size, rangeM, state.hdgDeg, state.radarMode);
    const isDest = ap.id === destAp.id;

    // Clamped edge chevron if off-screen
    const inBounds = pt.x >= x + 4 && pt.x <= x + size - 4 && pt.y >= y + 4 && pt.y <= y + size - 4;
    if (!inBounds && isDest) {
      const ang = Math.atan2(pt.y - cy, pt.x - cx);
      const ex = clamp(cx + Math.cos(ang) * (size * 0.44), x + 9, x + size - 9);
      const ey = clamp(cy + Math.sin(ang) * (size * 0.44), y + 9, y + size - 9);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    if (!inBounds) continue;

    // Oriented runway line
    const rwyRotDeg = isTrackUp ? (ap.hdg - state.hdgDeg) : ap.hdg;
    const rwyRad = degToRad(rwyRotDeg - 90);
    const rwyLen = Math.max(7, (ap.len / rangeM) * size * 0.45);
    ctx.strokeStyle = isDest ? '#fbbf24' : '#e2e8f0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pt.x - Math.cos(rwyRad) * rwyLen, pt.y - Math.sin(rwyRad) * rwyLen);
    ctx.lineTo(pt.x + Math.cos(rwyRad) * rwyLen, pt.y + Math.sin(rwyRad) * rwyLen);
    ctx.stroke();

    ctx.fillStyle = isDest ? '#fbbf24' : ap.type === 'military' ? '#f87171' : '#34d399';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, isDest ? 3.5 : 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isDest ? '#fef3c7' : '#e2e8f0';
    ctx.fillText(ap.id, pt.x, pt.y - 6);
  }

  // Player aircraft centered
  ctx.save();
  ctx.translate(cx, cy);
  if (!isTrackUp) ctx.rotate(degToRad(state.hdgDeg));
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 5.5);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Mode / range label inside corner
  ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${isTrackUp ? 'TRK' : 'NTH'} ${rangeKm}km`, x + 5, y + 4);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`${String(Math.round(state.hdgDeg)).padStart(3, '0')}°`, x + size - 5, y + 4);

  ctx.restore();

  // Distance & bearing caption above radar
  const distKm = getDistanceM(state.x, state.z, destAp.x, destAp.z) / 1000;
  const distNm = distKm / 1.852;
  const brg = Math.round(getBearingDeg(state.x, state.z, destAp.x, destAp.z));
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${destAp.id} ${distKm.toFixed(1)}km (${distNm.toFixed(1)}NM) · ${String(brg).padStart(3, '0')}°`, W - 14, y - 4);
}

function drawCockpitFrame(ctx, W, H, acDef) {
  if (acDef.cockpitType === 'fighter' || acDef.cockpitType === 'stealth') {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(W * 0.14, H);
    ctx.quadraticCurveTo(W * 0.12, H * 0.25, W * 0.5, H * 0.08);
    ctx.quadraticCurveTo(W * 0.88, H * 0.25, W * 0.86, H);
    ctx.stroke();

    const gw = Math.min(360, W * 0.42);
    const gh = Math.min(260, H * 0.36);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.06)';
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.lineWidth = 2;
    ctx.fillRect(W / 2 - gw / 2, H * 0.18, gw, gh);
    ctx.strokeRect(W / 2 - gw / 2, H * 0.18, gw, gh);

    ctx.fillStyle = 'rgba(9, 14, 22, 0.92)';
    ctx.fillRect(0, H * 0.82, W, H * 0.18);
  } else {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(W * 0.18, 0); ctx.lineTo(W * 0.08, H * 0.72);
    ctx.moveTo(W * 0.82, 0); ctx.lineTo(W * 0.92, H * 0.72);
    ctx.stroke();

    ctx.fillStyle = acDef.cockpitType === 'prop' ? 'rgba(28, 25, 23, 0.92)' : 'rgba(10, 16, 26, 0.94)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.74);
    ctx.lineTo(W * 0.25, H * 0.68);
    ctx.lineTo(W * 0.75, H * 0.68);
    ctx.lineTo(W, H * 0.74);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    const yx = W / 2;
    const yy = H * 0.80 - state.controls.pitch * 16;
    ctx.save();
    ctx.translate(yx, yy);
    ctx.rotate(-state.roll * 0.6);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-44, 0); ctx.lineTo(44, 0);
    ctx.moveTo(-44, 0); ctx.lineTo(-44, -20);
    ctx.moveTo(44, 0); ctx.lineTo(44, -20);
    ctx.stroke();
    ctx.restore();
  }
}

function renderHud(mapDef, acDef) {
  if (!hudCtx) return;
  const ctx = hudCtx;
  const W = window.innerWidth;
  const H = window.innerHeight;
  ctx.clearRect(0, 0, W, H);
  if (state.mode !== 'playing') return;

  const L = getHudLayout();
  syncOverlayPositions(L);

  const isCockpit = state.cameraIndex === 1;
  const isFighter = acDef.cockpitType === 'fighter' || acDef.cockpitType === 'stealth';
  const hudColor = isFighter && isCockpit ? '#4ade80' : '#38bdf8';
  const destAp = getAirportById(mapDef, state.destId);
  const ils = computeIlsDeviation(destAp);

  if (isCockpit) {
    drawCockpitFrame(ctx, W, H, acDef);
  }

  const cx = W / 2;
  // Se reservan 46 px al final de la zona para las lecturas (AGL/VS/AOA/G/TRM)
  const tapeAvail = Math.max(70, L.contentH - 46);
  const tapeH = Math.min(220, tapeAvail);
  const cy = L.contentTop + 2 + tapeH / 2;
  const tapeOffset = Math.min(230, W * 0.24);

  // Cinta de rumbo (debajo de las franjas de alerta y avisos)
  drawHeadingTape(ctx, cx, L.headingY, Math.min(340, W * 0.5), 24, state.hdgDeg, ils.brgToAp, hudColor);

  // Cinta de velocidad (izquierda)
  drawTape(ctx, cx - tapeOffset - 56, cy - tapeH / 2, 54, tapeH, state.ias, acDef.id === 'cessna' ? 20 : 40, acDef.id === 'cessna' ? 2.4 : 1.1, 'right', 'IAS KT', hudColor, {
    minZero: true,
    stallVal: (acDef.flaps[state.flapsIdx] || acDef.flaps[0]).stallKts,
    vneVal: acDef.vneKts,
    targetVal: state.ap.master && state.ap.spd ? state.ap.targetSpdKts : null
  });

  // Cinta de altitud (derecha)
  drawTape(ctx, cx + tapeOffset, cy - tapeH / 2, 62, tapeH, state.altFt, 200, 0.16, 'left', 'ALT FT', hudColor, {
    minZero: false,
    targetVal: state.ap.master && state.ap.alt ? state.ap.targetAltFt : null
  });

  ctx.fillStyle = hudColor;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`AGL ${Math.round(state.aglFt)}`, cx + tapeOffset + 2, cy + tapeH / 2 + 13);
  const vsSign = state.vsFpm >= 0 ? '+' : '';
  ctx.fillText(`VS ${vsSign}${Math.round(state.vsFpm)}`, cx + tapeOffset + 2, cy + tapeH / 2 + 25);

  ctx.textAlign = 'right';
  ctx.fillText(`AOA ${state.aoaDeg.toFixed(1)}°`, cx - tapeOffset - 4, cy + tapeH / 2 + 13);
  ctx.fillText(`G ${state.gLoad.toFixed(1)}`, cx - tapeOffset - 4, cy + tapeH / 2 + 25);
  ctx.fillText(isFighter ? `M ${state.mach.toFixed(2)}` : `TRM ${state.trimDeg.toFixed(1)}°`, cx - tapeOffset - 4, cy + tapeH / 2 + 37);

  // Escala de cabeceo central
  if (L.contentH >= 150) {
    drawPitchLadder(ctx, cx, cy, hudColor, Math.min(isCockpit ? 105 : 82, L.contentH * 0.40));
  }

  // Aviso de rodaje: la misión se cierra al detenerse
  if (state.landingPhase === 'rollout' && state.mode === 'playing') {
    const msg = 'ATERRIZADO · RUEDA Y FRENA HASTA DETENERTE';
    ctx.font = 'bold 12px monospace';
    const tw = ctx.measureText(msg).width;
    const bx = cx - tw / 2 - 14;
    const by = L.contentBottom - 34;
    ctx.fillStyle = 'rgba(5, 20, 34, 0.82)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(bx, by, tw + 28, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, cx, by + 13);
  }

  // PFD estilo Airbus, escalado para que quepa siempre en la zona libre
  if (state.pfdVisible !== false) {
    const availH = Math.max(70, L.contentH - 8);
    const maxByHeight = availH * (280 / 264);
    const pfdW = Math.min(220, Math.max(120, W * 0.175), maxByHeight);
    const pfdH = pfdW * (264 / 280);
    const pfdX = 14;
    const pfdY = Math.max(L.contentTop, L.contentBottom - pfdH - 4);
    drawAirbusPFD(ctx, pfdX, pfdY, pfdW, pfdH, acDef, destAp, ils);
  }

  // Radar / mapa móvil en la esquina inferior derecha de la zona libre
  drawMinimap(ctx, W, H, mapDef, destAp, L);
}

