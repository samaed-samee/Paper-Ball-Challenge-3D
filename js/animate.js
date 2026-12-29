/* Paper Ball Challenge 3D — Animations (hand, classroom props, particles, main loop) */
'use strict';

// -----------------------------------------------------------------------
// 9. ANIMATIONS (Hand, Classroom Props, Dustbin Wobble, Main Loop)
// -----------------------------------------------------------------------
function updateEnvironmentAnimations(dt, elapsed) {
  // Rotate Ceiling Fans (faster when wind is stronger!)
  const windSpeed = Math.hypot(gameState.wind.x, gameState.wind.z);
  const fanSpin = 2.6 + windSpeed * 1.4;
  for (let i = 0; i < ceilingFans.length; i++) {
    ceilingFans[i].rotation.y += fanSpin * dt;
  }

  // Flutter Pennant Flags in wind direction
  for (let i = 0; i < pennantFlags.length; i++) {
    const f = pennantFlags[i];
    const wave = Math.sin(elapsed * (3.5 + windSpeed * 1.2) + f.phase);
    f.mesh.rotation.z = (gameState.wind.x * 0.12) + wave * (0.06 + windSpeed * 0.04);
    f.mesh.rotation.x = Math.cos(elapsed * 2.8 + f.phase) * 0.08;
  }

  // Sway Window Curtains Gently with Classroom Wind
  for (let i = 0; i < windowCurtains.length; i++) {
    const c = windowCurtains[i];
    const breeze = 0.04 + windSpeed * 0.045;
    c.pivot.rotation.z = Math.abs(Math.sin(elapsed * (1.8 + windSpeed * 0.65) + c.phase)) * breeze + Math.max(0, gameState.wind.x * 0.035);
    c.pivot.rotation.x = Math.cos(elapsed * 1.4 + c.phase) * 0.035;
  }

  // Lively Outdoor Trees Swaying, Clouds Drifting, Flag Waving & Birds Flying
  for (let i = 0; i < outdoorTrees.length; i++) {
    const tr = outdoorTrees[i];
    const sway = 0.03 + windSpeed * 0.022;
    tr.canopy.rotation.z = Math.sin(elapsed * (1.3 + windSpeed * 0.35) + tr.phase) * sway;
    tr.canopy.rotation.x = Math.cos(elapsed * 1.1 + tr.phase) * sway * 0.7;
  }
  if (outdoorFlagMesh) {
    outdoorFlagMesh.rotation.y = Math.PI / 2 + Math.sin(elapsed * (4.5 + windSpeed * 1.6)) * (0.15 + windSpeed * 0.08);
  }
  for (let i = 0; i < outdoorClouds.length; i++) {
    const cl = outdoorClouds[i];
    cl.mesh.position.z += (cl.speed + windSpeed * 0.14) * dt;
    if (cl.mesh.position.z > 13.5) cl.mesh.position.z = -14.0;
  }
  if (outdoorBirdsGroup && outdoorBirdsGroup.visible) {
    for (let i = 0; i < outdoorBirds.length; i++) {
      const b = outdoorBirds[i];
      b.group.position.z += b.speed * dt;
      if (b.group.position.z > 10.5) b.group.position.z = -13.5;
      b.group.position.y = b.baseY + Math.sin(elapsed * 2.2 + b.phase) * 0.24;
      const flap = Math.sin(elapsed * 11.5 + b.phase) * 0.65;
      b.leftW.rotation.z = flap;
      b.rightW.rotation.z = -flap;
    }
  }

  // Animated 3D Rain Streaks Falling Outside Windows (Rainy Mode)
  if (rainSystem && rainSystem.visible && rainPositions) {
    const rCount = rainPositions.length / 6;
    const fallSpeed = 12.5;
    const driftZ = 1.6 + gameState.wind.z * 0.4;
    for (let i = 0; i < rCount; i++) {
      let y1 = rainPositions[i * 6 + 1] - fallSpeed * dt;
      let z1 = rainPositions[i * 6 + 2] + driftZ * dt;
      if (y1 < 0.0) {
        y1 = 5.4 + Math.random() * 0.6;
        z1 = -9.5 + Math.random() * 14.5;
      }
      rainPositions[i * 6 + 1] = y1;
      rainPositions[i * 6 + 2] = z1;
      rainPositions[i * 6 + 4] = y1 - 0.38;
      rainPositions[i * 6 + 5] = z1 + 0.09;
    }
    rainSystem.geometry.attributes.position.needsUpdate = true;
  }

  // Traveling 3D Wind Stream Ribbons Moving Across Classroom in Real Wind Direction!
  if (windStreams.length > 0) {
    const activeWind = windSpeed > 0.18;
    const dirX = activeWind ? gameState.wind.x / windSpeed : 1;
    const dirZ = activeWind ? gameState.wind.z / windSpeed : 0;
    const yaw = Math.atan2(-dirZ, dirX);
    const travelSpeed = 1.6 + windSpeed * 1.65;
    const targetAlpha = activeWind ? Math.min(0.62, 0.18 + (windSpeed / 4.2) * 0.44) : 0;

    for (let i = 0; i < windStreams.length; i++) {
      const ws = windStreams[i];
      if (activeWind) {
        ws.life += dt * (0.28 + windSpeed * 0.14) * ws.speedMul;
        ws.mesh.position.x += dirX * travelSpeed * ws.speedMul * dt;
        ws.mesh.position.z += dirZ * travelSpeed * ws.speedMul * dt;
        ws.mesh.position.y = ws.baseY + Math.sin(elapsed * 3.2 + ws.phase) * 0.14;
        ws.mesh.rotation.y = yaw;
        ws.mesh.scale.set(0.8 + windSpeed * 0.25, 1, 1);

        // Smooth fade-in and fade-out along travel cycle
        const env = Math.sin(Math.min(1, ws.life) * Math.PI);
        ws.mesh.material.opacity = env * targetAlpha;

        if (ws.life >= 1 || Math.abs(ws.mesh.position.x) > 5.4 || ws.mesh.position.z < -9.2 || ws.mesh.position.z > 4.6) {
          ws.life = 0;
          ws.baseY = 0.65 + Math.random() * 2.55;
          // Spawn upwind so streams clearly travel across the player's field of view!
          ws.mesh.position.set(
            -dirX * (2.6 + Math.random() * 2.4) + (Math.random() - 0.5) * 4.5,
            ws.baseY,
            -2.2 - dirZ * 3.0 + (Math.random() - 0.5) * 7.5
          );
        }
      } else {
        ws.mesh.material.opacity += (0 - ws.mesh.material.opacity) * Math.min(1, dt * 5);
      }
    }
  }

  // Real-Time Wall Clock Hands
  if (clockHourHand && clockMinHand) {
    const now = new Date();
    const mins = now.getMinutes() + now.getSeconds() / 60;
    const hrs = (now.getHours() % 12) + mins / 60;
    clockMinHand.rotation.z = -(mins / 60) * Math.PI * 2;
    clockHourHand.rotation.z = -(hrs / 12) * Math.PI * 2;
  }

  // Drifting Floating Dust Motes reacting to Wind
  if (dustParticles && dustPositions) {
    const count = dustPositions.length / 3;
    for (let i = 0; i < count; i++) {
      dustPositions[i * 3] += (gameState.wind.x * 0.25 + Math.sin(elapsed + i) * 0.04) * dt;
      dustPositions[i * 3 + 1] += Math.cos(elapsed * 0.7 + i) * 0.03 * dt;
      dustPositions[i * 3 + 2] += (gameState.wind.z * 0.25) * dt;

      // Wrap dust motes neatly inside classroom
      if (dustPositions[i * 3] > 5.4) dustPositions[i * 3] = -5.4;
      if (dustPositions[i * 3] < -5.4) dustPositions[i * 3] = 5.4;
      if (dustPositions[i * 3 + 2] > 4.5) dustPositions[i * 3 + 2] = -8.8;
      if (dustPositions[i * 3 + 2] < -8.8) dustPositions[i * 3 + 2] = 4.5;
    }
    dustParticles.geometry.attributes.position.needsUpdate = true;
  }

  // Dustbin Wobble Animation on Rim/Wall Impact + Target Ring Pulse
  if (BIN_PARAMS.wobbleIntensity > 0.005) {
    BIN_PARAMS.wobbleTime += dt * 22;
    const damp = Math.exp(-BIN_PARAMS.wobbleTime * 0.22);
    dustbinGroup.rotation.z = Math.sin(BIN_PARAMS.wobbleTime) * 0.12 * BIN_PARAMS.wobbleIntensity * damp;
    dustbinGroup.rotation.x = Math.cos(BIN_PARAMS.wobbleTime * 0.8) * 0.08 * BIN_PARAMS.wobbleIntensity * damp;
    if (damp < 0.02) {
      BIN_PARAMS.wobbleIntensity = 0;
      dustbinGroup.rotation.set(0, 0, 0);
    }
  }
  if (binTargetRing) {
    const pulse = 1 + Math.sin(elapsed * 3.5) * 0.035;
    binTargetRing.scale.set(pulse, pulse, 1);
  }

  // Player Hand & Hero Paper Ball Animation (Idle desk rest, Pull-back Charge, Throw Flick, Reload)
  if (playerHandGroup) {
    playerHandGroup.visible = gameState.screen !== 'menu';

    if (handAnim.reloadProgress < 1) {
      handAnim.reloadProgress = Math.min(1, handAnim.reloadProgress + dt * 3.2);
    }

    const isPortrait = window.innerWidth < window.innerHeight;
    const seatShift = (gameState.mode === 'online' && mp.connected) ? (mp.isHost ? -0.34 : 0.34) : 0;
    const restX = (isPortrait ? 0.36 : 0.48) + seatShift;
    let targetY = 1.05 - (1 - handAnim.reloadProgress) * 0.38;
    let targetZ = 4.02;
    let targetX = restX;
    let rotX = 0;

    const handVisual = playerHandGroup.getObjectByName('handVisual');
    if (handVisual) {
      const showHand = dragState.active || handAnim.isFlicking;
      const targetHandY = showHand ? 0.02 : -0.44;
      handVisual.position.y += (targetHandY - handVisual.position.y) * Math.min(1, dt * 14);
    }

    if (dragState.active) {
      const p = dragState.power;
      const tremble = p > 0.72 ? (Math.random() - 0.5) * 0.012 * p : 0;
      // Smoothly scoop the hero ball from the right desk corner toward center as player charges
      targetX = THREE.MathUtils.lerp(restX, dragState.aimX * 0.26, Math.min(1, 0.35 + p * 0.9)) + tremble;
      targetZ += p * 0.32;
      targetY += 0.08 - p * 0.14;
      rotX = p * 0.48;
      if (heldBallMesh) {
        const baseS = BALL_RADIUS * 1.18;
        heldBallMesh.scale.set(baseS * (1 + p * 0.03), baseS * (1 - p * 0.06), baseS * (1 + p * 0.03));
      }
    } else if (handAnim.isFlicking) {
      handAnim.flickTime += dt * 7.5;
      const f = Math.min(1, handAnim.flickTime);
      targetX = dragState.aimX * 0.26;
      targetZ -= Math.sin(f * Math.PI) * 0.34;
      targetY += 0.08 + Math.sin(f * Math.PI) * 0.22;
      rotX = -Math.sin(f * Math.PI) * 0.8;
      if (f >= 1) handAnim.isFlicking = false;
    } else if (heldBallMesh) {
      heldBallMesh.scale.setScalar(BALL_RADIUS * 1.18);
      heldBallMesh.rotation.y += dt * 0.06;
    }

    _handTargetPos.set(targetX, targetY, targetZ);
    playerHandGroup.position.lerp(_handTargetPos, Math.min(1, dt * 16));
    playerHandGroup.rotation.x += (rotX - playerHandGroup.rotation.x) * Math.min(1, dt * 16);
    playerHandGroup.rotation.y = -(dragState.active ? dragState.aimX * 0.38 : 0);
  }
}

