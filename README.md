<div align="center">

<img src="./icons/icon-192.png" alt="Paper Ball Challenge 3D App Icon" width="112" height="112" style="border-radius:24px;" />

# 🗑️ Paper Ball Challenge 3D
### *Classroom Edition*

<p>
  <strong>Aim true, read the classroom breeze, and sink crumpled paper balls into the dustbin in this nostalgic 3D sketchbook-styled browser game — complete with procedural PBR textures, Web Audio Foley &amp; ambience, dynamic weather atmospheres, standalone PWA install support, and strict end-to-end encrypted 2-player online multiplayer!</strong>
</p>

<p>
  <a href="https://samaed-samee.github.io/Paper-Ball-Challenge-3D/">
    <img src="https://img.shields.io/badge/▶_PLAY_LIVE_NOW-GitHub_Pages-225c3e?style=for-the-badge&logo=githubpages&logoColor=fcf7eb" alt="Play Live Now on GitHub Pages" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/3D_Engine-Three.js_r128-2b2018?style=for-the-badge&logo=threedotjs&logoColor=fcf7eb" alt="Three.js r128" />
  <img src="https://img.shields.io/badge/PWA-Standalone_Ready-f4932c?style=for-the-badge&logo=pwa&logoColor=ffffff" alt="PWA Standalone Ready" />
  <img src="https://img.shields.io/badge/Multiplayer-PeerJS_WebRTC_1.5.4-225c3e?style=for-the-badge&logo=webrtc&logoColor=ffffff" alt="PeerJS WebRTC" />
  <img src="https://img.shields.io/badge/Security-ECDH_P--256_+_AES--256--GCM-46a8e6?style=for-the-badge" alt="E2EE Security" />
  <img src="https://img.shields.io/badge/Build-Zero--Build_Modular_JS-ffd15c?style=for-the-badge&logo=html5&logoColor=2b2018" alt="Zero-Build Modular JS" />
</p>

<p>
  <a href="#-about-the-game">About</a> •
  <a href="#-screenshots">Screenshots</a> •
  <a href="#-game-modes">Modes</a> •
  <a href="#-features">Features</a> •
  <a href="#-controls">Controls</a> •
  <a href="#-online-2p-multiplayer--security">Multiplayer &amp; Security</a> •
  <a href="#-run-locally">Run Locally</a> •
  <a href="#-developer">Developer</a>
</p>

</div>

---

## ✨ About the Game

**Paper Ball Challenge 3D — Classroom Edition** brings back the classic free-period classroom challenge: crumpling a notebook sheet, reading the wind from the open windows and ceiling fans, pulling back to aim, and landing a clean swish into the dustbin.

Everything — 3D classroom architecture, procedural textures, sub-stepped ball physics, synthesized classroom ambience, sound effects, UI, PWA support, and WebRTC P2P multiplayer — is cleanly organized into **modular Vanilla HTML, CSS, and JS files (`styles.css` + `js/*.js`)** with **zero build step** and **no backend server required**.

---

## 📸 Screenshots

### 🎯 Single-Player Classroom Mode
<p align="center">
  <img src="./screenshots/01-single-player.png" alt="Paper Ball Challenge 3D — Classic Single-Player Mode with glowing trajectory arc locked into the classroom dustbin" width="100%" />
  <br />
  <sub><em>Classic single-player mode in the sunlit Morning classroom — live wind &amp; distance HUD (<code>SCORE 223</code>, <code>ACCURACY 100%</code>), locked trajectory arc (<code>POWER 38%</code>, <code>ARC 41°</code>), and procedural chalkboard classroom details.</em></sub>
</p>

### 🌐 Online 2P — Live WebRTC Gameplay Sync
<p align="center">
  <img src="./screenshots/02-multiplayer-gameplay-sync.png" alt="Paper Ball Challenge 3D — Desktop Host and Mobile Joiner live PeerJS WebRTC gameplay synchronization" width="100%" />
  <br />
  <sub><em>Desktop Host &amp; Mobile Joiner connected head-to-head over PeerJS WebRTC — live throw sync with the coral-tinted rival ball airborne, matching classroom conditions (<code>Wind 1.8 m/s</code>, <code>Distance 4.9m</code>), and <code>1–2ms</code> P2P latency.</em></sub>
</p>

