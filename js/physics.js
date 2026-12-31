'use strict';

let menuAngle = 0;
let flybyPos = null;
let camTargetPos = null;
let camLookAt = null;
let endMissionCallback = null;

function initCameraVectors() {
  if (typeof THREE !== 'undefined') {
    camTargetPos = new THREE.Vector3();
    camLookAt = new THREE.Vector3();
    flybyPos = new THREE.Vector3();
  }
}

function expoCurve(val, expo) {
  const s = Math.sign(val);
  const a = Math.abs(val);
  return s * Math.pow(a, expo);
}

function disengageAutopilot(reason) {
  if (!state.ap.master) return;
  state.ap.master = false;
  if (typeof AudioSys !== 'undefined') AudioSys.playApDisconnect();
  if (typeof showToast === 'function' && reason) showToast('AP DESCONECTADO: ' + reason);
}

function resetFlightState(mission, mapDef, acDef) {
  const originAp = getAirportById(mapDef, state.originId);
  const destAp = getAirportById(mapDef, state.destId);
  const yaw = headingToYaw(originAp.hdg);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  state.missionTime = 0;
  state.crashed = false;
  state.landedAtAirportId = null;
  state.landingPhase = 'none';   // none -> rollout (rodando) -> stopped -> done
  state.landingApId = null;
  state.landingTimer = 0;
  state.landingRollM = 0;
  state.tdX = 0;
  state.tdZ = 0;
  state.engineOut = !!mission.engineOut;
  state.fuel = 100;
  state.windZ = mission.windZ || 0;
  state.windX = 0;
  state.camShake = 0;
  state.stallWarn = false;
  state.stallIntensity = 0;
  state.gpwsWarn = '';
  state.gearWarn = false;
  state.overspeedWarn = false;
  state.revActive = false;
  state.abActive = false;
  state.spoilers = false;
  state.braking = false;
  state.lightsOn = true;
  state.touchdownFpm = 0;
  state.touchdownG = 1.0;
  state.maxSpeedReached = 0;
  state.maxAltReached = 0;
  state.ap.master = false;
  state.ap.nav = false;
  state.ap.alt = false;
  state.ap.spd = false;
  state.ap.targetAltFt = Math.round((originAp.elev + 1000) * M_TO_FT / 100) * 100;
  state.ap.targetSpdKts = Math.round(acDef.cruiseKts);

  if (mission.mode === 'approach') {
    // Spawn on 5.5 km final aligned with destination runway
    const appDist = acDef.id === 'cessna' ? 2800 : 5600;
    const appAltM = appDist * Math.tan(degToRad(3.2));
    state.x = destAp.x - Math.cos(headingToYaw(destAp.hdg)) * appDist;
    state.z = destAp.z - Math.sin(headingToYaw(destAp.hdg)) * (-appDist);
    // Exact local-to-world inverse of runway axis (+X rotated by yaw around Y)
    const dYaw = headingToYaw(destAp.hdg);
    state.x = destAp.x - Math.cos(dYaw) * appDist;
    state.z = destAp.z + Math.sin(dYaw) * appDist;
    state.y = destAp.elev + appAltM;
    state.yaw = dYaw;
    const vRefKts = Math.round(acDef.stallKts * 1.32);
    state.speed = vRefKts * KTS_TO_MS;
    state.pitch = degToRad(-1.5);
    state.roll = 0;
    state.throttle = 0.45;
    state.n1 = 48;
    state.gearDown = true;
    state.flapsIdx = Math.min(2, acDef.flaps.length - 1);
    state.trimDeg = 1.5;
    state.onGround = false;
    state.hasTakenOff = true;
    state.ap.targetAltFt = Math.round(state.y * M_TO_FT / 100) * 100;
    state.ap.targetSpdKts = vRefKts;
  } else {
    // Spawn on origin runway threshold ready for takeoff
    const startOffset = -originAp.len * 0.42;
    state.x = originAp.x + cos * startOffset;
    state.z = originAp.z - sin * startOffset;
    state.y = originAp.elev + acDef.groundHeight;
    state.yaw = yaw;
    state.pitch = 0;
    state.roll = 0;
    state.speed = 0;
    state.throttle = 0;
    state.n1 = 22;
    state.gearDown = true;
    state.flapsIdx = acDef.flaps.length > 1 ? 1 : 0;
    state.trimDeg = 1.0;
    state.onGround = true;
    state.hasTakenOff = false;
  }

  state.pitchVel = 0;
  state.rollVel = 0;
  state.yawVel = 0;
  state.controls.tiltPitch = 0;
  state.controls.tiltRoll = 0;
  state.controls.joyPitch = 0;
  state.controls.joyRoll = 0;
  state.controls.smoothPitch = 0;
  state.controls.smoothRoll = 0;
  state.controls.smoothYaw = 0;
  state.ias = state.speed * MS_TO_KTS;
  state.mach = state.ias / 661;
  state.hdgDeg = yawToHeading(state.yaw);
  state.altFt = state.y * M_TO_FT;
  state.aglFt = Math.max(0, (state.y - originAp.elev - acDef.groundHeight) * M_TO_FT);
  if (typeof AudioSys !== 'undefined') AudioSys.resetCallouts();
}

