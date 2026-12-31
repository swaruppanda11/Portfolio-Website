// Decorative hero scene. All page content lives in index.html, so if this file
// or WebGL fails to load the site still works.
import * as THREE from 'three';

const hero = document.getElementById('hero');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.getElementById('stage'); // fixed layer behind the whole page
let viewW = stage.clientWidth;
let viewH = stage.clientHeight;

// ── Renderer ──────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(viewW, viewH);
renderer.setClearColor(0x000000);
stage.prepend(renderer.domElement);

// ── Scene / Camera ────────────────────────────────────────
const scene  = new THREE.Scene();
scene.fog    = new THREE.FogExp2(0x000000, 0.042);
const BASE_FOV = 55;
const HALF_FOV = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
let   baseZ    = 9; // resting camera distance, set by fitCamera
const camera = new THREE.PerspectiveCamera(BASE_FOV, viewW / viewH, 0.1, 300);
camera.position.set(0, 0.3, 9);

// Pull the camera back on narrow screens so all three nodes stay in view.
function fitCamera() {
  camera.aspect = viewW / viewH;
  camera.updateProjectionMatrix();
  baseZ = Math.max(9, 5.4 / (HALF_FOV * camera.aspect));
  scene.fog.density = 0.042 * 9 / baseZ;
}
fitCamera();

// ── Lights ────────────────────────────────────────────────
scene.add(new THREE.AmbientLight(0xffffff, 0.14));

const sunLight = new THREE.DirectionalLight(0xfff5d0, 1.8);
sunLight.position.set(4, 8, 5);
scene.add(sunLight);

// ── Sun visual ────────────────────────────────────────────
const sunSphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.55, 32, 32),
  new THREE.ShaderMaterial({
    fog: false,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vNormal  = normalize(normalMatrix * normal);
        vec4 mv  = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float d   = clamp(dot(vNormal, vViewDir), 0.0, 1.0);
        vec3 core = vec3(1.00, 0.98, 0.88); // bright white-yellow centre
        vec3 mid  = vec3(1.00, 0.70, 0.08); // orange-yellow
        vec3 limb = vec3(0.82, 0.16, 0.02); // deep red at edge
        vec3 col  = d > 0.5
          ? mix(mid,  core, (d - 0.5) * 2.0)
          : mix(limb, mid,  d * 2.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(sunSphere);
// Halo layers — colour shifts from yellow-orange outward to deep red
[
  { r: 1.8, color: 0xffcc33, op: 0.09 },
  { r: 2.8, color: 0xff7700, op: 0.05 },
  { r: 4.5, color: 0xff2200, op: 0.02 },
].forEach(({ r, color, op }) => {
  sunSphere.add(new THREE.Mesh(
    new THREE.SphereGeometry(r, 12, 12),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, fog: false })
  ));
});

// Per-section accent lights — positioned later
const ACCENT_COLORS = [0xff99aa, 0xaaccff, 0x2db87a];
const accentLights  = ACCENT_COLORS.map(c => {
  const l = new THREE.PointLight(c, 0.5, 10);
  scene.add(l);
  return l;
});

// ── Grid ──────────────────────────────────────────────────
const gridHelper = new THREE.GridHelper(80, 80, 0x18243a, 0x111a2a);
gridHelper.position.y = -3.4;
scene.add(gridHelper);

// ── Section definitions ───────────────────────────────────
const SECTIONS = [
  {
    label:    'SKILLS',
    geo:      new THREE.IcosahedronGeometry(0.92, 2),
    pos:      [-4.0, 0, -0.55],
    rSpeed:   [0.002, 0.003],
    ringCol:  ACCENT_COLORS[0],
    target:   'skills',
  },
  {
    label:    'PROJECTS',
    geo:      new THREE.OctahedronGeometry(0.92, 2),
    pos:      [0, 0.15, 0.35],
    rSpeed:   [0.0025, 0.002],
    ringCol:  ACCENT_COLORS[1],
    target:   'projects',
  },
  {
    label:    'CONTACT',
    geo:      new THREE.TorusGeometry(0.62, 0.21, 7, 14),
    pos:      [4.0, -0.08, -0.35],
    rSpeed:   [0.0015, 0.0035],
    ringCol:  ACCENT_COLORS[2],
    target:   'contact',
  },
];

// ── Main meshes ───────────────────────────────────────────
const meshes = SECTIONS.map((s, i) => {
  const mat  = new THREE.MeshStandardMaterial({
    color:       s.ringCol,
    emissive:    s.ringCol,
    emissiveIntensity: 0.09,
    wireframe:   true,
    transparent: true,
    opacity:     0,
  });
  const mesh = new THREE.Mesh(s.geo, mat);
  mesh.position.set(...s.pos);
  mesh.userData.section = s;
  mesh.userData.idx     = i;
  scene.add(mesh);

  // Glow layer — slightly larger copy to simulate line thickness
  const glowMat = new THREE.MeshStandardMaterial({
    color: s.ringCol, emissive: s.ringCol, emissiveIntensity: 0.07,
    wireframe: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const glow = new THREE.Mesh(s.geo, glowMat);
  glow.scale.setScalar(1.045);
  mesh.add(glow);
  mesh.userData.glowMat = glowMat;

  // place accent light at this node
  accentLights[i].position.set(...s.pos);

  return mesh;
});

// ── Inner detail shapes (Skills & Projects only) ──────────
const innerShapes = [
  new THREE.IcosahedronGeometry(0.48, 0),
  new THREE.OctahedronGeometry(0.48, 0),
].map((geo, i) => {
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color:       SECTIONS[i].ringCol,
    wireframe:   true,
    transparent: true,
    opacity:     0.18,
  }));
  mesh.position.set(...SECTIONS[i].pos);
  scene.add(mesh);
  return mesh;
});

// ── Orbit rings ───────────────────────────────────────────
SECTIONS.forEach(s => {
  const mkRing = (radius, tube, rotX, rotZ, opacity) => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 4, 56),
      new THREE.MeshBasicMaterial({ color: s.ringCol, transparent: true, opacity })
    );
    m.position.set(...s.pos);
    m.rotation.x = rotX;
    m.rotation.z = rotZ;
    scene.add(m);
    return m;
  };
  s.rings = [
    mkRing(1.52, 0.006, Math.PI * 0.35, 0,            0.13),
    mkRing(1.72, 0.005, 0,              Math.PI * 0.2, 0.09),
  ];
});


// ── Mini satellites ───────────────────────────────────────
const satellites = [];
SECTIONS.forEach(s => {
  for (let j = 0; j < 3; j++) {
    const sat = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.07, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.45 })
    );

    // Random orbital plane via two perpendicular basis vectors
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    const u1 = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi)
    ).normalize();
    const ref = Math.abs(u1.y) < 0.9
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(1, 0, 0);
    const u2 = new THREE.Vector3().crossVectors(u1, ref).normalize();

    sat.userData = {
      center: new THREE.Vector3(...s.pos),
      angle:  Math.random() * Math.PI * 2,
      r:      1.4 + Math.random() * 0.7,
      speed:  (0.18 + Math.random() * 0.38) * (Math.random() < 0.5 ? 1 : -1),
      u1, u2,
    };
    scene.add(sat);
    satellites.push(sat);
  }
});

