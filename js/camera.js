/* Paper Ball Challenge 3D — Camera director (orbit, focus, follow, slow-mo, shake) */
'use strict';

// -----------------------------------------------------------------------
// 6. CAMERA DIRECTOR (Orbit, Aim Focus, Follow, Slow-Mo, Screen Shake)
// -----------------------------------------------------------------------
const camState = {
  mode: 'menu', // 'menu', 'aim', 'follow'
  pos: new THREE.Vector3(0, 2.2, 5.2),
  target: new THREE.Vector3(0, 1.2, -3.0),
  shake: 0,
  slowMoTimer: 0,
  timeScale: 1.0,
  menuAngle: 0
};
const _desiredCamPos = new THREE.Vector3();
const _desiredCamLook = new THREE.Vector3();
const _handTargetPos = new THREE.Vector3();

function updateCameraAspect() {
  if (!camera || !renderer) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  // Portrait & Widescreen FOV calibrated to frame classroom, chalkboard, fans & hero ball cleanly
  camera.fov = w < h ? 58 : 48;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

function addCameraShake(amount) {
  camState.shake = Math.min(0.32, camState.shake + amount);
}

function triggerSlowMotion(duration) {
  camState.slowMoTimer = duration;
  camState.timeScale = 0.28;
  document.getElementById('slowmo-badge').classList.add('active');
}

function updateCamera(rawDt) {
  // Decay Slow-Mo cleanly
  if (camState.slowMoTimer > 0) {
    camState.slowMoTimer -= rawDt;
    if (camState.slowMoTimer <= 0) {
      camState.timeScale = 1.0;
      document.getElementById('slowmo-badge').classList.remove('active');
    }
  } else {
    camState.timeScale += (1.0 - camState.timeScale) * Math.min(1, rawDt * 8);
  }

  const desiredPos = _desiredCamPos;
  const desiredLook = _desiredCamLook;

  if (gameState.screen === 'menu') {
    // Smooth cinematic classroom showcase pan
    camState.menuAngle += rawDt * 0.22;
    desiredPos.set(
      Math.sin(camState.menuAngle) * 3.1,
      2.45 + Math.sin(camState.menuAngle * 1.3) * 0.25,
      3.6 + Math.cos(camState.menuAngle) * 0.8
    );
    desiredLook.set(0, 1.3, -4.2);
  } else if (activeBall && !activeBall.resolved) {
    // Dynamic Follow Cam tracking the flying paper ball
    const bPos = activeBall.pos;
    const progress = Math.max(0, Math.min(1, (PLAYER_ORIGIN.z - bPos.z) / Math.max(3, PLAYER_ORIGIN.z - BIN_PARAMS.z)));
    desiredPos.set(
      THREE.MathUtils.lerp(PLAYER_ORIGIN.x * 0.6, bPos.x * 0.45 + BIN_PARAMS.x * 0.25, progress * 0.8),
      THREE.MathUtils.lerp(1.92, Math.max(1.55, bPos.y * 0.42 + 1.15), progress * 0.7),
      THREE.MathUtils.lerp(5.25, Math.max(BIN_PARAMS.z + 2.8, bPos.z + 2.5), progress * 0.65)
    );
    desiredLook.set(
      THREE.MathUtils.lerp(bPos.x, BIN_PARAMS.x, 0.35),
      THREE.MathUtils.lerp(Math.max(0.45, bPos.y), BIN_PARAMS.y + BIN_PARAMS.height * 0.7, 0.35),
      THREE.MathUtils.lerp(bPos.z, BIN_PARAMS.z, 0.35)
    );
  } else {
    // Crisp Eye-Level Seated Classroom Perspective (Host sits left seat, Joiner sits right seat — both face forward!)
    const seatOffset = (gameState.mode === 'online' && mp.connected) ? (mp.isHost ? -0.34 : 0.34) : 0;
    const pullZoom = dragState.active ? dragState.power * 0.34 : 0;
    const aimShiftX = dragState.active ? dragState.aimX * 0.32 : 0;
    desiredPos.set(
      seatOffset + BIN_PARAMS.x * 0.12 + aimShiftX,
      1.78 - pullZoom * 0.12,
      5.15 - pullZoom
    );
    desiredLook.set(
      BIN_PARAMS.x * 0.55 + aimShiftX * 1.35,
      1.28 + BIN_PARAMS.y * 0.35,
      -3.2
    );
  }

  const lerpSpeed = Math.min(1, rawDt * (activeBall ? 6.5 : 5.2));
  camState.pos.lerp(desiredPos, lerpSpeed);
  camState.target.lerp(desiredLook, lerpSpeed);

  // Apply subtle camera impact shake
  let shakeX = 0;
  let shakeY = 0;
  if (camState.shake > 0.002) {
    shakeX = (Math.random() - 0.5) * camState.shake;
    shakeY = (Math.random() - 0.5) * camState.shake;
    camState.shake = Math.max(0, camState.shake - rawDt * 0.9);
  }

  camera.position.set(camState.pos.x + shakeX, camState.pos.y + shakeY, camState.pos.z);
  camera.lookAt(camState.target);
}

