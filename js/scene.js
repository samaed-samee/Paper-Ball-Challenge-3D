/* Paper Ball Challenge 3D — Three.js scene, classroom, props, weather & dustbin */
'use strict';

// -----------------------------------------------------------------------
// 3. THREE.JS SCENE, BALANCED GOLDEN SUNLIGHT & OPTIMIZED CLASSROOM
// -----------------------------------------------------------------------
const container = document.getElementById('game-container');
let renderer, scene, camera;
const clock = new THREE.Clock();

// Animated environment handles
const ceilingFans = [];
const pennantFlags = [];
const windowCurtains = [];
const outdoorTrees = [];
const outdoorClouds = [];
const outdoorBirds = [];
const windStreams = [];
const sunBeamMeshes = [];
let clockMinHand = null;
let clockHourHand = null;
let dustParticles = null;
let dustPositions = null;

// Dynamic Weather & Lighting Handles
let hemiLight = null;
let sunLight = null;
let fillLight = null;
let interiorWarmLight = null;
let outdoorSkyMesh = null;
let windowGlassMat = null;
let sunBeamMat = null;
let downlightGlowMat = null;
let rainSystem = null;
let rainPositions = null;
let cloudMaterial = null;
let outdoorBirdsGroup = null;
let outdoorFlagMesh = null;

// Static physics obstacles (Desks, Teacher Desk, Bookshelf, etc.) as AABB boxes
const deskColliders = [];

// Dustbin group & physical parameters
let dustbinGroup = null;
const BIN_PARAMS = {
  x: 0,
  y: 0,
  z: -2.2,
  rBottom: 0.28,
  rTop: 0.40,
  height: 0.68,
  rimTube: 0.036,
  wobbleTime: 0,
  wobbleIntensity: 0
};
let binTargetRing = null;

// Player Throw Origin (Positioned bottom-right like reference hero ball!)
const PLAYER_ORIGIN = new THREE.Vector3(0.42, 1.06, 4.02);

function initThree() {
  renderer = new THREE.WebGLRenderer({
    antialias: !IS_MOBILE || (window.devicePixelRatio || 1) < 2,
    powerPreference: 'high-performance'
  });
  // Smart mobile DPR cap slashes GPU fragment load for smooth 60 FPS
  const maxDpr = IS_MOBILE ? 1.35 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.90;
  container.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe8d9be);
  scene.fog = new THREE.Fog(0xe8d9be, 20, 38);

  // Low, warm ambient fill so cast shadows stay rich, crisp & deep (never washed out!)
  hemiLight = new THREE.HemisphereLight(0xfff4de, 0x6b533b, 0.36);
  hemiLight.position.set(0, 5.2, 0);
  scene.add(hemiLight);

  // Primary Golden Sunlight Streaming Through Left Windows (Bold Crisp Shadows on Floor!)
  sunLight = new THREE.DirectionalLight(0xffe5a8, 1.22);
  sunLight.position.set(-9.5, 6.2, 1.8);
  sunLight.target.position.set(0, 0, -2.0);
  scene.add(sunLight.target);
  sunLight.castShadow = true;
  // Tight shadow frustum at 1024x1024 is BOTH sharper and 4x faster on mobile GPUs!
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 22;
  const d = 7.4;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  // Subtle Cool-Sky Rim/Fill Light (keeps shadow sides colorful without killing shadow contrast)
  fillLight = new THREE.DirectionalLight(0xd4ebff, 0.22);
  fillLight.position.set(6.0, 4.2, 4.5);
  scene.add(fillLight);

  // Cozy Warm Interior Overhead Light (boosted gently during Rainy mode so classroom glows!)
  interiorWarmLight = new THREE.PointLight(0xffe0a6, 0.0, 18, 1.6);
  interiorWarmLight.position.set(0.5, 4.4, -2.0);
  scene.add(interiorWarmLight);

  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 55);
  updateCameraAspect();
}

