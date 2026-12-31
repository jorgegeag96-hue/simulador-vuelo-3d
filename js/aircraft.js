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
    elevator: null, elevatorL: null, elevatorR: null, rudder: null,
    flapL: null, flapR: null, spoilerL: null, spoilerR: null,
    fanL: null, fanR: null, exhaustL: null, exhaustR: null,
    wingGroupL: null, wingGroupR: null,
    abFlames: [], navLights: [], strobes: [], landingBeam: null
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
    else {
      acParts.navLights.push(m);
      if (typeof makeGlowSprite === 'function' && m.parent) {
        const halo = makeGlowSprite(colorHex, 3.4, 0.5);
        halo.position.copy(m.position);
        m.parent.add(halo);
        acParts.navLights.push(halo);
      }
    }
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
  } else if (acDef.id === 'classic_v1') {
    // EXACT ORIGINAL v1 MODEL (commit 0a74421e0)
    const liveryTex = createFuselageLiveryTexture();
    const fuseMat = new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.28, metalness: 0.22 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.30, metalness: 0.20 });
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.34, metalness: 0.26 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
    const v1GlassMat = new THREE.MeshStandardMaterial({ color: 0x0b1f30, roughness: 0.08, metalness: 0.9 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });

    const fusePts = [
      new THREE.Vector2(0.01, -19.8), // tail tip
      new THREE.Vector2(0.45, -18.5),
      new THREE.Vector2(1.25, -14.2),
      new THREE.Vector2(1.82, -9.8),
      new THREE.Vector2(1.92, -6.5),
      new THREE.Vector2(1.92, 9.2),
      new THREE.Vector2(1.78, 11.4),
      new THREE.Vector2(1.42, 13.4),
      new THREE.Vector2(0.88, 15.1),
      new THREE.Vector2(0.28, 16.0),
      new THREE.Vector2(0.01, 16.3)   // nose tip
    ];
    const fuseGeo = new THREE.LatheGeometry(fusePts, 28);
    fuseGeo.rotateZ(-Math.PI / 2); // Align lathe Y axis along +X
    const fuse = new THREE.Mesh(fuseGeo, fuseMat);
    fuse.position.set(0, 0.2, 0);
    fuse.castShadow = true;
    fuse.receiveShadow = true;
    root.add(fuse);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.95, 2.48), v1GlassMat);
    cockpit.position.set(12.6, 1.05, 0);
    cockpit.rotation.z = -0.36;
    root.add(cockpit);

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.5, 4.4), whiteMat);
    fairing.position.set(0.5, -1.12, 0);
    root.add(fairing);

    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(1.2, -0.52, side * 1.9);
      wg.rotation.x = side * 0.068; // dihedral
      root.add(wg);
      if (side === -1) acParts.wingGroupL = wg; else acParts.wingGroupR = wg;

      const wingIn = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.44, 7.6), whiteMat);
      wingIn.position.set(-1.6, 0, side * 3.8);
      wingIn.rotation.y = side * 0.32;
      wingIn.castShadow = true;
      wg.add(wingIn);

      const wingOut = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.30, 8.8), whiteMat);
      wingOut.position.set(-3.7, 0.1, side * 11.4);
      wingOut.rotation.y = side * 0.38;
      wingOut.castShadow = true;
      wg.add(wingOut);

      const winglet = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.65, 0.22), orangeMat);
      winglet.position.set(-5.7, 1.35, side * 15.6);
      winglet.rotation.z = 0.26;
      winglet.rotation.x = side * -0.18;
      wg.add(winglet);

      const nav = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: side === -1 ? 0xff2222 : 0x00ff66 })
      );
      nav.position.set(-5.0, 0.1, side * 15.7);
      wg.add(nav);
      acParts.navLights.push(nav);
      if (typeof makeGlowSprite === 'function') {
        const halo = makeGlowSprite(side === -1 ? 0xff2222 : 0x00ff66, 4.2, 0.55);
        halo.position.copy(nav.position);
        wg.add(halo);
        acParts.navLights.push(halo);
      }

      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      strobe.position.set(-5.6, 0.1, side * 15.75);
      wg.add(strobe);
      acParts.strobes.push(strobe);
      if (typeof makeGlowSprite === 'function') {
        const sHalo = makeGlowSprite(0xffffff, 5.5, 0.5);
        sHalo.position.copy(strobe.position);
        strobe.userData.halo = sHalo;
        wg.add(sHalo);
      }

      const flap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 6.4), whiteMat);
      flap.position.set(-4.3, -0.16, side * 4.3);
      flap.rotation.y = side * 0.32;
      wg.add(flap);
      if (side === -1) acParts.flapL = flap; else acParts.flapR = flap;

      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 5.2), darkMetal);
      spoiler.position.set(-3.2, 0.28, side * 4.3);
      spoiler.rotation.y = side * 0.32;
      wg.add(spoiler);
      if (side === -1) acParts.spoilerL = spoiler; else acParts.spoilerR = spoiler;

      const ail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 4.1), whiteMat);
      ail.position.set(-5.9, 0.02, side * 12.1);
      ail.rotation.y = side * 0.38;
      wg.add(ail);
      if (side === -1) acParts.aileronL = ail; else acParts.aileronR = ail;

      const eng = new THREE.Group();
      eng.position.set(1.5, -1.58, side * 5.6);
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.44), darkMetal);
      pylon.position.set(-0.6, 0.9, 0);
      eng.add(pylon);
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 0.96, 4.3, 22), whiteMat);
      casing.rotation.z = Math.PI / 2;
      casing.castShadow = true;
      eng.add(casing);
      const lip = new THREE.Mesh(
        new THREE.TorusGeometry(0.99, 0.12, 10, 22),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
      );
      lip.rotation.y = Math.PI / 2;
      lip.position.x = 2.08;
      eng.add(lip);

      const fanGroup = new THREE.Group();
      fanGroup.position.x = 1.9;
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 12), darkMetal);
      spinner.rotation.z = -Math.PI / 2;
      fanGroup.add(spinner);
      const bladeGeo = new THREE.BoxGeometry(0.08, 0.86, 0.18);
      for (let b = 0; b < 14; b++) {
        const blade = new THREE.Mesh(bladeGeo, darkMetal);
        const ang = (b / 14) * Math.PI * 2;
        blade.position.set(0, Math.cos(ang) * 0.45, Math.sin(ang) * 0.45);
        blade.rotation.x = ang;
        blade.rotation.y = 0.35;
        fanGroup.add(blade);
      }
      eng.add(fanGroup);
      if (side === -1) acParts.fanL = fanGroup; else acParts.fanR = fanGroup;

      const exhaust = new THREE.Mesh(
        new THREE.ConeGeometry(0.82, 4.2, 12),
        new THREE.MeshBasicMaterial({ color: 0xffa630, transparent: true, opacity: 0.0 })
      );
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.x = -4.0;
      eng.add(exhaust);
      if (side === -1) acParts.exhaustL = exhaust; else acParts.exhaustR = exhaust;

      wg.add(eng);
    }

    for (const side of [-1, 1]) {
      const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.28, 6.4), whiteMat);
      hStab.position.set(-16.8, 0.75, side * 3.15);
      hStab.rotation.y = side * 0.38;
      root.add(hStab);
      const elev = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 5.4), whiteMat);
      elev.position.set(-18.1, 0.75, side * 3.15);
      elev.rotation.y = side * 0.38;
      root.add(elev);
      if (side === -1) acParts.elevatorL = elev; else acParts.elevatorR = elev;
    }

    const vShape = new THREE.Shape();
    vShape.moveTo(0, 0);
    vShape.lineTo(-4.8, 0);
    vShape.lineTo(-7.3, 7.4);
    vShape.lineTo(-4.4, 7.4);
    vShape.closePath();
    const vTail = new THREE.Mesh(
      new THREE.ExtrudeGeometry(vShape, { depth: 0.38, bevelEnabled: false }),
      navyMat
    );
    vTail.position.set(-12.6, 1.35, -0.19);
    vTail.castShadow = true;
    root.add(vTail);

    const rudder = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.1, 0.3), orangeMat);
    rudder.position.set(-19.1, 4.7, 0);
    rudder.rotation.z = -0.3;
    root.add(rudder);
    acParts.rudder = rudder;

    const buildGear = (x, y, z, dualOffset) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 2.05, 8), darkMetal);
      strut.position.y = -0.92;
      g.add(strut);
      for (const dz of [-dualOffset, dualOffset]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.38, 16), tireMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(0, -1.92, dz);
        g.add(wheel);
      }
      gearGroup.add(g);
      return g;
    };
    buildGear(11.2, -1.1, 0, 0.32);
    buildGear(-0.8, -1.1, -2.65, 0.42);
    buildGear(-0.8, -1.1, 2.65, 0.42);
    root.add(gearGroup);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff1e1e })
    );
    beacon.position.set(1.0, 2.22, 0);
    root.add(beacon);
    acParts.strobes.push(beacon);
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

  if (acDef.id === 'airliner') addWingSurfaces(root, accentMat);
  acParts.gear = acDef.hasRetractGear ? rigGear(gearGroup, darkMat, bellyMat) : null;
  acParts.gearPos = state.gearDown ? 1 : 0;
  upgradeDetail(root, true);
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
    animateGear(dt);
  }
  if (acParts.myFlaps) {
    const deg = (acDef.flaps[state.flapsIdx] || acDef.flaps[0]).deg;
    const k = Math.min(1, dt * 1.5);
    for (const f of acParts.myFlaps) f.rotation.z += (degToRad(deg) * 0.9 - f.rotation.z) * k;
    const r = (state.controls.smoothRoll || 0) * 0.45;
    acParts.myAilerons.forEach((a, i) => { a.rotation.z = i ? -r : r; });
  }
  if (acParts.spoilerL && acParts.spoilerR) {
    const ang = state.spoilers ? 0.65 : 0;
    const s = acParts.spoilerL.rotation.z + (ang - acParts.spoilerL.rotation.z) * Math.min(1, dt * 5);
    acParts.spoilerL.rotation.z = s;
    acParts.spoilerR.rotation.z = s;
  }
  if (acParts.fanL && acParts.fanR) {
    const fanSpin = dt * (4 + state.n1 * 0.28);
    acParts.fanL.rotation.x += fanSpin;
    acParts.fanR.rotation.x += fanSpin;
  }
  if (acParts.exhaustL && acParts.exhaustR) {
    const thrFrac = state.engineOut ? 0 : clamp((state.n1 - 55) / 45, 0, 1);
    const op = thrFrac * (state.mode === 'playing' ? 0.42 : 0.0);
    acParts.exhaustL.material.opacity = op;
    acParts.exhaustR.material.opacity = op;
    acParts.exhaustL.scale.set(1, 0.7 + thrFrac * 0.6, 1);
    acParts.exhaustR.scale.set(1, 0.7 + thrFrac * 0.6, 1);
  }
  if (acParts.flapL && acParts.flapR) {
    const flDef = acDef.flaps[state.flapsIdx] || acDef.flaps[0];
    const flRad = -degToRad(flDef.deg * 0.75);
    acParts.flapL.rotation.z = flRad;
    acParts.flapR.rotation.z = flRad;
  }
  if (acParts.aileronL && acParts.aileronR) {
    const aRoll = (state.controls.smoothRoll || 0) * 0.35;
    acParts.aileronL.rotation.z = aRoll;
    acParts.aileronR.rotation.z = -aRoll;
  }
  if (acParts.elevatorL && acParts.elevatorR) {
    const ePitch = (state.controls.smoothPitch || 0) * 0.32;
    acParts.elevatorL.rotation.z = ePitch;
    acParts.elevatorR.rotation.z = ePitch;
  }
  if (acParts.rudder) {
    acParts.rudder.rotation.y = (state.controls.smoothYaw || 0) * 0.36;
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

// Tren de aterrizaje: cada pata gira desde su soporte y tiene compuerta
function rigGear(group, strutMat, doorMat) {
  return group.children.slice().map((part) => {
    let pivot = part;
    let wheels;
    if (part.isMesh) {
      const len = Math.abs(part.position.y) * 0.55;
      pivot = new THREE.Group();
      pivot.position.copy(part.position);
      pivot.position.y += len;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, len, 8), strutMat);
      strut.position.y = -len / 2;
      group.remove(part);
      part.position.set(0, -len, 0);
      pivot.add(strut, part);
      group.add(pivot);
      wheels = [part];
    } else {
      wheels = part.children.slice(1);
    }
    const side = Math.sign(pivot.position.z);
    const hinge = new THREE.Group();
    hinge.position.copy(pivot.position);
    hinge.position.z += (side || 1) * 0.45;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.7), doorMat);
    door.position.z = -(side || 1) * 0.35;
    hinge.add(door);
    group.parent.add(hinge);
    return { pivot, hinge, side, wheels };
  });
}

