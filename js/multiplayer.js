/* Paper Ball Challenge 3D — Online 2P multiplayer (PeerJS WebRTC + strict E2EE AES-256-GCM + chat + voice) */
'use strict';

// -----------------------------------------------------------------------
// 11. ONLINE 2P MULTIPLAYER (WebRTC P2P STUN + E2E AES-256-GCM + SAS + CHAT + CALL)
// -----------------------------------------------------------------------
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'pbc3d-';
const MAX_PACKET_BYTES = 16384;
const MAX_USERNAME_LEN = 16;
const MAX_CHAT_LEN = 200;
const MAX_ROOM_LEN = 10;

const STUN_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ]
};

function sanitizeText(str, maxLen) {
  if (typeof str !== 'string') return '';
  return str.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeUsername(str) {
  const clean = sanitizeText(str, MAX_USERNAME_LEN);
  return clean || 'Player';
}

function sanitizeRoomCode(str) {
  if (typeof str !== 'string') return '';
  return str.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, MAX_ROOM_LEN);
}

const PEERJS_SRI = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR';
const PEERJS_CDNS = [
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js'
];

function generateRoomCode() {
  if (!window.crypto || typeof window.crypto.getRandomValues !== 'function') {
    throw new Error('Secure random generator unavailable.');
  }
  const bytes = new Uint8Array(MAX_ROOM_LEN);
  window.crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < MAX_ROOM_LEN; i++) {
    out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return out;
}

class RateLimiter {
  constructor(maxCount, windowMs, minGapMs = 0) {
    this.maxCount = maxCount;
    this.windowMs = windowMs;
    this.minGapMs = minGapMs;
    this.hits = [];
    this.last = 0;
  }
  allow() {
    const now = Date.now();
    if (this.minGapMs > 0 && now - this.last < this.minGapMs) return false;
    this.hits = this.hits.filter(t => now - t < this.windowMs);
    if (this.hits.length >= this.maxCount) return false;
    this.hits.push(now);
    this.last = now;
    return true;
  }
}

function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function b64ToBuf(b64) {
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes.buffer;
}

// Strict Ephemeral ECDH P-256 + HKDF-SHA256 + AES-256-GCM + 6-Digit SAS Verification
class E2ECrypto {
  constructor() {
    this.keyPair = null;
    this.myPubJwk = null;
    this.aesKey = null;
    this.rawMediaKey = null;
    this.sasCode = null;
    this.ready = false;
  }

  hasSubtle() {
    return Boolean(
      window.crypto &&
      window.crypto.subtle &&
      typeof window.crypto.getRandomValues === 'function' &&
      typeof window.crypto.subtle.generateKey === 'function'
    );
  }

  async initKeyPair() {
    if (!this.hasSubtle()) {
      throw new Error('Web Crypto API (HTTPS/localhost) is required for E2E encryption.');
    }
    this.keyPair = await window.crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    );
    this.myPubJwk = await window.crypto.subtle.exportKey('jwk', this.keyPair.publicKey);
    this.aesKey = null;
    this.rawMediaKey = null;
    this.sasCode = null;
    this.ready = false;
    return this.myPubJwk;
  }

  async deriveSession(peerPubJwk, roomCode) {
    if (!this.keyPair || !peerPubJwk || peerPubJwk.kty !== 'EC' || peerPubJwk.crv !== 'P-256') {
      throw new Error('Invalid peer public key');
    }
    const peerKey = await window.crypto.subtle.importKey(
      'jwk',
      peerPubJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      []
    );
    const sharedBits = await window.crypto.subtle.deriveBits(
      { name: 'ECDH', public: peerKey },
      this.keyPair.privateKey,
      256
    );
    const hkdfBase = await window.crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey', 'deriveBits']);
    const enc = new TextEncoder();
    const salt = enc.encode('PaperBall3D-Salt-' + roomCode);
    const info = enc.encode('PaperBall3D-E2E-v1');

    this.aesKey = await window.crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt, info },
      hkdfBase,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    // Separate key bytes for optional WebRTC Insertable Streams media E2E transform
    this.rawMediaKey = await window.crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode('PaperBall3D-Media-v1') },
      hkdfBase,
      256
    );

    // Deterministic 6-digit SAS code bound to roomCode + both public keys
    const a = JSON.stringify({ x: this.myPubJwk.x, y: this.myPubJwk.y });
    const b = JSON.stringify({ x: peerPubJwk.x, y: peerPubJwk.y });
    const sorted = [a, b].sort().join('|');
    const sasDigest = await window.crypto.subtle.digest('SHA-256', enc.encode(roomCode + '|' + sorted));
    const dv = new DataView(sasDigest);
    const codeNum = dv.getUint32(0, false) % 1000000;
    this.sasCode = String(codeNum).padStart(6, '0');
    this.ready = true;
    return this.sasCode;
  }

  async encryptObj(obj) {
    if (!this.ready || !this.aesKey) throw new Error('E2E session not ready');
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const pt = new TextEncoder().encode(JSON.stringify(obj));
    const ct = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.aesKey, pt);
    return { iv: bufToB64(iv), ct: bufToB64(ct) };
  }

  async decryptObj(packet) {
    if (!this.ready || !this.aesKey) throw new Error('E2E session not ready');
    if (!packet || typeof packet.iv !== 'string' || typeof packet.ct !== 'string') {
      throw new Error('Malformed encrypted packet');
    }
    const iv = new Uint8Array(b64ToBuf(packet.iv));
    if (iv.length !== 12) throw new Error('Invalid IV');
    const pt = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.aesKey, b64ToBuf(packet.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }
}