function buildClassroom() {
  const roomW = 12;
  const roomD = 16;
  const roomH = 4.95;
  const centerZ = -2.0; // Z spans -10 to +6

  // --- GLOSSY WARM CERAMIC TILE FLOOR (Fast Phong Specular + Crisp Sun Shadows!) ---
  const floorMat = new THREE.MeshPhongMaterial({
    map: Textures.floor,
    bumpMap: Textures.floorBump,
    bumpScale: 0.015,
    specular: new THREE.Color(0xfff0d4),
    shininess: 68
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, centerZ);
  floor.receiveShadow = true;
  scene.add(floor);

  // --- CEILING WITH RECESSED WARM SPOTLIGHTS ---
  const ceilingMat = new THREE.MeshLambertMaterial({ color: 0xe6d6bc });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, roomH, centerZ);
  scene.add(ceiling);

  // Recessed Warm Downlights matching Reference Screenshot
  const downlightTrimMat = new THREE.MeshLambertMaterial({ color: 0xcabca6 });
  downlightGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
  [-1.8, 1.8].forEach(lx => {
    [-6.4, -2.2, 1.4].forEach(lz => {
      const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 14), downlightTrimMat);
      trim.position.set(lx, roomH - 0.01, lz);
      scene.add(trim);
      const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.14, 14), downlightGlowMat);
      bulb.rotation.x = Math.PI / 2;
      bulb.position.set(lx, roomH - 0.028, lz);
      scene.add(bulb);
    });
  });

  // Subtle Architectural Ceiling Cross-Beams for Classroom Depth
  const beamMat = new THREE.MeshLambertMaterial({ color: 0xdbc9ac });
  [-8.0, -4.0, 0.0, 3.6].forEach((bz) => {
    const cBeam = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.14, 0.22), beamMat);
    cBeam.position.set(0, roomH - 0.07, bz);
    scene.add(cBeam);
  });

  // --- WALLS ---
  const wallMat = new THREE.MeshLambertMaterial({ map: Textures.wall });

  // Front Wall (Z = -10)
  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), wallMat);
  frontWall.position.set(0, roomH / 2, -10);
  frontWall.receiveShadow = true;
  scene.add(frontWall);

  // Back Wall (Z = +6)
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), wallMat);
  backWall.rotation.y = Math.PI;
  backWall.position.set(0, roomH / 2, 6);
  scene.add(backWall);

  // Right Wall (X = +6)
  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(roomD, roomH), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(6, roomH / 2, centerZ);
  rightWall.receiveShadow = true;
  scene.add(rightWall);

  // Left Wall (X = -6) with Real Shadow-Casting Sunlit Windows!
  const leftWallMat = new THREE.MeshLambertMaterial({ color: 0xead8b8 });
  const leftLower = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 1.35, roomD),
    new THREE.MeshLambertMaterial({ color: 0x97c6b0 })
  );
  leftLower.position.set(-6.05, 0.675, centerZ);
  leftLower.castShadow = true;
  leftLower.receiveShadow = true;
  scene.add(leftLower);

  const leftUpper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, roomD), leftWallMat);
  leftUpper.position.set(-6.05, roomH - 0.5, centerZ);
  leftUpper.castShadow = true;
  scene.add(leftUpper);

  const pillarZs = [-9.2, -5.0, -0.8, 3.4, 5.7];
  pillarZs.forEach((pz) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.8, 1.25), leftWallMat);
    pillar.position.set(-6.05, 2.65, pz);
    pillar.castShadow = true;
    scene.add(pillar);
  });

  const frameMat = new THREE.MeshPhongMaterial({
    map: Textures.wood,
    color: 0xe3943c,
    specular: new THREE.Color(0x553311),
    shininess: 35
  });
  const sashWhiteMat = new THREE.MeshPhongMaterial({
    color: 0xf4efe4,
    specular: new THREE.Color(0x666666),
    shininess: 40
  });
  const latchMat = new THREE.MeshPhongMaterial({
    color: 0xb8c0c8,
    specular: new THREE.Color(0xffffff),
    shininess: 80
  });
  windowGlassMat = new THREE.MeshBasicMaterial({
    map: Textures.windowGlass,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  const curtainMat = new THREE.MeshLambertMaterial({
    color: 0x4ca6db,
    side: THREE.DoubleSide
  });
  const rodMat = new THREE.MeshLambertMaterial({ color: 0x5c3c24 });

  sunBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffe89e,
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // Realistic Recessed 3D Classroom Windows with Casement Sashes, Glass, Latches & Fluttering Curtains
  [-7.1, -2.9, 1.3].forEach((wz, wIdx) => {
    const winW = 2.95;
    const winH = 2.68;
    const winY = 2.72;

    // Deep Wooden Exterior/Interior Sill & Top Header Lintel
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, winW + 0.24), frameMat);
    sill.position.set(-5.94, winY - winH / 2 - 0.03, wz);
    sill.receiveShadow = true;
    scene.add(sill);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, winW + 0.22), frameMat);
    lintel.position.set(-5.96, winY + winH / 2 + 0.04, wz);
    scene.add(lintel);

    // Left & Right Outer Wood Trim Jambs
    [-winW / 2 - 0.04, winW / 2 + 0.04].forEach(dz => {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.38, winH + 0.08, 0.11), frameMat);
      jamb.position.set(-5.97, winY, wz + dz);
      scene.add(jamb);
    });

    // Inner White Casement Sash Frame + Center Mullion + Transom Bar (Casts Crisp Window Shadows!)
    const sashTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, winW - 0.04), sashWhiteMat);
    sashTop.position.set(-6.02, winY + winH / 2 - 0.06, wz);
    scene.add(sashTop);

    const sashBot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, winW - 0.04), sashWhiteMat);
    sashBot.position.set(-6.02, winY - winH / 2 + 0.06, wz);
    scene.add(sashBot);

    // Vertical Center Mullion + Two Outer Pane Dividers
    const mullionCenter = new THREE.Mesh(new THREE.BoxGeometry(0.13, winH - 0.06, 0.11), sashWhiteMat);
    mullionCenter.position.set(-6.01, winY, wz);
    mullionCenter.castShadow = true;
    scene.add(mullionCenter);

    [-0.72, 0.72].forEach(dz => {
      const subV = new THREE.Mesh(new THREE.BoxGeometry(0.08, winH - 0.1, 0.045), sashWhiteMat);
      subV.position.set(-6.02, winY, wz + dz);
      subV.castShadow = true;
      scene.add(subV);
    });

    // Horizontal Transom Bars (Upper Ventilator + Mid Bar)
    [0.45, -0.35].forEach(dy => {
      const barH = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, winW - 0.06), sashWhiteMat);
      barH.position.set(-6.01, winY + dy, wz);
      barH.castShadow = true;
      scene.add(barH);
    });

    // Metallic Window Handle Latch
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.03), latchMat);
    latch.position.set(-5.93, winY - 0.35, wz + 0.06);
    scene.add(latch);

    // Translucent Glossy Glass Pane (switches to Raindrop Glass in Rainy Mode!)
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.08, winH - 0.08), windowGlassMat);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-6.04, winY, wz);
    scene.add(glass);

    // Curtain Rod + Soft Side Curtains that gently flutter with classroom wind!
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, winW + 0.44, 8), rodMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(-5.76, winY + winH / 2 + 0.14, wz);
    scene.add(rod);

    [-1, 1].forEach((side) => {
      const curtainPivot = new THREE.Group();
      curtainPivot.position.set(-5.77, winY + winH / 2 + 0.12, wz + side * (winW / 2 - 0.16));
      // Gentle pleated fabric panel (3 thin folds)
      for (let p = 0; p < 3; p++) {
        const fold = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.38, 0.14), curtainMat);
        fold.position.set((p % 2) * 0.035, -1.19, side * (-0.14 + p * 0.12));
        curtainPivot.add(fold);
      }
      scene.add(curtainPivot);
      windowCurtains.push({ pivot: curtainPivot, phase: wIdx * 1.4 + (side > 0 ? 0.7 : 0) });
    });

    // Sunlit Window Rays
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.4), sunBeamMat);
    beam.position.set(-3.5, 1.9, wz + 0.3);
    beam.rotation.set(0.1, 0.14, -0.56);
    scene.add(beam);
    sunBeamMeshes.push(beam);
  });

  // --- LIVELY 3D OUTDOOR SCHOOLYARD SCENERY BEYOND WINDOWS ---
  buildOutdoorScenery();

  // --- FRONT GREEN CHALKBOARD WITH RICH HONEY-OAK FRAME ---
  const boardGroup = new THREE.Group();
  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.55, 2.25, 0.08),
    new THREE.MeshLambertMaterial({ map: Textures.chalkboard })
  );
  boardMesh.position.set(0, 2.55, -9.92);
  boardGroup.add(boardMesh);

  const boardFrameT = new THREE.Mesh(new THREE.BoxGeometry(5.84, 0.16, 0.18), frameMat);
  boardFrameT.position.set(0, 3.72, -9.88);
  boardGroup.add(boardFrameT);

  const boardFrameB = new THREE.Mesh(new THREE.BoxGeometry(5.92, 0.16, 0.26), frameMat);
  boardFrameB.position.set(0, 1.39, -9.84);
  boardGroup.add(boardFrameB);

  [-2.84, 2.84].forEach(fx => {
    const sideF = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.42, 0.18), frameMat);
    sideF.position.set(fx, 2.55, -9.88);
    boardGroup.add(sideF);
  });

  // White Chalk Sticks & Eraser on Chalk Tray
  const eraser = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.07, 0.1),
    new THREE.MeshLambertMaterial({ color: 0xf4efe2 })
  );
  eraser.position.set(-1.05, 1.50, -9.76);
  boardGroup.add(eraser);

  [0xffffff, 0xffd633].forEach((col, i) => {
    const chalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8),
      new THREE.MeshLambertMaterial({ color: col })
    );
    chalk.rotation.z = Math.PI / 2;
    chalk.position.set(-0.2 + i * 0.25, 1.485, -9.76);
    boardGroup.add(chalk);
  });
  scene.add(boardGroup);

  // --- VIBRANT GLOSSY RED ROUND WALL CLOCK ABOVE CHALKBOARD ---
  const clockGroup = new THREE.Group();
  clockGroup.position.set(0, 4.30, -9.88);
  const clockBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 0.12, 24),
    new THREE.MeshPhongMaterial({ color: 0xe62e20, specular: new THREE.Color(0xffaaaa), shininess: 65 })
  );
  clockBody.rotation.x = Math.PI / 2;
  clockGroup.add(clockBody);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 24),
    new THREE.MeshLambertMaterial({ map: Textures.clock })
  );
  clockFace.position.z = 0.065;
  clockGroup.add(clockFace);

  const handMat = new THREE.MeshBasicMaterial({ color: 0x2b2018 });
  clockHourHand = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.19, 0.01), handMat);
  clockHourHand.geometry.translate(0, 0.08, 0);
  clockHourHand.position.z = 0.075;
  clockGroup.add(clockHourHand);

  clockMinHand = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.27, 0.01), handMat);
  clockMinHand.geometry.translate(0, 0.12, 0);
  clockMinHand.position.z = 0.08;
  clockGroup.add(clockMinHand);

  const clockPin = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x2b2018 })
  );
  clockPin.position.z = 0.085;
  clockGroup.add(clockPin);
  scene.add(clockGroup);

  // --- FRAMED EDUCATIONAL POSTERS FLANKING CHALKBOARD ---
  function addFramedPoster(tex, x, y, z, ry) {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    pg.rotation.y = ry;

    const backing = new THREE.Mesh(new THREE.BoxGeometry(1.58, 2.02, 0.08), frameMat);
    pg.add(backing);

    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 1.86),
      new THREE.MeshLambertMaterial({ map: tex })
    );
    p.position.z = 0.045;
    pg.add(p);
    scene.add(pg);
  }
  addFramedPoster(Textures.posterSolar, -4.18, 2.65, -9.91, 0);
  addFramedPoster(Textures.posterShapes, 4.18, 2.65, -9.91, 0);
  addFramedPoster(Textures.posterABC, 5.91, 2.65, -5.6, -Math.PI / 2);

  // --- RICH CLASSROOM DETAILS: RIGHT-WALL DOOR, BULLETIN BOARD, BOOKSHELF & PLANTS ---
  buildClassroomDetails(frameMat);

  // --- VIBRANT CLASSROOM PENNANT BUNTING WITH GENTLY CURVING CORD ---
  const cordPts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = -5.6 + t * 11.2;
    const sag = Math.sin(t * Math.PI) * 0.42;
    cordPts.push(new THREE.Vector3(x, 4.55 - sag, -9.75));
  }
  const cordGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 22, 0.012, 5, false);
  scene.add(new THREE.Mesh(cordGeo, new THREE.MeshLambertMaterial({ color: 0x6e6050 })));

  const flagColors = [0x1b85f0, 0x20bf55, 0xffbe0b, 0xf03224, 0xffd000, 0x20bf55, 0xff8514, 0xf03224, 0xffd000, 0x1b85f0];
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    if (Math.abs(t - 0.5) < 0.05) continue;
    const fx = -5.4 + t * 10.8;
    const sag = Math.sin(t * Math.PI) * 0.42;

    const shape = new THREE.Shape();
    shape.moveTo(-0.22, 0);
    shape.lineTo(0.22, 0);
    shape.lineTo(0, -0.44);
    shape.closePath();

    const flagGeo = new THREE.ShapeGeometry(shape);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshLambertMaterial({
        color: flagColors[i % flagColors.length],
        side: THREE.DoubleSide
      })
    );
    flag.position.set(fx, 4.55 - sag, -9.74);
    scene.add(flag);
    pennantFlags.push({ mesh: flag, phase: i * 0.55 });
  }

  // --- SLEEK WHITE CEILING FANS (Framed Left & Right like Reference!) ---
  const fanPositions = [
    { x: -2.65, z: -1.6 },
    { x: 2.65, z: -1.6 },
    { x: 0, z: -6.2 }
  ];
  const fanMat = new THREE.MeshPhongMaterial({
    color: 0xf2ece0,
    specular: new THREE.Color(0x555555),
    shininess: 35
  });
  fanPositions.forEach((pos) => {
    const fan = new THREE.Group();
    fan.position.set(pos.x, roomH - 0.38, pos.z);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 8), fanMat);
    rod.position.y = 0.2;
    fan.add(rod);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.11, 14), fanMat);
    fan.add(hub);

    const blades = new THREE.Group();
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.022, 0.17), fanMat);
      blade.position.x = 0.64;
      blade.rotation.x = 0.12;
      const pivot = new THREE.Group();
      pivot.rotation.y = (b * Math.PI * 2) / 3;
      pivot.add(blade);
      blades.add(pivot);
    }
    fan.add(blades);
    scene.add(fan);
    ceilingFans.push(blades);
  });

  // --- TEACHER'S DESK AT FRONT LEFT (With Glossy Globe, Books & Pencil Cup!) ---
  buildTeacherDesk(-3.55, -8.35);

  // --- STUDENT WOODEN DESKS & BENCHES (Wide Glossy Center Aisle!) ---
  const deskSpecs = [
    // Back-Mid Row Left & Right (Framing the Bin!)
    { x: -2.25, z: -4.85, bagSide: -1, bagCol: 0xe8382a },
    { x:  2.25, z: -4.85, bagSide:  1, bagCol: 0x24bf58 },
    // Mid Row Far Left & Right
    { x: -2.65, z: -1.15, bagSide: -1, bagCol: 0xffb814 },
    { x:  2.65, z: -1.15, bagSide:  1, bagCol: 0x1e84f0 },
    // Foreground Side Desks Framing Left & Right Screen Edges
    { x: -2.45, z:  1.75, bagSide: -1, bagCol: 0xf04832 },
    { x:  2.45, z:  1.75, bagSide:  1, bagCol: 0x2da6eb }
  ];
  deskSpecs.forEach((s, idx) => buildStudentDesk(s.x, s.z, s.bagSide, s.bagCol, idx));

  // Player's Warm Wooden Desk in Immediate Bottom Foreground (Matching Reference!)
  buildPlayerFrontDesk();

  // --- FLOATING SUNLIT DUST MOTES (Lightweight Count) ---
  const dustCount = IS_MOBILE ? 36 : 55;
  const dustGeo = new THREE.BufferGeometry();
  dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 10.0;
    dustPositions[i * 3 + 1] = 0.4 + Math.random() * 4.0;
    dustPositions[i * 3 + 2] = -8.5 + Math.random() * 12.5;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfff4bd,
    size: 0.044,
    transparent: true,
    opacity: 0.52
  });
  dustParticles = new THREE.Points(dustGeo, dustMat);
  scene.add(dustParticles);

  // --- BUILD THE HERO 3D FLUTED BLUE DUSTBIN ---
  buildDustbin();

  // --- BUILD TRAVELING 3D WIND STREAM RIBBONS ---
  buildWindStreams();
}

