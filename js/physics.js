/* Paper Ball Challenge 3D — Sub-stepped 3D physics & dustbin collisions */
'use strict';

// -----------------------------------------------------------------------
// 5. SUB-STEPPED 3D PHYSICS & ACCURATE DUSTBIN COLLISIONS
// -----------------------------------------------------------------------
const PHYSICS = {
  gravity: -11.4,
  airDrag: 0.24,
  floorRestitution: 0.42,
  deskRestitution: 0.48,
  wallRestitution: 0.45,
  rimRestitution: 0.40,
  windInfluence: 0.92
};

let activeBall = null;
const settledBalls = [];
const MAX_SETTLED_BALLS = 7;

function launchPaperBall(startPos, velocity) {
  const mesh = createCrumpledPaperMesh(BALL_RADIUS, Math.floor(Math.random() * 100));
  mesh.position.copy(startPos);
  scene.add(mesh);

  // Natural backspin + slight horizontal spin
  const angVel = new THREE.Vector3(
    -6 - Math.random() * 5,
    (Math.random() - 0.5) * 6,
    -velocity.x * 1.1
  );

  activeBall = {
    mesh,
    pos: startPos.clone(),
    prevPos: startPos.clone(),
    vel: velocity.clone(),
    angVel,
    radius: BALL_RADIUS,
    age: 0,
    bounces: 0,
    touchedRimOrBin: false,
    touchedDeskOrFloor: false,
    scored: false,
    resolved: false,
    restTimer: 0,
    slowMoTriggered: false,
    throwDistance: Math.hypot(BIN_PARAMS.x - startPos.x, BIN_PARAMS.z - startPos.z)
  };
}