// ── Connection line ───────────────────────────────────────
const lineGeo = new THREE.BufferGeometry().setFromPoints(
  SECTIONS.map(s => new THREE.Vector3(...s.pos))
);
const connectionMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.04 });
scene.add(new THREE.Line(lineGeo, connectionMat));
const linePulse = new THREE.Mesh(
  new THREE.SphereGeometry(0.075, 12, 12),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
);
linePulse.visible = false;
scene.add(linePulse);

// ── Particles ─────────────────────────────────────────────
const pArr = new Float32Array(1600 * 3);
for (let i = 0; i < pArr.length; i++) pArr[i] = (Math.random() - 0.5) * 55;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
scene.add(new THREE.Points(pGeo,
  new THREE.PointsMaterial({ color: 0xffffff, size: 0.022, transparent: true, opacity: 0.28 })
));

// ── Stars (background, fog-independent) ───────────────────
// The final layer sits near the nodes, so its depth supplies the parallax.
const starParallax = [0.08, 0.2, 0.35, 0.6, 0.85, 0];
const starLayers = [
  { count: 2500, size: 1.4, baseOp: 0.72, speed: 0.35, phase: 0.00 },
  { count:  500, size: 1.0, baseOp: 0.60, speed: 0.50, phase: 1.05 },
  { count: 1200, size: 0.9, baseOp: 0.50, speed: 0.65, phase: 2.09 },
  { count:  360, size: 1.6, baseOp: 0.72, speed: 0.40, phase: 3.14 },
  { count:  600, size: 2.1, baseOp: 0.95, speed: 0.22, phase: 4.19 },
  { count:  240, size: 1.4, baseOp: 0.45, speed: 0.40, phase: 5.20, near: true },
];

// Star spectral colour palette (weighted toward white)
function starColor() {
  const r = Math.random();
  if (r < 0.55) return [1.00, 1.00, 1.00];               // white
  if (r < 0.70) return [0.72, 0.82, 1.00];               // blue-white (O/B)
  if (r < 0.82) return [1.00, 0.95, 0.78];               // warm yellow (G)
  if (r < 0.92) return [1.00, 0.80, 0.45];               // orange (K)
  return              [1.00, 0.55, 0.35];                 // red (M)
}

const starMats   = [];
const starPoints = [];   // stored for parallax animation

starLayers.forEach((sl, li) => {
  const pos = new Float32Array(sl.count * 3);
  const col = new Float32Array(sl.count * 3);
  for (let i = 0; i < sl.count; i++) {
    if (sl.near) {
      pos[i*3]   = (Math.random() - 0.5) * 70;
      pos[i*3+1] = (Math.random() - 0.5) * 42;
      pos[i*3+2] = -14 - Math.random() * 16;
    } else {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      const r    = 110 + Math.random() * 60;
      pos[i*3]   = r * Math.sin(phi) * Math.cos(theta);
      pos[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i*3+2] = r * Math.cos(phi);
    }
    const [cr, cg, cb] = starColor();
    col[i*3] = cr; col[i*3+1] = cg; col[i*3+2] = cb;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color',    new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    vertexColors: true,
    size: sl.size,
    sizeAttenuation: false,
    transparent: true,
    opacity: sl.baseOp,
    fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  starPoints.push(pts);
  starMats.push({ mat, pts, baseOp: sl.baseOp, speed: sl.speed, phase: sl.phase, pos, basePos: pos.slice() });
});

// ── Black hole / gravitational lens ──────────────────────
const blackHoleTexture = new THREE.TextureLoader().load('black-hole.webp');
blackHoleTexture.colorSpace = THREE.SRGBColorSpace;

const blackHole = new THREE.Mesh(
  new THREE.PlaneGeometry(56, 28),
  new THREE.MeshBasicMaterial({
    map: blackHoleTexture,
    transparent: true, depthWrite: false, fog: false,
  })
);
blackHole.renderOrder = -2;
scene.add(blackHole);

// Animated gas sits on top of the static lens; only this smaller texture changes.
const flowCanvas = document.createElement('canvas');
flowCanvas.width = 768;
flowCanvas.height = 384;
const flow = flowCanvas.getContext('2d');
const flowTexture = new THREE.CanvasTexture(flowCanvas);
const flowingGas = new THREE.Mesh(
  blackHole.geometry,
  new THREE.MeshBasicMaterial({
    map: flowTexture, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false,
  })
);
flowingGas.renderOrder = -1;
blackHole.add(flowingGas);

function drawFlow(seconds) {
  flow.setTransform(1, 0, 0, 1, 0, 0);
  flow.clearRect(0, 0, 768, 384);
  flow.translate(384, 192);
  flow.scale(0.75, 0.75);
  flow.shadowColor = '#ff7426';
  flow.shadowBlur = 10;
  for (let i = 0; i < 44; i++) {
    const x = ((i * 173 + seconds * (30 + i % 5 * 10)) % 1040) - 520;
    const lane = (i % 9 - 4) * 4;
    const y = 34 - x * 0.074 + lane * (1 - Math.abs(x) / 700);
    flow.beginPath();
    flow.moveTo(x, y);
    flow.quadraticCurveTo(x + 20, y - 2, x + 48, y - 3.5);
    flow.strokeStyle = x > 15 ? '#ffe6a0' : '#ff7026';
    flow.globalAlpha = Math.max(0, Math.min(0.65, (490 - Math.abs(x)) / 85)) * (0.5 + i % 4 * 0.15);
    flow.lineWidth = i % 6 === 0 ? 2.5 : 1.2;
    flow.stroke();
  }
  for (let i = 0; i < 15; i++) {
    const a = Math.PI + ((i * 0.71 + seconds * 0.32) % Math.PI);
    flow.beginPath();
    flow.ellipse(0, 6, 136 + i % 4 * 3, 95 + i % 4 * 2, 0, a, a + 0.1);
    flow.strokeStyle = Math.cos(a) > 0 ? '#ffe5a1' : '#ff762b';
    flow.globalAlpha = 0.25 + i % 3 * 0.13;
    flow.lineWidth = 1.8;
    flow.stroke();
  }
  flow.globalAlpha = 1;
  flowTexture.needsUpdate = true;
}
drawFlow(0);

// ── International Space Station ──────────────────────────
const iss = new THREE.Group();
iss.scale.setScalar(0.8);
const issHull = new THREE.MeshBasicMaterial({ color: 0xc4c9ce, fog: false });
const issTruss = new THREE.MeshBasicMaterial({ color: 0x707b86, fog: false });
const issFrame = new THREE.MeshBasicMaterial({ color: 0x9b673c, fog: false });
const issSolar = new THREE.MeshBasicMaterial({ color: 0x182b55, fog: false });
function addIssPart(geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  iss.add(part);
  return part;
}
addIssPart(new THREE.BoxGeometry(5.9, 0.09, 0.12), issTruss);
addIssPart(new THREE.CylinderGeometry(0.24, 0.24, 1.7, 10), issHull, 0, 0, 0.16);
addIssPart(new THREE.CylinderGeometry(0.22, 0.22, 1.7, 10), issHull, 0, 0, 0.12).rotation.z = Math.PI / 2;
for (const x of [-0.9, 0.9]) addIssPart(new THREE.BoxGeometry(0.55, 0.5, 0.45), issHull, x, 0, 0.12);
const solarFrameGeo = new THREE.BoxGeometry(0.7, 1.42, 0.03);
const solarCellGeo = new THREE.BoxGeometry(0.64, 1.36, 0.04);
for (const x of [-2.7, -1.95, 1.95, 2.7]) {
  for (const y of [-1.05, 1.05]) {
    addIssPart(solarFrameGeo, issFrame, x, y, -0.03);
    addIssPart(solarCellGeo, issSolar, x, y, 0);
  }
}
scene.add(iss);


// ── Space features ────────────────────────────────────────
// Helper: random point on the background sphere
function rndBgPos(rMin = 108, rMax = 158) {
  const th = Math.random() * Math.PI * 2;
  const ph = Math.acos(2 * Math.random() - 1);
  const r  = rMin + Math.random() * (rMax - rMin);
  return new THREE.Vector3(
    r * Math.sin(ph) * Math.cos(th),
    r * Math.sin(ph) * Math.sin(th),
    r * Math.cos(ph)
  );
}
// Helper: random perpendicular basis for a plane
function rndBasis() {
  const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
  const u1 = new THREE.Vector3(Math.sin(ph)*Math.cos(th), Math.sin(ph)*Math.sin(th), Math.cos(ph)).normalize();
  const ref = Math.abs(u1.y) < 0.9 ? new THREE.Vector3(0,1,0) : new THREE.Vector3(1,0,0);
  const u2 = new THREE.Vector3().crossVectors(u1, ref).normalize();
  const u3 = new THREE.Vector3().crossVectors(u1, u2).normalize();
  return { u1, u2, u3 };
}

// — Star clusters (globular, warm yellow-white) —
for (let c = 0; c < 4; c++) {
  const cen   = rndBgPos();
  const count = 70 + Math.floor(Math.random() * 60);
  const arr   = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const sp = 1.5 + Math.random() * 2.5;
    const u  = (Math.random()-0.5)*sp, v = (Math.random()-0.5)*sp, w = (Math.random()-0.5)*sp*0.6;
    arr[i*3] = cen.x+u; arr[i*3+1] = cen.y+v; arr[i*3+2] = cen.z+w;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({
    color: 0xfff5cc, size: 1.6, sizeAttenuation: false,
    transparent: true, opacity: 0.72, fog: false,
  })));
}