// -----------------------------------------------------------------------
// LIVELY 3D OUTDOOR SCENERY (Trees, Schoolyard, Clouds, Birds, Rain)
// -----------------------------------------------------------------------
function buildOutdoorScenery() {
  // Wide Outdoor Sky Dome/Backdrop Plane (Swaps smoothly for Morning / Golden Hour / Rainy)
  outdoorSkyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 15),
    new THREE.MeshBasicMaterial({ map: Textures.outdoorMorning })
  );
  outdoorSkyMesh.rotation.y = Math.PI / 2;
  outdoorSkyMesh.position.set(-16.5, 4.2, -2.0);
  scene.add(outdoorSkyMesh);

  // Lush Schoolyard Ground & Compound Fence Wall Outside Windows
  const grassMat = new THREE.MeshLambertMaterial({ color: 0x5eb857 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 28), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-12.5, -0.15, -2.0);
  scene.add(ground);

  const fenceMat = new THREE.MeshLambertMaterial({ color: 0xe6d6bc });
  const fenceCapMat = new THREE.MeshLambertMaterial({ color: 0xc97b42 });
  const fenceWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 24), fenceMat);
  fenceWall.position.set(-11.4, 0.55, -2.0);
  scene.add(fenceWall);
  const fenceCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 24), fenceCapMat);
  fenceCap.position.set(-11.4, 1.25, -2.0);
  scene.add(fenceCap);

  // Distant Colorful School Wing & Flagpole Visible Through Windows
  const wingBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 3.2, 6.2),
    new THREE.MeshLambertMaterial({ color: 0xf2dfbe })
  );
  wingBody.position.set(-14.6, 1.45, -7.2);
  scene.add(wingBody);
  const wingRoof = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 1.5, 4),
    new THREE.MeshLambertMaterial({ color: 0xd95638 })
  );
  wingRoof.position.set(-14.6, 3.75, -7.2);
  wingRoof.rotation.y = Math.PI / 4;
  scene.add(wingRoof);

  // Schoolyard Flagpole with Waving Flag
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 4.6, 6),
    new THREE.MeshLambertMaterial({ color: 0xd8dce0 })
  );
  pole.position.set(-10.2, 2.15, -4.7);
  scene.add(pole);
  outdoorFlagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.45),
    new THREE.MeshLambertMaterial({ color: 0xff9824, side: THREE.DoubleSide })
  );
  outdoorFlagMesh.geometry.translate(0.42, 0, 0);
  outdoorFlagMesh.position.set(-10.2, 4.15, -4.7);
  outdoorFlagMesh.rotation.y = Math.PI / 2;
  scene.add(outdoorFlagMesh);

  // Stylized 3D Swaying Trees Outside Each Window (Shared Geometry = Fast!)
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7c4f2b });
  const leafMat1 = new THREE.MeshLambertMaterial({ color: 0x3ea84b });
  const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x5bc255 });
  const leafGeo = new THREE.IcosahedronGeometry(0.85, 1);

  const treeSpecs = [
    { x: -8.9, z: -8.4, s: 1.08 },
    { x: -9.6, z: -5.2, s: 0.94 },
    { x: -8.6, z: -2.4, s: 1.15 },
    { x: -9.8, z:  0.6, s: 0.98 },
    { x: -8.8, z:  3.2, s: 1.05 }
  ];
  treeSpecs.forEach((ts, idx) => {
    const tree = new THREE.Group();
    tree.position.set(ts.x, -0.1, ts.z);
    tree.scale.setScalar(ts.s);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.3, 7), trunkMat);
    trunk.position.y = 1.15;
    tree.add(trunk);

    const canopy = new THREE.Group();
    canopy.position.y = 2.65;
    const c1 = new THREE.Mesh(leafGeo, leafMat1);
    canopy.add(c1);
    const c2 = new THREE.Mesh(leafGeo, leafMat2);
    c2.scale.setScalar(0.75);
    c2.position.set(0.55, 0.35, 0.35);
    canopy.add(c2);
    const c3 = new THREE.Mesh(leafGeo, leafMat1);
    c3.scale.setScalar(0.72);
    c3.position.set(-0.48, 0.28, -0.4);
    canopy.add(c3);

    tree.add(canopy);
    scene.add(tree);
    outdoorTrees.push({ canopy, phase: idx * 1.15 });
  });

  // Fluffy 3D Drifting Clouds Outside Windows
  cloudMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const puffGeo = new THREE.SphereGeometry(0.65, 8, 8);
  for (let i = 0; i < 5; i++) {
    const cloud = new THREE.Group();
    cloud.position.set(-13.8 - (i % 2) * 1.2, 4.8 + (i % 3) * 0.55, -11 + i * 4.8);
    const p1 = new THREE.Mesh(puffGeo, cloudMaterial);
    const p2 = new THREE.Mesh(puffGeo, cloudMaterial);
    p2.scale.setScalar(0.78); p2.position.set(0, 0.15, 0.65);
    const p3 = new THREE.Mesh(puffGeo, cloudMaterial);
    p3.scale.setScalar(0.72); p3.position.set(0, 0.08, -0.62);
    cloud.add(p1, p2, p3);
    scene.add(cloud);
    outdoorClouds.push({ mesh: cloud, speed: 0.28 + (i % 3) * 0.12 });
  }

  // Animated Flying 3D Birds Past the Classroom Windows!
  outdoorBirdsGroup = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2b313a, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.24, 0.09);
  wingGeo.translate(0.12, 0, 0);

  for (let i = 0; i < 4; i++) {
    const bird = new THREE.Group();
    const leftW = new THREE.Mesh(wingGeo, birdMat);
    const rightW = new THREE.Mesh(wingGeo, birdMat);
    rightW.rotation.y = Math.PI;
    bird.add(leftW, rightW);
    bird.position.set(-10.5 - i * 0.7, 3.2 + (i % 2) * 0.65, -10 + i * 4.2);
    outdoorBirdsGroup.add(bird);
    outdoorBirds.push({
      group: bird,
      leftW,
      rightW,
      speed: 1.85 + i * 0.35,
      baseY: 2.95 + (i % 3) * 0.52,
      phase: i * 1.7
    });
  }
  scene.add(outdoorBirdsGroup);

  // Single-Draw-Call Slanted 3D Rain Streaks Outside Windows (Active in Rainy Mode)
  const rainCount = IS_MOBILE ? 75 : 120;
  rainPositions = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const rx = -6.45 - Math.random() * 4.5;
    const ry = Math.random() * 5.4;
    const rz = -9.5 + Math.random() * 14.5;
    rainPositions[i * 6 + 0] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx;
    rainPositions[i * 6 + 4] = ry - 0.38;
    rainPositions[i * 6 + 5] = rz + 0.09;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xd8ecff,
    transparent: true,
    opacity: 0.58
  });
  rainSystem = new THREE.LineSegments(rainGeo, rainMat);
  rainSystem.visible = false;
  scene.add(rainSystem);
}

