/* Paper Ball Challenge 3D — UI event wiring & keyboard navigation */
'use strict';

// -----------------------------------------------------------------------
// 10. UI EVENT WIRING & KEYBOARD NAVIGATION
// -----------------------------------------------------------------------
function syncSoundButtons() {
  const sfxOn = sound.sfxEnabled;
  const musOn = sound.musicEnabled;

  document.getElementById('btn-menu-sfx').textContent = sfxOn ? '🔊' : '🔇';
  document.getElementById('btn-menu-music').textContent = musOn ? '🎵' : '🔕';

  const pSfx = document.getElementById('btn-pause-sfx');
  pSfx.textContent = sfxOn ? 'ON' : 'OFF';
  pSfx.className = `btn switch-btn ${sfxOn ? 'btn-green' : 'btn-red'}`;

  const pMus = document.getElementById('btn-pause-music');
  pMus.textContent = musOn ? 'ON' : 'OFF';
  pMus.className = `btn switch-btn ${musOn ? 'btn-green' : 'btn-red'}`;
}

function setupUI() {
  refreshMenuBestScores();
  syncSoundButtons();

  // Mode Card Selection
  const modeCards = Array.from(document.querySelectorAll('.mode-card'));
  modeCards.forEach((card) => {
    card.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      modeCards.forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      gameState.mode = card.dataset.mode;
    });
  });

  // Atmosphere / Weather Selector (Menu, Pause & Quick HUD Cycle Button)
  document.querySelectorAll('.weather-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      applyWeather(chip.dataset.weather);
    });
  });

  // Main Play Button
  document.getElementById('btn-play').addEventListener('click', () => {
    if (gameState.mode === 'online') {
      sound.unlock();
      sound.playClick();
      mp.openLobby();
      return;
    }
    startGame(gameState.mode);
  });

  // Sound & Ambience Toggles
  const toggleSfx = () => {
    sound.unlock();
    sound.setSfx(!sound.sfxEnabled);
    sound.playClick();
    syncSoundButtons();
  };
  const toggleMusic = () => {
    sound.unlock();
    sound.setMusic(!sound.musicEnabled);
    sound.playClick();
    syncSoundButtons();
  };
  document.getElementById('btn-menu-sfx').addEventListener('click', toggleSfx);
  document.getElementById('btn-menu-music').addEventListener('click', toggleMusic);
  document.getElementById('btn-pause-sfx').addEventListener('click', toggleSfx);
  document.getElementById('btn-pause-music').addEventListener('click', toggleMusic);

  // Practice Mode Quick Controls
  document.getElementById('btn-prac-move').addEventListener('click', () => {
    sound.playClick();
    pickNextSpot();
    rollWind();
  });
  document.getElementById('btn-prac-wind').addEventListener('click', (e) => {
    sound.playClick();
    gameState.practiceWindEnabled = !gameState.practiceWindEnabled;
    e.currentTarget.textContent = `💨 Wind: ${gameState.practiceWindEnabled ? 'ON' : 'OFF'}`;
    rollWind();
  });

  // Pause / Resume / Menu
  function openPause() {
    if (gameState.screen !== 'playing') return;
    sound.playClick();
    gameState.screen = 'paused';
    dragState.active = false;
    hideTrajectory();
    document.getElementById('pause-modal').classList.add('visible');
  }
  function closePause() {
    if (gameState.screen !== 'paused') return;
    sound.playClick();
    gameState.screen = 'playing';
    document.getElementById('pause-modal').classList.remove('visible');
  }
  function returnToMenu() {
    sound.playClick();
    clearSettledBalls();
    hideTrajectory();
    gameState.screen = 'menu';
    document.getElementById('hud').classList.remove('visible');
    document.getElementById('pause-modal').classList.remove('visible');
    document.getElementById('results-modal').classList.remove('visible');
    document.getElementById('drag-hint').classList.add('hidden');
    if (mp && mp.connected) mp.disconnect(false);
    mp.hideOnlineUI();
    document.getElementById('main-menu').classList.remove('hidden');
    refreshMenuBestScores();
  }

  document.getElementById('btn-pause').addEventListener('click', openPause);
  document.getElementById('btn-resume').addEventListener('click', closePause);
  document.getElementById('btn-restart-pause').addEventListener('click', () => {
    if (gameState.mode === 'online') {
      mp.showToast('Use Rematch after match ends in Online 2P!');
      return;
    }
    startGame(gameState.mode);
  });
  document.getElementById('btn-menu-pause').addEventListener('click', returnToMenu);
  document.getElementById('btn-play-again').addEventListener('click', () => {
    if (gameState.mode === 'online') {
      mp.requestRematch();
    } else {
      startGame(gameState.mode);
    }
  });
  document.getElementById('btn-results-menu').addEventListener('click', returnToMenu);

  // Pointer Events (Unified Mouse & Touch Drag-Back Throwing)
  const el = renderer.domElement;
  el.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  // Keyboard Support (Menu navigation, Pause, Quick Restart)
  window.addEventListener('keydown', (e) => {
    if (gameState.screen === 'menu') {
      const modes = ['classic', 'challenge', 'timeattack', 'practice', 'online'];
      let idx = modes.indexOf(gameState.mode);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        idx = (idx + 1) % modes.length;
        modeCards[idx].click();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        idx = (idx - 1 + modes.length) % modes.length;
        modeCards[idx].click();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startGame(gameState.mode);
      }
    } else if (gameState.screen === 'playing') {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') openPause();
      if (e.key === 'r' || e.key === 'R') startGame(gameState.mode);
    } else if (gameState.screen === 'paused') {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') closePause();
    } else if (gameState.screen === 'results') {
      if (e.key === 'Enter' || e.key === ' ') startGame(gameState.mode);
      if (e.key === 'Escape') returnToMenu();
    }
  });

  window.addEventListener('resize', updateCameraAspect);
}