// — Distant galaxies: face-on spiral, inclined spiral, edge-on disk —
const galaxySites = [[-0.78, 0.58], [-0.68, -0.62], [0.76, 0.54]];
const galaxyColors = [0x91a5c1, 0xaaa2bb, 0xb7aba3];
const galaxyShapes = [
  { arms: 2, outer: 7,   core: 1.5, twist: 0.85, diskY: 0.9,  coreY: 0.9,  roll: 0.15, tilt: 0.1 },
  { arms: 3, outer: 5.5, core: 1.1, twist: 1.1,  diskY: 0.65, coreY: 0.8,  roll: -0.6, tilt: 0.35 },
  { arms: 0, outer: 8,   core: 1.4, twist: 0,    diskY: 0.12, coreY: 0.45, roll: 0.45, tilt: 0 },
];
const galaxyDepth = 180;
const galaxyGroups = [];
const galaxyGlowCanvas = document.createElement('canvas');
galaxyGlowCanvas.width = galaxyGlowCanvas.height = 64;
const galaxyGlowCtx = galaxyGlowCanvas.getContext('2d');
const galaxyGlow = galaxyGlowCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
galaxyGlow.addColorStop(0, 'rgba(255,245,221,0.3)');
galaxyGlow.addColorStop(0.22, 'rgba(255,214,170,0.07)');
galaxyGlow.addColorStop(1, 'rgba(255,190,155,0)');
galaxyGlowCtx.fillStyle = galaxyGlow;
galaxyGlowCtx.fillRect(0, 0, 64, 64);
const galaxyGlowTexture = new THREE.CanvasTexture(galaxyGlowCanvas);

for (let g = 0; g < galaxySites.length; g++) {
  const galaxy = new THREE.Group();
  const shape = galaxyShapes[g];
  const count = 700;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const armColor = new THREE.Color(galaxyColors[g]);
  const coreColor = new THREE.Color(0xc9b9aa);
  for (let i = 0; i < count; i++) {
    const core = i < 180;
    const radius = core ? Math.sqrt(Math.random()) * shape.core
      : 1.1 + Math.sqrt(Math.random()) * (shape.outer - 1.1);
    const angle = core || !shape.arms ? Math.random() * Math.PI * 2
      : (i % shape.arms) * Math.PI * 2 / shape.arms + radius * shape.twist
        + (Math.random() - Math.random()) * 0.35;
    const r = radius + (core ? 0 : (Math.random() - Math.random()) * (0.2 + radius * 0.1));
    pos[i*3] = Math.cos(angle) * r;
    pos[i*3+1] = Math.sin(angle) * r * (core ? shape.coreY : shape.diskY);
    pos[i*3+2] = (Math.random() - 0.5) * 0.4;
    const color = core ? coreColor : armColor;
    const light = core ? 0.7 + Math.random() * 0.3 : 0.45 + Math.random() * 0.5;
    col[i*3] = color.r * light;
    col[i*3+1] = color.g * light;
    col[i*3+2] = color.b * light;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  galaxy.add(new THREE.Points(geo, new THREE.PointsMaterial({
    vertexColors: true, size: 1.5, sizeAttenuation: false,
    transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false,
  })));
  const nucleus = new THREE.Sprite(new THREE.SpriteMaterial({
    map: galaxyGlowTexture, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false,
  }));
  nucleus.scale.set(3.3, 3.3, 1);
  galaxy.add(nucleus);
  galaxy.rotation.z = shape.roll;
  galaxy.rotation.x = shape.tilt;
  scene.add(galaxy);
  galaxyGroups.push(galaxy);
}
function placeGalaxies() {
  const halfHeight = HALF_FOV * (baseZ + galaxyDepth);
  galaxyGroups.forEach((galaxy, i) => galaxy.position.set(
    galaxySites[i][0] * halfHeight * camera.aspect,
    galaxySites[i][1] * halfHeight,
    -galaxyDepth
  ));
}
placeGalaxies();

// — Nebulae — spread evenly across the visible front hemisphere ——
// Camera looks toward -Z; theta spreads around screen, phi keeps within FOV
const nebulaPalette = [0x7a6cff, 0x9b6cff, 0x4aa8ff];
for (let n = 0; n < 5; n++) {
  const th  = (n / 5) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
  const ph  = 0.18 + Math.random() * 0.52; // 10°–40° from screen centre
  const r   = 115 + Math.random() * 28;
  const cen = new THREE.Vector3(
    r * Math.sin(ph) * Math.cos(th),
    r * Math.sin(ph) * Math.sin(th),
    -r * Math.cos(ph)              // negative Z always faces the camera
  );
  const { u1, u2, u3 } = rndBasis();
  const pillar = Math.random() > 0.4;
  // Two layers: tight core + wide soft halo
  [ { count: 160, sx: pillar?2:5,  sy: pillar?8:4,   sz: pillar?2:5,  size: 2.8, op: 0.16 },
    { count: 100, sx: pillar?4:9,  sy: pillar?14:7,  sz: pillar?4:8,  size: 4.5, op: 0.07 },
  ].forEach(({ count, sx, sy, sz, size, op }) => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = (Math.random()-0.5) * sx;
      const y = (Math.random()-0.5) * sy;
      const z = (Math.random()-0.5) * sz;
      arr[i*3]   = cen.x + u1.x*x + u3.x*y + u2.x*z;
      arr[i*3+1] = cen.y + u1.y*x + u3.y*y + u2.y*z;
      arr[i*3+2] = cen.z + u1.z*x + u3.z*y + u2.z*z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
      color: nebulaPalette[n % nebulaPalette.length],
      size, sizeAttenuation: false,
      transparent: true, opacity: op, fog: false,
    })));
  });
}