// -----------------------------------------------------------------------
// RICH CLASSROOM DETAILS (Bookshelf, Door, Corkboard, Potted Plants, Chair)
// -----------------------------------------------------------------------
function buildClassroomDetails(woodFrameMat) {
  // 1. RIGHT-WALL CLASSROOM DOOR WITH FROSTED GLASS & ROOM SIGN "8-B"
  const doorGroup = new THREE.Group();
  doorGroup.position.set(5.94, 0, 1.55);
  doorGroup.rotation.y = -Math.PI / 2;

  const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.58, 0.1), woodFrameMat);
  doorTrim.position.y = 1.29;
  doorGroup.add(doorTrim);

  const doorLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(1.14, 2.46, 0.12),
    new THREE.MeshPhongMaterial({ map: Textures.wood, color: 0xc97b32, shininess: 32 })
  );
  doorLeaf.position.y = 1.23;
  doorGroup.add(doorLeaf);

  const doorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.72),
    new THREE.MeshBasicMaterial({ color: 0xd8eef8 })
  );
  doorGlass.position.set(0, 1.82, 0.068);
  doorGroup.add(doorGlass);

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 10),
    new THREE.MeshPhongMaterial({ color: 0xf0c243, specular: new THREE.Color(0xffffff), shininess: 85 })
  );
  knob.position.set(-0.42, 1.08, 0.1);
  doorGroup.add(knob);
  scene.add(doorGroup);

  // 2. RIGHT-WALL CORK BULLETIN / PINBOARD WITH STUDENT ART & TIMETABLE
  const pinGroup = new THREE.Group();
  pinGroup.position.set(5.93, 2.45, -2.05);
  pinGroup.rotation.y = -Math.PI / 2;
  const pinFrame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.65, 0.08), woodFrameMat);
  pinGroup.add(pinFrame);
  const pinFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.38, 1.48),
    new THREE.MeshLambertMaterial({ map: Textures.pinboard })
  );
  pinFace.position.z = 0.045;
  pinGroup.add(pinFace);
  scene.add(pinGroup);

  // 3. FRONT-RIGHT WOODEN BOOKSHELF STOCKED WITH BOOKS, BINS & GOLDEN TROPHY
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(4.82, 0, -9.15);

  const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.56, 0.08), woodFrameMat);
  shelfBack.position.set(0, 0.78, -0.22);
  shelfGroup.add(shelfBack);

  [-0.79, 0.79].forEach(sx => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.56, 0.48), woodFrameMat);
    side.position.set(sx, 0.78, 0);
    side.castShadow = true;
    shelfGroup.add(side);
  });
  [0.08, 0.56, 1.04, 1.52].forEach(sy => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.07, 0.48), woodFrameMat);
    plank.position.set(0, sy, 0);
    plank.receiveShadow = true;
    shelfGroup.add(plank);
  });

  // Rows of Colorful Books & Storage Cubes
  const bookCols = [0xe84838, 0x2692e8, 0xffc224, 0x32b85c, 0x9b5de5, 0xf27d24];
  [0.12, 0.60, 1.08].forEach((sy, rowIdx) => {
    for (let b = 0; b < 9; b++) {
      const bh = 0.28 + ((b + rowIdx) % 3) * 0.045;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, bh, 0.30),
        new THREE.MeshLambertMaterial({ color: bookCols[(b + rowIdx * 2) % bookCols.length] })
      );
      book.position.set(-0.64 + b * 0.155, sy + bh / 2, 0.02);
      if (b === 8) book.rotation.z = -0.18;
      shelfGroup.add(book);
    }
  });

  // Shiny Golden Class Trophy on Top of Bookshelf
  const goldMat = new THREE.MeshPhongMaterial({ color: 0xffc824, specular: new THREE.Color(0xfff5c0), shininess: 90 });
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.22), new THREE.MeshLambertMaterial({ color: 0x422a18 }));
  tBase.position.set(-0.32, 1.60, 0);
  shelfGroup.add(tBase);
  const tCup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.06, 0.24, 12), goldMat);
  tCup.position.set(-0.32, 1.77, 0);
  shelfGroup.add(tCup);

  // Cute Small Potted Plant on Bookshelf Top
  const miniPot = createPottedPlant(0.55);
  miniPot.position.set(0.42, 1.56, 0.02);
  shelfGroup.add(miniPot);

  scene.add(shelfGroup);
  registerBoxCollider(3.98, 0, -9.45, 5.66, 1.60, -8.85, 'desk');

  // 4. LUSH FLOOR POTTED PLANTS IN FRONT-LEFT & RIGHT CLASSROOM CORNERS
  const plantFL = createPottedPlant(1.15);
  plantFL.position.set(-5.25, 0, -9.05);
  scene.add(plantFL);

  const plantMidR = createPottedPlant(0.95);
  plantMidR.position.set(5.32, 0, -4.15);
  scene.add(plantMidR);

  // 5. TEACHER'S WOODEN CHAIR BEHIND TEACHER DESK
  const chair = new THREE.Group();
  chair.position.set(-3.55, 0, -9.12);
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.52), woodFrameMat);
  cSeat.position.y = 0.48;
  chair.add(cSeat);
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.06), woodFrameMat);
  cBack.position.set(0, 0.78, -0.23);
  chair.add(cBack);
  [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(([cx, cz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.48, 7), woodFrameMat);
    leg.position.set(cx, 0.24, cz);
    chair.add(leg);
  });
  scene.add(chair);

  // 6. WALL INTERCOM SPEAKER & SCHOOL BELL ABOVE CHALKBOARD CORNER
  const spk = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.32, 0.16),
    new THREE.MeshLambertMaterial({ color: 0xe6dcc8 })
  );
  spk.position.set(4.55, 4.25, -9.88);
  scene.add(spk);
  const spkGrill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.22),
    new THREE.MeshBasicMaterial({ color: 0x5c534a })
  );
  spkGrill.position.set(4.55, 4.25, -9.79);
  scene.add(spkGrill);
}

