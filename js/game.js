/* Paper Ball Challenge 3D — Game state, modes, dustbin spots, wind & scoring */
'use strict';

// -----------------------------------------------------------------------
// 7. GAME STATE, MODES, DUSTBIN POSITIONS, WIND & SCORING
// -----------------------------------------------------------------------
const STORAGE_PREFIX = 'paperball3d_v1_';

function loadBestScore(mode) {
  try {
    return parseInt(localStorage.getItem(STORAGE_PREFIX + mode) || '0', 10) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBestScore(mode, val) {
  try {
    const cur = loadBestScore(mode);
    if (val > cur) {
      localStorage.setItem(STORAGE_PREFIX + mode, String(val));
      return true;
    }
  } catch (e) { /* ignore storage restrictions */ }
  return false;
}

// Carefully curated classroom dustbin spots (floor aisle, corners, elevated desk tops!)
const BIN_SPOTS = {
  easy: [
    { x: 0.0,  y: 0, z: -0.88, label: 'Front Aisle' },
    { x: -0.5, y: 0, z: -1.4, label: 'Mid Aisle' },
    { x: 0.55, y: 0, z: -1.6, label: 'Mid Right' },
    { x: 0.0,  y: 0, z: -2.5, label: 'Center Room' }
  ],
  medium: [
    { x: -0.8, y: 0, z: -3.2, label: 'Near Front' },
    { x: 0.85, y: 0, z: -3.4, label: 'Right Lane' },
    { x: 0.0,  y: 0, z: -4.8, label: 'Chalkboard Aisle' },
    { x: -2.4, y: 0, z: -2.6, label: 'Window Lane' },
    { x: 2.4,  y: 0, z: -2.6, label: 'Door Lane' }
  ],
  hard: [
    { x: 0.0,   y: 0,    z: -6.4, label: 'Chalkboard Far' },
    { x: 2.3,   y: 0,    z: -6.1, label: 'Front Corner' },
    { x: -1.1,  y: 0,    z: -6.8, label: 'Teacher Lane' },
    { x: -1.75, y: 0.80, z: -4.2, label: 'On Student Desk!' },
    { x: 1.75,  y: 0.80, z: -4.2, label: 'On Right Desk!' },
    { x: -2.8,  y: 0.89, z: -7.8, label: 'Teacher Desk Top!' }
  ]
};

const gameState = {
  screen: 'menu', // 'menu', 'playing', 'paused', 'results'
  mode: 'classic',
  weather: 'morning',
  score: 0,
  throwsLeft: 10,
  lives: 3,
  timeLeft: 60,
  level: 1,
  baskets: 0,
  attempts: 0,
  streak: 0,
  bestStreak: 0,
  longestShot: 0,
  wind: new THREE.Vector3(0, 0, 0),
  practiceWindEnabled: true,
  firstThrowDone: false,
  nextRoundTimer: 0,
  pendingMoveBin: false
};

function setDustbinPosition(spot) {
  BIN_PARAMS.x = spot.x;
  BIN_PARAMS.y = spot.y;
  BIN_PARAMS.z = spot.z;
  dustbinGroup.position.set(spot.x, spot.y, spot.z);
  updateHUD();
}

function pickNextSpot() {
  let pool = BIN_SPOTS.easy;
  if (gameState.mode === 'classic') {
    const shotIdx = 10 - gameState.throwsLeft;
    if (shotIdx < 3) pool = BIN_SPOTS.easy;
    else if (shotIdx < 7) pool = BIN_SPOTS.medium;
    else pool = BIN_SPOTS.hard;
  } else if (gameState.mode === 'challenge') {
    if (gameState.level <= 2) pool = BIN_SPOTS.easy;
    else if (gameState.level <= 5) pool = BIN_SPOTS.medium;
    else pool = BIN_SPOTS.hard;
  } else if (gameState.mode === 'timeattack') {
    pool = [...BIN_SPOTS.easy, ...BIN_SPOTS.medium];
  } else {
    pool = [...BIN_SPOTS.easy, ...BIN_SPOTS.medium, ...BIN_SPOTS.hard];
  }

  // Avoid repeating exact same coordinates
  let chosen = pool[Math.floor(Math.random() * pool.length)];
  for (let tries = 0; tries < 6; tries++) {
    if (Math.hypot(chosen.x - BIN_PARAMS.x, chosen.z - BIN_PARAMS.z) > 0.6) break;
    chosen = pool[Math.floor(Math.random() * pool.length)];
  }
  setDustbinPosition(chosen);
}

function rollWind() {
  if (gameState.mode === 'practice' && !gameState.practiceWindEnabled) {
    gameState.wind.set(0, 0, 0);
    updateWindUI();
    return;
  }

  let maxStrength = 1.6;
  if (gameState.mode === 'classic') {
    const progress = (10 - gameState.throwsLeft) / 10;
    maxStrength = progress < 0.2 ? 0.5 : 1.0 + progress * 2.2;
  } else if (gameState.mode === 'challenge') {
    maxStrength = Math.min(4.6, 1.0 + gameState.level * 0.55);
  } else if (gameState.mode === 'timeattack') {
    maxStrength = 2.1;
  } else {
    maxStrength = 2.8;
  }

  // Mostly crosswind (X) with slight head/tail breeze (Z)
  const strength = Math.random() < 0.14 ? 0 : (0.35 + Math.random() * 0.65) * maxStrength;
  const angle = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7;
  gameState.wind.set(Math.cos(angle) * strength, 0, Math.sin(angle) * strength * 0.45);
  updateWindUI();
}

function updateWindUI() {
  const mag = Math.hypot(gameState.wind.x, gameState.wind.z);
  const windText = document.getElementById('hud-wind-text');
  const windBar = document.getElementById('hud-wind-bar');
  const arrow = document.getElementById('wind-arrow-svg');

  if (mag < 0.18) {
    windText.textContent = 'Calm';
    windBar.style.width = '0%';
    arrow.style.opacity = '0.35';
    return;
  }
  arrow.style.opacity = '1';
  // Convert world wind (X right, -Z forward) into compass rotation (0deg = up/forward)
  const deg = Math.atan2(gameState.wind.x, -gameState.wind.z) * (180 / Math.PI);
  arrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
  windText.textContent = `${mag.toFixed(1)} m/s`;

  const pct = Math.min(100, (mag / 4.5) * 100);
  windBar.style.width = `${pct}%`;
  windBar.style.backgroundColor = mag > 3.0 ? '#e65540' : mag > 1.6 ? '#f48c36' : '#4ea5d9';
}

function showCallout(mainText, subText = '', variant = '') {
  const layer = document.getElementById('callout-layer');
  const el = document.createElement('div');
  el.className = `floating-callout ${variant}`;
  el.innerHTML = `${mainText}${subText ? `<span class="sub-callout">${subText}</span>` : ''}`;
  layer.appendChild(el);
  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 1400);
}

function onBasketScored(ball) {
  gameState.baskets++;
  gameState.streak++;
  if (gameState.streak > gameState.bestStreak) gameState.bestStreak = gameState.streak;

  const dist = ball.throwDistance;
  if (dist > gameState.longestShot) gameState.longestShot = dist;

  const isSwish = !ball.touchedRimOrBin && !ball.touchedDeskOrFloor;
  const isTrick = ball.touchedDeskOrFloor;
  const isLongShot = dist >= 6.4;

  const multiplier = Math.min(5, gameState.streak);
  let pts = 100 + Math.round(dist * 15);
  if (isSwish) pts += 50;
  if (isTrick) pts += 75;
  if (isLongShot) pts += 60;
  pts *= multiplier;

  gameState.score += pts;

  // Visual & Audio Celebration
  sound.playScore(multiplier, isSwish);
  spawnConfetti(new THREE.Vector3(BIN_PARAMS.x, BIN_PARAMS.y + BIN_PARAMS.height, BIN_PARAMS.z), isSwish ? 46 : 30);
  triggerBinWobble(0.65);
  addCameraShake(isSwish ? 0.14 : 0.08);

  let title = 'BASKET!';
  let variant = '';
  if (isTrick) {
    title = 'TRICK SHOT!';
    variant = 'swish';
  } else if (isSwish) {
    title = isLongShot ? 'LONG SWISH!' : 'PERFECT SWISH!';
    variant = 'swish';
  } else if (isLongShot) {
    title = 'LONG SHOT!';
  }

  const subParts = [`+${pts} pts`];
  if (multiplier > 1) subParts.push(`x${multiplier} COMBO`);
  if (gameState.mode === 'timeattack') {
    const bonusSec = isSwish ? 3 : 2;
    gameState.timeLeft = Math.min(99, gameState.timeLeft + bonusSec);
    subParts.push(`+${bonusSec}s`);
  }

  showCallout(title, subParts.join(' • '), variant);

  if (gameState.mode === 'challenge') {
    gameState.level++;
  }
  if (gameState.mode === 'practice') {
    saveBestScore('practice', loadBestScore('practice') + 1);
  }

  gameState.pendingMoveBin = true;
  if (gameState.mode === 'online') {
    mp.sendScoreUpdate(gameState.score, gameState.baskets, gameState.throwsLeft);
  }
  updateHUD();
}

function onShotFinished(ball) {
  ball.resolved = true;

  // Archive settled paper ball on classroom floor/bin (reuses shared geometry & material)
  ball.mesh.castShadow = false;
  settledBalls.push(ball.mesh);
  if (settledBalls.length > MAX_SETTLED_BALLS) {
    const oldest = settledBalls.shift();
    scene.remove(oldest);
  }
  activeBall = null;

  if (!ball.scored) {
    gameState.streak = 0;
    sound.playMiss();
    const missMsg = ball.touchedRimOrBin ? 'SO CLOSE!' : 'MISSED!';
    showCallout(missMsg, ball.touchedRimOrBin ? 'Rattled off the rim' : 'Check the wind & angle', 'miss');

    if (gameState.mode === 'challenge') {
      gameState.lives--;
    }
  }

  // Check End-of-Game Conditions
  if (gameState.mode === 'classic' && gameState.throwsLeft <= 0) {
    setTimeout(() => endGame(), 650);
    return;
  }
  if (gameState.mode === 'online') {
    mp.sendScoreUpdate(gameState.score, gameState.baskets, gameState.throwsLeft);
    if (gameState.throwsLeft <= 0) {
      mp.localFinished = true;
      mp.sendMatchFinish(gameState.score, gameState.baskets, gameState.longestShot);
      if (mp.remoteFinished) {
        setTimeout(() => endGame(), 650);
      } else {
        mp.showToast(`Waiting for ${mp.peerUsername} to finish...`);
      }
      return;
    }
  }
  if (gameState.mode === 'challenge' && gameState.lives <= 0) {
    setTimeout(() => endGame(), 650);
    return;
  }

  // Move bin & shift wind on basket (Host keeps bin/wind synced in Online 2P)
  if (gameState.pendingMoveBin) {
    gameState.pendingMoveBin = false;
    if (gameState.mode === 'online') {
      if (mp.isHost) {
        pickNextSpot();
        rollWind();
        mp.sendRoundSync();
      }
    } else if (gameState.mode !== 'practice') {
      pickNextSpot();
      rollWind();
    }
  } else if (gameState.mode === 'classic') {
    rollWind();
  }

  // Reload fresh ball into player's hand
  handAnim.reloadProgress = 0;
  if (heldBallMesh) heldBallMesh.visible = true;
  updateHUD();
}

function clearSettledBalls() {
  while (settledBalls.length > 0) {
    const m = settledBalls.pop();
    scene.remove(m);
  }
  if (activeBall) {
    scene.remove(activeBall.mesh);
    activeBall = null;
  }
}

function startGame(mode) {
  sound.unlock();
  sound.playClick();
  clearSettledBalls();

  gameState.mode = mode;
  gameState.screen = 'playing';
  gameState.score = 0;
  gameState.throwsLeft = 10;
  gameState.lives = 3;
  gameState.timeLeft = 60;
  gameState.level = 1;
  gameState.baskets = 0;
  gameState.attempts = 0;
  gameState.streak = 0;
  gameState.bestStreak = 0;
  gameState.longestShot = 0;
  gameState.pendingMoveBin = false;

  // Reset hand & slow-mo
  camState.slowMoTimer = 0;
  camState.timeScale = 1.0;
  document.getElementById('slowmo-badge').classList.remove('active');
  handAnim.reloadProgress = 1;
  handAnim.isFlicking = false;
  if (heldBallMesh) heldBallMesh.visible = true;

  // First bin placement
  setDustbinPosition(BIN_SPOTS.easy[0]);
  rollWind();

  if (mode === 'timeattack') sound.playBell();

  // Update overlays
  document.getElementById('main-menu').classList.add('hidden');
  document.getElementById('pause-modal').classList.remove('visible');
  document.getElementById('results-modal').classList.remove('visible');
  document.getElementById('hud').classList.add('visible');
  document.getElementById('practice-bar').classList.toggle('visible', mode === 'practice');
  document.getElementById('drag-hint').classList.toggle('hidden', gameState.firstThrowDone);

  updateHUD();
}

function endGame() {
  if (gameState.screen !== 'playing') return;
  gameState.screen = 'results';
  hideTrajectory();
  dragState.active = false;
  sound.playBell();

  const isOnline = gameState.mode === 'online';
  let isNewBest = false;
  let resTitle =
    gameState.mode === 'timeattack' ? '🔔 School Bell Rang!' :
    gameState.mode === 'challenge' ? '🏆 Challenge Complete!' : '📝 Classroom Report Card';
  let extraLabel = 'Longest Basket';
  let extraVal = `${gameState.longestShot.toFixed(1)}m`;

  const acc = gameState.attempts > 0 ? Math.round((gameState.baskets / gameState.attempts) * 100) : 0;
  let grade = 'C';
  if (gameState.score >= 2200 || (acc >= 80 && gameState.baskets >= 6)) grade = 'S+';
  else if (gameState.score >= 1300 || acc >= 65) grade = 'A+';
  else if (gameState.score >= 700 || acc >= 45) grade = 'B+';
  else if (gameState.score >= 300) grade = 'B';

  if (isOnline) {
    const won = gameState.score > mp.peerScore;
    const tied = gameState.score === mp.peerScore;
    resTitle = won ? '🏆 You Won!' : tied ? '🤝 Draw Match!' : `😅 ${mp.peerUsername} Won!`;
    grade = won ? 'W' : tied ? 'T' : 'L';
    extraLabel = `${mp.peerUsername} Score`;
    extraVal = mp.peerScore.toLocaleString();
    if (won) {
      try { localStorage.setItem(STORAGE_PREFIX + 'online_wins', String(loadBestScore('online_wins') + 1)); } catch (e) {}
      isNewBest = true;
    }
    document.getElementById('btn-play-again').textContent = '↻ Rematch';
  } else {
    isNewBest = gameState.mode !== 'practice' && saveBestScore(gameState.mode, gameState.score);
    document.getElementById('btn-play-again').textContent = '↻ Play Again';
  }
  refreshMenuBestScores();

  document.getElementById('res-title').textContent = resTitle;
  document.getElementById('res-grade').textContent = grade;
  document.getElementById('res-new-best').classList.toggle('visible', isNewBest);
  document.getElementById('res-score').textContent = gameState.score.toLocaleString();
  document.getElementById('res-baskets').textContent = `${gameState.baskets} / ${gameState.attempts}`;
  document.getElementById('res-accuracy').textContent = `${acc}%`;
  document.getElementById('res-streak').textContent = String(gameState.bestStreak);
  document.getElementById('res-extra-label').textContent = extraLabel;
  document.getElementById('res-longest').textContent = extraVal;

  document.getElementById('hud').classList.remove('visible');
  document.getElementById('results-modal').classList.add('visible');
}

function updateHUD() {
  document.getElementById('hud-score').textContent = gameState.score.toLocaleString();
  const savedBest = Math.max(loadBestScore(gameState.mode), gameState.mode === 'practice' ? 0 : gameState.score);
  document.getElementById('hud-best').textContent = savedBest.toLocaleString();

  const comboEl = document.getElementById('hud-combo');
  if (gameState.streak >= 2) {
    comboEl.textContent = `🔥 x${Math.min(5, gameState.streak)} COMBO`;
    comboEl.classList.add('active');
  } else {
    comboEl.classList.remove('active');
  }

  const cLabel = document.getElementById('hud-counter-label');
  const cVal = document.getElementById('hud-counter-val');
  if (gameState.mode === 'classic' || gameState.mode === 'online') {
    cLabel.textContent = 'Throws';
    cVal.textContent = String(gameState.throwsLeft);
    cVal.style.color = gameState.throwsLeft <= 2 ? 'var(--apple-red)' : 'var(--ink)';
    cVal.style.fontSize = '';
    cVal.style.letterSpacing = '';
  } else if (gameState.mode === 'challenge') {
    cLabel.textContent = `Lvl ${gameState.level}`;
    cVal.textContent = '❤️'.repeat(Math.max(0, gameState.lives)) || '💔';
    cVal.style.color = 'var(--ink)';
    cVal.style.fontSize = '0.78rem';
    cVal.style.letterSpacing = '-2px';
  } else if (gameState.mode === 'timeattack') {
    cLabel.textContent = 'Time';
    cVal.textContent = `${Math.ceil(gameState.timeLeft)}s`;
    cVal.style.color = gameState.timeLeft <= 10 ? 'var(--apple-red)' : 'var(--ink)';
    cVal.style.fontSize = '';
    cVal.style.letterSpacing = '';
  } else {
    cLabel.textContent = 'Baskets';
    cVal.textContent = String(gameState.baskets);
    cVal.style.color = 'var(--chalk-green)';
    cVal.style.fontSize = '';
    cVal.style.letterSpacing = '';
  }

  const dist = Math.hypot(BIN_PARAMS.x - PLAYER_ORIGIN.x, BIN_PARAMS.z - PLAYER_ORIGIN.z);
  document.getElementById('hud-distance').textContent = `${dist.toFixed(1)}m`;

  const acc = gameState.attempts > 0 ? Math.round((gameState.baskets / gameState.attempts) * 100) : 0;
  document.getElementById('hud-accuracy').textContent = `${acc}%`;
}

function refreshMenuBestScores() {
  document.getElementById('best-classic').textContent = `Best: ${loadBestScore('classic').toLocaleString()}`;
  document.getElementById('best-challenge').textContent = `Best: ${loadBestScore('challenge').toLocaleString()}`;
  document.getElementById('best-timeattack').textContent = `Best: ${loadBestScore('timeattack').toLocaleString()}`;
  document.getElementById('best-practice').textContent = `Total Hits: ${loadBestScore('practice').toLocaleString()}`;
  const bestOnlineEl = document.getElementById('best-online');
  if (bestOnlineEl) bestOnlineEl.textContent = `Wins: ${loadBestScore('online_wins').toLocaleString()}`;
}

