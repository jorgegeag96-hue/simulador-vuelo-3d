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

function drawTape(ctx, x, y, w, h, value, step, pxPerUnit, align, label, color, opts = {}) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 20, 0.56)';
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.35)';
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
      ctx.beginPath(); ctx.moveTo(x + w - 10, ty); ctx.lineTo(x + w, ty); ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(String(v), x + w - 14, ty);
    } else {
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + 10, ty); ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(String(v), x + 14, ty);
    }
  }

  if (typeof opts.targetVal === 'number') {
    const by = clamp(cy - (opts.targetVal - value) * pxPerUnit, y + 6, y + h - 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(align === 'right' ? x + w - 8 : x, by - 4, 8, 8);
  }
  ctx.restore();

  const boxH = 26;
  const boxW = w + 10;
  const bx = align === 'right' ? x - 6 : x - 4;
  ctx.fillStyle = 'rgba(2, 6, 16, 0.92)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.fillRect(bx, cy - boxH / 2, boxW, boxH);
  ctx.strokeRect(bx, cy - boxH / 2, boxW, boxH);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(value)), bx + boxW / 2, cy);

  ctx.fillStyle = color;
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(label, x + w / 2, y - 9);
}

function drawHeadingTape(ctx, cx, y, w, h, hdgDeg, brgDeg, color) {
  ctx.save();
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(4, 10, 20, 0.56)';
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.35)';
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
    ctx.beginPath(); ctx.moveTo(tx, y + h - 8); ctx.lineTo(tx, y + h); ctx.stroke();
    const nd = normHeading(d);
    const lbl = nd === 0 ? 'N' : nd === 90 ? 'E' : nd === 180 ? 'S' : nd === 270 ? 'W' : String(nd).padStart(3, '0');
    ctx.fillText(lbl, tx, y + 3);
  }

  const diff = angleDiffDeg(brgDeg, hdgDeg);
  const bx = clamp(cx + diff * pxPerDeg, x + 8, x + w - 8);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(bx, y + h - 1);
  ctx.lineTo(bx - 6, y + h - 8);
  ctx.lineTo(bx, y + h - 15);
  ctx.lineTo(bx + 6, y + h - 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, y + h);
  ctx.lineTo(cx - 5, y + h + 7);
  ctx.lineTo(cx + 5, y + h + 7);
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

  const pxPerDeg = 4.2;
  const pitchDeg = radToDeg(state.pitch);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.4;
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
    const hw = p > 0 ? 34 : 26;
    if (p < 0) ctx.setLineDash([4, 4]);
    else ctx.setLineDash([]);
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
  ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 6, cy);
  ctx.lineTo(cx - 6, cy + 5);
  ctx.moveTo(cx + 20, cy); ctx.lineTo(cx + 6, cy);
  ctx.lineTo(cx + 6, cy + 5);
  ctx.stroke();
}