// ── Kuiper Belt ───────────────────────────────────────────
const kuiperCount  = 1600;
const kuiperPos    = new Float32Array(kuiperCount * 3);
const kuiperCol    = new Float32Array(kuiperCount * 3);
const kInner = 6.8, kOuter = 10.2;
const kTilt  = Math.PI * 0.045; // ~8° inclination

for (let i = 0; i < kuiperCount; i++) {
  const ang = Math.random() * Math.PI * 2;
  const r   = kInner + Math.random() * (kOuter - kInner);
  const x   = Math.cos(ang) * r;
  const y   = (Math.random() - 0.5) * 1.4;
  const z   = Math.sin(ang) * r;
  // tilt around X axis
  kuiperPos[i*3]   = x;
  kuiperPos[i*3+1] = y * Math.cos(kTilt) - z * Math.sin(kTilt);
  kuiperPos[i*3+2] = y * Math.sin(kTilt) + z * Math.cos(kTilt);
  // icy blue-white palette
  const b = 0.55 + Math.random() * 0.45;
  kuiperCol[i*3]   = b * 0.70;
  kuiperCol[i*3+1] = b * 0.84;
  kuiperCol[i*3+2] = b;
}
const kuiperGeo = new THREE.BufferGeometry();
kuiperGeo.setAttribute('position', new THREE.BufferAttribute(kuiperPos, 3));
kuiperGeo.setAttribute('color',    new THREE.BufferAttribute(kuiperCol, 3));
const kuiperBelt = new THREE.Points(kuiperGeo, new THREE.PointsMaterial({
  vertexColors:    true,
  size:            0.038,
  sizeAttenuation: false,
  transparent:     true,
  opacity:         0.9,
  fog:             false,
}));
scene.add(kuiperBelt);

// ── Supernovas ────────────────────────────────────────────
const supernovas = Array.from({ length: 6 }, (_, i) => {
  const group = new THREE.Group();

  // Central flash
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xddeeff, transparent: true, opacity: 0, fog: false })
  );
  group.add(core);

  // Expanding shell ring 1 (warm yellow)
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.045, 6, 40),
    new THREE.MeshBasicMaterial({ color: 0xffcc55, transparent: true, opacity: 0, fog: false })
  );
  group.add(ring1);

  // Expanding shell ring 2 (blue-purple, tilted plane)
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.028, 6, 40),
    new THREE.MeshBasicMaterial({ color: 0x8855ff, transparent: true, opacity: 0, fog: false })
  );
  ring2.rotation.x = Math.PI / 3;
  group.add(ring2);

  // Ejected particle cloud
  const pCount = 55;
  const pArr   = new Float32Array(pCount * 3);
  const pDirs  = Array.from({ length: pCount }, () => {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    return new THREE.Vector3(Math.sin(ph)*Math.cos(th), Math.sin(ph)*Math.sin(th), Math.cos(ph));
  });
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xff7733, size: 2.2, sizeAttenuation: false,
    transparent: true, opacity: 0, fog: false,
  });
  group.add(new THREE.Points(pGeo, pMat));
  scene.add(group);

  return {
    group, core, ring1, ring2, pGeo, pDirs, pMat,
    active: false, progress: 0,
    timer: i * 4,   // stagger initial triggers evenly (~8s apart)
  };
});

function spawnSupernova(sn) {
  const th = Math.random() * Math.PI * 2;
  const ph = 0.18 + Math.random() * 0.52;
  const r  = 98 + Math.random() * 28;
  sn.group.position.set(
    r * Math.sin(ph) * Math.cos(th),
    r * Math.sin(ph) * Math.sin(th),
    -r * Math.cos(ph)
  );
  // Reset particle positions to centre
  sn.pGeo.attributes.position.array.fill(0);
  sn.pGeo.attributes.position.needsUpdate = true;
  sn.progress = 0;
  sn.active   = true;
}

// ── Comets ────────────────────────────────────────────────
const COMET_COUNT  = 3;
const TAIL_POINTS  = 60;
const _cometHead   = new THREE.Vector3();
const _cometNext   = new THREE.Vector3();

const comets = Array.from({ length: COMET_COUNT }, (_, i) => {
  // Nucleus — small bright sphere
  const nucleus = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xeef8ff, fog: false })
  );
  // Inner coma glow
  const coma = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xaaddff, transparent: true, opacity: 0.22, fog: false })
  );
  nucleus.add(coma);

  // Tail — line strip that stretches behind the nucleus
  const tailPos = new Float32Array(TAIL_POINTS * 3);
  const tailCol = new Float32Array(TAIL_POINTS * 3);
  for (let j = 0; j < TAIL_POINTS; j++) {
    const f = j / (TAIL_POINTS - 1);           // 0 = head, 1 = tip
    tailCol[j*3]   = 0.75 + f * 0.1;           // R — slight warm tint
    tailCol[j*3+1] = 0.88 + f * 0.05;          // G
    tailCol[j*3+2] = 1.00;                      // B — icy blue-white
  }
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
  tailGeo.setAttribute('color',    new THREE.BufferAttribute(tailCol, 3));
  const tailMat = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.7, fog: false,
  });
  const tail = new THREE.Line(tailGeo, tailMat);

  scene.add(nucleus);
  scene.add(tail);

  // Hide until first spawn
  nucleus.visible = false;
  tailMat.opacity = 0;

  return {
    nucleus, tail, tailGeo, tailMat,
    active: false,
    progress: 0,
    pos: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    speed: 0,
    len: 0,
    timer: i * 10,
  };
});