function stepPhysics(dt, mapDef, acDef) {
  state.simTime += dt;
  if (state.mode !== 'playing') return;
  state.missionTime += dt;

  const flap = acDef.flaps[state.flapsIdx] || acDef.flaps[0];
  const destAp = getAirportById(mapDef, state.destId);

  // Manual inputs
  let cmdPitch = clamp(state.controls.pitch + state.controls.joyPitch + (state.controls.tiltPitch || 0), -1, 1);
  let cmdRoll = clamp(state.controls.roll + state.controls.joyRoll + (state.controls.tiltRoll || 0), -1, 1);
  let cmdYaw = clamp(state.controls.yaw, -1, 1);

  // Manual override disconnects AP
  if (state.ap.master && (Math.abs(cmdPitch) > 0.45 || Math.abs(cmdRoll) > 0.45)) {
    disengageAutopilot('CONTROL MANUAL');
  }

  // Autopilot logic
  if (state.ap.master && !state.onGround && !state.stallWarn) {
    if (state.ap.nav) {
      const brg = getBearingDeg(state.x, state.z, destAp.x, destAp.z);
      const err = angleDiffDeg(brg, state.hdgDeg);
      const maxBank = acDef.category === 'mil' ? 42 : 26;
      const desiredBankRad = degToRad(clamp(err * 1.4, -maxBank, maxBank));
      const bankErr = desiredBankRad - state.roll;
      // Note: positive roll = right wing down in our frame? Let's keep consistent sign below
      cmdRoll = clamp(bankErr * 2.4, -0.9, 0.9);
    }
    if (state.ap.alt) {
      const altErrFt = state.ap.targetAltFt - state.altFt;
      const desiredPitchDeg = clamp(altErrFt * 0.015, -10, 12);
      const pitchErr = degToRad(desiredPitchDeg) - state.pitch;
      cmdPitch = clamp(pitchErr * 3.0, -0.85, 0.85);
    }
    if (state.ap.spd && !state.engineOut) {
      const spdErr = state.ap.targetSpdKts - state.ias;
      state.throttle = clamp(state.throttle + spdErr * 0.004 * dt * 10, 0.05, 1.0);
    }
  }

  // Engine / throttle / afterburner / fuel
  const hasFuel = state.fuel > 0;
  const targetN1 = (state.engineOut || !hasFuel)
    ? 0
    : state.abActive && acDef.hasAB
      ? 125
      : state.revActive && acDef.hasRev
        ? 78
        : 18 + state.throttle * 82;
  const spoolRate = acDef.audioType === 'fighter' ? 1.85 : 0.95;
  state.n1 = lerp(state.n1, targetN1, Math.min(1, dt * spoolRate));

  if (!state.engineOut && hasFuel) {
    const abBurn = state.abActive && acDef.hasAB ? 2.4 : 1.0;
    state.fuel = Math.max(0, state.fuel - acDef.fuelBurn * (0.2 + state.throttle) * abBurn * dt * 12);
    if (state.fuel <= 0) state.abActive = false;
  }

  // Smooth control-surface inertia / ramping + nonlinear exponential response curve
  const expo = acDef.inputExpo || 1.55;
  const rIn = acDef.rampIn || 3.8;
  const rOut = acDef.rampReturn || 4.5;
  const dRate = acDef.angDamp || 4.0;

  const pRate = Math.abs(cmdPitch) > Math.abs(state.controls.smoothPitch) ? rIn : rOut;
  const rRate = Math.abs(cmdRoll) > Math.abs(state.controls.smoothRoll) ? rIn : rOut;
  const yRate = Math.abs(cmdYaw) > Math.abs(state.controls.smoothYaw) ? rIn : rOut;

  state.controls.smoothPitch = lerp(state.controls.smoothPitch || 0, cmdPitch, Math.min(1, dt * pRate));
  state.controls.smoothRoll = lerp(state.controls.smoothRoll || 0, cmdRoll, Math.min(1, dt * rRate));
  state.controls.smoothYaw = lerp(state.controls.smoothYaw || 0, cmdYaw, Math.min(1, dt * yRate));

  const effPitch = state.ap.master ? state.controls.smoothPitch : expoCurve(state.controls.smoothPitch, expo);
  const effRoll = state.ap.master ? state.controls.smoothRoll : expoCurve(state.controls.smoothRoll, expo);
  const effYaw = state.ap.master ? state.controls.smoothYaw : expoCurve(state.controls.smoothYaw, expo);

  const speedAuth = state.onGround
    ? clamp(state.ias / (acDef.stallKts * 0.95), 0.12, 1.0)
    : clamp(state.ias / (acDef.stallKts * 1.25), 0.42, 1.15);

  const trimPitch = degToRad(state.trimDeg * 0.12);
  let targetRollVel = effRoll * acDef.rollRate * speedAuth;
  // Gentle natural dihedral roll-leveling stability on civil aircraft when stick is neutral
  if (!state.onGround && !state.stallWarn && acDef.category === 'civ' && Math.abs(cmdRoll) < 0.04) {
    targetRollVel += clamp(-state.roll * 0.18, -0.07, 0.07);
  }
  const targetPitchVel = (effPitch * acDef.pitchRate + (Math.abs(cmdPitch) < 0.05 ? trimPitch * 0.35 : 0)) * speedAuth;
  const targetYawVel = -effYaw * acDef.yawRate * (state.onGround ? 0.95 : 0.72);

  state.rollVel = lerp(state.rollVel, targetRollVel, Math.min(1, dt * dRate));
  state.pitchVel = lerp(state.pitchVel, targetPitchVel, Math.min(1, dt * dRate));
  state.yawVel = lerp(state.yawVel, targetYawVel, Math.min(1, dt * (dRate * 0.95)));

  if (state.onGround) {
    // Allow smooth rotation when fast enough
    const rotSpeed = acDef.stallKts * 0.85;
    if (state.ias >= rotSpeed || cmdPitch < 0) {
      state.pitch = clamp(state.pitch + state.pitchVel * dt, -0.05, 0.28);
    } else {
      state.pitch = lerp(state.pitch, 0, Math.min(1, dt * 5));
    }
    state.roll = lerp(state.roll, 0, Math.min(1, dt * 6));
    // Smooth nosewheel steering on ground
    const steer = (-effRoll * 0.45 - effYaw * 0.85) * clamp(state.ias / 30, 0.06, 0.48);
    state.yaw += steer * dt * 0.72;
  } else {
    state.roll = clamp(state.roll + state.rollVel * dt, -Math.PI * 0.48, Math.PI * 0.48);
    state.pitch = clamp(state.pitch + state.pitchVel * dt, -Math.PI * 0.42, Math.PI * 0.42);
    // Realistic coordinated bank-to-turn yaw rate (derived from g * tan(bank) / V, smoothly clamped)
    const turnRate = -Math.sin(state.roll) * (acDef.category === 'mil' ? 0.32 : 0.16) * clamp(140 / Math.max(85, state.ias), 0.32, 1.25);
    state.yaw += (turnRate + state.yawVel) * dt;
  }

  // Forward acceleration & drag (flight-idle N1 reads ~18%, effective thrust ~0%)
  const rho = Math.max(0.35, 1.225 * Math.exp(-Math.max(0, state.y) / 9500));
  const v = Math.max(0, state.speed);
  // Empuje reverso: fracción de la potencia máxima (el N1 está en %, no en fracción)
  const effN1 = state.revActive && acDef.hasRev
    ? clamp(state.n1 / 100, 0, 1) * 0.38
    : clamp((state.n1 - 18) / 82, 0, 1.35);
  const thrustFactor = state.engineOut || !hasFuel ? 0 : effN1;
  const abMult = state.abActive && acDef.hasAB ? acDef.abMultiplier : 1.0;
  let thrustAcc = (acDef.thrustN / acDef.mass) * thrustFactor * abMult * (state.revActive && state.onGround ? -0.65 : 1.0);
  const maxMs = acDef.maxSpeedKts * (state.abActive && acDef.hasAB ? 1.24 : 1.0) * KTS_TO_MS;

  // AoA from pitch vs actual flight-path angle (gamma)
  const horizSpd = Math.max(1, Math.hypot(state.vx || 0, state.vz || 0));
  const gammaRad = state.onGround ? 0 : Math.atan2(state.vy || 0, horizSpd);
  const aoaDeg = state.onGround ? 0 : clamp(radToDeg(state.pitch - gammaRad), -18, 35);
  state.aoaDeg = aoaDeg;

  // Parasitic + induced drag (increases sharply with AoA, G-load, and stall)
  const inducedCd = state.onGround ? 0 : 0.00055 * aoaDeg * aoaDeg + 0.008 * Math.max(0, (state.gLoad || 1) - 1);
  const stallCd = state.stallWarn ? 0.14 : 0;
  const cd = acDef.dragBase
    + flap.cd
    + inducedCd
    + stallCd
    + (state.gearDown && acDef.hasRetractGear ? acDef.gearDrag : 0)
    + (state.spoilers ? acDef.spoilerDrag : 0);

  const dragAcc = (cd * 1.15) * (v * v) / Math.max(60, maxMs * 0.62) + (state.onGround ? 0.28 : 0);
  // True longitudinal gravity deceleration along climb/flight path
  const effClimbRad = state.onGround ? 0 : (state.pitch * 0.7 + gammaRad * 0.3);
  const gravitySlope = -9.81 * Math.sin(effClimbRad);
  const brakeAcc = state.onGround && state.braking ? acDef.brakeDecel : 0;

  let nextSpeed = v + (thrustAcc - dragAcc + gravitySlope - brakeAcc) * dt;
  if (nextSpeed > maxMs * 1.08) nextSpeed = lerp(nextSpeed, maxMs * 1.08, Math.min(1, dt * 1.5));
  // No artificial minimum airspeed floor in mid-air (only clamp >= 0)
  state.speed = Math.max(0, nextSpeed);
  state.ias = state.speed * MS_TO_KTS * Math.sqrt(rho / 1.225);
  state.mach = (state.speed / 340.3);

  // Heading & velocity vector
  state.hdgDeg = yawToHeading(state.yaw);
  const cosP = Math.cos(state.pitch);
  const sinP = Math.sin(state.pitch);
  const cosY = Math.cos(state.yaw);
  const sinY = Math.sin(state.yaw);

  // Load-factor adjusted stall speed (Vs * sqrt(max(1, G))) + critical AoA with hysteresis
  const baseStallKts = flap.stallKts;
  const loadFactor = Math.max(1.0, Math.abs(state.gLoad || 1.0));
  const effStallKts = baseStallKts * Math.sqrt(Math.min(loadFactor, 2.5));
  const critAoADeg = acDef.category === 'mil' ? 24 : 16;

  if (!state.onGround) {
    if (state.stallWarn) {
      if (state.ias > effStallKts * 1.08 && aoaDeg < critAoADeg - 2) {
        state.stallWarn = false;
      }
    } else if (state.ias < effStallKts || aoaDeg > critAoADeg) {
      state.stallWarn = true;
    }
  } else {
    state.stallWarn = false;
  }

  let climbRateMs = state.speed * sinP;
  state.stallIntensity = lerp(state.stallIntensity || 0, state.stallWarn ? 1 : 0, Math.min(1, dt * (state.stallWarn ? 2.4 : 3.2)));

  if (!state.onGround) {
    if (state.stallWarn) {
      // Genuine progressive stall: lift loss, buffet, natural nose-drop, mild wing drop
      const si = clamp(state.stallIntensity, 0.25, 1.0);
      const sinkSeverity = clamp(1.2 - state.ias / Math.max(30, effStallKts), 0.35, 1.15);
      climbRateMs -= 9.81 * (0.95 + sinkSeverity * 0.85) * si;
      state.pitchVel = lerp(state.pitchVel, -0.20 * si, Math.min(1, dt * 2.8));
      state.pitch = clamp(state.pitch - 0.20 * si * dt, -Math.PI * 0.42, Math.PI * 0.42);
      if (Math.abs(state.roll) > 0.04) {
        state.roll = clamp(state.roll + Math.sign(state.roll) * 0.16 * si * dt, -Math.PI * 0.48, Math.PI * 0.48);
      } else {
        state.roll += Math.sin(state.simTime * 6.8) * 0.04 * si * dt;
      }
      state.camShake = Math.max(state.camShake, 0.34 * si);
      disengageAutopilot('PÉRDIDA (STALL)');
    } else {
      const liftRatio = clamp((state.ias / Math.max(35, effStallKts)) ** 1.7, 0.15, 1.2);
      if (liftRatio < 1.0) climbRateMs -= (1 - liftRatio) * 9.81;
      climbRateMs += flap.cl * 1.4 * clamp(state.ias / Math.max(35, baseStallKts), 0.3, 1.05);
    }
  }

  state.vx = state.speed * cosP * cosY + state.windX * (state.onGround ? 0 : 0.45);
  state.vz = -state.speed * cosP * sinY + state.windZ * (state.onGround ? 0 : 0.45);
  state.vy = state.onGround ? 0 : climbRateMs;

  // Liftoff check
  if (state.onGround && state.ias >= baseStallKts * 0.95 && state.pitch > 0.045) {
    state.onGround = false;
    state.hasTakenOff = true;
    state.landingPhase = 'none';
    state.landingTimer = 0;
    state.landingRollM = 0;
    state.vy = Math.max(1.5, state.speed * sinP);
    if (typeof showToast === 'function') showToast('¡En el aire! Tren arriba (G)');
  }

  // Integrate position
  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Keep inside map bounds softly
  const bound = mapDef.size * 0.48;
  state.x = clamp(state.x, -bound, bound);
  state.z = clamp(state.z, -bound, bound);

  // Terrain / Runway collision
  const groundY = getTerrainHeight(state.x, state.z, mapDef);
  const wheelY = groundY + acDef.groundHeight;
  state.aglFt = Math.max(0, (state.y - wheelY) * M_TO_FT);
  state.altFt = state.y * M_TO_FT;
  state.vsFpm = state.vy * 196.85;
  state.gLoad = clamp(
    1.0 / Math.max(0.35, Math.cos(state.roll)) + state.pitchVel * state.speed * 0.032,
    acDef.minG,
    acDef.maxG
  );

  if (state.y <= wheelY) {
    if (!state.onGround) {
      // Touchdown!
      const vsFpm = state.vsFpm;
      state.touchdownFpm = Math.abs(Math.round(vsFpm));
      state.touchdownG = Number(state.gLoad.toFixed(2));
      const apSurf = findAirportSurface(state.x, state.z, mapDef);
      const gearOk = state.gearDown || !acDef.hasRetractGear;
      const bankOk = Math.abs(radToDeg(state.roll)) < 18;
      const hardCrash = !gearOk || !bankOk || vsFpm < -1100 || (!apSurf && state.ias > acDef.stallKts * 1.45);

      if (hardCrash) {
        state.crashed = true;
        state.y = wheelY;
        state.vy = 0;
        state.onGround = true;
        state.camShake = 1.6;
        if (typeof AudioSys !== 'undefined') AudioSys.playTouchdown(true);
        disengageAutopilot('IMPACTO');
        if (typeof endMissionCallback === 'function') {
          endMissionCallback({
            success: false,
            grade: 'CRÍTICO',
            title: !gearOk ? 'Impacto Sin Tren' : !apSurf ? 'Impacto Fuera de Pista' : 'Aterrizaje Brusco',
            sub: `Toma a ${state.touchdownFpm} fpm · G máx ${state.touchdownG}`
          });
        }
        return;
      }

      // Safe landing!
      state.onGround = true;
      state.y = wheelY;
      state.vy = 0;
      state.roll = 0;
      state.pitch = 0;
      state.camShake = Math.abs(vsFpm) > 450 ? 0.55 : 0.18;
      if (typeof AudioSys !== 'undefined') AudioSys.playTouchdown(Math.abs(vsFpm) > 450);
      disengageAutopilot('EN TIERRA');

      if (apSurf) {
        state.landedAtAirportId = apSurf.airport.id;
        // La misión NO termina al tocar tierra: hay que detener el avión
        state.landingPhase = 'rollout';
        state.landingApId = apSurf.airport.id;
        state.landingTimer = 0;
        state.landingRollM = 0;
        state.tdX = state.x;
        state.tdZ = state.z;
        if (typeof showToast === 'function') {
          showToast(`Toma en ${apSurf.airport.id} · ${state.touchdownFpm} fpm · frena hasta detenerte`);
        }
      }
    } else {
      state.y = wheelY;
      state.vy = 0;

      // Rodaje posterior a la toma: la misión se cierra solo cuando el avión
      // está completamente detenido sobre el aeródromo.
      if (state.landingPhase === 'rollout') {
        state.landingTimer += dt;
        state.landingRollM = Math.hypot(state.x - state.tdX, state.z - state.tdZ);
        const stopped = state.ias <= 3.0 && state.landingTimer > 0.8;
        if (stopped) {
          const apSurf = findAirportSurface(state.x, state.z, mapDef);
          const apId = state.landingApId;
          const apDef = getAirportById(mapDef, apId);
          const atDest = apId === state.destId;
          state.landingPhase = 'stopped';
          const destAp = getAirportById(mapDef, state.destId);
          if (atDest && state.hasTakenOff) {
            const roll = state.landingRollM;
            const grade = state.touchdownFpm < 180 && roll < 1400 ? 'SUAVE'
              : state.touchdownFpm < 360 ? 'BUENO'
              : state.touchdownFpm < 620 ? 'DURO' : 'REBOTE';
            state.landingPhase = 'done';
            if (typeof AudioSys !== 'undefined') AudioSys.playSuccess();
            if (typeof endMissionCallback === 'function') {
              endMissionCallback({
                success: true,
                grade,
                title: `¡Misión cumplida en ${apDef ? apDef.name : apId}!`,
                sub: `Pista ${apId} · ${state.touchdownFpm} fpm · ${state.touchdownG}G · rodaje ${Math.round(roll)} m`
              });
            }
          } else if (!atDest && apDef) {
            if (typeof showToast === 'function') {
              showToast(`Detenido en ${apDef.id}. El destino era ${destAp ? destAp.id : state.destId}.`);
            }
          } else if (!state.hasTakenOff) {
            // El avión nunca despegó: no se cumple la misión
            if (typeof showToast === 'function') {
              showToast('Aún no has despegado: despega y regresa para cumplir la misión.');
            }
          }
        }
      }
    }
  }

  // Warnings
  state.overspeedWarn = state.ias > acDef.vneKts;
  state.gearWarn = !state.onGround && acDef.hasRetractGear && !state.gearDown && state.aglFt < 420 && state.ias < acDef.stallKts * 1.45;
  if (!state.onGround && state.aglFt < 550 && state.vsFpm < -1400) {
    state.gpwsWarn = 'PULL UP';
  } else if (!state.onGround && state.aglFt < 950 && state.vsFpm < -1800) {
    state.gpwsWarn = 'SINK RATE';
  } else {
    state.gpwsWarn = '';
  }

  // Camera shake decay
  state.camShake = Math.max(0, state.camShake - dt * 2.2);
  if (state.stallWarn) state.camShake = Math.max(state.camShake, 0.25);
  if (state.overspeedWarn) state.camShake = Math.max(state.camShake, 0.2);

  state.maxSpeedReached = Math.max(state.maxSpeedReached, Math.round(state.ias));
  state.maxAltReached = Math.max(state.maxAltReached, Math.round(state.altFt));
}