function createPottedPlant(scale = 1.0) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.17, 0.38, 12),
    new THREE.MeshLambertMaterial({ color: 0xc96134 })
  );
  pot.position.y = 0.19;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(0.21, 10),
    new THREE.MeshLambertMaterial({ color: 0x4a311e })
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.375;
  g.add(soil);

  const leafMatA = new THREE.MeshLambertMaterial({ color: 0x2ea348, side: THREE.DoubleSide });
  const leafMatB = new THREE.MeshLambertMaterial({ color: 0x4bc45e, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 5), i % 2 === 0 ? leafMatA : leafMatB);
    leaf.position.set(Math.cos(a) * 0.12, 0.58 + (i % 2) * 0.08, Math.sin(a) * 0.12);
    leaf.rotation.set(Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45);
    g.add(leaf);
  }
  g.add(createContactShadow(0.32, 0.55));
  g.scale.setScalar(scale);
  return g;
}

// -----------------------------------------------------------------------
// TRAVELING 3D WIND STREAM RIBBONS (Shows Live Wind Speed & Direction!)
// -----------------------------------------------------------------------
function buildWindStreams() {
  const count = IS_MOBILE ? 12 : 16;
  const ribbonGeo = new THREE.PlaneGeometry(1.15, 0.075, 6, 1);
  const pos = ribbonGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setY(i, pos.getY(i) + Math.sin(x * 3.8) * 0.04);
  }

  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: Textures.windRibbon,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(ribbonGeo, mat);
    mesh.position.set(
      (Math.random() - 0.5) * 9.0,
      0.75 + Math.random() * 2.5,
      -7.5 + Math.random() * 10.5
    );
    scene.add(mesh);
    windStreams.push({
      mesh,
      life: Math.random(),
      speedMul: 0.78 + Math.random() * 0.48,
      baseY: mesh.position.y,
      phase: Math.random() * Math.PI * 2
    });
  }
}

