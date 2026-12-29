/* Paper Ball Challenge 3D — Origami paper ball, animated player hand & trajectory arc */
'use strict';

// -----------------------------------------------------------------------
// 4. SHARP ORIGAMI-CREASED CRUMPLED PAPER BALL & ANIMATED HAND (Pooled Geometry!)
// -----------------------------------------------------------------------
const BALL_RADIUS = 0.155;
const paperGeoPool = [];
let sharedPaperMat = null;

function getSharedPaperGeometry(variantIdx) {
  if (paperGeoPool.length === 0) {
    for (let vIdx = 0; vIdx < 4; vIdx++) {
      const seed = 7 + vIdx * 13;
      // Detail 2 (320 crisp faceted tris) is 4x faster than Detail 3 while staying sharp!
      const geo = new THREE.IcosahedronGeometry(1.0, 2);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();

      const foldDirs = [];
      for (let f = 0; f < 8; f++) {
        const a = seed * 1.9 + f * 2.39996;
        const z = Math.sin(seed * 0.7 + f * 1.37) * 0.88;
        const xy = Math.sqrt(Math.max(0.01, 1 - z * z));
        foldDirs.push(new THREE.Vector3(Math.cos(a) * xy, Math.sin(a) * xy, z));
      }

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const dir = v.clone().normalize();
        let disp = 1.0;
        for (let f = 0; f < foldDirs.length; f++) {
          const d = dir.dot(foldDirs[f]);
          const ridge = Math.abs(Math.sin(d * 3.8 + f + seed));
          disp += (ridge - 0.5) * 0.08;
        }
        disp += Math.sin(dir.x * 5.2 + seed) * Math.cos(dir.y * 4.7 - seed) * 0.085;
        v.multiplyScalar(Math.max(0.76, Math.min(1.24, disp)));
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      paperGeoPool.push(geo);
    }
  }
  return paperGeoPool[Math.abs(variantIdx) % paperGeoPool.length];
}

function createCrumpledPaperMesh(radius = BALL_RADIUS, seed = 1) {
  if (!sharedPaperMat) {
    sharedPaperMat = new THREE.MeshPhongMaterial({
      map: Textures.paper,
      bumpMap: Textures.paperBump,
      bumpScale: 0.018,
      specular: new THREE.Color(0x282828),
      shininess: 14,
      flatShading: true
    });
  }
  const mesh = new THREE.Mesh(getSharedPaperGeometry(seed), sharedPaperMat);
  mesh.scale.setScalar(radius);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Stylized Animated Player Hand + Hero Foreground Crumpled Paper Ball
let playerHandGroup = null;
let heldBallMesh = null;
const handAnim = {
  pullBack: 0,
  flickTime: 0,
  isFlicking: false,
  reloadProgress: 1
};

function buildPlayerHand() {
  playerHandGroup = new THREE.Group();

  const skinMat = new THREE.MeshLambertMaterial({ color: 0xf0b88c });
  const sleeveMat = new THREE.MeshLambertMaterial({ color: 0x1d68c4 });
  const cuffMat = new THREE.MeshLambertMaterial({ color: 0xf5efe2 });

  // Stylized Hand tucked neatly beneath the hero paper ball, rises up when grabbing/throwing!
  const handVisual = new THREE.Group();
  handVisual.name = 'handVisual';

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.5, 12), sleeveMat);
  sleeve.rotation.x = Math.PI / 2.3;
  sleeve.position.set(0.1, -0.26, 0.36);
  handVisual.add(sleeve);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.07, 12), cuffMat);
  cuff.rotation.x = Math.PI / 2.3;
  cuff.position.set(0.06, -0.15, 0.17);
  handVisual.add(cuff);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.16), skinMat);
  palm.position.set(0.02, -0.09, 0.05);
  handVisual.add(palm);

  [-0.052, -0.014, 0.024, 0.06].forEach((fx) => {
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.11, 8), skinMat);
    finger.position.set(fx, -0.02, -0.04);
    finger.rotation.x = -0.52;
    handVisual.add(finger);
  });
  playerHandGroup.add(handVisual);

  // Hero Crisp Crumpled Paper Ball Resting Prominently in Bottom-Right Foreground!
  heldBallMesh = createCrumpledPaperMesh(BALL_RADIUS * 1.18, 0);
  heldBallMesh.position.set(0, 0.04, -0.02);
  playerHandGroup.add(heldBallMesh);

  playerHandGroup.position.copy(PLAYER_ORIGIN);
  scene.add(playerHandGroup);
}

// -----------------------------------------------------------------------
// TRAJECTORY PREVIEW DOTS & CONFETTI / IMPACT PARTICLES
// -----------------------------------------------------------------------
const TRAJ_DOT_COUNT = 28;
const trajectoryDots = [];
let aimLandingRing = null;
let aimLandingDot = null;
const _trajSimPos = new THREE.Vector3();
const _trajPrevPos = new THREE.Vector3();
const _trajSimVel = new THREE.Vector3();
const _trajPoints = [];