function updateCamera(dt, mapDef, acDef) {
  if (!camTargetPos) initCameraVectors();
  if (state.mode === 'menu') {
    menuAngle += dt * 0.12;
    const dist = acDef.id === 'airliner' ? 54 : acDef.id === 'cessna' ? 24 : 32;
    camera.position.set(
      state.x + Math.cos(menuAngle) * dist,
      state.y + (acDef.id === 'airliner' ? 13 : 7) + Math.sin(menuAngle * 0.5) * 3,
      state.z + Math.sin(menuAngle) * dist
    );
    camera.lookAt(state.x + 6, state.y + 1, state.z);
    camera.fov = 52;
    camera.updateProjectionMatrix();
    return;
  }

  const fwd = new THREE.Vector3(1, 0, 0).applyEuler(aircraftGroup.rotation);
  const up = new THREE.Vector3(0, 1, 0).applyEuler(aircraftGroup.rotation);
  const right = new THREE.Vector3(0, 0, 1).applyEuler(aircraftGroup.rotation);
  const shakeX = (Math.random() - 0.5) * state.camShake * 0.5;
  const shakeY = (Math.random() - 0.5) * state.camShake * 0.5;

  if (state.cameraIndex === 0) {
    // EXACT ORIGINAL CHASE CAMERA PRESERVED
    camTargetPos.copy(aircraftGroup.position)
      .addScaledVector(fwd, -48)
      .addScaledVector(new THREE.Vector3(0, 1, 0), 13.5);
    camera.position.lerp(camTargetPos, Math.min(1, dt * 6.5));
    camera.position.x += shakeX;
    camera.position.y += shakeY;
    camLookAt.copy(aircraftGroup.position).addScaledVector(fwd, 15);
    camera.lookAt(camLookAt);
    camera.fov = 56 + Math.min(11, state.ias * 0.09);
    camera.updateProjectionMatrix();
  } else if (state.cameraIndex === 1) {
    // Pro Cockpit / HUD Camera (per-aircraft tuned offset)
    const cp = acDef.cams.cockpit;
    camera.position.copy(aircraftGroup.position)
      .addScaledVector(fwd, cp.x)
      .addScaledVector(up, cp.y)
      .addScaledVector(right, cp.z);
    camera.position.x += shakeX * 0.3;
    camera.position.y += shakeY * 0.3;
    camLookAt.copy(camera.position).addScaledVector(fwd, 120).addScaledVector(up, -3);
    camera.up.copy(up);
    camera.lookAt(camLookAt);
    camera.up.set(0, 1, 0);
    camera.fov = cp.fov;
    camera.updateProjectionMatrix();
  } else if (state.cameraIndex === 2) {
    // Wing / Nacelle view
    const w = acDef.cams.wing;
    camera.position.copy(aircraftGroup.position)
      .addScaledVector(fwd, w.x)
      .addScaledVector(up, w.y)
      .addScaledVector(right, w.z);
    camLookAt.copy(aircraftGroup.position)
      .addScaledVector(fwd, w.lookX + 30)
      .addScaledVector(up, w.lookY)
      .addScaledVector(right, w.lookZ);
    camera.lookAt(camLookAt);
    camera.fov = w.fov;
    camera.updateProjectionMatrix();
  } else if (state.cameraIndex === 3) {
    // Nose / Bumper cam
    const n = acDef.cams.nose;
    camera.position.copy(aircraftGroup.position)
      .addScaledVector(fwd, n.x)
      .addScaledVector(up, n.y)
      .addScaledVector(right, n.z);
    camLookAt.copy(camera.position).addScaledVector(fwd, 150);
    camera.lookAt(camLookAt);
    camera.fov = n.fov;
    camera.updateProjectionMatrix();
  } else if (state.cameraIndex === 4) {
    // Cinematic Flyby cam
    const dist = camera.position.distanceTo(aircraftGroup.position);
    if (dist > 480 || flybyPos.lengthSq() === 0) {
      flybyPos.copy(aircraftGroup.position)
        .addScaledVector(fwd, Math.max(180, state.speed * 2.2))
        .addScaledVector(right, 65)
        .addScaledVector(new THREE.Vector3(0, 1, 0), 18);
    }
    camera.position.copy(flybyPos);
    camera.lookAt(aircraftGroup.position);
    camera.fov = 48;
    camera.updateProjectionMatrix();
  } else if (state.cameraIndex === 5) {
    // Control Tower cam (nearest airport)
    let nearest = mapDef.airports[0];
    let bestD = Infinity;
    for (const ap of mapDef.airports) {
      const d = getDistanceM(state.x, state.z, ap.x, ap.z);
      if (d < bestD) { bestD = d; nearest = ap; }
    }
    camera.position.set(nearest.x, nearest.elev + 65, nearest.z + nearest.wid * 3.1);
    camera.lookAt(aircraftGroup.position);
    camera.fov = clamp(50 - bestD * 0.008, 18, 52);
    camera.updateProjectionMatrix();
  } else {
    // Tail / Tactical cam
    const t = acDef.cams.tail;
    camTargetPos.copy(aircraftGroup.position)
      .addScaledVector(fwd, t.x)
      .addScaledVector(up, t.y);
    camera.position.lerp(camTargetPos, Math.min(1, dt * 10));
    camLookAt.copy(aircraftGroup.position).addScaledVector(fwd, 40);
    camera.lookAt(camLookAt);
    camera.fov = t.fov;
    camera.updateProjectionMatrix();
  }
}