function spawnComet(c) {
  // Start on background sphere, travel in a random tangent direction
  const th = Math.random() * Math.PI * 2;
  const ph = 0.15 + Math.random() * 0.5;
  const r  = 115;
  c.pos.set(r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), -r * Math.cos(ph));
  // Tangent direction (perpendicular to radial)
  const radial  = c.pos.clone().normalize();
  const up      = Math.abs(radial.y) < 0.9 ? new THREE.Vector3(0,1,0) : new THREE.Vector3(1,0,0);
  const tangent = new THREE.Vector3().crossVectors(radial, up).normalize();
  const tilt    = new THREE.Vector3().crossVectors(radial, tangent).normalize();
  c.dir.copy(tangent).addScaledVector(tilt, (Math.random() - 0.5) * 0.6).normalize();
  c.speed    = 18 + Math.random() * 14;
  c.len      = 10 + Math.random() * 8;
  c.progress = 0;
  c.active   = true;
}



// — Milky Way band (faint dense strip of stars) —
{
  const count = 800;
  const arr   = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const th = Math.random() * Math.PI * 2;
    const band = (Math.random()-0.5) * 0.28; // narrow latitude band
    const r  = 118 + Math.random() * 20;
    arr[i*3]   = r * Math.cos(th);
    arr[i*3+1] = r * Math.sin(band) * 3;
    arr[i*3+2] = r * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xddeeff, size: 1.0, sizeAttenuation: false,
    transparent: true, opacity: 0.35, fog: false,
  })));
}

// ── Shooting stars ────────────────────────────────────────
const shootingStars = Array.from({ length: 6 }, (_, i) => {
  const pos = new Float32Array(6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat  = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  return { line, geo, mat, active: false, timer: 4 + i * 2.5, progress: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, len: 0 };
});

function spawnShootingStar(ss) {
  const th = Math.random() * Math.PI * 2;
  const ph = Math.acos(2 * Math.random() - 1);
  const r  = 120;
  ss.pos.set(r*Math.sin(ph)*Math.cos(th), r*Math.sin(ph)*Math.sin(th), r*Math.cos(ph));
  const radial = ss.pos.clone().normalize();
  const rand   = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5);
  ss.dir = rand.sub(radial.clone().multiplyScalar(rand.dot(radial))).normalize();
  ss.speed    = 18 + Math.random() * 22;
  ss.len      = 5  + Math.random() * 8;
  ss.progress = 0;
  ss.active   = true;
}

// ── DOM refs ──────────────────────────────────────────────
const targetEl  = document.getElementById('target');
const targetLbl = document.getElementById('target-lbl');
const camXEl    = document.getElementById('cam-x');
const camYEl    = document.getElementById('cam-y');
const labelEls  = SECTIONS.map(s => document.querySelector(`#labels a[href="#${s.target}"]`));

// ── Mouse / Raycaster ─────────────────────────────────────
const raycaster  = new THREE.Raycaster();
const _mouse     = new THREE.Vector2();
let camTargetX   = 0;
let camTargetY   = 0;
let hoveredMesh  = null;
let _lastCursor  = '';   // skip redundant cursor style writes
let focusNode    = null;
let linePulseT   = -1;
let dive         = null;   // flight into a node, see startDive

function pick(e) {
  const nx = e.clientX / viewW;
  const ny = e.clientY / viewH;
  _mouse.set(nx * 2 - 1, 1 - ny * 2);
  if (!reducedMotion.matches) {
    camTargetX =  (nx - 0.5) * 2.6;
    camTargetY = -(ny - 0.5) * 1.6;
  }
  raycaster.setFromCamera(_mouse, camera);
  // Hit-test a generous sphere, not the mesh: the Contact ring has a hole in it.
  hoveredMesh = null;
  if (dive || heroP > 0.5 || e.target.closest('a')) return;
  let nearest = 1.4;
  for (const m of meshes) {
    const d = raycaster.ray.distanceToPoint(m.position);
    if (d < nearest) { nearest = d; hoveredMesh = m; }
  }
}

window.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  pick(e);
  wake();
});
document.documentElement.addEventListener('pointerleave', () => { hoveredMesh = null; wake(); });

// Fly the camera into a node, then land on its section.
const DIVE_MS = 720;
function startDive(mesh) {
  const { target, ringCol } = mesh.userData.section;
  if (reducedMotion.matches) { location.hash = target; return; }
  if (dive) return;
  dive = { mesh, target, start: performance.now(), scroll: scrollY, from: camera.position.clone() };
  focusNode = mesh;
  hoveredMesh = null;
  linePulseT = 0;
  linePulse.material.color.setHex(ringCol);
  hero.classList.add('diving');
  wake();
}
function endDive(land) {
  const { target } = dive;
  dive = null;
  focusNode = null;
  camera.fov = BASE_FOV;
  camera.updateProjectionMatrix();
  hero.classList.remove('diving');
  if (!land) return;
  const root = document.documentElement;
  root.style.scrollBehavior = 'auto';
  location.hash = target;
  root.style.scrollBehavior = '';
  // Arrive slightly short of the new position so the forward motion carries on.
  readScroll();
  heroP = heroGoal;
  pageP = Math.max(0, pageGoal - 0.22);
  const section = document.getElementById(target);
  section.classList.remove('arrive');
  void section.offsetWidth;
  section.classList.add('arrive');
}

hero.addEventListener('click', e => {
  const link = e.target.closest('#labels a');
  if (link && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
    e.preventDefault();
    startDive(meshes[labelEls.indexOf(link)]);
    return;
  }
  if (e.target.closest('a')) return;
  pick(e);
  if (hoveredMesh) startDive(hoveredMesh);
});

// ── Scroll flight ─────────────────────────────────────────
// heroP: 0 to 1 across the landing view (over the nodes).
// pageP: 0 to 1 across the rest of the page (out to the black hole).
let heroP = 0, pageP = 0, heroGoal = 0, pageGoal = 0;
let lastScroll = -Infinity;
let veil = -1;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function readScroll() {
  const heroH = hero.offsetHeight;
  const rest  = document.documentElement.scrollHeight - innerHeight - heroH;
  heroGoal = Math.min(1, Math.max(0, scrollY / heroH));
  pageGoal = Math.min(1, Math.max(0, (scrollY - heroH) / Math.max(1, rest)));
}
window.addEventListener('scroll', () => {
  readScroll();
  lastScroll = performance.now();
  wake();
}, { passive: true });
readScroll();
heroP = heroGoal; // a page opened or restored mid-way starts there
pageP = pageGoal;

