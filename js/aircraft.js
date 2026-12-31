'use strict';

let acParts = {
  propeller: null,
  gearGroup: null,
  aileronL: null,
  aileronR: null,
  elevator: null,
  rudder: null,
  flapL: null,
  flapR: null,
  spoilerL: null,
  spoilerR: null,
  abFlames: [],
  navLights: [],
  strobes: [],
  landingBeam: null
};

function createFuselageLiveryTexture() {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f3f6fa';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d3dbe3';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, h * 0.49, w, 24);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, h * 0.535, w, 12);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, h * 0.56, w, 5);
  ctx.fillStyle = '#0f2942';
  for (let x = 150; x < 860; x += 22) {
    if (x > 460 && x < 500) continue;
    ctx.fillRect(x, h * 0.40, 10, 16);
  }
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(110, h * 0.36, 28, 72);
  ctx.strokeRect(875, h * 0.36, 28, 72);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('EC-GML', 760, h * 0.35);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function enableShadows(obj) {
  obj.traverse(ch => {
    if (ch.isMesh && !ch.material.transparent) {
      ch.castShadow = true;
      ch.receiveShadow = true;
    }
  });
}

function buildAircraftModel(acDef) {
  while (aircraftGroup.children.length > 0) {
    aircraftGroup.remove(aircraftGroup.children[0]);
  }
  acParts = {
    propeller: null, gearGroup: null, aileronL: null, aileronR: null,
    elevator: null, rudder: null, flapL: null, flapR: null,
    spoilerL: null, spoilerR: null, abFlames: [], navLights: [],
    strobes: [], landingBeam: null
  };

  const root = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({ color: acDef.livery.primary, roughness: 0.28, metalness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({ color: acDef.livery.accent, roughness: 0.26, metalness: 0.5 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: acDef.livery.belly, roughness: 0.42, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: acDef.livery.glass, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.3 });

  const gearGroup = new THREE.Group();
  acParts.gearGroup = gearGroup;

  function addLight(x, y, z, colorHex, isStrobe = false) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 6, 6),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    m.position.set(x, y, z);
    root.add(m);
    if (isStrobe) acParts.strobes.push(m);
    else acParts.navLights.push(m);
  }

  function addABFlame(x, y, z, rad = 0.55, len = 4.2) {
    const fGeo = new THREE.ConeGeometry(rad, len, 12);
    fGeo.rotateZ(Math.PI / 2);
    const fMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
    const flame = new THREE.Mesh(fGeo, fMat);
    flame.position.set(x - len * 0.5, y, z);
    flame.visible = false;
    root.add(flame);
    acParts.abFlames.push(flame);
  }

  if (acDef.id === 'cessna') {
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.35, 1.35), primaryMat);
    fuse.position.set(0.4, 0, 0);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 1.15), accentMat);
    nose.position.set(4.1, -0.1, 0);
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.38), glassMat);
    cabinGlass.position.set(1.0, 0.3, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 11.4), primaryMat);
    wing.position.set(0.6, 0.85, 0);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 0.1), accentMat);
    strutL.position.set(0.6, 0.1, -1.8); strutL.rotation.x = 0.72;
    const strutR = strutL.clone(); strutR.position.z = 1.8; strutR.rotation.x = -0.72;
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 0.55), primaryMat);
    tailBoom.position.set(-4.2, 0.2, 0);
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, 0.14), accentMat);
    vTail.position.set(-5.7, 1.1, 0);
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 3.6), primaryMat);
    hTail.position.set(-5.7, 0.4, 0);
    root.add(fuse, nose, cabinGlass, wing, strutL, strutR, tailBoom, vTail, hTail);

    const prop = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.18), darkMat);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 10), accentMat);
    spinner.rotation.z = -Math.PI / 2; spinner.position.x = 0.22;
    prop.add(blade, spinner); prop.position.set(4.95, -0.05, 0);
    root.add(prop); acParts.propeller = prop;

    const nWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), darkMat);
    nWheel.rotation.x = Math.PI / 2; nWheel.position.set(3.2, -1.35, 0);
    const mL = nWheel.clone(); mL.position.set(0.1, -1.35, -1.4);
    const mR = nWheel.clone(); mR.position.set(0.1, -1.35, 1.4);
    gearGroup.add(nWheel, mL, mR); root.add(gearGroup);

    addLight(0.6, 0.85, -5.7, 0xef4444);
    addLight(0.6, 0.85, 5.7, 0x22c55e);
    addLight(-5.7, 2.1, 0, 0xffffff, true);
  } else if (acDef.id === 'airliner') {
    // Restore v1 detailed airline fuselage livery texture
    const liveryMat = new THREE.MeshStandardMaterial({
      map: createFuselageLiveryTexture(), roughness: 0.24, metalness: 0.35
    });
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 30, 24), liveryMat);
    fuse.rotation.z = Math.PI / 2;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.9, 18, 14), primaryMat);
    nose.scale.set(2.1, 0.95, 0.98); nose.position.set(14.8, -0.1, 0);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 6.2, 18), accentMat);
    tailCone.rotation.z = Math.PI / 2; tailCone.position.set(-18.0, 0.2, 0);
    const cockpitWin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 2.5), glassMat);
    cockpitWin.position.set(15.2, 1.0, 0);
    root.add(fuse, nose, tailCone, cockpitWin);

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 17.5), primaryMat);
    wingL.position.set(-0.8, -0.65, -9.2); wingL.rotation.y = -0.34;
    const wingR = wingL.clone(); wingR.position.z = 9.2; wingR.rotation.y = 0.34;
    const wlL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.2), accentMat);
    wlL.position.set(-3.6, 0.6, -17.6);
    const wlR = wlL.clone(); wlR.position.z = 17.6;
    root.add(wingL, wingR, wlL, wlR);

    // Detailed turbofan nacelles with dark intake rings
    const engL = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 0.96, 4.4, 16), bellyMat);
    engL.rotation.z = Math.PI / 2; engL.position.set(2.0, -1.75, -5.8);
    const intL = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.12, 8, 16), primaryMat);
    intL.rotation.y = Math.PI / 2; intL.position.set(4.2, -1.75, -5.8);
    const engR = engL.clone(); engR.position.z = 5.8;
    const intR = intL.clone(); intR.position.z = 5.8;
    root.add(engL, intL, engR, intR);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 6.4, 0.32), accentMat);
    vTail.position.set(-16.2, 3.6, 0); vTail.rotation.z = 0.22;
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 12.2), primaryMat);
    hTail.position.set(-16.8, 0.6, 0);
    root.add(vTail, hTail);

    const nWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 12), darkMat);
    nWheel.rotation.x = Math.PI / 2; nWheel.position.set(12.2, -2.8, 0);
    const mL = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.6, 12), darkMat);
    mL.rotation.x = Math.PI / 2; mL.position.set(-1.5, -2.8, -3.5);
    const mR = mL.clone(); mR.position.z = 3.5;
    gearGroup.add(nWheel, mL, mR); root.add(gearGroup);

    const spL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 5.2), accentMat);
    spL.position.set(-1.8, -0.4, -7.2);
    const spR = spL.clone(); spR.position.z = 7.2;
    root.add(spL, spR); acParts.spoilerL = spL; acParts.spoilerR = spR;

    addLight(-3.6, -0.3, -17.6, 0xef4444);
    addLight(-3.6, -0.3, 17.6, 0x22c55e);
    addLight(-16.2, 6.9, 0, 0xffffff, true);
  } else if (acDef.id === 'viper') {
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 12.5, 18), primaryMat);
    fuse.rotation.z = Math.PI / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.4, 18), accentMat);
    nose.rotation.z = -Math.PI / 2; nose.position.set(8.4, -0.05, 0);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), glassMat);
    canopy.scale.set(2.8, 0.85, 0.75); canopy.position.set(3.2, 0.85, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 10.6), primaryMat);
    wing.position.set(-0.6, 0.0, 0);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 1.1), darkMat);
    intake.position.set(2.2, -0.9, 0);
    const mslL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4 }));
    mslL.rotation.z = Math.PI / 2; mslL.position.set(-0.2, 0.0, -5.35);
    const mslR = mslL.clone(); mslR.position.z = 5.35;
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.3, 0.18), accentMat);
    vTail.position.set(-5.0, 1.9, 0); vTail.rotation.z = 0.25;
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 5.4), primaryMat);
    hTail.position.set(-5.2, -0.05, 0);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 1.6, 14), darkMat);
    nozzle.rotation.z = Math.PI / 2; nozzle.position.set(-6.8, 0, 0);
    root.add(fuse, nose, canopy, wing, intake, mslL, mslR, vTail, hTail, nozzle);

    const nWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10), darkMat);
    nWheel.rotation.x = Math.PI / 2; nWheel.position.set(4.0, -1.55, 0);
    const mL = nWheel.clone(); mL.position.set(-1.1, -1.55, -1.4);
    const mR = nWheel.clone(); mR.position.set(-1.1, -1.55, 1.4);
    gearGroup.add(nWheel, mL, mR); root.add(gearGroup);

    addABFlame(-7.5, 0, 0, 0.56, 5.2);
    addLight(-0.6, 0.05, -5.4, 0xef4444);
    addLight(-0.6, 0.05, 5.4, 0x22c55e);
    addLight(-5.0, 3.6, 0, 0xffffff, true);
  } else {
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(14.5, 1.35, 3.4), primaryMat);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5.2, 4), accentMat);
    nose.rotation.z = -Math.PI / 2; nose.rotation.x = Math.PI / 4;
    nose.scale.set(1, 0.55, 1.25); nose.position.set(9.6, -0.05, 0);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), glassMat);
    canopy.scale.set(3.2, 0.85, 0.9); canopy.position.set(3.8, 0.95, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.2, 13.6), primaryMat);
    wing.position.set(-0.8, 0, 0);
    const vtL = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.9, 0.18), accentMat);
    vtL.position.set(-5.8, 1.6, -1.7); vtL.rotation.x = -0.36;
    const vtR = vtL.clone(); vtR.position.z = 1.7; vtR.rotation.x = 0.36;
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 7.2), primaryMat);
    hTail.position.set(-6.0, 0, 0);
    root.add(fuse, nose, canopy, wing, vtL, vtR, hTail);

    const nWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 10), darkMat);
    nWheel.rotation.x = Math.PI / 2; nWheel.position.set(5.2, -1.65, 0);
    const mL = nWheel.clone(); mL.position.set(-1.5, -1.65, -2.0);
    const mR = nWheel.clone(); mR.position.set(-1.5, -1.65, 2.0);
    gearGroup.add(nWheel, mL, mR); root.add(gearGroup);

    addABFlame(-7.4, 0, -0.9, 0.52, 6.2);
    addABFlame(-7.4, 0, 0.9, 0.52, 6.2);
    addLight(-0.8, 0.1, -6.9, 0xef4444);
    addLight(-0.8, 0.1, 6.9, 0x22c55e);
    addLight(-5.8, 3.1, -1.9, 0xffffff, true);
  }

  const beamGeo = new THREE.ConeGeometry(8, 70, 10, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(acDef.cams.nose.x + 34, -2, 0);
  root.add(beam); acParts.landingBeam = beam;

  enableShadows(root);
  aircraftGroup.add(root);
}