function drawMinimap(ctx, W, H, mapDef, destAp) {
  const size = Math.min(156, Math.max(118, W * 0.14));
  const x = W - size - 14;
  const y = H - size - 14;
  const halfMap = mapDef.size * 0.5;
  const scale = size / mapDef.size;

  ctx.save();
  ctx.fillStyle = mapDef.terrainType === 'archipelago'
    ? 'rgba(7, 36, 62, 0.82)'
    : mapDef.terrainType === 'alpine'
      ? 'rgba(20, 32, 46, 0.82)'
      : 'rgba(46, 30, 20, 0.82)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.fill();
  ctx.stroke();
  ctx.clip();

  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.25, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2); ctx.stroke();

  const toMapX = wx => x + (wx + halfMap) * scale;
  const toMapY = wz => y + (wz + halfMap) * scale;

  const ax = toMapX(state.x);
  const ay = toMapY(state.z);
  const dx = toMapX(destAp.x);
  const dy = toMapY(destAp.z);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(dx, dy); ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  for (const ap of mapDef.airports) {
    const px = toMapX(ap.x);
    const py = toMapY(ap.z);
    const isDest = ap.id === destAp.id;
    ctx.fillStyle = isDest ? '#fbbf24' : ap.type === 'military' ? '#f87171' : '#34d399';
    ctx.beginPath();
    ctx.arc(px, py, isDest ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDest ? '#fef3c7' : '#e2e8f0';
    ctx.fillText(ap.id, px, py - 6);
  }

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(degToRad(state.hdgDeg));
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  const distKm = getDistanceM(state.x, state.z, destAp.x, destAp.z) / 1000;
  const brg = Math.round(getBearingDeg(state.x, state.z, destAp.x, destAp.z));
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${destAp.id} ${distKm.toFixed(1)}km · ${String(brg).padStart(3, '0')}°`, W - 14, y - 6);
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

    ctx.fillStyle = acDef.cockpitType === 'prop' ? 'rgba(28, 25, 23, 0.9)' : 'rgba(10, 16, 26, 0.92)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.74);
    ctx.lineTo(W * 0.25, H * 0.70);
    ctx.lineTo(W * 0.75, H * 0.70);
    ctx.lineTo(W, H * 0.74);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    const yx = W / 2;
    const yy = H * 0.78 - state.controls.pitch * 18;
    ctx.save();
    ctx.translate(yx, yy);
    ctx.rotate(-state.roll * 0.65);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-48, 0); ctx.lineTo(48, 0);
    ctx.moveTo(-48, 0); ctx.lineTo(-48, -22);
    ctx.moveTo(48, 0); ctx.lineTo(48, -22);
    ctx.stroke();
    ctx.restore();
  }
}

function renderHud(mapDef, acDef) {
  if (!hudCtx) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const ctx = hudCtx;
  ctx.clearRect(0, 0, W, H);
  if (state.mode !== 'playing') return;

  const isCockpit = state.cameraIndex === 1;
  const isFighter = acDef.cockpitType === 'fighter' || acDef.cockpitType === 'stealth';
  const hudColor = isFighter && isCockpit ? '#4ade80' : '#38bdf8';
  const destAp = getAirportById(mapDef, state.destId);
  const brg = getBearingDeg(state.x, state.z, destAp.x, destAp.z);

  if (isCockpit) {
    drawCockpitFrame(ctx, W, H, acDef);
  }

  const cx = W / 2;
  const cy = isCockpit ? H * 0.36 : H * 0.45;
  const tapeH = Math.min(250, H * 0.4);
  const tapeOffset = Math.min(230, W * 0.24);

  drawHeadingTape(ctx, cx, 64, Math.min(340, W * 0.5), 24, state.hdgDeg, brg, hudColor);

  drawTape(ctx, cx - tapeOffset - 56, cy - tapeH / 2, 54, tapeH, state.ias, acDef.id === 'cessna' ? 20 : 40, acDef.id === 'cessna' ? 2.4 : 1.1, 'right', 'IAS KT', hudColor, {
    minZero: true,
    stallVal: (acDef.flaps[state.flapsIdx] || acDef.flaps[0]).stallKts,
    vneVal: acDef.vneKts,
    targetVal: state.ap.master && state.ap.spd ? state.ap.targetSpdKts : null
  });

  drawTape(ctx, cx + tapeOffset, cy - tapeH / 2, 62, tapeH, state.altFt, 200, 0.16, 'left', 'ALT FT', hudColor, {
    minZero: false,
    targetVal: state.ap.master && state.ap.alt ? state.ap.targetAltFt : null
  });

  ctx.fillStyle = hudColor;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`AGL ${Math.round(state.aglFt)}`, cx + tapeOffset + 2, cy + tapeH / 2 + 14);
  const vsSign = state.vsFpm >= 0 ? '+' : '';
  ctx.fillText(`VS ${vsSign}${Math.round(state.vsFpm)}`, cx + tapeOffset + 2, cy + tapeH / 2 + 27);

  ctx.textAlign = 'right';
  ctx.fillText(`AOA ${state.aoaDeg.toFixed(1)}°`, cx - tapeOffset - 4, cy + tapeH / 2 + 14);
  ctx.fillText(`G ${state.gLoad.toFixed(1)}`, cx - tapeOffset - 4, cy + tapeH / 2 + 27);
  if (isFighter) {
    ctx.fillText(`M ${state.mach.toFixed(2)}`, cx - tapeOffset - 4, cy + tapeH / 2 + 40);
  } else {
    ctx.fillText(`TRM ${state.trimDeg.toFixed(1)}°`, cx - tapeOffset - 4, cy + tapeH / 2 + 40);
  }

  drawPitchLadder(ctx, cx, cy, hudColor, isCockpit ? 115 : 88);
  drawMinimap(ctx, W, H, mapDef, destAp);
}