// ── Helpers ───────────────────────────────────────────────
const _sv   = new THREE.Vector3();
const _wpv  = new THREE.Vector3(); // reused for label world-pos
const _ssH  = new THREE.Vector3(); // shooting-star head
const _ssT  = new THREE.Vector3(); // shooting-star tail
function toScreen(pos3d) {
  _sv.copy(pos3d).project(camera);
  return {
    x: ( _sv.x * 0.5 + 0.5) * viewW,
    y: (-_sv.y * 0.5 + 0.5) * viewH,
  };
}

// ── Opening sequence ──────────────────────────────────────
// First visit in a tab only (the inline script in index.html decides): drop out of
// warp while the nodes draw themselves. Any input skips it.
const OPENING_MS = 1900;
const STREAKS = 420;
let opening = null;

function startOpening() {
  if (!document.documentElement.classList.contains('first') || heroP > 0.02) return;
  const pos = new Float32Array(STREAKS * 6);
  const col = new Float32Array(STREAKS * 6);
  for (let i = 0; i < STREAKS; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 2.5 + Math.random() * 22;
    const [cr, cg, cb] = starColor();
    pos[i*6]   = pos[i*6+3] = Math.cos(a) * r;
    pos[i*6+1] = pos[i*6+4] = Math.sin(a) * r;
    pos[i*6+2] = pos[i*6+5] = -90 + Math.random() * 130;
    col.set([0, 0, 0, cr, cg, cb], i * 6); // bright head, tail fades to black
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false,
  }));
  lines.frustumCulled = false;
  scene.add(lines);
  meshes.forEach(m => m.geometry.setDrawRange(0, 0));
  opening = { start: 0, z: 0, lines };
}

function endOpening() {
  if (!opening) return;
  scene.remove(opening.lines);
  opening.lines.geometry.dispose();
  opening.lines.material.dispose();
  meshes.forEach(m => m.geometry.setDrawRange(0, Infinity));
  innerShapes.forEach(m => { m.visible = true; });
  opening = null;
  camera.fov = BASE_FOV;
  camera.updateProjectionMatrix();
}
for (const type of ['pointerdown', 'wheel', 'keydown', 'touchmove']) {
  window.addEventListener(type, endOpening, { passive: true, capture: true });
}

function stepOpening(now) {
  if (!opening.start) opening.start = now;
  const ms = now - opening.start;
  if (ms >= OPENING_MS) { endOpening(); return; }

  // Warp: fast at first, braking into the resting position.
  const u = Math.min(1, ms / 1500);
  const speed = Math.pow(1 - u, 3);
  opening.z = 46 * speed;
  camera.fov = BASE_FOV + 45 * speed;
  camera.updateProjectionMatrix();
  const p = opening.lines.geometry.attributes.position;
  for (let i = 0; i < STREAKS; i++) p.array[i*6+2] = p.array[i*6+5] - 0.05 - 26 * speed;
  p.needsUpdate = true;
  opening.lines.material.opacity = Math.min(1, ms / 150) * Math.min(1, speed * 5);

  // Nodes: edges appear one triangle at a time, left to right.
  meshes.forEach((m, i) => {
    const d = smooth((ms - 550 - i * 170) / 950);
    const g = m.geometry;
    const total = g.index ? g.index.count : g.attributes.position.count;
    g.setDrawRange(0, Math.floor(total * d / 3) * 3);
    if (innerShapes[i]) innerShapes[i].visible = d > 0.6;
  });
}

// ── Animate ───────────────────────────────────────────────
let  t       = 0;
const scaleV = new THREE.Vector3();
let lastFlowFrame = 0;
let swayX = 0, swayY = 0.3, lastFade = -1;
const _look    = new THREE.Vector3();
const _lookNow = new THREE.Vector3();
const _aim     = new THREE.Vector3();
let rafId     = 0;
let lastFrame = -Infinity;
let settleAt  = performance.now() + 2500;

// Restart the loop if it is idle. With reduced motion it draws briefly, then stops.
function wake() {
  if (reducedMotion.matches) settleAt = Math.max(settleAt, performance.now() + 600);
  if (!rafId && !document.hidden) rafId = requestAnimationFrame(tick);
}

