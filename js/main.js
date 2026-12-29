/* Paper Ball Challenge 3D — Boot sequence with animated loading screen */
'use strict';

// -----------------------------------------------------------------------
// BOOT SEQUENCE WITH ANIMATED LOADING SCREEN
// -----------------------------------------------------------------------
let hasBooted = false;
function bootGame() {
  if (hasBooted) return;
  hasBooted = true;

  const bar = document.getElementById('loader-bar');
  const status = document.getElementById('loader-status');

  if (typeof THREE === 'undefined') {
    showFatalError('Three.js failed to load. Please check your internet connection and reload.');
    return;
  }

  try {
    bar.style.width = '28%';
    status.textContent = 'Sketching classroom chalkboards & posters...';

    setTimeout(() => {
      try {
        buildAllTextures();
        bar.style.width = '62%';
        status.textContent = 'Arranging wooden desks & dustbin...';

        setTimeout(() => {
          try {
            initThree();
            buildClassroom();
            buildPlayerHand();
            buildTrajectoryGuide();
            setDustbinPosition(BIN_SPOTS.easy[0]);
            setupUI();
            mp.bindUI();

            // Restore saved Morning / Golden Hour / Rainy atmosphere
            let savedWeather = 'morning';
            try { savedWeather = localStorage.getItem(STORAGE_PREFIX + 'weather') || 'morning'; } catch (e) {}
            if (!WEATHER_PRESETS[savedWeather]) savedWeather = 'morning';
            applyWeather(savedWeather, false);

            bar.style.width = '100%';
            status.textContent = 'Ready for Free Period!';

            // Start Render Loop
            animate();

            setTimeout(() => {
              document.getElementById('loading-screen').classList.add('hidden');
              if (typeof pwaController !== 'undefined' && pwaController.onAppReady) {
                pwaController.onAppReady();
              }
            }, 320);
          } catch (err) {
            showFatalError('Could not initialize 3D classroom: ' + (err.message || err));
          }
        }, 80);
      } catch (err) {
        showFatalError('Texture generation failed: ' + (err.message || err));
      }
    }, 80);
  } catch (err) {
    showFatalError('Startup error: ' + (err.message || err));
  }
}


window.onload = function () {
  bootGame();
};
if (document.readyState === 'complete') {
  bootGame();
}