class MultiplayerManager {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.call = null;
    this.localStream = null;
    this.isHost = false;
    this.connected = false;
    this.verified = false;
    this.localVerified = false;
    this.remoteVerified = false;
    this.roomCode = '';
    this.myUsername = 'Player';
    this.peerUsername = 'Opponent';
    this.peerScore = 0;
    this.peerBaskets = 0;
    this.localFinished = false;
    this.remoteFinished = false;
    this.rematchLocal = false;
    this.rematchRemote = false;
    this.unreadCount = 0;
    this.chatOpen = false;
    this.micMuted = false;
    this.inCall = false;
    this.pingTimer = null;
    this.lastPingTs = 0;
    this.rivalBall = null;
    this.toastTimer = null;
    this.connectTimer = null;
    this._connAttemptId = 0;
    this._busy = false;
    this._peerLoadPromise = null;
    this.crypto = new E2ECrypto();

    // Rate Limiters for every input & packet class
    this.chatLimiter = new RateLimiter(8, 10000, 600);
    this.joinLimiter = new RateLimiter(5, 15000, 800);
    this.throwLimiter = new RateLimiter(4, 3000, 450);
    this.callLimiter = new RateLimiter(3, 8000, 1000);
    this.rxLimiter = new RateLimiter(45, 1000, 0);
  }

  showToast(msg) {
    const el = document.getElementById('mp-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('visible'), 2600);
  }

  setLobbyStatus(msg, kind = '') {
    const el = document.getElementById('mp-lobby-status');
    if (!el) return;
    el.textContent = msg;
    el.className = 'mp-status-box' + (kind ? ' ' + kind : '');
  }

  openLobby() {
    const savedName = (() => {
      try { return localStorage.getItem(STORAGE_PREFIX + 'mp_name') || ''; } catch (e) { return ''; }
    })();
    const nameInput = document.getElementById('mp-username-input');
    if (nameInput) {
      nameInput.classList.remove('invalid');
      if (!nameInput.value && savedName) {
        nameInput.value = savedName.slice(0, MAX_USERNAME_LEN);
      }
    }
    this._updateCharCounters();
    this._setLobbyBusy(false);
    document.getElementById('mp-lobby-create-panel').style.display = 'block';
    document.getElementById('mp-lobby-wait-panel').style.display = 'none';
    this.setLobbyStatus('Ready to play! Create a room or join with a code.');
    document.getElementById('mp-lobby-modal').classList.add('visible');
  }

  closeLobby() {
    if (!this.connected) this.disconnect(false);
    document.getElementById('mp-lobby-modal').classList.remove('visible');
  }

  _updateCharCounters() {
    const u = document.getElementById('mp-username-input');
    const c = document.getElementById('mp-join-code-input');
    const ch = document.getElementById('mp-chat-input');
    if (u) document.getElementById('mp-user-char').textContent = `${u.value.length}/${MAX_USERNAME_LEN}`;
    if (c) document.getElementById('mp-code-char').textContent = `${c.value.length}/${MAX_ROOM_LEN}`;
    if (ch) document.getElementById('mp-chat-char-count').textContent = `${ch.value.length}/${MAX_CHAT_LEN}`;
  }

  _setLobbyBusy(busy, mode = '') {
    this._busy = Boolean(busy);
    const createBtn = document.getElementById('btn-mp-create');
    const joinBtn = document.getElementById('btn-mp-join');
    if (createBtn) {
      createBtn.disabled = this._busy;
      createBtn.textContent = (this._busy && mode === 'create') ? '⏳ Creating Room...' : '➕ Create Private Room';
    }
    if (joinBtn) {
      joinBtn.disabled = this._busy;
      joinBtn.textContent = (this._busy && mode === 'join') ? '⏳ Joining Room...' : '🔗 Join Room';
    }
  }

  _clearConnectTimer() {
    if (this.connectTimer) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
  }

  _formatPeerError(err, isHost) {
    const type = (err && err.type) ? String(err.type) : '';
    switch (type) {
      case 'unavailable-id':
        return 'Room code was already in use. Trying another...';
      case 'peer-unavailable':
        return 'Room not found. Check the room code and try again!';
      case 'browser-incompatible':
        return 'This browser does not support WebRTC online play. Try Chrome, Edge, or Safari.';
      case 'ssl-unavailable':
        return 'Secure connection (WSS) is unavailable in this browser.';
      case 'network':
      case 'socket-error':
      case 'socket-closed':
        return 'Could not reach the room server. Check your internet or firewall and try again.';
      case 'server-error':
        return 'Room server returned an error. Please try again in a moment.';
      case 'invalid-id':
        return 'Invalid room code format. Please tap Create again.';
      case 'webrtc':
        return 'WebRTC connection failed. Check your network settings.';
      default:
        return isHost
          ? `Could not create room${type ? ' (' + type + ')' : ''}. Please try again.`
          : `Could not join room${type ? ' (' + type + ')' : ''}. Please try again.`;
    }
  }

  _loadPeerScript(url) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.integrity = PEERJS_SRI;
      s.crossOrigin = 'anonymous';
      s.async = true;
      const timer = setTimeout(() => {
        s.onload = s.onerror = null;
        reject(new Error('Script load timeout: ' + url));
      }, 8000);
      s.onload = () => {
        clearTimeout(timer);
        if (typeof Peer !== 'undefined') resolve(true);
        else reject(new Error('Peer global missing after load: ' + url));
      };
      s.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Script load failed: ' + url));
      };
      document.head.appendChild(s);
    });
  }

  async _ensurePeerReady() {
    if (!this.crypto.hasSubtle()) {
      this.setLobbyStatus('Private online play requires a secure HTTPS link (or localhost) for E2E encryption.', 'error');
      return false;
    }
    if (typeof Peer !== 'undefined') return true;
    if (!this._peerLoadPromise) {
      this._peerLoadPromise = (async () => {
        for (const url of PEERJS_CDNS) {
          try {
            await this._loadPeerScript(url);
            if (typeof Peer !== 'undefined') return true;
          } catch (e) {
            console.warn('PeerJS CDN failed:', url, e);
          }
        }
        return false;
      })();
    }
    this.setLobbyStatus('Loading online room engine...');
    const loaded = await this._peerLoadPromise;
    if (!loaded || typeof Peer === 'undefined') {
      this._peerLoadPromise = null;
      this.setLobbyStatus('Could not load online engine. Check your internet and try again.', 'error');
      return false;
    }
    return true;
  }

  _requireUsername() {
    const nameInput = document.getElementById('mp-username-input');
    const clean = sanitizeText(nameInput ? nameInput.value : '', MAX_USERNAME_LEN);
    if (!clean) {
      if (nameInput) {
        nameInput.classList.remove('invalid');
        void nameInput.offsetWidth; // Reflow to retrigger shake animation
        nameInput.classList.add('invalid');
        nameInput.focus();
      }
      this.setLobbyStatus('Please enter your nickname first!', 'error');
      return null;
    }
    if (nameInput) nameInput.classList.remove('invalid');
    return clean;
  }

  async createRoom(retryCount = 0) {
    if (this._busy && retryCount === 0) return;
    let username = this.myUsername;
    if (retryCount === 0) {
      username = this._requireUsername();
      if (!username) return;
    }
    if (retryCount === 0 && !this.joinLimiter.allow()) {
      this.setLobbyStatus('Too many attempts. Please wait a few seconds.', 'error');
      return;
    }

    this._setLobbyBusy(true, 'create');
    const ready = await this._ensurePeerReady();
    if (!ready) {
      this._setLobbyBusy(false);
      return;
    }

    this.disconnect(false);
    this._setLobbyBusy(true, 'create');
    const attemptId = ++this._connAttemptId;

    this.myUsername = username;
    try { localStorage.setItem(STORAGE_PREFIX + 'mp_name', this.myUsername); } catch (e) {}

    this.isHost = true;
    try {
      this.roomCode = generateRoomCode();
      await this.crypto.initKeyPair();
    } catch (err) {
      console.error('E2E setup failed:', err);
      this._setLobbyBusy(false);
      this.setLobbyStatus('Private online play requires a secure HTTPS link (or localhost) for E2E encryption.', 'error');
      return;
    }
    if (this._connAttemptId !== attemptId) return;

    this.setLobbyStatus(retryCount > 0 ? 'Picking a fresh room code...' : 'Creating your private room...');

    const peerId = PEER_PREFIX + this.roomCode;
    let peer;
    try {
      peer = new Peer(peerId, { config: STUN_CONFIG, debug: 1 });
    } catch (err) {
      console.error('Peer init failed:', err);
      this._setLobbyBusy(false);
      this.setLobbyStatus('Could not start room connection. Please try again.', 'error');
      return;
    }
    this.peer = peer;
    let opened = false;

    this._clearConnectTimer();
    this.connectTimer = setTimeout(() => {
      if (this._connAttemptId !== attemptId || opened) return;
      this.disconnect(false);
      this.setLobbyStatus('Room server timed out. Check your internet/VPN and tap Create again.', 'error');
    }, 12000);

    peer.on('open', () => {
      if (this._connAttemptId !== attemptId) return;
      opened = true;
      this._clearConnectTimer();
      this._setLobbyBusy(false);
      document.getElementById('mp-host-room-code').textContent = this.roomCode;
      document.getElementById('mp-lobby-create-panel').style.display = 'none';
      document.getElementById('mp-lobby-wait-panel').style.display = 'block';
      this.setLobbyStatus('Room ready! Waiting for 1 friend (1/2)...', 'ok');
    });

    peer.on('connection', (incoming) => {
      if (this._connAttemptId !== attemptId) return;
      // Strictly enforce MAX 2 PLAYERS per room!
      if (this.conn && this.conn.open) {
        incoming.on('open', () => {
          try { incoming.send(JSON.stringify({ t: 'room_full' })); } catch (e) {}
          setTimeout(() => incoming.close(), 150);
        });
        return;
      }
      this._bindConnection(incoming);
    });

    peer.on('call', (incomingCall) => this._handleIncomingCall(incomingCall));

    peer.on('disconnected', () => {
      if (this._connAttemptId !== attemptId || this.connected) return;
      if (!opened) {
        this._clearConnectTimer();
        this._setLobbyBusy(false);
        this.setLobbyStatus('Disconnected from room server. Please tap Create again.', 'error');
      }
    });

    peer.on('error', (err) => {
      if (this._connAttemptId !== attemptId) return;
      console.error('PeerJS host error:', err);
      this._clearConnectTimer();
      if (err && err.type === 'unavailable-id' && retryCount < 3) {
        this.disconnect(false);
        this.createRoom(retryCount + 1);
        return;
      }
      const msg = this._formatPeerError(err, true);
      if (!opened) {
        this.disconnect(false);
      } else {
        this._setLobbyBusy(false);
      }
      this.setLobbyStatus(msg, 'error');
    });
  }

  async joinRoom() {
    if (this._busy) return;
    const username = this._requireUsername();
    if (!username) return;
    if (!this.joinLimiter.allow()) {
      this.setLobbyStatus('Please wait a moment before trying again.', 'error');
      return;
    }

    const codeInput = document.getElementById('mp-join-code-input');
    const code = sanitizeRoomCode(codeInput ? codeInput.value : '');
    if (code.length !== MAX_ROOM_LEN) {
      this.setLobbyStatus('Enter a valid 10-character room code.', 'error');
      return;
    }

    this._setLobbyBusy(true, 'join');
    const ready = await this._ensurePeerReady();
    if (!ready) {
      this._setLobbyBusy(false);
      return;
    }

    this.disconnect(false);
    this._setLobbyBusy(true, 'join');
    const attemptId = ++this._connAttemptId;

    this.myUsername = username;
    try { localStorage.setItem(STORAGE_PREFIX + 'mp_name', this.myUsername); } catch (e) {}

    this.isHost = false;
    this.roomCode = code;
    this.setLobbyStatus('Joining your friend\'s room...');

    try {
      await this.crypto.initKeyPair();
    } catch (err) {
      console.error('E2E setup failed:', err);
      this._setLobbyBusy(false);
      this.setLobbyStatus('Private online play requires a secure HTTPS link (or localhost) for E2E encryption.', 'error');
      return;
    }
    if (this._connAttemptId !== attemptId) return;

    let peer;
    try {
      peer = new Peer({ config: STUN_CONFIG, debug: 1 });
    } catch (err) {
      console.error('Peer init failed:', err);
      this._setLobbyBusy(false);
      this.setLobbyStatus('Could not start room connection. Please try again.', 'error');
      return;
    }
    this.peer = peer;
    let joined = false;

    this._clearConnectTimer();
    this.connectTimer = setTimeout(() => {
      if (this._connAttemptId !== attemptId || joined) return;
      this.disconnect(false);
      this.setLobbyStatus('Could not reach the room. Check the code and your internet, then try again.', 'error');
    }, 12000);

    peer.on('open', () => {
      if (this._connAttemptId !== attemptId) return;
      const conn = peer.connect(PEER_PREFIX + this.roomCode, {
        reliable: true,
        serialization: 'raw'
      });
      conn.on('open', () => {
        joined = true;
        this._clearConnectTimer();
        this._setLobbyBusy(false);
      });
      this._bindConnection(conn);
    });

    peer.on('call', (incomingCall) => this._handleIncomingCall(incomingCall));

    peer.on('error', (err) => {
      if (this._connAttemptId !== attemptId) return;
      console.error('PeerJS join error:', err);
      this._clearConnectTimer();
      const msg = this._formatPeerError(err, false);
      if (!joined) {
        this.disconnect(false);
      } else {
        this._setLobbyBusy(false);
      }
      this.setLobbyStatus(msg, 'error');
    });
  }

  _bindConnection(conn) {
    this.conn = conn;
    this.connected = false;
    this.verified = false;
    this.localVerified = false;
    this.remoteVerified = false;

    conn.on('open', () => {
      this.connected = true;
      this._clearConnectTimer();
      this._setLobbyBusy(false);
      this.setLobbyStatus('Friend joined! Getting your room ready...', 'ok');
      this._sendRaw({ t: 'pubkey', pub: this.crypto.myPubJwk });
      this._startPingLoop();
    });

    conn.on('data', async (raw) => {
      if (!this.rxLimiter.allow()) return;
      if (typeof raw !== 'string' || raw.length > MAX_PACKET_BYTES) return;
      let msg;
      try { msg = JSON.parse(raw); } catch (e) { return; }
      if (!msg || typeof msg.t !== 'string') return;

      if (msg.t === 'room_full') {
        this.setLobbyStatus('Room is FULL (max 2 players allowed).', 'error');
        this.disconnect(false);
        return;
      }

      if (msg.t === 'pubkey') {
        // Strictly ignore duplicate/replayed handshakes once E2E session is established
        if (this.crypto.ready) return;
        try {
          const sas = await this.crypto.deriveSession(msg.pub, this.roomCode);
          await this._sendEnc({ t: 'hello', username: this.myUsername });
          this._openVerifyModal(sas);
          this.showToast('Friend joined! Check the 6-digit code.');
          sound.playClick();
        } catch (err) {
          console.error('E2E handshake failed:', err);
          this.setLobbyStatus('Could not establish private encryption. Please try again.', 'error');
          this.disconnect(false);
        }
        return;
      }

      if (msg.t === 'enc' && this.crypto.ready) {
        try {
          const data = await this.crypto.decryptObj(msg.p);
          this._handleDecrypted(data);
        } catch (e) {
          // Invalid auth tag / tampered message silently dropped!
        }
      }
    });

    conn.on('close', () => this._onPeerLeft());
    conn.on('error', () => this._onPeerLeft());
  }

  _sendRaw(obj) {
    if (!this.conn || !this.conn.open) return;
    try {
      const s = JSON.stringify(obj);
      if (s.length <= MAX_PACKET_BYTES) this.conn.send(s);
    } catch (e) {}
  }

  async _sendEnc(obj) {
    if (!this.conn || !this.conn.open || !this.crypto.ready) return;
    try {
      const p = await this.crypto.encryptObj(obj);
      this._sendRaw({ t: 'enc', p });
    } catch (e) {}
  }

  _openVerifyModal(sas) {
    document.getElementById('mp-lobby-modal').classList.remove('visible');
    document.getElementById('mp-sas-code').textContent = sas.slice(0, 3) + ' ' + sas.slice(3);
    document.getElementById('mp-verify-peer-label').textContent = this.peerUsername;
    document.getElementById('mp-verify-status').textContent = 'Check both screens match, then tap Confirm.';
    document.getElementById('mp-verify-status').className = 'mp-status-box';
    const btn = document.getElementById('btn-mp-verify-confirm');
    btn.disabled = false;
    btn.textContent = '✓ Codes Match — Start!';
    document.getElementById('mp-verify-modal').classList.add('visible');
  }

  async confirmVerification() {
    if (this.localVerified || !this.crypto.ready) return;
    sound.unlock();
    sound.playClick();
    this.localVerified = true;
    const btn = document.getElementById('btn-mp-verify-confirm');
    btn.disabled = true;
    btn.textContent = '✓ Confirmed! Waiting...';
    document.getElementById('mp-verify-status').textContent = `Waiting for ${this.peerUsername} to confirm...`;
    await this._sendEnc({ t: 'verify_ok' });
    this._checkBothVerified();
  }

  _checkBothVerified() {
    if (this.localVerified && this.remoteVerified && !this.verified) {
      this.verified = true;
      document.getElementById('mp-verify-modal').classList.remove('visible');
      document.getElementById('mp-chat-peer-name').textContent = `🔒 ${this.peerUsername}`;
      document.getElementById('mp-opp-name').textContent = this.peerUsername;
      this._addChatMsg('system', `🔒 You're connected privately with ${this.peerUsername}!`);
      this.showOnlineUI();
      this._startCountdownAndMatch();
    }
  }

  _startCountdownAndMatch() {
    this.peerScore = 0;
    this.peerBaskets = 0;
    this.localFinished = false;
    this.remoteFinished = false;
    this.rematchLocal = false;
    this.rematchRemote = false;

    document.getElementById('mp-opp-score').textContent = '0';
    document.getElementById('results-modal').classList.remove('visible');
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('hud').classList.add('visible');

    // Auto-start match with crisp 3-2-1 countdown
    const overlay = document.getElementById('mp-countdown');
    const numEl = document.getElementById('mp-countdown-num');
    overlay.classList.add('visible');
    let n = 3;
    numEl.textContent = String(n);
    sound.playClick();
    const tick = setInterval(() => {
      n--;
      if (n > 0) {
        numEl.textContent = String(n);
        sound.playClick();
      } else if (n === 0) {
        numEl.textContent = 'GO!';
        sound.playScore(2, true);
        startGame('online');
        if (this.isHost) {
          setTimeout(() => this.sendRoundSync(), 120);
        }
      } else {
        clearInterval(tick);
        overlay.classList.remove('visible');
      }
    }, 700);
  }

  _handleDecrypted(data) {
    if (!data || typeof data.t !== 'string') return;
    switch (data.t) {
      case 'hello':
        this.peerUsername = sanitizeUsername(data.username);
        document.getElementById('mp-verify-peer-label').textContent = this.peerUsername;
        document.getElementById('mp-opp-name').textContent = this.peerUsername;
        document.getElementById('mp-chat-peer-name').textContent = `🔒 ${this.peerUsername}`;
        break;
      case 'verify_ok':
        this.remoteVerified = true;
        this._checkBothVerified();
        break;
      case 'ping':
        this._sendEnc({ t: 'pong', ts: data.ts });
        break;
      case 'pong':
        if (typeof data.ts === 'number') {
          const ms = Math.max(1, Math.min(999, Math.round(Date.now() - data.ts)));
          document.getElementById('mp-ping').textContent = `${ms}ms`;
        }
        break;
      case 'chat': {
        const txt = sanitizeText(data.text, MAX_CHAT_LEN);
        if (!txt) return;
        this._addChatMsg('peer', txt, this.peerUsername);
        if (!this.chatOpen) {
          this.unreadCount++;
          const b = document.getElementById('mp-unread-badge');
          b.textContent = String(Math.min(99, this.unreadCount));
          b.classList.add('visible');
          this.showToast(`💬 ${this.peerUsername}: ${txt.slice(0, 28)}`);
        }
        sound.playClick();
        break;
      }
      case 'round_sync':
        if (!this.isHost && data.bin && typeof data.bin.x === 'number') {
          setDustbinPosition({ x: data.bin.x, y: data.bin.y || 0, z: data.bin.z });
          if (data.wind) {
            gameState.wind.set(data.wind.x || 0, 0, data.wind.z || 0);
            updateWindUI();
          }
        }
        break;
      case 'throw':
        if (data.pos && data.vel) {
          this.spawnRivalBall(data.pos, data.vel);
        }
        break;
      case 'score':
        if (typeof data.score === 'number') {
          this.peerScore = Math.max(0, Math.round(data.score));
          this.peerBaskets = Math.max(0, Math.round(data.baskets || 0));
          document.getElementById('mp-opp-score').textContent = this.peerScore.toLocaleString();
        }
        break;
      case 'finish':
        this.remoteFinished = true;
        if (typeof data.score === 'number') this.peerScore = Math.max(0, Math.round(data.score));
        document.getElementById('mp-opp-score').textContent = this.peerScore.toLocaleString();
        if (this.localFinished) {
          setTimeout(() => endGame(), 400);
        } else {
          this.showToast(`${this.peerUsername} finished (${this.peerScore} pts)!`);
        }
        break;
      case 'rematch':
        this.rematchRemote = true;
        if (this.rematchLocal) {
          this._startCountdownAndMatch();
        } else {
          this.showToast(`${this.peerUsername} wants a rematch!`);
        }
        break;
    }
  }

  sendRoundSync() {
    if (!this.verified) return;
    this._sendEnc({
      t: 'round_sync',
      bin: { x: BIN_PARAMS.x, y: BIN_PARAMS.y, z: BIN_PARAMS.z },
      wind: { x: gameState.wind.x, z: gameState.wind.z }
    });
  }

  sendThrow(pos, vel, throwsLeft) {
    if (!this.verified || !this.throwLimiter.allow()) return;
    this._sendEnc({
      t: 'throw',
      pos: { x: +pos.x.toFixed(3), y: +pos.y.toFixed(3), z: +pos.z.toFixed(3) },
      vel: { x: +vel.x.toFixed(3), y: +vel.y.toFixed(3), z: +vel.z.toFixed(3) },
      throwsLeft
    });
  }

  sendScoreUpdate(score, baskets, throwsLeft) {
    if (!this.verified) return;
    this._sendEnc({ t: 'score', score, baskets, throwsLeft });
  }

  sendMatchFinish(score, baskets, longest) {
    if (!this.verified) return;
    this._sendEnc({ t: 'finish', score, baskets, longest });
  }

  requestRematch() {
    if (!this.connected || !this.verified) {
      this.openLobby();
      return;
    }
    this.rematchLocal = true;
    this._sendEnc({ t: 'rematch' });
    if (this.rematchRemote) {
      this._startCountdownAndMatch();
    } else {
      this.showToast(`Waiting for ${this.peerUsername} to accept rematch...`);
    }
  }

  // Rival Paper Ball rendered as a warm coral-tinted ball flying in real time!
  spawnRivalBall(pos, vel) {
    if (this.rivalBall) {
      scene.remove(this.rivalBall.mesh);
      this.rivalBall = null;
    }
    const mat = new THREE.MeshPhongMaterial({
      map: Textures.paper,
      color: 0xffa899,
      transparent: true,
      opacity: 0.85,
      flatShading: true
    });
    const mesh = new THREE.Mesh(getSharedPaperGeometry(2), mat);
    mesh.scale.setScalar(BALL_RADIUS * 0.96);
    mesh.position.set(pos.x, pos.y, pos.z);
    scene.add(mesh);
    this.rivalBall = {
      mesh,
      pos: new THREE.Vector3(pos.x, pos.y, pos.z),
      vel: new THREE.Vector3(vel.x, vel.y, vel.z),
      age: 0
    };
  }

  stepRivalBall(dt) {
    const rb = this.rivalBall;
    if (!rb) return;
    rb.vel.x += gameState.wind.x * PHYSICS.windInfluence * dt;
    rb.vel.z += gameState.wind.z * PHYSICS.windInfluence * dt;
    rb.vel.y += PHYSICS.gravity * dt;
    rb.vel.multiplyScalar(Math.max(0, 1 - PHYSICS.airDrag * dt));
    rb.pos.addScaledVector(rb.vel, dt);
    if (rb.pos.y < BALL_RADIUS) {
      rb.pos.y = BALL_RADIUS;
      rb.vel.y *= -0.35;
      rb.vel.x *= 0.78;
      rb.vel.z *= 0.78;
    }
    rb.mesh.position.copy(rb.pos);
    rb.mesh.rotation.x -= 8 * dt;
    rb.mesh.rotation.z += 4 * dt;
    rb.age += dt;
    if (rb.age > 2.6) {
      scene.remove(rb.mesh);
      rb.mesh.material.dispose();
      this.rivalBall = null;
    }
  }

  // Encrypted Chat Helpers (XSS-safe textContent only!)
  sendChat() {
    const input = document.getElementById('mp-chat-input');
    const txt = sanitizeText(input.value, MAX_CHAT_LEN);
    if (!txt) return;
    if (!this.verified) {
      this.showToast('Confirm the 6-digit code first!');
      return;
    }
    if (!this.chatLimiter.allow()) {
      document.getElementById('mp-chat-rate-hint').textContent = 'Slow down! Wait a second...';
      return;
    }
    document.getElementById('mp-chat-rate-hint').textContent = '🔒 Private & Safe';
    this._sendEnc({ t: 'chat', text: txt, ts: Date.now() });
    this._addChatMsg('me', txt, this.myUsername);
    input.value = '';
    this._updateCharCounters();
    sound.playClick();
  }

  _addChatMsg(kind, text, sender = '') {
    const list = document.getElementById('mp-chat-messages');
    const row = document.createElement('div');
    row.className = `mp-msg ${kind}`;
    if (kind !== 'system' && sender) {
      const meta = document.createElement('div');
      meta.className = 'mp-msg-meta';
      meta.textContent = sender;
      row.appendChild(meta);
    }
    const body = document.createElement('div');
    body.textContent = text;
    row.appendChild(body);
    list.appendChild(row);
    list.scrollTop = list.scrollHeight;
  }

  openChat() {
    this.chatOpen = true;
    this.unreadCount = 0;
    document.getElementById('mp-unread-badge').classList.remove('visible');
    document.getElementById('mp-chat-sheet').classList.add('open');
    this.syncChatViewport();
    setTimeout(() => {
      const list = document.getElementById('mp-chat-messages');
      list.scrollTop = list.scrollHeight;
    }, 50);
  }

  closeChat() {
    this.chatOpen = false;
    document.getElementById('mp-chat-sheet').classList.remove('open');
    const sheet = document.getElementById('mp-chat-sheet');
    sheet.style.height = '';
    sheet.style.top = '';
    sheet.style.bottom = '';
  }

  // Native-app mobile keyboard handling via visualViewport so chat header NEVER leaves screen!
  syncChatViewport() {
    const sheet = document.getElementById('mp-chat-sheet');
    if (!this.chatOpen || !sheet) return;
    if (window.innerWidth <= 640 && window.visualViewport) {
      const vv = window.visualViewport;
      sheet.style.top = `${Math.round(vv.offsetTop)}px`;
      sheet.style.bottom = 'auto';
      sheet.style.height = `${Math.round(vv.height)}px`;
    } else {
      sheet.style.top = '';
      sheet.style.bottom = '';
      sheet.style.height = '';
    }
  }

  // WebRTC P2P Voice Call (DTLS-SRTP encrypted end-to-end)
  async toggleCall() {
    if (!this.callLimiter.allow()) return;
    if (this.inCall) {
      this.endCall();
      return;
    }
    if (!this.verified || !this.peer) {
      this.showToast('Confirm the room code before calling.');
      return;
    }
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this.micMuted = false;
      const targetPeerId = this.isHost ? (this.conn ? this.conn.peer : '') : (PEER_PREFIX + this.roomCode);
      if (!targetPeerId) return;
      const call = this.peer.call(targetPeerId, this.localStream);
      if (!call) return;
      this._bindCall(call);
      this._addChatMsg('system', '📞 Voice call started (private)');
    } catch (err) {
      this.showToast('Mic permission denied or unavailable.');
    }
  }

  async _handleIncomingCall(call) {
    if (!this.verified) {
      call.close();
      return;
    }
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this.micMuted = false;
      call.answer(this.localStream);
      this._bindCall(call);
      this._addChatMsg('system', `📞 Connected voice call with ${this.peerUsername}`);
    } catch (err) {
      this.showToast('Could not answer call (mic permission needed).');
      call.close();
    }
  }

  _bindCall(call) {
    this.call = call;
    this.inCall = true;
    this._syncCallButtons();
    call.on('stream', (remoteStream) => {
      const audio = document.getElementById('mp-remote-audio');
      if (audio) audio.srcObject = remoteStream;
    });
    call.on('close', () => this.endCall());
    call.on('error', () => this.endCall());
  }

  toggleMute() {
    if (!this.localStream) return;
    this.micMuted = !this.micMuted;
    this.localStream.getAudioTracks().forEach(t => { t.enabled = !this.micMuted; });
    this._syncCallButtons();
  }

  endCall() {
    if (this.call) {
      try { this.call.close(); } catch (e) {}
      this.call = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach(t => t.stop());
      this.localStream = null;
    }
    const audio = document.getElementById('mp-remote-audio');
    if (audio) audio.srcObject = null;
    this.inCall = false;
    this.micMuted = false;
    this._syncCallButtons();
  }

  _syncCallButtons() {
    const bDock = document.getElementById('btn-mp-call-toggle');
    const bMute = document.getElementById('btn-mp-mute-toggle');
    const bChatCall = document.getElementById('btn-chat-call');
    const bChatMute = document.getElementById('btn-chat-mute');

    bDock.textContent = this.inCall ? '📵 End' : '📞 Call';
    bDock.classList.toggle('active-call', this.inCall);
    bMute.style.display = this.inCall ? 'inline-flex' : 'none';
    bMute.textContent = this.micMuted ? '🔇 Muted' : '🎙️ On';
    bMute.classList.toggle('muted', this.micMuted);

    bChatCall.textContent = this.inCall ? '📵' : '📞';
    bChatCall.classList.toggle('in-call', this.inCall);
    bChatMute.style.display = this.inCall ? 'inline-flex' : 'none';
    bChatMute.textContent = this.micMuted ? '🔇' : '🎙️';
    bChatMute.classList.toggle('muted', this.micMuted);
  }

  showOnlineUI() {
    document.getElementById('mp-status-strip').classList.add('visible');
    document.getElementById('mp-comms-dock').classList.add('visible');
    document.getElementById('mp-conn-dot').classList.remove('offline');
  }

  hideOnlineUI() {
    document.getElementById('mp-status-strip').classList.remove('visible');
    document.getElementById('mp-comms-dock').classList.remove('visible');
    document.getElementById('mp-verify-modal').classList.remove('visible');
    document.getElementById('mp-lobby-modal').classList.remove('visible');
    document.getElementById('mp-countdown').classList.remove('visible');
    this.closeChat();
  }

  _startPingLoop() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.connected && this.crypto.ready) {
        this._sendEnc({ t: 'ping', ts: Date.now() });
      }
    }, 2500);
  }

  _onPeerLeft() {
    if (!this.connected) return;
    this.connected = false;
    this.verified = false;
    this.endCall();
    document.getElementById('mp-conn-dot').classList.add('offline');
    this.showToast(`${this.peerUsername} left the room.`);
    this._addChatMsg('system', `${this.peerUsername} disconnected.`);
    if (gameState.screen === 'playing' && gameState.mode === 'online') {
      setTimeout(() => {
        if (!this.connected) endGame();
      }, 1400);
    }
    document.getElementById('mp-verify-modal').classList.remove('visible');
  }

  disconnect(notify = true) {
    this._connAttemptId++;
    this._clearConnectTimer();
    this._setLobbyBusy(false);
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.endCall();
    if (this.rivalBall) {
      scene.remove(this.rivalBall.mesh);
      this.rivalBall = null;
    }
    if (this.conn) {
      try { this.conn.close(); } catch (e) {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (e) {}
      this.peer = null;
    }
    this.connected = false;
    this.verified = false;
    this.localVerified = false;
    this.remoteVerified = false;
    if (this.crypto) {
      this.crypto.keyPair = null;
      this.crypto.myPubJwk = null;
      this.crypto.aesKey = null;
      this.crypto.rawMediaKey = null;
      this.crypto.sasCode = null;
      this.crypto.ready = false;
    }
    if (notify) this.showToast('Left online room.');
  }

  bindUI() {
    document.getElementById('mp-username-input').addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, MAX_USERNAME_LEN);
      if (sanitizeText(e.target.value, MAX_USERNAME_LEN)) {
        e.target.classList.remove('invalid');
      }
      this._updateCharCounters();
    });
    document.getElementById('mp-join-code-input').addEventListener('input', (e) => {
      e.target.value = sanitizeRoomCode(e.target.value);
      this._updateCharCounters();
    });
    document.getElementById('mp-chat-input').addEventListener('input', (e) => {
      if (e.target.value.length > MAX_CHAT_LEN) e.target.value = e.target.value.slice(0, MAX_CHAT_LEN);
      this._updateCharCounters();
    });
    document.getElementById('mp-chat-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.sendChat();
      }
    });

    document.getElementById('btn-mp-create').addEventListener('click', () => this.createRoom());
    document.getElementById('btn-mp-join').addEventListener('click', () => this.joinRoom());
    document.getElementById('btn-mp-copy-code').addEventListener('click', () => {
      const code = this.roomCode;
      if (!code) return;
      const fallbackCopy = () => {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          this.showToast('Room code copied!');
        } catch (e) {
          this.showToast('Copy failed — please select and copy the code.');
        }
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(code)
          .then(() => this.showToast('Room code copied!'))
          .catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
    });
    document.getElementById('btn-mp-lobby-close').addEventListener('click', () => this.closeLobby());

    document.getElementById('btn-mp-verify-confirm').addEventListener('click', () => this.confirmVerification());
    document.getElementById('btn-mp-verify-cancel').addEventListener('click', () => {
      this.disconnect(true);
      this.hideOnlineUI();
    });

    document.getElementById('btn-mp-chat-open').addEventListener('click', () => this.openChat());
    document.getElementById('btn-chat-close').addEventListener('click', () => this.closeChat());
    document.getElementById('btn-mp-send').addEventListener('click', () => this.sendChat());

    document.getElementById('btn-mp-call-toggle').addEventListener('click', () => this.toggleCall());
    document.getElementById('btn-chat-call').addEventListener('click', () => this.toggleCall());
    document.getElementById('btn-mp-mute-toggle').addEventListener('click', () => this.toggleMute());
    document.getElementById('btn-chat-mute').addEventListener('click', () => this.toggleMute());

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this.syncChatViewport());
      window.visualViewport.addEventListener('scroll', () => this.syncChatViewport());
    }
  }
}

const mp = new MultiplayerManager();