function stepBallPhysics(ball, dt) {
  const subSteps = 4;
  const subDt = dt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    ball.prevPos.copy(ball.pos);

    // Wind applies while airborne (diminished slightly once inside bin)
    const inBinHeight = ball.pos.y < BIN_PARAMS.y + BIN_PARAMS.height;
    const dxBin = ball.pos.x - BIN_PARAMS.x;
    const dzBin = ball.pos.z - BIN_PARAMS.z;
    const radialBin = Math.hypot(dxBin, dzBin);
    const insideBinCylinder = inBinHeight && radialBin < BIN_PARAMS.rTop;

    if (!insideBinCylinder && ball.pos.y > ball.radius + 0.04) {
      ball.vel.x += gameState.wind.x * PHYSICS.windInfluence * subDt;
      ball.vel.z += gameState.wind.z * PHYSICS.windInfluence * subDt;
    }

    // Gravity & air drag
    ball.vel.y += PHYSICS.gravity * subDt;
    const dragFactor = Math.max(0, 1 - PHYSICS.airDrag * subDt);
    ball.vel.multiplyScalar(dragFactor);

    // Integrate position
    ball.pos.addScaledVector(ball.vel, subDt);

    // Integrate rotation
    ball.mesh.rotation.x += ball.angVel.x * subDt;
    ball.mesh.rotation.y += ball.angVel.y * subDt;
    ball.mesh.rotation.z += ball.angVel.z * subDt;
    ball.angVel.multiplyScalar(Math.max(0, 1 - 0.65 * subDt));

    // --- 1. FLOOR COLLISION ---
    if (ball.pos.y < ball.radius) {
      ball.pos.y = ball.radius;
      if (ball.vel.y < -0.45) {
        const impact = Math.abs(ball.vel.y);
        ball.vel.y = -ball.vel.y * PHYSICS.floorRestitution;
        ball.vel.x *= 0.82;
        ball.vel.z *= 0.82;
        ball.angVel.set(ball.vel.z * 4.5, ball.angVel.y * 0.7, -ball.vel.x * 4.5);
        ball.bounces++;
        ball.touchedDeskOrFloor = true;
        if (impact > 0.9) {
          sound.playBounce(impact / 7.5, 'floor');
          spawnDustPuff(new THREE.Vector3(ball.pos.x, 0.04, ball.pos.z), 5);
        }
      } else {
        ball.vel.y = 0;
        ball.vel.x *= Math.max(0, 1 - 3.8 * subDt);
        ball.vel.z *= Math.max(0, 1 - 3.8 * subDt);
        ball.angVel.set(ball.vel.z * 5.0, 0, -ball.vel.x * 5.0);
      }
    }

    // --- 2. ROOM WALL COLLISIONS ---
    const limitX = 5.75 - ball.radius;
    const limitZMin = -9.75 + ball.radius;
    const limitZMax = 5.65 - ball.radius;
    if (ball.pos.x < -limitX) {
      ball.pos.x = -limitX;
      ball.vel.x = Math.abs(ball.vel.x) * PHYSICS.wallRestitution;
      sound.playBounce(Math.abs(ball.vel.x) / 8, 'floor');
    } else if (ball.pos.x > limitX) {
      ball.pos.x = limitX;
      ball.vel.x = -Math.abs(ball.vel.x) * PHYSICS.wallRestitution;
      sound.playBounce(Math.abs(ball.vel.x) / 8, 'floor');
    }
    if (ball.pos.z < limitZMin) {
      ball.pos.z = limitZMin;
      ball.vel.z = Math.abs(ball.vel.z) * PHYSICS.wallRestitution;
      sound.playBounce(Math.abs(ball.vel.z) / 8, 'desk');
    } else if (ball.pos.z > limitZMax) {
      ball.pos.z = limitZMax;
      ball.vel.z = -Math.abs(ball.vel.z) * PHYSICS.wallRestitution;
    }

    // --- 3. DESK & BENCH AABB COLLISIONS ---
    for (let i = 0; i < deskColliders.length; i++) {
      const box = deskColliders[i];
      const cx = Math.max(box.minX, Math.min(ball.pos.x, box.maxX));
      const cy = Math.max(box.minY, Math.min(ball.pos.y, box.maxY));
      const cz = Math.max(box.minZ, Math.min(ball.pos.z, box.maxZ));

      const ddx = ball.pos.x - cx;
      const ddy = ball.pos.y - cy;
      const ddz = ball.pos.z - cz;
      const distSq = ddx * ddx + ddy * ddy + ddz * ddz;

      if (distSq < ball.radius * ball.radius && distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const nx = ddx / dist;
        const ny = ddy / dist;
        const nz = ddz / dist;
        const pen = ball.radius - dist;
        ball.pos.x += nx * pen;
        ball.pos.y += ny * pen;
        ball.pos.z += nz * pen;

        const vn = ball.vel.x * nx + ball.vel.y * ny + ball.vel.z * nz;
        if (vn < 0) {
          const rest = PHYSICS.deskRestitution;
          ball.vel.x -= (1 + rest) * vn * nx;
          ball.vel.y -= (1 + rest) * vn * ny;
          ball.vel.z -= (1 + rest) * vn * nz;
          ball.vel.multiplyScalar(0.92);
          ball.bounces++;
          ball.touchedDeskOrFloor = true;
          if (Math.abs(vn) > 0.9) {
            sound.playBounce(Math.abs(vn) / 6.5, 'desk');
            spawnDustPuff(new THREE.Vector3(cx, cy, cz), 4);
            if (Math.abs(vn) > 4.2) addCameraShake(0.08);
          }
        }
      }
    }

    // --- 4. ACCURATE DUSTBIN RIM TORUS & TAPERED WALL COLLISIONS ---
    resolveDustbinCollision(ball);

    // --- 5. DRAMATIC SLOW-MOTION CHECK ---
    if (!ball.slowMoTriggered && !ball.scored && !ball.touchedDeskOrFloor && ball.throwDistance >= 6.0) {
      const distToMouth = Math.hypot(
        ball.pos.x - BIN_PARAMS.x,
        ball.pos.y - (BIN_PARAMS.y + BIN_PARAMS.height + 0.35),
        ball.pos.z - BIN_PARAMS.z
      );
      if (distToMouth < 1.05 && ball.vel.y < 0.2) {
        // Predict if it's heading right toward the opening!
        const tDrop = Math.max(0.02, (ball.pos.y - (BIN_PARAMS.y + BIN_PARAMS.height)) / Math.max(1.5, -ball.vel.y));
        const predX = ball.pos.x + ball.vel.x * tDrop;
        const predZ = ball.pos.z + ball.vel.z * tDrop;
        const predRad = Math.hypot(predX - BIN_PARAMS.x, predZ - BIN_PARAMS.z);
        if (predRad < BIN_PARAMS.rTop * 1.15) {
          ball.slowMoTriggered = true;
          triggerSlowMotion(0.75);
        }
      }
    }
  }

  ball.mesh.position.copy(ball.pos);
  ball.age += dt;
}