function animateGear(dt) {
  if (!acParts.gear) return;
  const goal = state.gearDown ? 1 : 0;
  if (state.simTime < 0.5) acParts.gearPos = goal;
  const step = dt / 4; // 4 segundos, como un avión real pequeño
  acParts.gearPos += clamp(goal - acParts.gearPos, -step, step);
  const p = acParts.gearPos;
  const doors = clamp(p / 0.2, 0, 1);
  const leg = clamp((p - 0.2) / 0.8, 0, 1);
  const spin = state.onGround ? dt * state.ias * 0.5 : 0;
  for (const g of acParts.gear) {
    const up = (1 - leg) * 1.55;
    if (g.side) g.pivot.rotation.x = g.side * up;
    else g.pivot.rotation.z = up;
    g.pivot.visible = leg > 0.02;
    g.hinge.rotation.x = (g.side || 1) * doors * 1.5;
    for (const w of g.wheels) w.rotateY(spin);
  }
  const label = document.getElementById('gear-estado');
  const text = p === 1 ? 'Tren abajo' : p === 0 ? 'Tren arriba' : state.gearDown ? 'Bajando tren…' : 'Subiendo tren…';
  if (label && label.textContent !== text) label.textContent = text;
}

// Flaps y alerones visibles del avión de pasajeros
function addWingSurfaces(root, mat) {
  const wings = root.children.filter((m) => m.isMesh && m.geometry.parameters && m.geometry.parameters.depth === 17.5);
  acParts.myFlaps = [];
  acParts.myAilerons = [];
  for (const wing of wings) {
    const inner = wing.position.z < 0 ? 1 : -1;
    const make = (span, z) => {
      const geo = new THREE.BoxGeometry(1.2, 0.18, span);
      geo.translate(-0.6, 0, 0);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(-2.4, 0, z);
      wing.add(m);
      return m;
    };
    acParts.myFlaps.push(make(7, inner * 3.6));
    acParts.myAilerons.push(make(5, -inner * 4.5));
  }
}