### 🔒 Online 2P — Private E2EE Chat &amp; Voice Call
<p align="center">
  <img src="./screenshots/03-multiplayer-chat-voice.png" alt="Paper Ball Challenge 3D — Private end-to-end encrypted chat and active P2P DTLS-SRTP voice call" width="100%" />
  <br />
  <sub><em>End-to-end encrypted chat (<code>ECDH P-256</code> + <code>AES-256-GCM</code>) paired with an active P2P <code>DTLS-SRTP</code> voice call, live status indicators, and Mute / End Call controls on both desktop and mobile.</em></sub>
</p>

---

## 🎮 Game Modes

| Mode | Format | Description |
| :--- | :--- | :--- |
| 🎯 **Classic** | `10 Throws` | Progress across shifting easy, medium, and hard bin positions with gentle classroom breezes. |
| 🏆 **Challenge** | `3 Lives` | Tricky angles, elevated desk bins, obstacles, and stronger wind gusts. |
| ⏱️ **Time Attack** | `60 Secs` | Rapid-fire scoring before the bell rings — **+2s bonus** per basket! |
| ✏️ **Practice** | `Unlimited` | Sandbox mode with quick buttons to move the dustbin and toggle wind ON/OFF anytime. |
| 🌐 **Online 2P** | `2 Players` | Private 1-on-1 match via a 10-character room code with live rival ball preview, encrypted chat, and P2P voice call. |

---

## 🌟 Features

- **Detailed 3D Classroom Environment:** Warm honey-cream tiled floor, butter-cream walls with mint wainscoting, chalkboard, recessed casement windows with fluttering curtains, ceiling fans, bookshelf, cork bulletin board, classroom door (`8-B`), potted plants, world globe, pennant bunting, and animated birds outside the windows.
- **3 Classroom Atmospheres:**
  - ☀️ **Morning** — Crisp daylight classroom breeze
  - 🌅 **Golden Hour** — Warm sunset glow
  - 🌧️ **Rainy** — Cozy overcast mood with boosted warm overhead lighting
- **Sub-Stepped 3D Physics & Accurate Rim Collisions:** Gravity, air drag, wind deflection, floor/wall/desk restitution, dustbin rim bounces, and cinematic slow-motion shots.
- **Procedural High-Res PBR Textures & Web Audio Engine:** All textures and audio (paper throw/bounce foley, swish/score cues, click effects, and soft classroom room-tone ambience) are generated procedurally on the fly.
- **Hand-Drawn Sketchbook UI:** Playful typography (`Fredoka` & `Patrick Hand`), hard-ink outlines, tactile arcade buttons, live wind compass & power/arc gauge, report card grading (`A+`, stats, high scores saved locally via `localStorage`), and full responsive mobile + desktop layout.

---

## 🕹️ Controls

| Action | Input |
| :--- | :--- |
| **Aim & Charge Throw** | Drag backward on the screen (mouse or touch) |
| **Throw Paper Ball** | Release pointer |
| **Pause / Resume** | `Esc` or `P` (or tap Pause button) |
| **Quick Restart** | `R` (single-player modes) |
| **Menu Navigation** | Arrow keys + `Enter` / `Space` |

---

## 🔒 Online 2P Multiplayer & Security

Play head-to-head with a friend using a **10-character private room code** over WebRTC peer-to-peer (PeerJS signaling):

- **Strict 2-Player Rooms:** Automatically enforces a maximum of 2 players per room and replies `room_full` to extras.
- **True End-to-End Encryption (HTTPS / `localhost` required):**
  - Ephemeral **ECDH P-256** key exchange
  - **HKDF-SHA256** key derivation with room-code salt
  - **AES-256-GCM** authenticated encryption for game sync, usernames, chat messages, and pings
  - **6-Digit SAS Verification Code** bound to both players' public keys + room code before the match auto-starts
  - **DTLS-SRTP** encrypted P2P voice calling with mute controls
- **Fail-Closed Hardening:**
  - Strictly requires Web Crypto CSPRNG (`crypto.getRandomValues`) and `crypto.subtle` — no weak `Math.random()` or unauthenticated downgrade fallback
  - Ignores duplicate/replayed `pubkey` handshakes once the E2E session is established
  - Wipes ephemeral keys (`keyPair`, `myPubJwk`, `aesKey`, `rawMediaKey`, `sasCode`) on disconnect
  - **Subresource Integrity (`sha384`)** pinned on PeerJS `1.5.4` across primary and fallback CDNs (`unpkg`, `jsDelivr`, `cdnjs`)
  - Rate limiters on room joins, chat, throws, calls, and incoming packets, plus XSS-safe `textContent` chat rendering