// -----------------------------------------------------------------------
// ATMOSPHERE / TIME-OF-DAY PRESETS (Morning, Golden Hour, Rainy)
// -----------------------------------------------------------------------
const WEATHER_PRESETS = {
  morning: {
    icon: '☀️',
    bg: 0xe8d9be,
    fog: 0xe8d9be,
    exposure: 0.90,
    hemiSky: 0xfff5e0,
    hemiGround: 0x6b533b,
    hemiInt: 0.37,
    sunColor: 0xffe6ad,
    sunInt: 1.24,
    sunPos: [-9.5, 6.2, 1.8],
    fillColor: 0xd4ebff,
    fillInt: 0.23,
    interiorInt: 0.0,
    beamColor: 0xffe89e,
    beamOp: 0.065,
    downlight: 0xfff7d6,
    cloudColor: 0xffffff,
    showRain: false,
    showBirds: true
  },
  golden: {
    icon: '🌅',
    bg: 0xe3be94,
    fog: 0xe3be94,
    exposure: 0.92,
    hemiSky: 0xffcf94,
    hemiGround: 0x5c3b2e,
    hemiInt: 0.35,
    sunColor: 0xff9f45,
    sunInt: 1.42,
    sunPos: [-10.8, 3.6, 3.0],
    fillColor: 0xffc68f,
    fillInt: 0.22,
    interiorInt: 0.18,
    beamColor: 0xffb357,
    beamOp: 0.115,
    downlight: 0xffe49e,
    cloudColor: 0xffd2a6,
    showRain: false,
    showBirds: true
  },
  rainy: {
    icon: '🌧️',
    bg: 0xb6c4cf,
    fog: 0xb6c4cf,
    exposure: 0.94,
    hemiSky: 0xc4d6e8,
    hemiGround: 0x454d57,
    hemiInt: 0.42,
    sunColor: 0x9ec4e8,
    sunInt: 0.56,
    sunPos: [-8.5, 5.8, 1.4],
    fillColor: 0x9eb8d4,
    fillInt: 0.18,
    interiorInt: 0.85,
    beamColor: 0xc2d8eb,
    beamOp: 0.0,
    downlight: 0xfff1ba,
    cloudColor: 0x7b8c9c,
    showRain: true,
    showBirds: false
  }
};

function applyWeather(mode, savePref = true) {
  const preset = WEATHER_PRESETS[mode] || WEATHER_PRESETS.morning;
  gameState.weather = mode;

  if (scene) {
    scene.background.setHex(preset.bg);
    if (scene.fog) scene.fog.color.setHex(preset.fog);
  }
  if (renderer) renderer.toneMappingExposure = preset.exposure;

  if (hemiLight) {
    hemiLight.color.setHex(preset.hemiSky);
    hemiLight.groundColor.setHex(preset.hemiGround);
    hemiLight.intensity = preset.hemiInt;
  }
  if (sunLight) {
    sunLight.color.setHex(preset.sunColor);
    sunLight.intensity = preset.sunInt;
    sunLight.position.set(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]);
  }
  if (fillLight) {
    fillLight.color.setHex(preset.fillColor);
    fillLight.intensity = preset.fillInt;
  }
  if (interiorWarmLight) {
    interiorWarmLight.intensity = preset.interiorInt;
  }
  if (sunBeamMat) {
    sunBeamMat.color.setHex(preset.beamColor);
    sunBeamMat.opacity = preset.beamOp;
    sunBeamMeshes.forEach(m => { m.visible = preset.beamOp > 0.005; });
  }
  if (downlightGlowMat) {
    downlightGlowMat.color.setHex(preset.downlight);
  }
  if (outdoorSkyMesh) {
    outdoorSkyMesh.material.map =
      mode === 'golden' ? Textures.outdoorGolden :
      mode === 'rainy' ? Textures.outdoorRainy : Textures.outdoorMorning;
    outdoorSkyMesh.material.needsUpdate = true;
  }
  if (windowGlassMat) {
    windowGlassMat.map = mode === 'rainy' ? Textures.windowGlassRain : Textures.windowGlass;
    windowGlassMat.opacity = mode === 'rainy' ? 0.88 : 0.72;
    windowGlassMat.needsUpdate = true;
  }
  if (cloudMaterial) {
    cloudMaterial.color.setHex(preset.cloudColor);
  }
  if (rainSystem) {
    rainSystem.visible = preset.showRain;
  }
  if (outdoorBirdsGroup) {
    outdoorBirdsGroup.visible = preset.showBirds;
  }

  // Sync UI Chips & HUD Cycle Icon
  document.querySelectorAll('.weather-chip').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.weather === mode);
  });


  sound.setWeather(mode);

  if (savePref) {
    try { localStorage.setItem(STORAGE_PREFIX + 'weather', mode); } catch (e) { /* ignore */ }
  }
}

