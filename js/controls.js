/* Paper Ball Challenge 3D — Responsive touch & mouse drag-back throwing controls */
'use strict';

// -----------------------------------------------------------------------
// 8. RESPONSIVE DRAG-BACK & RELEASE THROWING CONTROLS (Touch & Mouse)
// -----------------------------------------------------------------------
const dragState = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  curX: 0,
  curY: 0,
  power: 0,
  aimX: 0,
  launchAngleDeg: 42,
  velocity: new THREE.Vector3(),
  pointerHistory: []
};

function getLaunchOrigin() {
  const seatOffset = (gameState.mode === 'online' && mp.connected) ? (mp.isHost ? -0.34 : 0.34) : 0;
  return new THREE.Vector3(seatOffset + dragState.aimX * 0.24, 1.12, PLAYER_ORIGIN.z);
}

function canStartThrow() {
  return gameState.screen === 'playing' && !activeBall && handAnim.reloadProgress > 0.7;
}

function computeThrowVelocity() {
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  const maxPullPx = Math.max(140, minDim * 0.36);
  const maxSidePx = Math.max(140, minDim * 0.42);

  const dy = dragState.curY - dragState.startY; // Dragging backward (downward) builds power!
  const dx = dragState.curX - dragState.startX; // Horizontal dragging steers throw direction

  const pullNorm = Math.max(0, Math.min(1, dy / maxPullPx));
  const rawSide = Math.max(-1, Math.min(1, dx / maxSidePx));
  // Gentle precision curve gives fine micro-aiming near center while still reaching side lanes
  const sideNorm = Math.sign(rawSide) * (Math.abs(rawSide) * 0.52 + Math.pow(Math.abs(rawSide), 1.85) * 0.48);

  dragState.power = pullNorm;
  dragState.aimX = sideNorm;

  // Ceiling-safe school-toss arc (39° to 44°) calibrated to span all classroom distances (3.5m to 12.8m)
  const angleDeg = 39 + pullNorm * 5;
  dragState.launchAngleDeg = Math.round(angleDeg);
  const angleRad = THREE.MathUtils.degToRad(angleDeg);

  const speed = 4.8 + pullNorm * 9.2;

  // Align straight-drag center with camera sightline so side bins feel intuitive to aim at
  const baseYaw = Math.atan2(BIN_PARAMS.x * 0.55, PLAYER_ORIGIN.z - BIN_PARAMS.z);
  const yawMax = 0.58; // radians (~33 deg left/right around base sightline)
  const yaw = baseYaw + sideNorm * yawMax;

  const horizSpeed = Math.cos(angleRad) * speed;
  const vy = Math.sin(angleRad) * speed;
  const vx = Math.sin(yaw) * horizSpeed;
  const vz = -Math.cos(yaw) * horizSpeed;

  dragState.velocity.set(vx, vy, vz);

  // Update Power Gauge UI
  document.getElementById('hud-power-pct').textContent = `${Math.round(pullNorm * 100)}%`;
  document.getElementById('hud-angle-deg').textContent = `${dragState.launchAngleDeg}°`;
  document.getElementById('hud-power-bar').style.width = `${Math.round(pullNorm * 100)}%`;
  document.getElementById('power-widget').classList.toggle('active', pullNorm > 0.05);

  const launchOrigin = getLaunchOrigin();
  if (pullNorm >= 0.10) {
    updateTrajectoryPreview(launchOrigin, dragState.velocity);
  } else {
    hideTrajectory();
  }
}

function onPointerDown(e) {
  if (e.target !== renderer.domElement) return;
  sound.unlock();
  if (!canStartThrow()) return;

  dragState.active = true;
  dragState.pointerId = e.pointerId;
  dragState.startX = e.clientX;
  dragState.startY = e.clientY;
  dragState.curX = e.clientX;
  dragState.curY = e.clientY;
  dragState.power = 0;
  dragState.pointerHistory = [{ x: e.clientX, y: e.clientY, t: performance.now() }];

  container.classList.add('dragging');
  sound.playCrumple();
  computeThrowVelocity();
}

function onPointerMove(e) {
  if (!dragState.active || e.pointerId !== dragState.pointerId) return;
  dragState.curX = e.clientX;
  dragState.curY = e.clientY;

  const now = performance.now();
  dragState.pointerHistory.push({ x: e.clientX, y: e.clientY, t: now });
  while (dragState.pointerHistory.length > 0 && now - dragState.pointerHistory[0].t > 90) {
    dragState.pointerHistory.shift();
  }

  computeThrowVelocity();
}

function onPointerUp(e) {
  if (!dragState.active || e.pointerId !== dragState.pointerId) return;

  // Stabilize touch lift-off jerk by snapping to steady position ~25-65ms before release
  if (e.pointerType === 'touch' && dragState.pointerHistory.length > 1) {
    const now = performance.now();
    let stable = null;
    for (let i = dragState.pointerHistory.length - 1; i >= 0; i--) {
      const sample = dragState.pointerHistory[i];
      if (now - sample.t >= 22 && now - sample.t <= 75) {
        stable = sample;
        break;
      }
    }
    if (stable) {
      const jumpDist = Math.hypot(dragState.curX - stable.x, dragState.curY - stable.y);
      if (jumpDist > 4) {
        dragState.curX = stable.x;
        dragState.curY = stable.y;
        computeThrowVelocity();
      }
    }
  }

  dragState.active = false;
  container.classList.remove('dragging');
  hideTrajectory();

  const power = dragState.power;
  document.getElementById('power-widget').classList.remove('active');
  document.getElementById('hud-power-pct').textContent = '0%';
  document.getElementById('hud-power-bar').style.width = '0%';

  // Cancel accidental tap if pulled less than 10%
  if (power < 0.10 || gameState.screen !== 'playing') return;

  // Execute Throw!
  gameState.firstThrowDone = true;
  document.getElementById('drag-hint').classList.add('hidden');

  gameState.attempts++;
  if (gameState.mode === 'classic' || gameState.mode === 'online') {
    gameState.throwsLeft = Math.max(0, gameState.throwsLeft - 1);
  }

  handAnim.isFlicking = true;
  handAnim.flickTime = 0;
  if (heldBallMesh) heldBallMesh.visible = false;

  const launchOrigin = getLaunchOrigin();
  sound.playThrow(power);
  launchPaperBall(launchOrigin, dragState.velocity);
  if (gameState.mode === 'online') {
    mp.sendThrow(launchOrigin, dragState.velocity, gameState.throwsLeft);
  }
  updateHUD();
}