function updateAircraftVisuals(dt, acDef) {
  aircraftGroup.position.set(state.x, state.y, state.z);
  aircraftGroup.rotation.order = 'YXZ';
  aircraftGroup.rotation.y = state.yaw;
  aircraftGroup.rotation.z = state.pitch;
  aircraftGroup.rotation.x = state.roll;

  if (acParts.propeller) {
    acParts.propeller.rotation.x += dt * (8 + state.n1 * 0.45);
  }
  if (acParts.gearGroup) {
    acParts.gearGroup.visible = state.gearDown || !acDef.hasRetractGear;
  }
  if (acParts.spoilerL && acParts.spoilerR) {
    const ang = state.spoilers ? 0.65 : 0;
    acParts.spoilerL.rotation.z = ang;
    acParts.spoilerR.rotation.z = ang;
  }
  for (const f of acParts.abFlames) {
    f.visible = state.abActive && !state.engineOut && state.mode === 'playing';
    if (f.visible) {
      const flick = 0.85 + Math.random() * 0.35;
      f.scale.set(flick, 0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2);
    }
  }
  const blink = Math.floor(state.simTime * 2.4) % 2 === 0;
  for (const s of acParts.strobes) s.visible = state.lightsOn && blink;
  for (const n of acParts.navLights) n.visible = state.lightsOn;
  if (acParts.landingBeam) acParts.landingBeam.visible = state.lightsOn && state.gearDown;
}