function registerBoxCollider(minX, minY, minZ, maxX, maxY, maxZ, surface = 'desk') {
  deskColliders.push({ minX, minY, minZ, maxX, maxY, maxZ, surface });
}

function buildTeacherDesk(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const woodMat = new THREE.MeshPhongMaterial({
    map: Textures.wood,
    color: 0xe3963c,
    specular: new THREE.Color(0x553311),
    shininess: 38
  });
  const darkWood = new THREE.MeshLambertMaterial({ color: 0xa65e20 });

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 1.05), woodMat);
  top.position.y = 0.85;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.8, 0.88), darkWood);
  body.position.y = 0.4;
  body.castShadow = true;
  g.add(body);

  // Glossy Vibrant Blue-and-Green Classroom World Globe
  const globeStand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.07, 12), darkWood);
  globeStand.position.set(-0.68, 0.935, 0.05);
  g.add(globeStand);
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 16, 16),
    new THREE.MeshPhongMaterial({ color: 0x1888e8, specular: new THREE.Color(0x99ddff), shininess: 70 })
  );
  globe.position.set(-0.68, 1.17, 0.05);
  g.add(globe);
  const land = new THREE.Mesh(
    new THREE.SphereGeometry(0.194, 12, 12, 0.4, 1.3, 0.8, 1.2),
    new THREE.MeshLambertMaterial({ color: 0x35c95c })
  );
  land.position.copy(globe.position);
  g.add(land);

  // Stack of Colorful Textbooks
  [0x1e74d4, 0x2bc45d, 0xff9d24].forEach((c, i) => {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.055, 0.26),
      new THREE.MeshLambertMaterial({ color: c })
    );
    book.position.set(0.24, 0.928 + i * 0.056, 0.02);
    book.rotation.y = (i - 1) * 0.08;
    g.add(book);
  });

  // Wooden Pencil Cup Filled with Colorful Pencils
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.06, 0.16, 12),
    new THREE.MeshLambertMaterial({ color: 0xd98a38 })
  );
  cup.position.set(0.68, 0.98, 0.06);
  g.add(cup);
  [0xf03e26, 0xffcc1a, 0x1e96f0, 0x26bf59].forEach((col, i) => {
    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6),
      new THREE.MeshLambertMaterial({ color: col })
    );
    pen.position.set(0.66 + (i - 1.5) * 0.018, 1.05, 0.05 + (i % 2) * 0.02);
    pen.rotation.z = (i - 1.5) * 0.14;
    g.add(pen);
  });

  scene.add(g);
  registerBoxCollider(x - 1.07, 0, z - 0.53, x + 1.07, 0.9, z + 0.53, 'desk');
}

// Shared Desk Materials (Massive Draw-Call / Shader State Optimization!)
let sharedDeskWoodMat = null;
let sharedDeskLegMat = null;

function buildStudentDesk(x, z, bagSide, bagCol, seed) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  if (!sharedDeskWoodMat) {
    sharedDeskWoodMat = new THREE.MeshPhongMaterial({
      map: Textures.wood,
      specular: new THREE.Color(0x664018),
      shininess: 42
    });
    sharedDeskLegMat = new THREE.MeshPhongMaterial({
      color: 0x353f4a,
      specular: new THREE.Color(0x667788),
      shininess: 50
    });
  }

  // Smooth Honey-Oak Desk Top
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.075, 0.72), sharedDeskWoodMat);
  top.position.y = 0.78;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Under-desk wooden cubby apron
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.58), sharedDeskWoodMat);
  shelf.position.y = 0.67;
  g.add(shelf);

  // 4 Sleek Charcoal Tubular Legs
  const legOffsets = [[-0.62, -0.28], [0.62, -0.28], [-0.62, 0.28], [0.62, 0.28]];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.76, 8), sharedDeskLegMat);
    leg.position.set(lx, 0.38, lz);
    leg.castShadow = true;
    g.add(leg);
  });

  // Rich Grounded Contact Shadow under entire Desk/Bench
  const deskShadow = createContactShadow(1.05, 0.62);
  deskShadow.position.set(0, 0.008, 0.22);
  g.add(deskShadow);

  // Student Bench (+Z side) with Slatted Backrest
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.065, 0.38), sharedDeskWoodMat);
  seat.position.set(0, 0.46, 0.58);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.28, 0.055), sharedDeskWoodMat);
  backrest.position.set(0, 0.76, 0.75);
  backrest.castShadow = true;
  g.add(backrest);

  [[-0.58, 0.45], [0.58, 0.45], [-0.58, 0.73], [0.58, 0.73]].forEach(([bx, bz]) => {
    const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 8), sharedDeskLegMat);
    bLeg.position.set(bx, 0.23, bz);
    g.add(bLeg);
  });
  [-0.58, 0.58].forEach((bx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), sharedDeskLegMat);
    post.position.set(bx, 0.62, 0.75);
    g.add(post);
  });

  // Vibrant Colorful School Backpack hanging cleanly on side of desk
  const bag = new THREE.Group();
  bag.position.set(bagSide * 0.78, 0.44, 0.02);
  const bagBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.44, 0.34),
    new THREE.MeshLambertMaterial({ color: bagCol })
  );
  bagBody.castShadow = true;
  bag.add(bagBody);
  const pocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.22, 0.24),
    new THREE.MeshLambertMaterial({ color: 0xf7efe0 })
  );
  pocket.position.set(bagSide * 0.11, -0.07, 0);
  bag.add(pocket);
  g.add(bag);

  // Lively Desk Stationery (Notebooks, Pencil Box, Pencil & Water Bottle — lightweight!)
  const nbColors = [0x2692e8, 0xf25c42, 0x32b85c, 0xffbe24, 0x9b5de5, 0x1cb8a8];
  const nb = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.032, 0.24),
    new THREE.MeshLambertMaterial({ color: nbColors[seed % nbColors.length] })
  );
  nb.position.set(bagSide * 0.24, 0.834, -0.05);
  nb.rotation.y = (seed % 2 === 0 ? 1 : -1) * 0.14;
  g.add(nb);

  const pBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.048, 0.095),
    new THREE.MeshLambertMaterial({ color: nbColors[(seed + 2) % nbColors.length] })
  );
  pBox.position.set(-bagSide * 0.34, 0.842, -0.15);
  pBox.rotation.y = 0.08;
  g.add(pBox);

  const pencil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6),
    new THREE.MeshLambertMaterial({ color: 0xffcc1a })
  );
  pencil.rotation.z = Math.PI / 2;
  pencil.rotation.y = 0.22;
  pencil.position.set(bagSide * 0.02, 0.826, 0.12);
  g.add(pencil);

  if (seed % 2 === 0) {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.048, 0.22, 10),
      new THREE.MeshPhongMaterial({ color: nbColors[(seed + 4) % nbColors.length], shininess: 65 })
    );
    bottle.position.set(-bagSide * 0.54, 0.925, -0.18);
    g.add(bottle);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 0.04, 8),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    cap.position.set(-bagSide * 0.54, 1.05, -0.18);
    g.add(cap);
  }

  scene.add(g);

  registerBoxCollider(x - 0.71, 0, z - 0.36, x + 0.71, 0.82, z + 0.36, 'desk');
  registerBoxCollider(x - 0.68, 0, z + 0.39, x + 0.68, 0.50, z + 0.78, 'desk');
}