let elapsedTime = 0;

function animate() {
  requestAnimationFrame(animate);

  const rawDt = Math.min(0.05, clock.getDelta());
  if (gameState.screen === 'paused') {
    renderer.render(scene, camera);
    return;
  }

  const simDt = rawDt * camState.timeScale;
  elapsedTime += simDt;

  // Time Attack Countdown
  if (gameState.screen === 'playing' && gameState.mode === 'timeattack') {
    gameState.timeLeft = Math.max(0, gameState.timeLeft - rawDt);
    document.getElementById('hud-counter-val').textContent = `${Math.ceil(gameState.timeLeft)}s`;
    document.getElementById('hud-counter-val').style.color = gameState.timeLeft <= 10 ? 'var(--apple-red)' : 'var(--ink)';
    if (gameState.timeLeft <= 0 && !activeBall) {
      endGame();
    }
  }

  // Step active paper ball physics
  if (activeBall && !activeBall.resolved) {
    stepBallPhysics(activeBall, simDt);

    const speed = activeBall.vel.length();
    if (speed < 0.28 && (activeBall.pos.y < BALL_RADIUS + 0.12 || activeBall.scored)) {
      activeBall.restTimer += rawDt;
    } else {
      activeBall.restTimer = 0;
    }

    // Resolve shot promptly once settled or scored & dropped inside bin
    const finishFast = activeBall.scored && activeBall.restTimer > 0.45;
    const finishNormal = !activeBall.scored && (activeBall.restTimer > 0.65 || activeBall.age > 4.2);
    const finishTimeAttack = gameState.mode === 'timeattack' && activeBall.scored && activeBall.age > 0.85;

    if (finishFast || finishNormal || finishTimeAttack) {
      onShotFinished(activeBall);
    }
  }

  if (mp && mp.rivalBall) {
    mp.stepRivalBall(simDt);
  }
  updateEnvironmentAnimations(simDt, elapsedTime);
  updateParticles(simDt);
  updateCamera(rawDt);

  renderer.render(scene, camera);
}