- **Resilient Room Creation:**
  - Button busy lock during creation/joining to avoid double-tap race conditions
  - 12-second signaling timeout with descriptive error messages
  - Automatic retry (up to 3 times) on `unavailable-id` collisions
  - Clipboard API with safe `execCommand('copy')` fallback

### 🌐 STUN / ICE Configuration

For reliable direct peer-to-peer NAT traversal across networks, `STUN_CONFIG` in `index.html` uses **5 Google public STUN servers** plus **Cloudflare's free unlimited anycast STUN server**:

```js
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
```

> **Note:** Because Web Crypto (`crypto.subtle`) is only enabled in secure contexts, **Online 2P** requires playing over **HTTPS** (such as the live GitHub Pages link above) or `http://localhost`.

> **Tip:** STUN handles public IP discovery for direct P2P connections. On restrictive mobile carrier-grade NAT (CGNAT) or college/corporate firewalls where direct UDP is blocked, adding a TURN relay (e.g., Cloudflare Realtime TURN or Metered Open Relay) can serve as a fallback without exposing plaintext — all data and voice remain end-to-end encrypted.

---

## 🛠️ Tech Stack

- **3D Rendering:** [Three.js r128](https://threejs.org/)
- **P2P Networking:** [PeerJS 1.5.4](https://peerjs.com/) + WebRTC (`STUN` via Google & Cloudflare public STUN servers)
- **Cryptography:** Native Web Crypto API (`ECDH P-256`, `HKDF-SHA256`, `AES-256-GCM`, `SHA-256`)
- **Audio:** Procedural Web Audio API synthesizer
- **Typography:** Google Fonts (`Fredoka`, `Patrick Hand`)
- **Core:** Zero-build modular Vanilla HTML5, CSS3, and ES6+ JavaScript

---

## 🚀 Run Locally

No `npm install` or build tools needed:

```bash
git clone https://github.com/samaed-samee/Paper-Ball-Challenge-3D.git
cd Paper-Ball-Challenge-3D
python3 -m http.server 8000
```

Then open **http://localhost:8000** in your browser.  
*(Use `localhost` or HTTPS so Online 2P Web Crypto E2E encryption is enabled.)*

---

## 📁 Project Structure

```text
Paper-Ball-Challenge-3D/
├── index.html            # Clean semantic HTML shell & ordered script loader
├── styles.css            # Complete sketchbook UI, responsive layout & PWA banner styles
├── js/
│   ├── audio.js          # Error boundary & procedural Web Audio engine
│   ├── textures.js       # Procedural high-res PBR texture factory
│   ├── scene.js          # Three.js classroom, props, weather & dustbin
│   ├── objects.js        # Origami paper ball, player hand & trajectory arc
│   ├── physics.js        # Sub-stepped 3D physics & dustbin collisions
│   ├── camera.js         # Camera director (orbit, follow, slow-mo, shake)
│   ├── game.js           # Game state, modes, wind & scoring
│   ├── controls.js       # Touch & mouse drag-back throwing controls
│   ├── animate.js        # Props/hand animations, particles & main loop
│   ├── ui.js             # UI event wiring & keyboard navigation
│   ├── multiplayer.js    # WebRTC PeerJS + strict E2EE AES-256-GCM + chat + voice
│   ├── pwa.js            # Standalone PWA & top install banner controller
│   └── main.js           # Boot sequence & initialization
├── manifest.webmanifest  # Standalone PWA manifest & app icon definitions
├── sw.js                 # Same-origin offline shell service worker (SRI-safe)
├── favicon.ico           # Multi-size browser favicon
├── icons/                # Generated app icons (192, 512, maskable, apple-touch, favicons)
├── screenshots/          # Single-player & multiplayer showcase screenshots
└── README.md             # Project documentation
```

---

## 👨‍💻 Developer

Built & maintained by **SAM** (**[@samaed-samee](https://github.com/samaed-samee)**)

- **Developer Name:** SAM
- **GitHub Username:** `@samaed-samee`
- **GitHub Profile:** [github.com/samaed-samee](https://github.com/samaed-samee)
- **Live Demo:** [samaed-samee.github.io/Paper-Ball-Challenge-3D](https://samaed-samee.github.io/Paper-Ball-Challenge-3D/)

---

<div align="center">
  <sub>Made with paper, ink, Three.js &amp; nostalgia — by <a href="https://github.com/samaed-samee"><strong>SAM (@samaed-samee)</strong></a></sub>
</div>