function buildPlayerFrontDesk() {
  const woodMat = sharedDeskWoodMat || new THREE.MeshPhongMaterial({
    map: Textures.wood,
    specular: new THREE.Color(0x664018),
    shininess: 42
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.82), woodMat);
  top.position.set(0, 0.86, 4.18);
  top.receiveShadow = true;
  scene.add(top);

  // Crisp Stack of Ruled Notebook Pages on Bottom-Left of Foreground Desk
  const nb = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.025, 0.44),
    new THREE.MeshLambertMaterial({ map: Textures.paper })
  );
  nb.position.set(-0.52, 0.915, 4.12);
  nb.rotation.y = 0.06;
  nb.receiveShadow = true;
  scene.add(nb);
}

function buildDustbin() {
  dustbinGroup = new THREE.Group();

  const rBot = BIN_PARAMS.rBottom;
  const rTop = BIN_PARAMS.rTop;
  const h = BIN_PARAMS.height;

  // 1. VIBRANT 3D FLUTED / RIBBED BLUE CLASSROOM DUSTBIN (Optimized 48 segs!)
  const radialSegs = 48;
  const outerGeo = new THREE.CylinderGeometry(rTop, rBot, h, radialSegs, 2, true);
  const posAttr = outerGeo.attributes.position;
  const fluteCount = 16;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const ang = Math.atan2(vz, vx);
    const rad = Math.hypot(vx, vz);
    const yNorm = (vy + h / 2) / h;
    const fluteMask = Math.sin(Math.max(0, Math.min(1, yNorm)) * Math.PI);
    const fluteWave = Math.cos(ang * fluteCount) * 0.016 * (0.35 + 0.65 * fluteMask);
    const newR = rad + fluteWave;
    posAttr.setX(i, Math.cos(ang) * newR);
    posAttr.setZ(i, Math.sin(ang) * newR);
  }
  outerGeo.computeVertexNormals();

  const outerMat = new THREE.MeshPhongMaterial({
    color: 0x0f82e8,
    specular: new THREE.Color(0x9ed8ff),
    shininess: 72,
    side: THREE.FrontSide
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.position.y = h / 2;
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  dustbinGroup.add(outerMesh);

  // Deep Rich Navy Interior Wall
  const innerGeo = new THREE.CylinderGeometry(rTop - 0.016, rBot - 0.016, h - 0.01, 24, 1, true);
  const innerMat = new THREE.MeshLambertMaterial({
    color: 0x0b3a69,
    side: THREE.BackSide
  });
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.position.y = h / 2;
  dustbinGroup.add(innerMesh);

  // Dark Interior Floor inside Bin
  const bottomDisk = new THREE.Mesh(
    new THREE.CircleGeometry(rBot, 20),
    new THREE.MeshLambertMaterial({ color: 0x072442 })
  );
  bottomDisk.rotation.x = -Math.PI / 2;
  bottomDisk.position.y = 0.02;
  dustbinGroup.add(bottomDisk);

  // Thick Smooth Rounded Light-Grey Molded Top Rim
  const rimGeo = new THREE.TorusGeometry(rTop, BIN_PARAMS.rimTube, 14, 36);
  const rimMat = new THREE.MeshPhongMaterial({
    color: 0xd0d8e2,
    specular: new THREE.Color(0xffffff),
    shininess: 68
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = h;
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  dustbinGroup.add(rimMesh);

  // Crisp Golden-Yellow Target Ring Painted on Floor Around Bin
  const targetGeo = new THREE.RingGeometry(rTop + 0.08, rTop + 0.135, 36);
  const targetMat = new THREE.MeshBasicMaterial({
    color: 0xffc41a,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide
  });
  binTargetRing = new THREE.Mesh(targetGeo, targetMat);
  binTargetRing.rotation.x = -Math.PI / 2;
  binTargetRing.position.y = 0.014;
  dustbinGroup.add(binTargetRing);

  // Rich Grounded Soft Contact Shadow Directly Beneath Dustbin
  dustbinGroup.add(createContactShadow(rBot * 2.1, 0.88));

  // Realistic Crumpled Paper Balls Resting Around the Bin (with Contact Shadows!)
  const scatterOffsets = [
    { x: -0.52, z:  0.22, s: 0.76 },
    { x:  0.54, z:  0.18, s: 0.74 },
    { x: -0.45, z: -1.15, s: 0.80 },
    { x:  0.12, z: -1.65, s: 0.72 }
  ];
  scatterOffsets.forEach((off, idx) => {
    const r = 0.13 * off.s;
    const b = createCrumpledPaperMesh(r, idx + 17);
    b.position.set(off.x, r * 0.92, off.z);
    dustbinGroup.add(b);
    const sh = createContactShadow(r * 1.75, 0.72);
    sh.position.set(off.x, 0.01, off.z);
    dustbinGroup.add(sh);
  });

  scene.add(dustbinGroup);
}