function resolveDustbinCollision(ball) {
  const bx = BIN_PARAMS.x;
  const by = BIN_PARAMS.y;
  const bz = BIN_PARAMS.z;
  const h = BIN_PARAMS.height;
  const rimY = by + h;
  const rTop = BIN_PARAMS.rTop;
  const rBot = BIN_PARAMS.rBottom;

  const rx = ball.pos.x - bx;
  const rz = ball.pos.z - bz;
  const radial = Math.hypot(rx, rz);

  // A. TOP RIM TORUS COLLISION (Creates authentic rim bounces & lip-ins!)
  const dirX = radial > 1e-5 ? rx / radial : 1;
  const dirZ = radial > 1e-5 ? rz / radial : 0;

  // Closest point on the rim circle at height rimY
  const rimPtX = bx + dirX * rTop;
  const rimPtY = rimY;
  const rimPtZ = bz + dirZ * rTop;

  const dRimX = ball.pos.x - rimPtX;
  const dRimY = ball.pos.y - rimPtY;
  const dRimZ = ball.pos.z - rimPtZ;
  const dRimSq = dRimX * dRimX + dRimY * dRimY + dRimZ * dRimZ;
  const minRimDist = ball.radius + BIN_PARAMS.rimTube;

  if (dRimSq < minRimDist * minRimDist && dRimSq > 1e-8) {
    const dRim = Math.sqrt(dRimSq);
    const nx = dRimX / dRim;
    const ny = dRimY / dRim;
    const nz = dRimZ / dRim;
    const pen = minRimDist - dRim;

    ball.pos.x += nx * pen;
    ball.pos.y += ny * pen;
    ball.pos.z += nz * pen;

    const vn = ball.vel.x * nx + ball.vel.y * ny + ball.vel.z * nz;
    if (vn < 0) {
      ball.vel.x -= (1 + PHYSICS.rimRestitution) * vn * nx;
      ball.vel.y -= (1 + PHYSICS.rimRestitution) * vn * ny;
      ball.vel.z -= (1 + PHYSICS.rimRestitution) * vn * nz;
      ball.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14);
      ball.touchedRimOrBin = true;

      const impact = Math.abs(vn);
      if (impact > 0.65) {
        sound.playBinHit(impact / 6.0);
        triggerBinWobble(Math.min(1, impact / 5.0));
        if (impact > 3.2) addCameraShake(0.11);
      }
    }
  }

  // B. SIDE WALL COLLISION (Both Outer Wall & Inner Wall)
  const relY = ball.pos.y - by;
  if (relY > 0.02 && relY < h - 0.01) {
    const t = Math.max(0, Math.min(1, relY / h));
    const wallR = rBot + (rTop - rBot) * t;
    const wallThick = 0.018;

    // Determine if ball was inside or outside
    const prevRadial = Math.hypot(ball.prevPos.x - bx, ball.prevPos.z - bz);
    const isInside = prevRadial < wallR;

    if (isInside) {
      // Keep ball cleanly inside the tapered cylinder (soft paper absorbs energy instead of bouncing out)
      const maxInsideR = wallR - ball.radius - wallThick;
      if (radial > maxInsideR && radial > 1e-5) {
        const nx = -rx / radial;
        const nz = -rz / radial;
        ball.pos.x = bx + (rx / radial) * maxInsideR;
        ball.pos.z = bz + (rz / radial) * maxInsideR;
        const vn = ball.vel.x * nx + ball.vel.z * nz;
        if (vn < 0) {
          ball.vel.x -= 1.20 * vn * nx;
          ball.vel.z -= 1.20 * vn * nz;
          ball.vel.x *= 0.64;
          ball.vel.z *= 0.64;
          if (Math.abs(vn) > 0.7) {
            sound.playBinHit(Math.abs(vn) / 8.0);
            triggerBinWobble(0.35);
          }
        }
      }
    } else {
      // Outer wall bounce
      const minOutR = wallR + ball.radius + wallThick;
      if (radial < minOutR && radial > 1e-5) {
        const nx = rx / radial;
        const nz = rz / radial;
        ball.pos.x = bx + nx * minOutR;
        ball.pos.z = bz + nz * minOutR;
        const vn = ball.vel.x * nx + ball.vel.z * nz;
        if (vn < 0) {
          ball.vel.x -= 1.52 * vn * nx;
          ball.vel.z -= 1.52 * vn * nz;
          ball.touchedRimOrBin = true;
          if (Math.abs(vn) > 0.7) {
            sound.playBinHit(Math.abs(vn) / 6.0);
            triggerBinWobble(Math.min(1, Math.abs(vn) / 4.5));
            if (Math.abs(vn) > 3.2) addCameraShake(0.09);
          }
        }
      }
    }
  }

  // C. INNER BOTTOM OF BIN COLLISION
  if (radial < rBot + 0.04 && ball.pos.y < by + ball.radius + 0.03 && ball.prevPos.y >= by + 0.02) {
    ball.pos.y = by + ball.radius + 0.03;
    if (ball.vel.y < -0.4) {
      ball.vel.y = -ball.vel.y * 0.25;
      ball.vel.x *= 0.6;
      ball.vel.z *= 0.6;
    } else {
      ball.vel.y = 0;
      ball.vel.x *= 0.85;
      ball.vel.z *= 0.85;
    }
  }

  // D. BASKET SCORE DETECTION!
  // Trigger when ball drops safely inside the opening below the rim plane
  if (!ball.scored) {
    const curRelY = ball.pos.y - by;
    const prevRelY = ball.prevPos.y - by;
    const crossedMouthDownward = (prevRelY >= h - 0.12 && curRelY < h - 0.12) || (curRelY < h - 0.12 && curRelY > 0.04);
    const safeInsideR = (rBot + (rTop - rBot) * Math.max(0, Math.min(1, curRelY / h))) - 0.01;

    if (crossedMouthDownward && radial < safeInsideR && ball.vel.y <= 0.5) {
      ball.scored = true;
      onBasketScored(ball);
    }
  }
}

function triggerBinWobble(intensity) {
  BIN_PARAMS.wobbleIntensity = Math.min(1, Math.max(BIN_PARAMS.wobbleIntensity, intensity));
  BIN_PARAMS.wobbleTime = 0;
}