function tick(now) {
  if (reducedMotion.matches && now > settleAt) { rafId = 0; return; }
  rafId = requestAnimationFrame(tick);
  // While someone is reading, the dimmed backdrop barely moves: save power.
  if (heroP > 0.98 && now - lastScroll > 2500 && now - lastFrame < 30) return;
  // Steps below are tuned for 120 fps; k scales them to the real frame time.
  // Capped so a stall or returning to the page does not make things jump.
  const k = Math.min((now - lastFrame) * 0.12, 6);
  const ease = a => 1 - Math.pow(1 - a, k);
  lastFrame = now;
  t += 0.008 * k;

  // Orbit sun
  const sa = t * 0.09;
  sunSphere.position.set(
    Math.cos(sa) * 42,
    18 + Math.sin(t * 0.06) * 7,
    Math.sin(sa) * 42
  );
  sunLight.position.copy(sunSphere.position);

  // A slow, wide orbit across the scene.
  const issAngle = t * 0.055 + 0.8;
  iss.position.set(
    Math.cos(issAngle) * 40 * Math.min(1, camera.aspect / (16 / 9)),
    Math.sin(issAngle) * 18, -45 + Math.sin(issAngle) * 5
  );
  iss.rotation.y = Math.sin(issAngle) * 0.16;
  iss.rotation.z = -0.07 + Math.sin(issAngle) * 0.05;

  // Shooting stars
  shootingStars.forEach(ss => {
    if (!ss.active) {
      ss.timer -= 0.008 * k;
      if (ss.timer <= 0) { spawnShootingStar(ss); ss.timer = 10 + Math.random() * 18; }
    } else {
      ss.progress += ss.speed * 0.008 * k;
      _ssH.copy(ss.pos).addScaledVector(ss.dir, ss.progress);
      _ssT.copy(ss.pos).addScaledVector(ss.dir, Math.max(0, ss.progress - ss.len));
      const head = _ssH, tail = _ssT;
      const p = ss.geo.attributes.position.array;
      p[0]=tail.x; p[1]=tail.y; p[2]=tail.z;
      p[3]=head.x; p[4]=head.y; p[5]=head.z;
      ss.geo.attributes.position.needsUpdate = true;
      const life = ss.progress / (ss.len + ss.speed * 0.6);
      ss.mat.opacity = Math.sin(Math.min(life, 1) * Math.PI) * 0.92;
      if (ss.progress > ss.len + ss.speed * 0.6) { ss.active = false; ss.mat.opacity = 0; }
    }
  });

  // Orbit the lens through the background, like the sun's slow pass.
  const ba = t * 0.075;
  const holeScale = Math.min(1, Math.max(0.45, camera.aspect / 1.4));
  blackHole.scale.setScalar(holeScale);
  blackHole.position.set(
    HALF_FOV * 135 * camera.aspect * 0.47 + Math.cos(ba) * 8 * holeScale,
    27 + Math.sin(ba * 0.7) * 5, -210
  );
  blackHole.lookAt(camera.position);
  if (!reducedMotion.matches && performance.now() - lastFlowFrame > 45) {
    lastFlowFrame = performance.now();
    drawFlow(lastFlowFrame * 0.001);
  }

  // ponytail: O(n) star warp; move this into a shader if the field grows much larger.
  // Twinkle and gravitationally lens stars near the black hole.
  starMats.forEach(s => {
    s.mat.opacity = s.baseOp + Math.sin(t * s.speed + s.phase) * 0.13;
    const lensX = blackHole.position.x - s.pts.position.x;
    const lensY = blackHole.position.y - s.pts.position.y;
    const lensZ = blackHole.position.z;
    for (let i = 0; i < s.pos.length; i += 3) {
      const dx = s.basePos[i] - lensX;
      const dy = s.basePos[i + 1] - lensY;
      const dz = s.basePos[i + 2] - lensZ;
      const distance = Math.hypot(dx, dy, dz);
      const strength = Math.max(0, 1 - distance / 20);
      s.pos[i]     = s.basePos[i]     + dx / distance * strength * 6;
      s.pos[i + 1] = s.basePos[i + 1] + dy / distance * strength * 6;
      s.pos[i + 2] = s.basePos[i + 2] + dz / distance * strength * 6;
    }
    s.pts.geometry.attributes.position.needsUpdate = true;
  });

  if (linePulseT >= 0) {
    linePulseT += 0.016 * k;
    const segment = Math.min(1, Math.floor(linePulseT * 2));
    const localT = (linePulseT * 2) % 1;
    linePulse.position.lerpVectors(
      new THREE.Vector3(...SECTIONS[segment].pos),
      new THREE.Vector3(...SECTIONS[segment + 1].pos),
      localT,
    );
    const brightness = Math.sin(Math.min(linePulseT, 1) * Math.PI);
    linePulse.material.opacity = brightness;
    connectionMat.opacity = 0.04 + brightness * 0.2;
    if (linePulseT >= 1) {
      linePulseT = -1;
      linePulse.visible = false;
      connectionMat.opacity = 0.04;
    } else {
      linePulse.visible = true;
    }
  }

  // Camera parallax + bob
  const bobY = Math.sin(t * 0.4) * 0.14;
  swayX += (camTargetX - swayX) * ease(0.06);
  swayY += (camTargetY * 0.55 + bobY - swayY) * ease(0.06);
  heroP += (heroGoal - heroP) * ease(0.09);
  pageP += (pageGoal - pageP) * ease(0.05);

  if (dive && Math.abs(scrollY - dive.scroll) > 150) endDive(false); // a real scroll, not trackpad drift
  if (dive && now - dive.start >= DIVE_MS) endDive(true);

  if (dive) {
    const u = Math.min(1, Math.max(0, (now - dive.start) / DIVE_MS));
    const push = Math.pow(u, 2.4);
    camera.position.lerpVectors(dive.from, dive.mesh.position, push * 0.97);
    _look.lerpVectors(_lookNow, dive.mesh.position, smooth(u * 1.6));
    camera.fov = BASE_FOV + 38 * push;
    camera.updateProjectionMatrix();
    dive.mesh.rotation.y += 0.03 * u * k;
  } else {
    if (opening) stepOpening(now);
    const still = reducedMotion.matches;
    const over  = still ? 0 : smooth(heroP);
    const out   = still ? 0 : pageP;
    const lift  = Math.sin(over * Math.PI) * 2.8;
    camera.position.set(
      swayX,
      swayY + lift,
      baseZ - over * (baseZ + 6) - out * 88 + (opening ? opening.z : 0)
    );
    // Look straight ahead, then turn so the black hole sits in the left margin.
    _look.set(0, lift * 0.55, camera.position.z - baseZ);
    const turn = smooth(out / 0.4);
    if (turn > 0) {
      const dist = camera.position.z - blackHole.position.z;
      const wide = camera.aspect > 1.2;
      _aim.copy(blackHole.position);
      _aim.x += wide ? HALF_FOV * dist * camera.aspect * 0.74 : 0;
      _aim.sub(camera.position).normalize();
      _look.sub(camera.position).normalize().lerp(_aim, turn).add(camera.position);
    }
    _lookNow.copy(_look);
  }
  camera.lookAt(_look);

  // Dim the scene behind text; ease off at the end so the black hole shows.
  const nextVeil = Math.round((0.8 * smooth(heroP * 1.15)
    - (camera.aspect > 1.2 ? 0.42 * smooth((pageP - 0.6) / 0.4) : 0)) * 200) / 200;
  if (nextVeil !== veil) { veil = nextVeil; stage.style.setProperty('--veil', veil); }
  const labelFade = Math.max(0, 1 - heroP * 4);
  if (labelFade !== lastFade) {
    lastFade = labelFade;
    hero.style.setProperty('--fade', labelFade);
    hero.classList.toggle('left', labelFade === 0);
  }

  // Star parallax — each layer drifts at its own rate with camera
  starPoints.forEach((pts, i) => {
    pts.position.x = camera.position.x * starParallax[i];
    pts.position.y = camera.position.y * starParallax[i];
  });

  // HUD coords
  camXEl.textContent = (camera.position.x >= 0 ? '+' : '') + camera.position.x.toFixed(2);
  camYEl.textContent = (camera.position.y >= 0 ? '+' : '') + camera.position.y.toFixed(2);

  // Rotate main meshes
  meshes.forEach((m, i) => {
    m.rotation.x += SECTIONS[i].rSpeed[0] * k;
    m.rotation.y += SECTIONS[i].rSpeed[1] * k;
  });


  // Animate rings
  SECTIONS.forEach(s => {
    s.rings[0].rotation.z += 0.006 * k;
    s.rings[1].rotation.x += 0.004 * k;
  });

  // Counter-rotate inner shapes
  innerShapes[0].rotation.x -= 0.003 * k;
  innerShapes[0].rotation.y -= 0.005 * k;
  innerShapes[1].rotation.x -= 0.004 * k;
  innerShapes[1].rotation.y -= 0.003 * k;

  // Comets
  comets.forEach(c => {
    if (!c.active) {
      c.timer -= 0.008 * k;
      if (c.timer <= 0) { spawnComet(c); c.timer = 18 + Math.random() * 22; }
    } else {
      c.progress += c.speed * 0.008 * k;
      // Move nucleus
      _cometHead.copy(c.pos).addScaledVector(c.dir, c.progress);
      c.nucleus.position.copy(_cometHead);
      // Build tail — TAIL_POINTS segments fading behind
      const pa = c.tailGeo.attributes.position.array;
      for (let j = 0; j < TAIL_POINTS; j++) {
        const frac = j / (TAIL_POINTS - 1);
        const dist = c.progress - frac * c.len;
        if (dist < 0) {
          pa[j*3] = _cometHead.x; pa[j*3+1] = _cometHead.y; pa[j*3+2] = _cometHead.z;
        } else {
          _cometNext.copy(c.pos).addScaledVector(c.dir, dist);
          pa[j*3] = _cometNext.x; pa[j*3+1] = _cometNext.y; pa[j*3+2] = _cometNext.z;
        }
      }
      c.tailGeo.attributes.position.needsUpdate = true;
      // Fade in at start, fade out near end
      const life = c.progress / (c.len + c.speed * 1.4);
      const fade = Math.sin(Math.min(life, 1) * Math.PI);
      c.tailMat.opacity          = fade * 0.72;
      c.nucleus.material.opacity = fade;
      if (life >= 1) {
        c.active = false;
        c.tailMat.opacity = 0;
        c.nucleus.visible = false;
      } else {
        c.nucleus.visible = true;
      }
    }
  });

  // Supernovas
  supernovas.forEach(sn => {
    if (!sn.active) {
      sn.timer -= 0.008 * k;
      if (sn.timer <= 0) { spawnSupernova(sn); sn.timer = 24; } // 24 ≈ 50 s at 60 fps
    } else {
      sn.progress += 0.008 / 4.5 * k;           // ~4.5 s lifetime
      const p = sn.progress;

      // Core flash: spike then fade
      sn.core.scale.setScalar(1 + p * 2.2);
      sn.core.material.opacity = p < 0.08 ? p / 0.08 : Math.max(0, 1 - (p - 0.08) / 0.35);

      // Ring 1 — expands and fades
      sn.ring1.scale.setScalar(Math.max(0.01, p * 5.5));
      sn.ring1.material.opacity = Math.max(0, 0.75 - p * 0.85);

      // Ring 2 — expands slower
      sn.ring2.scale.setScalar(Math.max(0.01, p * 3.8));
      sn.ring2.material.opacity = Math.max(0, 0.55 - p * 0.65);

      // Particle cloud
      const pa = sn.pGeo.attributes.position.array;
      const dist = p * 7;
      sn.pDirs.forEach((d, j) => {
        pa[j*3] = d.x*dist; pa[j*3+1] = d.y*dist; pa[j*3+2] = d.z*dist;
      });
      sn.pGeo.attributes.position.needsUpdate = true;
      sn.pMat.opacity = Math.max(0, 0.65 - p * 0.75);

      if (p >= 1) {
        sn.active = false;
        sn.core.material.opacity = sn.ring1.material.opacity =
        sn.ring2.material.opacity = sn.pMat.opacity = 0;
      }
    }
  });


  // Rotate Kuiper Belt
  kuiperBelt.rotation.y += 0.00012 * k;

  // Animate satellites
  satellites.forEach(sat => {
    const u = sat.userData;
    u.angle += u.speed * 0.004 * k;
    const c = Math.cos(u.angle), s = Math.sin(u.angle);
    sat.position.set(
      u.center.x + (c * u.u1.x + s * u.u2.x) * u.r,
      u.center.y + (c * u.u1.y + s * u.u2.y) * u.r,
      u.center.z + (c * u.u1.z + s * u.u2.z) * u.r,
    );
    sat.rotation.y += 0.006 * k;
  });

  // Reset inner shapes
  innerShapes.forEach((s, i) => {
    s.material.opacity = 0.18;
    scaleV.setScalar(focusNode === meshes[i] ? 1.25 : 1);
    s.scale.lerp(scaleV, ease(0.09));
  });

  // Reset states
  meshes.forEach((m, i) => {
    m.material.opacity         = 0.9;
    m.userData.glowMat.opacity = 0.25;
    scaleV.setScalar(m === focusNode ? 1.25 : 1);
    m.scale.lerp(scaleV, ease(0.09));
    labelEls[i].classList.remove('active');
    SECTIONS[i].rings.forEach(r => r.material.opacity > 0.04
      ? (r.material.opacity -= 0.01 * k) : 0);
    accentLights[i].intensity = 0.5;
  });

  if (hoveredMesh) {
    const idx = hoveredMesh.userData.idx;
      hoveredMesh.material.opacity         = 1;
      hoveredMesh.userData.glowMat.opacity = 0.4;
      const pulse = Math.sin(t * 5) * 0.025;
      scaleV.setScalar(1.12 + pulse);
      hoveredMesh.scale.lerp(scaleV, ease(0.1));
      labelEls[idx].classList.add('active');
      SECTIONS[idx].rings.forEach(r => { r.material.opacity = 0.34 + pulse; });
      accentLights[idx].intensity = 1.8 + pulse * 8;
      if (idx < 2) innerShapes[idx].material.opacity = 0.82;
  }

  const _cur = hoveredMesh ? 'pointer' : 'default';
  if (_cur !== _lastCursor) { hero.style.cursor = _cur; _lastCursor = _cur; }

  // Label positions
  meshes.forEach((m, i) => {
    _wpv.copy(m.position);
    _wpv.y -= 1.55;
    const sp = toScreen(_wpv);
    labelEls[i].style.left = sp.x + 'px';
    labelEls[i].style.top  = sp.y + 'px';
  });

  // Targeting brackets
  if (hoveredMesh) {
    const sp   = toScreen(hoveredMesh.position);
    const size = Math.max(64, 108 * 9 / baseZ);
    targetEl.style.left         = (sp.x - size / 2) + 'px';
    targetEl.style.top          = (sp.y - size / 2) + 'px';
    targetEl.style.width        = size + 'px';
    targetEl.style.height       = size + 'px';
    targetLbl.textContent       = hoveredMesh.userData.section.label;
    targetEl.style.setProperty('--target-color', `#${hoveredMesh.userData.section.ringCol.toString(16).padStart(6, '0')}`);
    targetEl.classList.add('show');
  } else {
    targetEl.classList.remove('show');
  }

  renderer.render(scene, camera);
}
renderer.compile(scene, camera); // avoid hitches when hidden objects first appear
startOpening();
hero.classList.add('scene-on');
wake();

document.addEventListener('visibilitychange', wake);

// ── Resize ────────────────────────────────────────────────
new ResizeObserver(() => {
  if (stage.clientWidth === viewW && stage.clientHeight === viewH) return;
  viewW = stage.clientWidth;
  viewH = stage.clientHeight;
  renderer.setSize(viewW, viewH);
  fitCamera();
  placeGalaxies();
  readScroll();
  wake();
}).observe(stage);
