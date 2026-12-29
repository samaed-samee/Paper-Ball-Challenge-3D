/* Paper Ball Challenge 3D — Error handler & procedural Web Audio engine */
'use strict';

// -----------------------------------------------------------------------
// 0. ERROR HANDLER (Hides loading screen and displays friendly fallback)
// -----------------------------------------------------------------------
function showFatalError(msg) {
  const loader = document.getElementById('loading-screen');
  if (loader) loader.classList.add('hidden');
  const errText = document.getElementById('error-message');
  if (errText) errText.textContent = msg;
  const overlay = document.getElementById('error-overlay');
  if (overlay) overlay.classList.add('visible');
}

// -----------------------------------------------------------------------
// 1. PROCEDURAL WEB AUDIO SOUND & CLASSROOM AMBIENCE ENGINE
// -----------------------------------------------------------------------
class SoundManager {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.weatherMode = 'morning';
    this.ambienceGain = null;
    this.rainGain = null;
    this.ambienceStarted = false;
    this.birdTimer = null;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._createNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      if (!this.ambienceStarted) {
        this._startClassroomAmbience();
      }
    } catch (e) { /* Audio safely disabled if browser blocks Web Audio */ }
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _startClassroomAmbience() {
    if (!this.ctx || !this.noiseBuffer || this.ambienceStarted) return;
    this.ambienceStarted = true;
    try {
      // Soft classroom room-tone breeze
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.85;

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.musicEnabled ? 0.018 : 0;

      src.connect(filter);
      filter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.ctx.destination);
      src.start();

      // Cozy Rain Patter Layer (active in 'rainy' atmosphere)
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;

      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 1450;

      const rainHigh = this.ctx.createBiquadFilter();
      rainHigh.type = 'highpass';
      rainHigh.frequency.value = 260;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = (this.musicEnabled && this.weatherMode === 'rainy') ? 0.055 : 0;

      rainSrc.connect(rainFilter);
      rainFilter.connect(rainHigh);
      rainHigh.connect(this.rainGain);
      this.rainGain.connect(this.ctx.destination);
      rainSrc.start();

      this._scheduleNatureSound();
    } catch (e) { /* ignore */ }
  }

  _scheduleNatureSound() {
    if (this.birdTimer) clearTimeout(this.birdTimer);
    const delay = this.weatherMode === 'morning'
      ? 2400 + Math.random() * 3400
      : this.weatherMode === 'golden'
        ? 3400 + Math.random() * 4400
        : 2800 + Math.random() * 3600;

    this.birdTimer = setTimeout(() => {
      if (this.musicEnabled && this.ctx && this.ctx.state === 'running' && !document.hidden) {
        if (this.weatherMode === 'rainy') {
          this.playRainDropTap();
        } else {
          this.playBirdChirp(this.weatherMode === 'golden');
        }
      }
      this._scheduleNatureSound();
    }, delay);
  }

  playBirdChirp(isGolden = false) {
    if (!this.musicEnabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const notes = isGolden ? (2 + Math.floor(Math.random() * 2)) : (2 + Math.floor(Math.random() * 3));
      const baseFreq = isGolden ? (1950 + Math.random() * 550) : (2650 + Math.random() * 950);

      for (let i = 0; i < notes; i++) {
        const t = now + i * (0.11 + Math.random() * 0.055);
        const dur = 0.075 + Math.random() * 0.045;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';

        const fStart = baseFreq * (0.92 + Math.random() * 0.16);
        const fPeak = fStart * (i % 2 === 0 ? 1.32 : 1.18);
        const fEnd = fStart * (isGolden ? 0.86 : 1.05);

        osc.frequency.setValueAtTime(fStart, t);
        osc.frequency.exponentialRampToValueAtTime(fPeak, t + dur * 0.45);
        osc.frequency.exponentialRampToValueAtTime(fEnd, t + dur);

        const vol = (isGolden ? 0.022 : 0.028) * (0.7 + Math.random() * 0.5);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.015);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.025);
      }
    } catch (e) { /* ignore */ }
  }

  playRainDropTap() {
    if (!this.musicEnabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const count = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        const t = now + i * (0.12 + Math.random() * 0.18);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const f = 900 + Math.random() * 700;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.045);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.015, t + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.06);
      }
    } catch (e) { /* ignore */ }
  }

  setWeather(mode) {
    this.weatherMode = mode;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.rainGain) {
      const targetRain = (this.musicEnabled && mode === 'rainy') ? 0.055 : 0;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.35);
    }
    if (this.musicEnabled && this.ctx.state === 'running') {
      if (mode === 'morning') this.playBirdChirp(false);
      else if (mode === 'golden') this.playBirdChirp(true);
    }
  }

  setSfx(on) {
    this.sfxEnabled = !!on;
  }

  setMusic(on) {
    this.musicEnabled = !!on;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.ambienceGain) {
        this.ambienceGain.gain.setTargetAtTime(on ? 0.018 : 0, now, 0.18);
      }
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime((on && this.weatherMode === 'rainy') ? 0.055 : 0, now, 0.25);
      }
      if (on && !this.ambienceStarted) {
        this._startClassroomAmbience();
      }
    }
  }

  playClick() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playCrumple() {
    if (!this.sfxEnabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.038;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800 + Math.random() * 1400;
      filter.Q.value = 2.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t, Math.random() * 1.2, 0.065);
    }
  }

  playThrow(power = 0.6) {
    if (!this.sfxEnabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280 + power * 240, now);
    filter.frequency.exponentialRampToValueAtTime(1150 + power * 700, now + 0.14);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14 + power * 0.12, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, 0, 0.25);
  }

  playBounce(intensity = 0.5, surface = 'floor') {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.24, Math.max(0.03, intensity * 0.2));

    // Soft paper thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = surface === 'desk' ? 195 : 145;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 30, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.075);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    // Crisp paper rustle overlay
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 1900;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.45, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now, Math.random(), 0.05);
    }
  }

  playBinHit(intensity = 0.6) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.28, Math.max(0.06, intensity * 0.24));

    // Hollow plastic/metal bin clack
    [320, 610, 980].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, now + 0.12);
      gain.gain.setValueAtTime(vol / (idx + 1.2), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    });
  }

  playScore(combo = 1, isSwish = false) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = isSwish ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    const pitchBoost = 1 + Math.min(combo - 1, 5) * 0.055;

    notes.forEach((f, idx) => {
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * pitchBoost, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playMiss() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [290, 235].forEach((f, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 650;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.14);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(flt);
      flt.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playBell() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [880, 1320, 1760].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.12 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.75);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.78);
    });
  }
}

const sound = new SoundManager();