function buildTrajectoryGuide() {
  const dotGeo = new THREE.SphereGeometry(0.038, 10, 10);
  for (let i = 0; i < TRAJ_DOT_COUNT; i++) {
    const t = i / (TRAJ_DOT_COUNT - 1);
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffd15c : 0xffffff,
      transparent: true,
      opacity: 0.92 - t * 0.25
    });
    const dot = new THREE.Mesh(dotGeo, mat);
    dot.visible = false;
    scene.add(dot);
    trajectoryDots.push(dot);
  }

  // Exact Projected Landing Reticle (turns Gold near rim, Green when locked inside opening, Red if blocked)
  aimLandingRing = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.165, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffd15c,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  aimLandingRing.rotation.x = -Math.PI / 2;
  aimLandingRing.renderOrder = 5;
  aimLandingRing.visible = false;
  scene.add(aimLandingRing);

  aimLandingDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.055, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  aimLandingDot.rotation.x = -Math.PI / 2;
  aimLandingDot.renderOrder = 6;
  aimLandingDot.visible = false;
  scene.add(aimLandingDot);
}

function hideTrajectory() {
  for (let i = 0; i < trajectoryDots.length; i++) {
    trajectoryDots[i].visible = false;
  }
  if (aimLandingRing) aimLandingRing.visible = false;
  if (aimLandingDot) aimLandingDot.visible = false;
  if (binTargetRing) binTargetRing.material.color.setHex(0xffc41a);
  const pw = document.getElementById('power-widget');
  if (pw) pw.classList.remove('locked');
}

