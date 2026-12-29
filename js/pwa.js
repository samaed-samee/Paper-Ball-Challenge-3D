/* Paper Ball Challenge 3D — Standalone PWA & top install banner (one-time glass reflection) */
'use strict';

// -----------------------------------------------------------------------
// 12. PWA STANDALONE APP & TOP INSTALL BANNER (One-Time Glass Reflection)
// -----------------------------------------------------------------------
const pwaController = (() => {
  const LEGACY_INSTALLED_KEY = STORAGE_PREFIX + 'pwa_installed';
  const banner = document.getElementById('pwa-install-banner');
  const subEl = document.getElementById('pwa-banner-sub');
  const installBtn = document.getElementById('btn-pwa-install');
  const dismissBtn = document.getElementById('btn-pwa-dismiss');
  let deferredPrompt = null;
  let dismissedThisLoad = false; // Intentionally NOT persisted so it returns on every refresh until installed
  let installedThisSession = false; // In-memory only so uninstall + refresh immediately shows banner again
  let relatedAppInstalled = false;
  let relatedCheckDone = false;
  let shimmerPlayed = false;

  // Clean up any stale localStorage flag from earlier builds that hid the banner after uninstall
  try { localStorage.removeItem(LEGACY_INSTALLED_KEY); } catch (e) {}

  function isStandaloneLaunch() {
    const standaloneMatch = window.matchMedia && (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    );
    const iosStandalone = window.navigator.standalone === true;
    const androidAppRef = typeof document.referrer === 'string' && document.referrer.startsWith('android-app://');
    return Boolean(standaloneMatch || iosStandalone || androidAppRef);
  }

  function isInstalled() {
    return Boolean(isStandaloneLaunch() || installedThisSession || relatedAppInstalled);
  }

  async function refreshRelatedInstalledState() {
    if (typeof navigator.getInstalledRelatedApps !== 'function') {
      relatedCheckDone = true;
      return;
    }
    try {
      const apps = await navigator.getInstalledRelatedApps();
      // If beforeinstallprompt already proved it's not installed, trust that signal
      if (!deferredPrompt) {
        relatedAppInstalled = Array.isArray(apps) && apps.length > 0;
      }
    } catch (e) {
      relatedAppInstalled = false;
    } finally {
      relatedCheckDone = true;
    }
  }

  function hideBanner() {
    if (!banner) return;
    banner.classList.remove('visible');
  }

  function showBannerIfEligible() {
    if (!banner || dismissedThisLoad || isInstalled()) {
      hideBanner();
      return;
    }
    banner.classList.add('visible');
    if (!shimmerPlayed) {
      shimmerPlayed = true;
      requestAnimationFrame(() => banner.classList.add('shimmer'));
    }
  }

  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  }

  // Capture native browser install prompt — definitive proof app is NOT currently installed
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installedThisSession = false;
    relatedAppInstalled = false;
    if (subEl) subEl.textContent = 'Install app for fullscreen standalone play!';
    showBannerIfEligible();
  });

  // Hide banner for the current session when user installs
  window.addEventListener('appinstalled', () => {
    installedThisSession = true;
    deferredPrompt = null;
    hideBanner();
    if (typeof mp !== 'undefined' && mp.showToast) {
      mp.showToast('Paper Ball 3D installed!');
    }
  });

  // Hide immediately if display mode switches into standalone
  if (window.matchMedia) {
    const mq = window.matchMedia('(display-mode: standalone)');
    if (mq && typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', (ev) => {
        if (ev.matches) {
          installedThisSession = true;
          hideBanner();
        } else {
          installedThisSession = false;
          relatedAppInstalled = false;
          showBannerIfEligible();
        }
      });
    }
  }

  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      dismissedThisLoad = true;
      hideBanner();
    });
  }

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      sound.unlock();
      sound.playClick();
      if (deferredPrompt) {
        try {
          deferredPrompt.prompt();
          const choice = await deferredPrompt.userChoice;
          if (choice && choice.outcome === 'accepted') {
            installedThisSession = true;
            hideBanner();
          }
          deferredPrompt = null;
        } catch (err) {
          console.warn('Install prompt error:', err);
        }
        return;
      }
      if (subEl) {
        subEl.textContent = isIOS()
          ? 'Tap Share ↑ then "Add to Home Screen"'
          : 'Open browser menu (⋮) → "Install app"';
      }
      if (typeof mp !== 'undefined' && mp.showToast) {
        mp.showToast(isIOS() ? 'Tap Share → Add to Home Screen' : 'Browser menu → Install app');
      }
    });
  }

  // Register Service Worker for standalone/offline support (HTTPS / localhost)
  if ('serviceWorker' in navigator && (window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          try { reg.update(); } catch (e) {}
        })
        .catch((err) => console.warn('SW registration failed:', err));
    });
  }

  return {
    onAppReady() {
      if (isStandaloneLaunch()) {
        hideBanner();
        return;
      }
      setTimeout(async () => {
        if (!relatedCheckDone) await refreshRelatedInstalledState();
        showBannerIfEligible();
      }, 180);
    }
  };
})();
