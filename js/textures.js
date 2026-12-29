/* Paper Ball Challenge 3D — Procedural high-res PBR texture factory */
'use strict';

// -----------------------------------------------------------------------
// 2. PROCEDURAL HIGH-RES PBR TEXTURE FACTORY (Pixar Classroom Quality)
// -----------------------------------------------------------------------
const Textures = {};
const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
const TEX_ANISO = IS_MOBILE ? 2 : 4;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function buildAllTextures() {
  // 1. Crisp Ruled Notebook Paper Texture + Crease Bump Map (Balanced ivory so it never blows out)
  {
    const { canvas, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#f2eee4';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle paper grain
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(145,135,120,0.08)' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    // Vibrant blue ruled notebook lines
    ctx.strokeStyle = 'rgba(72, 138, 206, 0.62)';
    ctx.lineWidth = 2;
    for (let y = 20; y < 512; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Crisp vertical red margin rule
    ctx.strokeStyle = 'rgba(220, 82, 78, 0.58)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(68, 0);
    ctx.lineTo(68, 512);
    ctx.stroke();

    // Crease shading lines matching folded paper valleys
    for (let i = 0; i < 42; i++) {
      const x1 = Math.random() * 512;
      const y1 = Math.random() * 512;
      const ang = Math.random() * Math.PI * 2;
      const len = 40 + Math.random() * 110;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(92, 96, 112, 0.18)' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
      ctx.stroke();
    }

    Textures.paper = new THREE.CanvasTexture(canvas);
    Textures.paper.encoding = THREE.sRGBEncoding;
    Textures.paper.anisotropy = TEX_ANISO;

    // Lightweight faceted paper fold bump map
    const bump = makeCanvas(256, 256);
    bump.ctx.fillStyle = '#808080';
    bump.ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      bump.ctx.fillStyle = i % 2 === 0 ? 'rgba(230,230,230,0.3)' : 'rgba(35,35,35,0.3)';
      bump.ctx.beginPath();
      const cx = Math.random() * 256;
      const cy = Math.random() * 256;
      bump.ctx.moveTo(cx, cy);
      bump.ctx.lineTo(cx + (Math.random() - 0.5) * 75, cy + (Math.random() - 0.5) * 75);
      bump.ctx.lineTo(cx + (Math.random() - 0.5) * 75, cy + (Math.random() - 0.5) * 75);
      bump.ctx.closePath();
      bump.ctx.fill();
    }
    Textures.paperBump = new THREE.CanvasTexture(bump.canvas);
  }

  // 2. Rich Warm Honey-Cream Ceramic Classroom Floor Tiles (Deep warm tone, crisp grout)
  {
    const size = 512;
    const tiles = 4;
    const step = size / tiles;

    const diff = makeCanvas(size, size);
    const bump = makeCanvas(size, size);

    // Rich warm grout base
    diff.ctx.fillStyle = '#9f8665';
    diff.ctx.fillRect(0, 0, size, size);
    bump.ctx.fillStyle = '#303030';
    bump.ctx.fillRect(0, 0, size, size);

    const tileShades = ['#e5c798', '#dfc08e', '#e9cda0', '#dbb986'];
    for (let gx = 0; gx < tiles; gx++) {
      for (let gy = 0; gy < tiles; gy++) {
        const x = gx * step;
        const y = gy * step;
        const pad = 3;
        const w = step - pad * 2;
        const shade = tileShades[(gx * 3 + gy * 5) % tileShades.length];

        // Warm glazed porcelain tile gradient
        const grad = diff.ctx.createLinearGradient(x, y, x + step, y + step);
        grad.addColorStop(0, '#edd4a8');
        grad.addColorStop(0.5, shade);
        grad.addColorStop(1, '#cfa976');
        diff.ctx.fillStyle = grad;
        diff.ctx.fillRect(x + pad, y + pad, w, w);

        // Subtle marble sheen wisp
        diff.ctx.strokeStyle = 'rgba(255, 245, 224, 0.28)';
        diff.ctx.lineWidth = 2.5;
        diff.ctx.beginPath();
        diff.ctx.moveTo(x + pad + 10, y + pad + 18);
        diff.ctx.quadraticCurveTo(x + step * 0.5, y + step * 0.45, x + step - 12, y + step - 20);
        diff.ctx.stroke();

        // Crisp top-left tile bevel highlight
        diff.ctx.strokeStyle = 'rgba(255, 250, 238, 0.48)';
        diff.ctx.lineWidth = 2;
        diff.ctx.beginPath();
        diff.ctx.moveTo(x + pad, y + step - pad);
        diff.ctx.lineTo(x + pad, y + pad);
        diff.ctx.lineTo(x + step - pad, y + pad);
        diff.ctx.stroke();

        // Raised tile face in bump map
        bump.ctx.fillStyle = '#e5e5e5';
        bump.ctx.fillRect(x + pad, y + pad, w, w);
      }
    }

    const wrapRepeat = (canvasEl, isColor) => {
      const t = new THREE.CanvasTexture(canvasEl);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(3.5, 4.8);
      t.anisotropy = TEX_ANISO;
      if (isColor) t.encoding = THREE.sRGBEncoding;
      return t;
    };

    Textures.floor = wrapRepeat(diff.canvas, true);
    Textures.floorBump = wrapRepeat(bump.canvas, false);
  }

  // 3. Rich Golden-Amber Varnished School Wood (Vibrant & Warm)
  {
    const { canvas, ctx } = makeCanvas(512, 256);
    const woodGrad = ctx.createLinearGradient(0, 0, 0, 256);
    woodGrad.addColorStop(0, '#e3963b');
    woodGrad.addColorStop(0.5, '#d47f28');
    woodGrad.addColorStop(1, '#bf6a1c');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, 0, 512, 256);

    for (let y = 0; y < 256; y += 3) {
      const dark = y % 12 === 0;
      ctx.strokeStyle = dark ? 'rgba(105, 48, 10, 0.28)' : 'rgba(255, 224, 165, 0.16)';
      ctx.lineWidth = dark ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.016 + y * 0.06) * 3);
      }
      ctx.stroke();
    }

    Textures.wood = new THREE.CanvasTexture(canvas);
    Textures.wood.encoding = THREE.sRGBEncoding;
    Textures.wood.anisotropy = TEX_ANISO;
  }

  // 4. Deep Rich Emerald Green Chalkboard Matching Reference Layout
  {
    const { canvas, ctx } = makeCanvas(1024, 512);
    const bgGrad = ctx.createRadialGradient(512, 240, 50, 512, 256, 560);
    bgGrad.addColorStop(0, '#1f6e43');
    bgGrad.addColorStop(1, '#104226');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle erased chalk dust smudge clouds
    for (let i = 0; i < 24; i++) {
      const cx = Math.random() * 1024;
      const cy = Math.random() * 512;
      const grd = ctx.createRadialGradient(cx, cy, 8, cx, cy, 105);
      grd.addColorStop(0, 'rgba(255,255,255,0.042)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, 1024, 512);
    }

    // Top Title: CLASS 8-B ★ FREE PERIOD
    ctx.fillStyle = 'rgba(255, 254, 245, 0.96)';
    ctx.strokeStyle = 'rgba(255, 254, 245, 0.92)';
    ctx.font = 'italic bold 42px "Georgia", serif';
    ctx.textAlign = 'center';
    ctx.fillText('CLASS 8-B  ★  FREE PERIOD', 512, 78);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(210, 96);
    ctx.lineTo(814, 94);
    ctx.stroke();

    // Left Math Equations
    ctx.textAlign = 'left';
    ctx.font = 'bold 31px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255, 253, 242, 0.94)';
    ctx.fillText('1. a² + b² = ?', 56, 174);
    ctx.fillText('2. x + y = ?', 56, 232);
    ctx.fillText('3. 2x - 3 = ?', 56, 290);
    ctx.fillText('4. π = 3.14159', 56, 348);

    // Center Parabolic Dotted Trajectory Arc into Sketched Dustbin
    ctx.strokeStyle = 'rgba(255, 253, 242, 0.94)';
    ctx.lineWidth = 4.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(372, 415);
    ctx.quadraticCurveTo(545, 130, 718, 345);
    ctx.stroke();
    ctx.setLineDash([]);

    // Chalk-drawn dustbin under arc endpoint
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(690, 355);
    ctx.lineTo(754, 355);
    ctx.lineTo(744, 428);
    ctx.lineTo(700, 428);
    ctx.closePath();
    ctx.stroke();

    // Wind arrow hint on chalkboard
    ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255, 253, 242, 0.94)';
    ctx.fillText('1.0m/s  →', 645, 474);

    // Right Geometry Triangle Diagram
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(815, 252);
    ctx.lineTo(955, 252);
    ctx.lineTo(815, 148);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeRect(815, 232, 20, 20);
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText('a', 790, 212);
    ctx.fillText('b', 880, 286);

    // Bright Golden Chalk Sun Doodle bottom right
    ctx.strokeStyle = '#ffd633';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(870, 392, 14, 0, Math.PI * 2);
    ctx.stroke();
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(870 + Math.cos(a) * 24, 392 + Math.sin(a) * 24);
      ctx.lineTo(870 + Math.cos(a) * 38, 392 + Math.sin(a) * 38);
      ctx.stroke();
    }

    Textures.chalkboard = new THREE.CanvasTexture(canvas);
    Textures.chalkboard.encoding = THREE.sRGBEncoding;
    Textures.chalkboard.anisotropy = TEX_ANISO;
  }

  // 5. Classroom Wall (Warm Butter-Cream Upper + Fresh Mint Wainscoting + Deep AO)
  {
    const { canvas, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#ead8b8';
    ctx.fillRect(0, 0, 512, 326);

    // Stronger ceiling cove shadow for depth
    const ceilAO = ctx.createLinearGradient(0, 0, 0, 74);
    ceilAO.addColorStop(0, 'rgba(82, 60, 38, 0.34)');
    ceilAO.addColorStop(1, 'rgba(82, 60, 38, 0)');
    ctx.fillStyle = ceilAO;
    ctx.fillRect(0, 0, 512, 74);

    // Crisp cream chair-rail molding
    ctx.fillStyle = '#dfd0b3';
    ctx.fillRect(0, 318, 512, 16);
    ctx.fillStyle = 'rgba(55, 42, 28, 0.25)';
    ctx.fillRect(0, 334, 512, 6);

    // Vibrant fresh sage-mint beadboard wainscoting
    ctx.fillStyle = '#97c6b0';
    ctx.fillRect(0, 336, 512, 150);
    for (let x = 0; x < 512; x += 18) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(x, 336, 2, 150);
      ctx.fillStyle = 'rgba(42, 78, 62, 0.24)';
      ctx.fillRect(x + 2, 336, 2, 150);
    }

    // Rich caramel baseboard + floor AO shadow
    ctx.fillStyle = '#9e5e28';
    ctx.fillRect(0, 480, 512, 32);
    const floorAO = ctx.createLinearGradient(0, 452, 0, 512);
    floorAO.addColorStop(0, 'rgba(50, 30, 12, 0)');
    floorAO.addColorStop(1, 'rgba(50, 30, 12, 0.32)');
    ctx.fillStyle = floorAO;
    ctx.fillRect(0, 452, 512, 60);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 1);
    tex.anisotropy = TEX_ANISO;
    Textures.wall = tex;
  }

  // 6. Vibrant Educational Posters (Solar System, Geometry, Class Rules)
  function createPoster(bg, title, titleColor, drawFn) {
    const { canvas, ctx } = makeCanvas(256, 340);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 340);
    ctx.fillStyle = titleColor;
    ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 38);
    drawFn(ctx);
    const t = new THREE.CanvasTexture(canvas);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = TEX_ANISO;
    return t;
  }

  Textures.posterSolar = createPoster('#123d7a', 'SOLAR SYSTEM', '#ffffff', (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 36; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 256, 52 + Math.random() * 276, 1 + Math.random() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const sunG = ctx.createRadialGradient(128, 185, 10, 128, 185, 38);
    sunG.addColorStop(0, '#ffe652');
    sunG.addColorStop(0.65, '#ff9d14');
    sunG.addColorStop(1, 'rgba(255,157,20,0)');
    ctx.fillStyle = sunG;
    ctx.beginPath(); ctx.arc(128, 185, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffc41f';
    ctx.beginPath(); ctx.arc(128, 185, 22, 0, Math.PI * 2); ctx.fill();

    const planets = [
      { r: 43, a: 0.75, c: '#ff6e40', s: 7 },
      { r: 63, a: 2.45, c: '#33b5ff', s: 9 },
      { r: 84, a: 4.05, c: '#ffca4b', s: 11 },
      { r: 103, a: 5.45, c: '#3ad482', s: 8 }
    ];
    planets.forEach(p => {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(128, 185, p.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(p.a) * p.r, 185 + Math.sin(p.a) * p.r, p.s, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  Textures.posterShapes = createPoster('#f5ebd9', 'GEOMETRY', '#2b2018', (ctx) => {
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#2b2018';
    // Vibrant Red Circle
    ctx.fillStyle = '#f03e26';
    ctx.beginPath(); ctx.arc(77, 122, 37, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Vibrant Blue Square
    ctx.fillStyle = '#2299f0';
    ctx.fillRect(143, 85, 73, 73); ctx.strokeRect(143, 85, 73, 73);
    // Vibrant Green Triangle
    ctx.fillStyle = '#26bf59';
    ctx.beginPath(); ctx.moveTo(128, 184); ctx.lineTo(191, 289); ctx.lineTo(65, 289); ctx.closePath();
    ctx.fill(); ctx.stroke();
  });

  Textures.posterABC = createPoster('#e2f5e7', 'CLASS RULES', '#165934', (ctx) => {
    ctx.textAlign = 'left';
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    const lines = ['1. Be Kind!', '2. Stay Curious', '3. Keep It Tidy', '4. Aim For The', '    Dustbin!'];
    lines.forEach((l, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#165934' : '#e06014';
      ctx.fillText(l, 32, 98 + i * 42);
    });
  });

  // 7. Crisp Wall Clock Face Texture
  {
    const { canvas, ctx } = makeCanvas(256, 256);
    const faceG = ctx.createRadialGradient(128, 128, 20, 128, 128, 122);
    faceG.addColorStop(0, '#ffffff');
    faceG.addColorStop(0.88, '#f2ecde');
    faceG.addColorStop(1, '#cfc5b4');
    ctx.fillStyle = faceG;
    ctx.beginPath(); ctx.arc(128, 128, 122, 0, Math.PI * 2); ctx.fill();

    for (let i = 0; i < 60; i++) {
      const ang = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      ctx.strokeStyle = major ? '#2b2018' : '#7a6f64';
      ctx.lineWidth = major ? 2.8 : 1;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * (major ? 104 : 111), 128 + Math.sin(ang) * (major ? 104 : 111));
      ctx.lineTo(128 + Math.cos(ang) * 117, 128 + Math.sin(ang) * 117);
      ctx.stroke();
    }

    ctx.fillStyle = '#2b2018';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(String(i), 128 + Math.cos(ang) * 86, 128 + Math.sin(ang) * 86);
    }
    Textures.clock = new THREE.CanvasTexture(canvas);
    Textures.clock.encoding = THREE.sRGBEncoding;
  }

  // 8. Rich Soft Radial Contact Shadow Decal (Strong grounded shadows on tiled floor!)
  {
    const { canvas, ctx } = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    g.addColorStop(0, 'rgba(32, 20, 10, 0.56)');
    g.addColorStop(0.55, 'rgba(32, 20, 10, 0.24)');
    g.addColorStop(1, 'rgba(32, 20, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    Textures.contactShadow = new THREE.CanvasTexture(canvas);
  }

  // 9. Vibrant Outdoor Window Scenery (Morning, Golden Hour, Rainy Skies)
  function createSkyTexture(topCol, midCol, botCol, sunCol, sunY, sunR, hillCol1, hillCol2) {
    const { canvas, ctx } = makeCanvas(256, 256);
    const sky = ctx.createLinearGradient(0, 0, 0, 195);
    sky.addColorStop(0, topCol);
    sky.addColorStop(0.58, midCol);
    sky.addColorStop(1, botCol);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 256);

    if (sunCol) {
      const glow = ctx.createRadialGradient(182, sunY, sunR * 0.25, 182, sunY, sunR * 2.4);
      glow.addColorStop(0, sunCol);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(182, sunY, sunR * 2.4, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = sunCol;
      ctx.beginPath(); ctx.arc(182, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = hillCol1;
    ctx.beginPath();
    ctx.moveTo(0, 185);
    ctx.quadraticCurveTo(85, 152, 175, 174);
    ctx.quadraticCurveTo(222, 182, 256, 165);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hillCol2;
    ctx.beginPath();
    ctx.moveTo(0, 204);
    ctx.quadraticCurveTo(130, 180, 256, 198);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    const t = new THREE.CanvasTexture(canvas);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  Textures.outdoorMorning = createSkyTexture('#2f9ef5', '#7fd0ff', '#e4f7ff', '#fff099', 52, 20, '#59b562', '#3d9948');
  Textures.outdoorGolden  = createSkyTexture('#d95b38', '#f79c42', '#ffe099', '#ffe885', 112, 26, '#876b3b', '#5e4b2c');
  Textures.outdoorRainy   = createSkyTexture('#3f556b', '#698096', '#9fb3c4', null, 60, 0, '#3e614e', '#2d4a3c');
  Textures.outdoor = Textures.outdoorMorning;

  // 10. Realistic Translucent Window Glass (Clear Reflections & Raindrop Streaks)
  {
    const clearG = makeCanvas(256, 256);
    clearG.ctx.fillStyle = 'rgba(220, 242, 255, 0.10)';
    clearG.ctx.fillRect(0, 0, 256, 256);
    clearG.ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    clearG.ctx.beginPath();
    clearG.ctx.moveTo(22, 0); clearG.ctx.lineTo(74, 0);
    clearG.ctx.lineTo(0, 145); clearG.ctx.lineTo(0, 88);
    clearG.ctx.closePath(); clearG.ctx.fill();
    clearG.ctx.beginPath();
    clearG.ctx.moveTo(148, 0); clearG.ctx.lineTo(175, 0);
    clearG.ctx.lineTo(52, 256); clearG.ctx.lineTo(26, 256);
    clearG.ctx.closePath(); clearG.ctx.fill();
    Textures.windowGlass = new THREE.CanvasTexture(clearG.canvas);

    const rainG = makeCanvas(256, 256);
    rainG.ctx.fillStyle = 'rgba(175, 205, 228, 0.24)';
    rainG.ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 65; i++) {
      const rx = Math.random() * 256;
      const ry = Math.random() * 256;
      const len = 10 + Math.random() * 28;
      rainG.ctx.strokeStyle = 'rgba(235, 248, 255, 0.45)';
      rainG.ctx.lineWidth = 1.5;
      rainG.ctx.beginPath();
      rainG.ctx.moveTo(rx, ry);
      rainG.ctx.lineTo(rx - 2, ry + len);
      rainG.ctx.stroke();
      rainG.ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      rainG.ctx.beginPath();
      rainG.ctx.arc(rx - 2, ry + len, 2.2, 0, Math.PI * 2);
      rainG.ctx.fill();
    }
    Textures.windowGlassRain = new THREE.CanvasTexture(rainG.canvas);
  }

  // 11. Classroom Cork Bulletin / Pinboard Texture
  {
    const { canvas, ctx } = makeCanvas(512, 320);
    ctx.fillStyle = '#c48a4e';
    ctx.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(90,52,20,0.14)' : 'rgba(255,220,170,0.14)';
      ctx.fillRect(Math.random() * 512, Math.random() * 320, 3, 3);
    }
    const notes = [
      { x: 26, y: 26, w: 128, h: 120, bg: '#fff9c4', pin: '#e6392e', title: 'TIMETABLE', lineCol: '#3d7ec4' },
      { x: 178, y: 34, w: 145, h: 148, bg: '#ffffff', pin: '#24a854', title: 'ART CLUB', lineCol: '#e87a24' },
      { x: 350, y: 24, w: 132, h: 125, bg: '#ffd9e2', pin: '#1e88e5', title: 'STAR STUDENTS', lineCol: '#d8436c' },
      { x: 42, y: 172, w: 138, h: 118, bg: '#d9f2ff', pin: '#ffbe0b', title: 'SCIENCE FAIR', lineCol: '#1b6ca8' },
      { x: 215, y: 202, w: 256, h: 90, bg: '#e8f7df', pin: '#e6392e', title: 'KEEP CLASS CLEAN!', lineCol: '#247a42' }
    ];
    notes.forEach(n => {
      ctx.fillStyle = 'rgba(40, 24, 10, 0.22)';
      ctx.fillRect(n.x + 4, n.y + 5, n.w, n.h);
      ctx.fillStyle = n.bg;
      ctx.fillRect(n.x, n.y, n.w, n.h);
      ctx.fillStyle = n.lineCol;
      ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.title, n.x + n.w / 2, n.y + 32);
      ctx.fillStyle = 'rgba(70,60,50,0.35)';
      for (let l = 0; l < 4; l++) {
        if (n.y + 48 + l * 16 < n.y + n.h - 10) {
          ctx.fillRect(n.x + 16, n.y + 48 + l * 16, n.w - 32, 5);
        }
      }
      ctx.fillStyle = n.pin;
      ctx.beginPath(); ctx.arc(n.x + n.w / 2, n.y + 11, 6, 0, Math.PI * 2); ctx.fill();
    });
    Textures.pinboard = new THREE.CanvasTexture(canvas);
    Textures.pinboard.encoding = THREE.sRGBEncoding;
    Textures.pinboard.anisotropy = TEX_ANISO;
  }

  // 12. Soft Tapered Wind Streak Ribbon Texture (For Traveling Wind Visuals)
  {
    const { canvas, ctx } = makeCanvas(128, 32);
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.75, 'rgba(225,245,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(64, 16, 62, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    Textures.windRibbon = new THREE.CanvasTexture(canvas);
  }
}

// Soft contact shadow helper for props & paper balls
function createContactShadow(radius, opacity = 0.82) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: Textures.contactShadow,
      transparent: true,
      opacity,
      depthWrite: false
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  return mesh;
}