function updateTrajectoryPreview(startPos, velocity) {
  // Exact 1:1 physics simulation matching stepBallPhysics (gravity, drag & live wind)
  const simPos = _trajSimPos.copy(startPos);
  const prevPos = _trajPrevPos;
  const simVel = _trajSimVel.copy(velocity);
  const simStep = 1 / 120;
  const dragFactor = Math.max(0, 1 - PHYSICS.airDrag * simStep);
  const binMouthY = BIN_PARAMS.y + BIN_PARAMS.height;
  const maxSteps = 260;

  _trajPoints.length = 0;
  _trajPoints.push({ x: simPos.x, y: simPos.y, z: simPos.z });

  let hitX = simPos.x;
  let hitY = 0.025;
  let hitZ = simPos.z;
  let crossedBinPlane = false;
  let blockedByDesk = false;

  for (let i = 0; i < maxSteps; i++) {
    prevPos.copy(simPos);

    if (simPos.y > BALL_RADIUS + 0.04) {
      simVel.x += gameState.wind.x * PHYSICS.windInfluence * simStep;
      simVel.z += gameState.wind.z * PHYSICS.windInfluence * simStep;
    }
    simVel.y += PHYSICS.gravity * simStep;
    simVel.multiplyScalar(dragFactor);
    simPos.addScaledVector(simVel, simStep);

    // Check desk/shelf clipping along trajectory (expanded by ball radius)
    for (let d = 0; d < deskColliders.length; d++) {
      const box = deskColliders[d];
      if (
        simPos.x > box.minX - BALL_RADIUS && simPos.x < box.maxX + BALL_RADIUS &&
        simPos.y > box.minY - BALL_RADIUS && simPos.y < box.maxY + BALL_RADIUS &&
        simPos.z > box.minZ - BALL_RADIUS && simPos.z < box.maxZ + BALL_RADIUS
      ) {
        hitX = simPos.x;
        hitY = Math.max(0.025, simPos.y);
        hitZ = simPos.z;
        blockedByDesk = true;
        _trajPoints.push({ x: hitX, y: hitY, z: hitZ });
        break;
      }
    }
    if (blockedByDesk) break;

    // Interpolate exact crossing of dustbin opening plane while descending
    if (simVel.y < 0 && prevPos.y >= binMouthY && simPos.y < binMouthY) {
      const frac = (prevPos.y - binMouthY) / Math.max(1e-5, prevPos.y - simPos.y);
      hitX = prevPos.x + (simPos.x - prevPos.x) * frac;
      hitY = binMouthY + 0.015;
      hitZ = prevPos.z + (simPos.z - prevPos.z) * frac;
      crossedBinPlane = true;
      _trajPoints.push({ x: hitX, y: hitY, z: hitZ });
      break;
    }

    if (i % 2 === 0) {
      _trajPoints.push({ x: simPos.x, y: simPos.y, z: simPos.z });
    }

    if (simPos.y <= BALL_RADIUS) {
      hitX = simPos.x;
      hitY = 0.025;
      hitZ = simPos.z;
      _trajPoints.push({ x: hitX, y: hitY, z: hitZ });
      break;
    }
  }

  // Determine target lock accuracy at the dustbin mouth plane
  const errR = Math.hypot(hitX - BIN_PARAMS.x, hitZ - BIN_PARAMS.z);
  const lockR = BIN_PARAMS.rTop - BIN_PARAMS.rimTube - BALL_RADIUS * 0.55;
  const closeR = BIN_PARAMS.rTop * 1.18;

  let status = 'normal';
  let accentHex = 0xffd15c;
  if (blockedByDesk) {
    status = 'blocked';
    accentHex = 0xe65540;
  } else if (crossedBinPlane && errR <= lockR) {
    status = 'lock';
    accentHex = 0x35e076;
  } else if (crossedBinPlane && errR <= closeR) {
    status = 'close';
    accentHex = 0xffb824;
  }

  // Sample points evenly onto the 28 trajectory dots
  const ptCount = _trajPoints.length;
  for (let i = 0; i < TRAJ_DOT_COUNT; i++) {
    const dot = trajectoryDots[i];
    if (ptCount < 2) {
      dot.visible = false;
      continue;
    }
    const t = (i + 1) / (TRAJ_DOT_COUNT + 1);
    const fIdx = t * (ptCount - 1);
    const idx0 = Math.floor(fIdx);
    const idx1 = Math.min(ptCount - 1, idx0 + 1);
    const alpha = fIdx - idx0;
    const p0 = _trajPoints[idx0];
    const p1 = _trajPoints[idx1];

    dot.position.set(
      p0.x + (p1.x - p0.x) * alpha,
      p0.y + (p1.y - p0.y) * alpha,
      p0.z + (p1.z - p0.z) * alpha
    );
    dot.material.color.setHex(
      status === 'lock' ? (i % 2 === 0 ? 0x35e076 : 0xd9ffe6) :
      status === 'blocked' ? 0xe65540 :
      (i % 2 === 0 ? accentHex : 0xffffff)
    );
    dot.scale.setScalar(1.05 - t * 0.42);
    dot.visible = true;
  }

  // Update Projected Landing Reticle & Floor Target Ring feedback
  if (aimLandingRing && aimLandingDot) {
    aimLandingRing.position.set(hitX, hitY, hitZ);
    aimLandingRing.material.color.setHex(accentHex);
    const rScale = status === 'lock' ? 1.12 : status === 'close' ? 1.0 : 0.92;
    aimLandingRing.scale.set(rScale, rScale, 1);
    aimLandingRing.visible = true;

    aimLandingDot.position.set(hitX, hitY + 0.002, hitZ);
    aimLandingDot.material.color.setHex(status === 'lock' ? 0x35e076 : status === 'blocked' ? 0xe65540 : 0xffffff);
    aimLandingDot.visible = true;
  }
  if (binTargetRing) {
    binTargetRing.material.color.setHex(
      status === 'lock' ? 0x35e076 :
      status === 'close' ? 0xffe066 : 0xffc41a
    );
  }
  const pw = document.getElementById('power-widget');
  if (pw) pw.classList.toggle('locked', status === 'lock');
}

// Dynamic Particle Effects (Confetti on basket + Dust puff on bounce)
const particles = [];
const particleGeo = new THREE.PlaneGeometry(0.08, 0.08);
const confettiPalette = [0xffd15c, 0xe65540, 0x4ea5d9, 0x67c587, 0xffffff, 0xf48c36];

function spawnConfetti(origin, count = 34) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: confettiPalette[i % confettiPalette.length],
      side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(particleGeo, mat);
    m.position.copy(origin);
    m.position.y += 0.12;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.4 + Math.random() * 2.8;
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3(Math.cos(angle) * speed, 2.4 + Math.random() * 3.0, Math.sin(angle) * speed),
      rotVel: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12),
      life: 1.4 + Math.random() * 0.6,
      maxLife: 2.0,
      gravity: -6.5
    });
  }
}

function spawnDustPuff(origin, count = 6) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfdf8eb,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(particleGeo, mat);
    m.position.copy(origin);
    m.scale.setScalar(0.65);
    const a = Math.random() * Math.PI * 2;
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3(Math.cos(a) * 0.8, 0.4 + Math.random() * 0.5, Math.sin(a) * 0.8),
      rotVel: new THREE.Vector3(2, 2, 2),
      life: 0.35 + Math.random() * 0.15,
      maxLife: 0.5,
      gravity: -1.5
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.vel.y += p.gravity * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += p.rotVel.x * dt;
    p.mesh.rotation.y += p.rotVel.y * dt;
    p.mesh.rotation.z += p.rotVel.z * dt;
    if (p.mesh.material.transparent) {
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }
  }
}

