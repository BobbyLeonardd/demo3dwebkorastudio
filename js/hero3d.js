import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const ATELIER_TAGS = [
  { code: 'KR.01', label: 'BOXY TEE', detail: '420 GSM', tone: 'obsidian', garmentId: 'boxy-tee', fabricId: 'obsidian' },
  { code: 'KR.02', label: 'JACKET', detail: 'WOOL 540G', tone: 'crimson', garmentId: 'atelier-jacket', fabricId: 'umber' },
  { code: 'KR.03', label: 'HOODIE', detail: 'RIPSTOP', tone: 'alabaster', garmentId: 'shell-hoodie', fabricId: 'slate' },
  { code: 'FAB-01', label: 'OBSIDIAN', detail: 'COMBED', tone: 'obsidian', garmentId: 'boxy-tee', fabricId: 'obsidian' },
  { code: 'FAB-02', label: 'RAW ECRU', detail: 'UNBLEACHED', tone: 'alabaster', garmentId: 'shell-hoodie', fabricId: 'ecru' },
  { code: 'FAB-03', label: 'UMBER', detail: 'BRUSHED', tone: 'crimson', garmentId: 'atelier-jacket', fabricId: 'umber' },
  { code: 'FAB-04', label: 'DEEP MOSS', detail: 'MATTE', tone: 'obsidian', garmentId: 'shell-hoodie', fabricId: 'slate' },
  { code: 'CUT-01', label: 'DROP FIT', detail: 'TAILORED', tone: 'alabaster', garmentId: 'boxy-tee', fabricId: 'ecru' }
];

/**
 * High-contrast luxury photography HDRI studio room for glossy piano-obsidian,
 * brushed champagne brass, glass vitrine speculars, and rich silk-satin sheen.
 */
function buildAtelierStudioEnv(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x28272d);

  const panels = [
    { pos: [0, 8.5, 2], rot: [Math.PI / 2, 0, 0], size: [22, 9], color: 0xfffcf6 },
    { pos: [-8.5, 3, 5], rot: [0, Math.PI / 3, 0], size: [6.5, 16], color: 0xf6eee2 },
    { pos: [8.5, 2.5, 4.5], rot: [0, -Math.PI / 3, 0], size: [7, 16], color: 0xffe4c4 },
    { pos: [0, 0.5, 9], rot: [0, Math.PI, 0], size: [12, 6], color: 0xe8e4de },
    { pos: [0, -7, 4], rot: [-Math.PI / 2, 0, 0], size: [18, 8], color: 0x151418 },
    { pos: [0, 1.5, -8.5], rot: [0, 0, 0], size: [16, 9], color: 0x0b0b0e },
    { pos: [6.5, -2, -5.5], rot: [0, -Math.PI * 0.75, 0], size: [7, 11], color: 0xc82228 }
  ];

  for (const s of panels) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(s.size[0], s.size[1]),
      new THREE.MeshBasicMaterial({ color: s.color, side: THREE.DoubleSide })
    );
    mesh.position.set(...s.pos);
    mesh.rotation.set(...s.rot);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Generates a true tangent-space RGB silk-satin normal map for liquid cloth highlights.
 */
function createSilkNormalMap(THREE) {
  const size = 256;
  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fine = Math.sin((x + y * 0.4) * 0.95) * 0.35 + Math.sin(y * 1.9) * 0.25;
      const shimmer = Math.sin(x * 0.12 + Math.sin(y * 0.08) * 2) * 0.2;
      hField[y * size + x] = 0.5 + fine * 0.3 + shimmer * 0.2;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const strength = 2.2;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dX = (hField[y * size + xp] - hField[y * size + xm]) * strength;
      const dY = (hField[yp * size + x] - hField[ym * size + x]) * strength;
      const inv = 1 / Math.hypot(dX, dY, 1);
      const p4 = (y * size + x) * 4;
      img.data[p4] = Math.round((-dX * inv * 0.5 + 0.5) * 255);
      img.data[p4 + 1] = Math.round((-dY * inv * 0.5 + 0.5) * 255);
      img.data[p4 + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[p4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 2);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an albedo texture for couture silk ribbons with brushed gold selvedge piping edges.
 */
function createSilkRibbonAlbedo(THREE, baseHex, edgeGoldHex = '#DFB07D') {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle satin center luminosity band
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0.22)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.08)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  g.addColorStop(0.82, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Fine gold woven selvedge piping stripes near both edges (top & bottom in V)
  ctx.fillStyle = edgeGoldHex;
  ctx.fillRect(0, 7, w, 6);
  ctx.fillRect(0, h - 13, w, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 17, w, 2);
  ctx.fillRect(0, h - 19, w, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

/**
 * Builds a multi-pleated sculpted couture silk ribbon along a 3D spline.
 */
function buildCoutureSilkRibbon(THREE, controlPoints, width = 0.42, lengthSegs = 112, widthSegs = 14, twistTurns = 0.65) {
  const curve = new THREE.CatmullRomCurve3(controlPoints.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(lengthSegs, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const taper = Math.sin(t * Math.PI);
    const halfW = width * (0.34 + 0.66 * Math.pow(taper, 0.42)) * 0.5;
    const twist = t * Math.PI * 2 * twistTurns;
    const cosTw = Math.cos(twist);
    const sinTw = Math.sin(twist);

    const across = new THREE.Vector3().addScaledVector(N, cosTw).addScaledVector(B, sinTw).normalize();
    const liftDir = new THREE.Vector3().addScaledVector(N, -sinTw).addScaledVector(B, cosTw).normalize();

    for (let j = 0; j <= widthSegs; j++) {
      const s = j / widthSegs;
      const wOff = (s - 0.5) * 2 * halfW;
      // Sculptural pleated satin ripples across ribbon width
      const cup = Math.cos((s - 0.5) * Math.PI) * 0.036 * taper;
      const microPleat = Math.sin(s * Math.PI * 5) * 0.012 * taper;
      const p = center.clone().addScaledVector(across, wOff).addScaledVector(liftDir, cup + microPleat);
      positions.push(p.x, p.y, p.z);
      uvs.push(t * 4, s);
    }
  }

  const stride = widthSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.userData.basePositions = new Float32Array(positions);
  geom.userData.lengthSegs = lengthSegs;
  geom.userData.widthSegs = widthSegs;
  return geom;
}

/**
 * Builds an anatomical luxury couture Tailor's Mannequin Bust (Dressmaker's Form)
 * in piano-obsidian lacquer accented with champagne-brass tailoring seam bands,
 * turned brass neck finial cap, and sculpted pedestal stem.
 */
function buildAtelierMannequinBust(THREE, obsidianLacquerMat, brassMat, crimsonMat) {
  const group = new THREE.Group();

  // Parametric sculpted torso form from hip/base (-0.72) to upper neck (+0.82)
  const radSegs = 80;
  const hSegs = 68;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= hSegs; iy++) {
    const v = iy / hSegs; // 0 = base cap, 1 = top of neck
    const y = lerp(-0.74, 0.84, v);

    let rx = 0.34;
    let rz = 0.24;

    if (v < 0.05) {
      // Smooth rounded bottom plinth taper
      const b = smoothstep(0.0, 0.05, v);
      rx = lerp(0.02, 0.36, Math.pow(b, 0.55));
      rz = lerp(0.02, 0.24, Math.pow(b, 0.55));
    } else if (v < 0.38) {
      // Lower hip tapering smoothly into sculpted athletic tailor waist
      const t = smoothstep(0.05, 0.38, v);
      rx = lerp(0.37, 0.32, Math.sin(t * Math.PI * 0.85));
      rz = lerp(0.24, 0.215, Math.sin(t * Math.PI * 0.85));
    } else if (v < 0.72) {
      // Waist expanding into broad architectural tailored chest & shoulders
      const t = smoothstep(0.38, 0.72, v);
      rx = lerp(0.32, 0.56, Math.pow(t, 0.85));
      rz = lerp(0.215, 0.265, Math.sin(t * Math.PI * 0.72));
    } else if (v < 0.84) {
      // Clavicle & trapezius shoulder slope into neck base
      const t = smoothstep(0.72, 0.84, v);
      rx = lerp(0.56, 0.165, smoothstep(0.0, 1.0, t));
      rz = lerp(0.245, 0.155, smoothstep(0.0, 1.0, t));
    } else if (v < 0.96) {
      // Elegant tall mannequin neck column
      const t = smoothstep(0.84, 0.96, v);
      rx = lerp(0.165, 0.145, t);
      rz = lerp(0.155, 0.142, t);
    } else {
      // Smooth dome top under brass finial
      const t = smoothstep(0.96, 1.0, v);
      rx = lerp(0.145, 0.01, t * t);
      rz = lerp(0.142, 0.01, t * t);
    }

    for (let ix = 0; ix <= radSegs; ix++) {
      const u = ix / radSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Anatomical pectoral relief on front (+Z) & subtle spine hollow on back (-Z)
      const chestZone = Math.exp(-Math.pow((v - 0.59) * 5.2, 2));
      const chestBulge = cosT > 0 ? chestZone * 0.042 * Math.pow(cosT, 1.4) : -chestZone * 0.012 * Math.pow(-cosT, 2.5);
      const squircle = 1 + 0.045 * Math.pow(Math.abs(sinT * cosT), 1.4) * smoothstep(0.1, 0.75, v) * (1 - smoothstep(0.75, 0.88, v));

      const x = sinT * rx * squircle;
      const z = cosT * (rz + chestBulge) * squircle;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radSegs + 1;
  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < radSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const bustGeom = new THREE.BufferGeometry();
  bustGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bustGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bustGeom.setIndex(indices);
  bustGeom.computeVertexNormals();

  const bustMesh = new THREE.Mesh(bustGeom, obsidianLacquerMat);
  group.add(bustMesh);

  // Signature brushed-brass turned finial cap on top of neck
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.162, 0.045, 40), brassMat);
  neckCollar.position.y = 0.82;
  group.add(neckCollar);

  const finialStem = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.088, 0.11, 32), brassMat);
  finialStem.position.y = 0.885;
  group.add(finialStem);

  const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 28, 28), brassMat);
  finialBall.position.y = 0.96;
  group.add(finialBall);

  // Brass tailoring waist tape ring & shoulder collarbone ring (classic haute-couture dress form!)
  const waistTapePts = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    waistTapePts.push(new THREE.Vector3(Math.sin(a) * 0.332, -0.18, Math.cos(a) * 0.228));
  }
  const waistTape = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(waistTapePts, true), 64, 0.011, 10, true),
    brassMat
  );
  group.add(waistTape);

  // Crimson silk atelier measuring tape ribbon draped elegantly diagonally over chest & waist
  const tapeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, 0.45, 0.21),
    new THREE.Vector3(-0.04, 0.2, 0.31),
    new THREE.Vector3(0.24, -0.08, 0.27),
    new THREE.Vector3(0.36, -0.35, 0.06),
    new THREE.Vector3(0.14, -0.58, -0.22)
  ]);
  const chestTape = new THREE.Mesh(new THREE.TubeGeometry(tapeCurve, 44, 0.018, 10, false), crimsonMat);
  group.add(chestTape);

  // Sleek brass bottom ferrule & vertical atelier stand rod
  const bottomPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.34, 0.042, 48), brassMat);
  bottomPlate.position.y = -0.68;
  group.add(bottomPlate);

  const stemRod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 20), brassMat);
  stemRod.position.y = -0.92;
  group.add(stemRod);

  const stemRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 12, 40), brassMat);
  stemRing.rotation.x = Math.PI / 2;
  stemRing.position.y = -0.96;
  group.add(stemRing);

  return group;
}

/**
 * Creates a chamfered bevelled luxury hangtag geometry with a REAL punched circular eyelet hole.
 */
function buildBevelledHangtagGeometry(THREE, w = 0.44, h = 0.64, d = 0.022) {
  const hw = w / 2;
  const hh = h / 2;
  const c = 0.05; // Architectural clipped luxury corners
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();

  // Real punched circular hole near top center
  const hole = new THREE.Path();
  hole.absarc(0, hh - 0.095, 0.032, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 14
  });
  geom.center();

  // Remap UVs cleanly onto [0, 1] x [0, 1] for crisp front/back printing
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, (px + hw) / w, (py + hh) / h);
  }
  uv.needsUpdate = true;
  return geom;
}

/**
 * Creates embossed woven cardstock texture for each bevelled Atelier Hangtag.
 */
function createGarmentTagTexture(THREE, item) {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const bg =
    item.tone === 'crimson'
      ? '#B41A20'
      : item.tone === 'obsidian'
        ? '#121216'
        : '#F1EEE8';
  const fg = item.tone === 'alabaster' ? '#121216' : '#F4F1EC';
  const muted = item.tone === 'alabaster' ? '#58534C' : 'rgba(244,241,236,0.74)';
  const rule = item.tone === 'crimson' ? 'rgba(255,255,255,0.42)' : '#D9A370';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical cardstock grain
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let x = 0; x < w; x += 4) {
    ctx.fillRect(x, 0, 1, h);
  }

  ctx.strokeStyle = rule;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.fillStyle = muted;
  ctx.textAlign = 'center';
  ctx.font = '600 15px "DM Sans", sans-serif';
  ctx.fillText('KORA ATELIER', w / 2, 118);

  ctx.fillStyle = fg;
  ctx.font = '700 46px Georgia, serif';
  ctx.fillText(item.code, w / 2, 192);

  ctx.fillStyle = rule;
  ctx.fillRect(60, 218, w - 120, 2);

  ctx.fillStyle = fg;
  ctx.font = '700 22px "DM Sans", sans-serif';
  ctx.fillText(item.label, w / 2, 264);

  ctx.fillStyle = muted;
  ctx.font = '600 17px "DM Sans", sans-serif';
  ctx.fillText(item.detail, w / 2, 298);

  ctx.fillStyle = rule;
  for (let x = 58; x < w - 58; x += 10) {
    ctx.fillRect(x, 330, x % 20 === 0 ? 4 : 2, 16);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates high-contrast lookbook archive vitrine plate texture for Section 2 (#koleksi).
 */
function createLookbookPlateTexture(THREE, title, code, spec, fabricNote, accentHex) {
  const w = 512;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#EFECE6';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, h * 0.43, w, 54);

  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  ctx.fillStyle = '#101014';
  ctx.font = '700 26px "DM Sans", sans-serif';
  ctx.fillText(code, 48, 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#524E49';
  ctx.font = '600 20px "DM Sans", sans-serif';
  ctx.fillText('KORA ATELIER', w - 48, 78);

  ctx.textAlign = 'center';
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.27, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 96, h * 0.27);
  ctx.lineTo(w / 2 + 96, h * 0.27);
  ctx.stroke();
  ctx.fillStyle = '#141418';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText(code, w / 2, h * 0.285);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "DM Sans", sans-serif';
  ctx.fillText(spec.toUpperCase(), w / 2, h * 0.43 + 35);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#101014';
  ctx.font = '600 40px Georgia, serif';
  ctx.fillText(title, 48, h * 0.64);

  ctx.fillStyle = '#47443F';
  ctx.font = '500 21px "DM Sans", sans-serif';
  ctx.fillText(fabricNote.slice(0, 42), 48, h * 0.72);
  if (fabricNote.length > 42) {
    ctx.fillText(fabricNote.slice(42, 84), 48, h * 0.765);
  }

  ctx.fillStyle = '#101014';
  ctx.fillRect(48, h - 98, w - 96, 3);
  ctx.font = '600 18px "DM Sans", sans-serif';
  ctx.fillText('ARSIP POTONGAN INTI', 48, h - 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds a luxury contoured-shoulder wooden/obsidian Coat Hanger with
 * sculpted thick shoulders, brass collar sleeve, and swivel hook.
 */
function buildSculptedAtelierHanger(THREE, brassMat, obsidianMat) {
  const group = new THREE.Group();

  // Contoured thick ergonomic shoulder wings (thicker at outer shoulder ends!)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, -0.26, 0.08),
    new THREE.Vector3(-0.68, 0.02, 0.03),
    new THREE.Vector3(0, 0.24, -0.02),
    new THREE.Vector3(0.68, 0.02, 0.03),
    new THREE.Vector3(1.12, -0.26, 0.08)
  ]);

  const segs = 48;
  const radSegs = 18;
  const frames = curve.computeFrenetFrames(segs, false);
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Wider ergonomic shoulder flare toward the outer ends
    const endDist = Math.abs(t - 0.5) * 2; // 0 at center, 1 at ends
    const capTaper = endDist > 0.94 ? smoothstep(1.0, 0.94, endDist) : 1.0;
    const rVert = lerp(0.058, 0.044, endDist) * capTaper;
    const rDepth = lerp(0.036, 0.082, Math.pow(endDist, 1.3)) * capTaper;

    for (let j = 0; j <= radSegs; j++) {
      const phi = (j / radSegs) * Math.PI * 2;
      const offset = new THREE.Vector3()
        .addScaledVector(N, Math.cos(phi) * rVert)
        .addScaledVector(B, Math.sin(phi) * rDepth);
      const p = center.clone().add(offset);
      positions.push(p.x, p.y, p.z);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const wingGeom = new THREE.BufferGeometry();
  wingGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wingGeom.setIndex(indices);
  wingGeom.computeVertexNormals();
  group.add(new THREE.Mesh(wingGeom, obsidianMat));

  // Brushed brass center nameplate plaque on front of hanger
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.084), brassMat);
  plaque.position.set(0, 0.22, -0.01);
  group.add(plaque);

  // Heavy brass crossbar & end ferrules
  const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 2.02, 16), brassMat);
  cross.rotation.z = Math.PI / 2;
  cross.position.set(0, -0.25, 0.06);
  group.add(cross);

  // Brass neck collar & sculpted swivel hook
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.07, 20), brassMat);
  collar.position.set(0, 0.29, -0.02);
  group.add(collar);

  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.31, -0.02),
    new THREE.Vector3(0, 0.49, -0.02),
    new THREE.Vector3(0.12, 0.62, -0.02),
    new THREE.Vector3(0.02, 0.74, -0.02),
    new THREE.Vector3(-0.11, 0.66, -0.02)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 32, 0.02, 12, false), brassMat));

  const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 16), brassMat);
  tipBall.position.set(-0.11, 0.66, -0.02);
  group.add(tipBall);

  return group;
}

/**
 * Animates silk ribbon vertices with organic fluid cloth wave propagation.
 */
function rippleRibbon(geom, time, smoothX, smoothY, amp) {
  const base = geom.userData.basePositions;
  const pos = geom.attributes.position;
  if (!base || !pos) return;
  const lenSegs = geom.userData.lengthSegs;
  const wStride = geom.userData.widthSegs + 1;

  for (let i = 0; i <= lenSegs; i++) {
    const t = i / lenSegs;
    const envelope = Math.sin(t * Math.PI);
    const waveY = Math.sin(time * 2.1 + t * 6.4 - smoothX * 2.1) * amp * envelope;
    const waveZ = Math.cos(time * 1.7 + t * 5.0 + smoothY * 1.8) * amp * 0.85 * envelope;
    const waveX = smoothX * 0.16 * envelope;

    for (let j = 0; j < wStride; j++) {
      const idx = i * wStride + j;
      pos.setXYZ(
        idx,
        base[idx * 3] + waveX,
        base[idx * 3 + 1] + waveY + smoothY * 0.14 * envelope,
        base[idx * 3 + 2] + waveZ
      );
    }
  }
  pos.needsUpdate = true;
}

/**
 * Buttermax-inspired optical post-processing shader:
 * velocity-reactive chromatic dispersion at screen edges + ultra-subtle cinema grain,
 * preserving full alpha transparency so the light/dark HTML layers shine cleanly beneath!
 */
const OpticalDispersionShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAberration: { value: 0.0022 },
    uTime: { value: 0.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uAberration;
    uniform float uTime;
    varying vec2 vUv;

    void main() {
      vec2 dir = vUv - vec2(0.5);
      float dist = length(dir);
      vec2 offset = dir * uAberration * (0.65 + dist * 1.45);

      vec4 rSample = texture2D(tDiffuse, vUv + offset);
      vec4 gSample = texture2D(tDiffuse, vUv);
      vec4 bSample = texture2D(tDiffuse, vUv - offset);

      float alpha = max(max(rSample.a, gSample.a), bSample.a);
      vec3 col = vec3(rSample.r, gSample.g, bSample.b);

      // Subtle cinema grain only on rendered 3D pixels
      float grain = (fract(sin(dot(vUv * (800.0 + uTime * 11.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.025;
      col += grain * alpha;

      gl_FragColor = vec4(col, alpha);
    }
  `
};

/**
 * Creates a live real-time animated kinetic typography & fabric-wave screen texture
 * for the Crystal-Glass Archive Vitrine in Section 2 (#koleksi).
 */
function createLiveVitrineScreen() {
  const w = 512;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const metaMap = {
    'boxy-tee': {
      title: 'Boxy Tee',
      code: 'KR-01',
      spec: '420 GSM HEAVY COTTON',
      note: 'Drop-shoulder boxy, kerah rib 3.2 cm.',
      accent: '#B41A20'
    },
    'atelier-jacket': {
      title: 'Atelier Jacket',
      code: 'KR-02',
      spec: '540 GSM BRUSHED WOOL',
      note: 'Ritsleting logam dua arah & kerah lipat.',
      accent: '#C41E24'
    },
    'shell-hoodie': {
      title: 'Draped Hoodie',
      code: 'KR-03',
      spec: '480 GSM MATTE RIPSTOP',
      note: 'Tudung berstruktur & aglet kuningan.',
      accent: '#1F2B25'
    }
  };

  let activeId = 'boxy-tee';
  let lastDraw = -1;

  function draw(time) {
    // Throttle dynamic canvas redraw to ~24 fps for crisp motion with negligible CPU overhead
    if (Math.abs(time - lastDraw) < 0.04) return;
    lastDraw = time;

    const info = metaMap[activeId] || metaMap['boxy-tee'];

    ctx.fillStyle = '#EFECE6';
    ctx.fillRect(0, 0, w, h);

    // Live animated diagonal woven kinetic grid inside the upper showcase window
    ctx.save();
    ctx.beginPath();
    ctx.rect(34, 96, w - 68, 224);
    ctx.clip();
    ctx.fillStyle = '#111116';
    ctx.fillRect(34, 96, w - 68, 224);

    // Kinetic flowing silk-wave lines reacting smoothly over time
    for (let row = 0; row < 10; row++) {
      ctx.beginPath();
      ctx.strokeStyle = row % 3 === 0 ? info.accent : 'rgba(224, 170, 117, 0.42)';
      ctx.lineWidth = row % 3 === 0 ? 2.6 : 1.4;
      for (let x = 34; x <= w - 34; x += 14) {
        const phase = (x * 0.018) + time * 2.2 + row * 0.55;
        const y = 122 + row * 21 + Math.sin(phase) * 14;
        if (x === 34) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Center monogram reticle floating over live waves
    ctx.strokeStyle = '#F2EFEA';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, 208, 48 + Math.sin(time * 2.4) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F2EFEA';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText(info.code, w / 2, 210);
    ctx.restore();

    // Crisp outer archive border
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    // Header strip
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#101014';
    ctx.font = '700 24px "DM Sans", sans-serif';
    ctx.fillText(info.code, 38, 68);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#524E49';
    ctx.font = '600 18px "DM Sans", sans-serif';
    ctx.fillText('KORA ATELIER', w - 38, 68);

    // Scrolling marquee ticker strip in crimson/moss ribbon
    ctx.fillStyle = info.accent;
    ctx.fillRect(20, 336, w - 40, 46);
    ctx.save();
    ctx.beginPath();
    ctx.rect(24, 336, w - 48, 46);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.font = '700 19px "DM Sans", sans-serif';
    const ticker = `${info.spec}   /   KORA ATELIER   /   `;
    const offset = -((time * 48) % 340);
    ctx.fillText(ticker + ticker + ticker, 24 + offset, 366);
    ctx.restore();

    // Editorial title & copy
    ctx.textAlign = 'left';
    ctx.fillStyle = '#101014';
    ctx.font = '600 44px Georgia, serif';
    ctx.fillText(info.title, 38, 448);

    ctx.fillStyle = '#47443F';
    ctx.font = '500 21px "DM Sans", sans-serif';
    ctx.fillText(info.note, 38, 492);

    ctx.fillStyle = '#101014';
    ctx.fillRect(38, h - 98, w - 76, 3);
    ctx.font = '600 17px "DM Sans", sans-serif';
    ctx.fillText('ARSIP POTONGAN INTI', 38, h - 56);

    tex.needsUpdate = true;
  }

  draw(0);

  return {
    texture: tex,
    setGarment(id) {
      if (metaMap[id]) {
        activeId = id;
        lastDraw = -1;
        draw(lastDraw + 0.05);
      }
    },
    update(time) {
      draw(time);
    }
  };
}

export async function createHeroAtelierStage({
  canvas,
  onReady,
  onError,
  onTagHover,
  onTagSelect
}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    if (onError) onError('Grafis akselerasi tidak aktif pada peramban ini.');
    throw err;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.environment = buildAtelierStudioEnv(THREE, renderer);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 60);
  camera.position.set(0, 0, 6.4);

  // Post-processing pipeline with RGBA render target preserving full canvas alpha transparency
  const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat
  });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  renderPass.clearAlpha = 0;
  composer.addPass(renderPass);

  const opticalPass = new ShaderPass(OpticalDispersionShader);
  composer.addPass(opticalPass);

  scene.add(new THREE.AmbientLight(0xfffaf4, 0.5));

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.2);
  keyLight.position.set(3.8, 5.2, 5.5);
  scene.add(keyLight);

  const rimWarm = new THREE.DirectionalLight(0xdfa572, 2.3);
  rimWarm.position.set(-4.5, 2.0, -3.2);
  scene.add(rimWarm);

  const cursorLight = new THREE.PointLight(0xfff4e6, 3.8, 12, 1.5);
  cursorLight.position.set(0, 0.6, 3.6);
  scene.add(cursorLight);

  const silkNormal = createSilkNormalMap(THREE);

  // Luxury Atelier Materials
  const crimsonSilkMat = new THREE.MeshPhysicalMaterial({
    map: createSilkRibbonAlbedo(THREE, '#B61A20', '#E2B480'),
    normalMap: silkNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.3,
    metalness: 0.1,
    sheen: 0.95,
    sheenRoughness: 0.34,
    sheenColor: new THREE.Color(0xff9b9f),
    clearcoat: 0.38,
    clearcoatRoughness: 0.22,
    side: THREE.DoubleSide
  });

  const obsidianSilkMat = new THREE.MeshPhysicalMaterial({
    map: createSilkRibbonAlbedo(THREE, '#16161B', '#D9A370'),
    normalMap: silkNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.34,
    metalness: 0.18,
    sheen: 0.88,
    sheenRoughness: 0.38,
    sheenColor: new THREE.Color(0xe5b384),
    clearcoat: 0.35,
    side: THREE.DoubleSide
  });

  const champagneSilkMat = new THREE.MeshPhysicalMaterial({
    map: createSilkRibbonAlbedo(THREE, '#DDD0BE', '#C41E24'),
    normalMap: silkNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.26,
    metalness: 0.24,
    sheen: 0.96,
    sheenRoughness: 0.3,
    sheenColor: new THREE.Color(0xfff8ee),
    clearcoat: 0.4,
    side: THREE.DoubleSide
  });

  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0aa75,
    metalness: 0.98,
    roughness: 0.15,
    clearcoat: 0.75,
    clearcoatRoughness: 0.08,
    envMapIntensity: 2.0
  });

  const pianoObsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x131318,
    metalness: 0.32,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.95
  });

  const glassCoverMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.24,
    roughness: 0.04,
    metalness: 0.08,
    iridescence: 1.0,
    iridescenceIOR: 1.48,
    iridescenceThicknessRange: [140, 480],
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.35
  });

  const crystalPrismMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.36,
    roughness: 0.05,
    metalness: 0.06,
    iridescence: 1.0,
    iridescenceIOR: 1.55,
    iridescenceThicknessRange: [180, 520],
    clearcoat: 1.0,
    envMapIntensity: 2.4
  });

  // =========================================================================
  // ZONE 0: HERO ATELIER SCULPTURE
  // Sculpted Piano-Obsidian & Brass Mannequin Bust + Pleated Gold-Edged Silk Ribbons + 8 Bevelled Punched Hangtags
  // =========================================================================
  const heroGroup = new THREE.Group();
  heroGroup.position.set(0, 0.2, 0);
  scene.add(heroGroup);

  const heroRibbonMainGeom = buildCoutureSilkRibbon(
    THREE,
    [
      [-1.5, 2.75, -0.45],
      [-0.55, 0.82, 0.48],
      [0.48, -0.25, 0.85],
      [2.15, -0.95, 0.42],
      [4.15, -0.42, -0.25]
    ],
    0.42,
    104,
    12,
    0.65
  );
  heroGroup.add(new THREE.Mesh(heroRibbonMainGeom, crimsonSilkMat));

  const heroRibbonLowerGeom = buildCoutureSilkRibbon(
    THREE,
    [
      [-4.1, -1.72, 0.82],
      [-1.6, -1.02, 1.22],
      [0.15, -1.52, 1.12],
      [1.85, -1.22, 0.92],
      [4.1, -1.75, 0.55]
    ],
    0.32,
    96,
    10,
    0.52
  );
  heroGroup.add(new THREE.Mesh(heroRibbonLowerGeom, obsidianSilkMat));

  // Centerpiece: Piano-Obsidian & Champagne-Brass Sculpted Couture Mannequin Bust
  const centerPivot = new THREE.Group();
  heroGroup.add(centerPivot);

  const mannequinBust = buildAtelierMannequinBust(THREE, pianoObsidianMat, brassMat, crimsonSilkMat);
  mannequinBust.scale.setScalar(1.06);
  mannequinBust.position.y = 0.04;
  centerPivot.add(mannequinBust);

  // Twin slim brushed-brass tailoring halo rings orbiting the bust
  const bustHaloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.014, 14, 96), brassMat);
  bustHaloOuter.rotation.set(0.38, 0.25, 0.1);
  centerPivot.add(bustHaloOuter);

  const bustHaloInner = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.022, 18, 84), crystalPrismMat);
  bustHaloInner.rotation.set(-0.62, -0.3, 0.25);
  centerPivot.add(bustHaloInner);

  // 8 Orbiting Thick Bevelled Luxury Garment Hangtags with Real Punched Holes & Silk Loop Cords
  const tagsPivot = new THREE.Group();
  tagsPivot.rotation.set(0.14, -0.08, 0.05);
  heroGroup.add(tagsPivot);

  const bevelTagGeom = buildBevelledHangtagGeometry(THREE, 0.44, 0.64, 0.022);
  const tagSideMat = new THREE.MeshStandardMaterial({ color: 0x26242b, roughness: 0.45, metalness: 0.35 });
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.225, 0),
    new THREE.Vector3(0.025, 0.34, 0.02),
    new THREE.Vector3(-0.015, 0.43, 0),
    new THREE.Vector3(0, 0.225, 0)
  ]);
  const tagCordGeom = new THREE.TubeGeometry(cordCurve, 20, 0.0045, 6, false);

  const interactiveMeshes = [];
  const tagEntries = [];

  const tagOrbitR = 1.54;
  for (let i = 0; i < ATELIER_TAGS.length; i++) {
    const item = ATELIER_TAGS[i];
    const angle = (i / ATELIER_TAGS.length) * Math.PI * 2 + 0.2;
    const basePos = new THREE.Vector3(
      Math.cos(angle) * tagOrbitR,
      Math.sin(angle) * tagOrbitR * 0.78,
      Math.sin(angle * 2) * 0.44
    );

    const holder = new THREE.Group();
    holder.position.copy(basePos);
    holder.lookAt(basePos.x * 0.65, basePos.y * 0.65, 5.5);

    const tex = createGarmentTagTexture(THREE, item);
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.38,
      metalness: 0.08,
      clearcoat: 0.42,
      clearcoatRoughness: 0.25
    });
    const tagMesh = new THREE.Mesh(bevelTagGeom, [faceMat, tagSideMat]);
    tagMesh.userData = { tagIndex: i, item };
    holder.add(tagMesh);

    // 3D Brass Grommet Ring seated around the real punched hole
    const grommet = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 10, 22), brassMat);
    grommet.position.set(0, 0.225, 0.015);
    holder.add(grommet);

    // Fine braided brass/silk hanging cord loop
    holder.add(new THREE.Mesh(tagCordGeom, brassMat));

    tagsPivot.add(holder);
    interactiveMeshes.push(tagMesh);
    tagEntries.push({
      holder,
      basePos,
      normalDir: basePos.clone().normalize(),
      popAmount: 0,
      clickPulse: 0,
      item
    });
  }

  // =========================================================================
  // ZONE 1: DARK SHOWCASE (#koleksi): Pleated Champagne-Crimson Silk Sash & Crystal-Glass Brass Vitrine
  // =========================================================================
  const showcaseGroup = new THREE.Group();
  showcaseGroup.position.set(0, -5.6, 0);
  showcaseGroup.visible = false;
  scene.add(showcaseGroup);

  const darkSilkGeom = buildCoutureSilkRibbon(
    THREE,
    [
      [-4.6, 1.75, 0.85],
      [-1.85, 1.15, 1.35],
      [0.45, 0.42, 1.55],
      [2.45, -0.22, 1.3],
      [4.75, -0.88, 0.9]
    ],
    0.34,
    104,
    12,
    0.72
  );
  showcaseGroup.add(new THREE.Mesh(darkSilkGeom, champagneSilkMat));

  const showcaseBrassArc = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.016, 14, 96, Math.PI * 1.18), brassMat);
  showcaseBrassArc.rotation.set(0.55, 0.25, -0.4);
  showcaseBrassArc.position.set(0.6, 0.1, 0.35);
  showcaseGroup.add(showcaseBrassArc);

  // Shimmering champagne dust motes in the dark showcase zone
  const motePos = new Float32Array(60 * 3);
  for (let i = 0; i < 60; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 8.5;
    motePos[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const darkMotes = new THREE.Points(
    moteGeom,
    new THREE.PointsMaterial({ color: 0xe6be94, size: 0.026, transparent: true, opacity: 0.55, depthWrite: false })
  );
  showcaseGroup.add(darkMotes);

  // Crystal-Glass & Brushed-Brass Framed Lookbook Archive Vitrine with Live Animated Screen
  const platePivot = new THREE.Group();
  platePivot.position.set(1.42, 0.08, -0.2);
  showcaseGroup.add(platePivot);

  const liveVitrine = createLiveVitrineScreen();
  const plateFaceMat = new THREE.MeshPhysicalMaterial({
    map: liveVitrine.texture,
    roughness: 0.26,
    metalness: 0.04
  });

  // Inner print core
  platePivot.add(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 2.28, 0.08),
      [pianoObsidianMat, pianoObsidianMat, pianoObsidianMat, pianoObsidianMat, plateFaceMat, plateFaceMat]
    )
  );

  // Gleaming Crystal Acrylic Glass Cover floating slightly in front of the archive print
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(1.76, 2.32, 0.025), glassCoverMat);
  glassFront.position.z = 0.068;
  platePivot.add(glassFront);

  // Architectural Brushed-Brass Perimeter Frame Rails + 4 Corner Pins
  const railH = new THREE.BoxGeometry(1.86, 0.048, 0.14);
  const railV = new THREE.BoxGeometry(0.048, 2.38, 0.14);
  const topRail = new THREE.Mesh(railH, brassMat);
  topRail.position.y = 1.18;
  const botRail = new THREE.Mesh(railH, brassMat);
  botRail.position.y = -1.18;
  const leftRail = new THREE.Mesh(railV, brassMat);
  leftRail.position.x = -0.9;
  const rightRail = new THREE.Mesh(railV, brassMat);
  rightRail.position.x = 0.9;
  platePivot.add(topRail, botRail, leftRail, rightRail);

  const pinGeom = new THREE.CylinderGeometry(0.028, 0.028, 0.16, 16);
  for (const [px, py] of [
    [-0.84, 1.12],
    [0.84, 1.12],
    [-0.84, -1.12],
    [0.84, -1.12]
  ]) {
    const pin = new THREE.Mesh(pinGeom, brassMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(px, py, 0.01);
    platePivot.add(pin);
  }

  // Crimson wax-seal badge accent on frame edge
  const sealDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 28), crimsonSilkMat);
  sealDisk.rotation.x = Math.PI / 2;
  sealDisk.position.set(-0.78, 0.72, 0.09);
  platePivot.add(sealDisk);

  // =========================================================================
  // ZONE 2: STUDIO EDGE FRAMING (#studio): Floating Gold-Edged Silk Ribbons on Wide Edges
  // =========================================================================
  const studioEdgeGroup = new THREE.Group();
  studioEdgeGroup.visible = false;
  scene.add(studioEdgeGroup);

  const leftEdgeSilkGeom = buildCoutureSilkRibbon(
    THREE,
    [
      [-4.95, 2.6, 0.05],
      [-4.68, 0.4, 0.45],
      [-4.92, -2.5, 0.15]
    ],
    0.18,
    56,
    6,
    0.55
  );
  const rightEdgeSilkGeom = buildCoutureSilkRibbon(
    THREE,
    [
      [4.95, 2.5, 0.05],
      [4.7, -0.35, 0.45],
      [4.92, -2.5, 0.15]
    ],
    0.18,
    56,
    6,
    -0.55
  );
  studioEdgeGroup.add(new THREE.Mesh(leftEdgeSilkGeom, crimsonSilkMat));
  studioEdgeGroup.add(new THREE.Mesh(rightEdgeSilkGeom, champagneSilkMat));

  // =========================================================================
  // ZONE 3: FITTING FINALE (#pesanan): Contoured Luxury Coat Hanger + Pleated Silk Loop + Precision Rings
  // =========================================================================
  const finaleGroup = new THREE.Group();
  finaleGroup.position.set(-1.95, -5.8, -0.35);
  finaleGroup.visible = false;
  scene.add(finaleGroup);

  const finaleHanger = buildSculptedAtelierHanger(THREE, brassMat, pianoObsidianMat);
  finaleHanger.scale.setScalar(0.96);
  finaleGroup.add(finaleHanger);

  const finaleSilkGeom = buildCoutureSilkRibbon(
    THREE,
    [
      [-1.52, -0.45, 0.45],
      [-0.65, -0.95, 0.9],
      [0.65, -0.65, 0.72],
      [1.42, 0.15, 0.15],
      [0.45, 0.82, -0.35],
      [-1.15, 0.42, 0.1]
    ],
    0.24,
    72,
    8,
    0.85
  );
  const finaleSilkLoop = new THREE.Mesh(finaleSilkGeom, crimsonSilkMat);
  finaleGroup.add(finaleSilkLoop);

  const finaleRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.016, 14, 88), brassMat);
  finaleRing.rotation.x = 0.6;
  finaleGroup.add(finaleRing);

  const finaleRingInner = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.008, 12, 76), brassMat);
  finaleRingInner.rotation.set(-0.45, 0.5, 0.2);
  finaleGroup.add(finaleRingInner);

  // =========================================================================
  // INTERACTION & CONTINUOUS 4-ZONE SCROLL CHOREOGRAPHY
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2(99, 99);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    paused: reducedMotion,
    pointerX: 0,
    pointerY: 0,
    smoothX: 0,
    smoothY: 0,
    hoveredIdx: -1,
    scrollHeroToDark: 0,
    scrollDarkToStudio: 0,
    scrollStudioToFinale: 0,
    smoothHeroToDark: 0,
    smoothDarkToStudio: 0,
    smoothStudioToFinale: 0,
    scrollTotal: 0,
    scrollVelocity: 0,
    lastScrollY: window.scrollY,
    pointerSpeed: 0,
    dragSpinYaw: 0,
    dragSpinVel: 0,
    isDragging: false,
    lastDragX: 0,
    time: 0,
    disposed: false
  };

  function updateScrollProgress() {
    const heroEl = document.getElementById('hero');
    const koleksiEl = document.getElementById('koleksi');
    const studioEl = document.getElementById('studio');
    const pesananEl = document.getElementById('pesanan');
    const vh = Math.max(window.innerHeight, 1);
    const y = window.scrollY;
    state.scrollVelocity = clamp(Math.abs(y - state.lastScrollY) * 0.015, 0, 1.5);
    state.lastScrollY = y;
    const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 1);
    state.scrollTotal = clamp(y / maxScroll, 0, 1);

    if (heroEl && koleksiEl) {
      const start = heroEl.offsetTop;
      const end = Math.max(koleksiEl.offsetTop, vh * 0.85);
      state.scrollHeroToDark = clamp((y - start) / Math.max(end - start, 1), 0, 1);
    }

    if (studioEl) {
      const enterStart = studioEl.offsetTop - vh * 0.78;
      const enterEnd = studioEl.offsetTop - vh * 0.08;
      state.scrollDarkToStudio = clamp((y - enterStart) / Math.max(enterEnd - enterStart, 1), 0, 1);
    }

    if (pesananEl) {
      const finStart = pesananEl.offsetTop - vh * 0.75;
      const finEnd = pesananEl.offsetTop - vh * 0.1;
      state.scrollStudioToFinale = clamp((y - finStart) / Math.max(finEnd - finStart, 1), 0, 1);
    }
  }

  function onPointerMove(e) {
    const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
    const spd = Math.hypot(nx - state.pointerX, ny - state.pointerY);
    state.pointerSpeed = clamp(state.pointerSpeed + spd * 3.5, 0, 1.4);
    state.pointerX = clamp(nx, -1, 1);
    state.pointerY = clamp(ny, -1, 1);
    pointerNDC.set(state.pointerX, state.pointerY);

    if (state.isDragging) {
      const dx = e.clientX - state.lastDragX;
      state.lastDragX = e.clientX;
      state.dragSpinVel = dx * 0.011;
      state.dragSpinYaw += dx * 0.008;
    }
  }

  function onPointerDown(e) {
    if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, .bag-drawer, .checkout-modal')) {
      return;
    }
    if (state.scrollHeroToDark < 0.45) {
      state.isDragging = true;
      state.lastDragX = e.clientX;

      if (state.hoveredIdx >= 0) {
        const entry = tagEntries[state.hoveredIdx];
        entry.clickPulse = 1.0;
        state.dragSpinVel += 0.07;
        if (onTagSelect) onTagSelect(entry.item);
      }
    }
  }

  function onPointerUp() {
    state.isDragging = false;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('scroll', updateScrollProgress, { passive: true });

  function resize() {
    const w = Math.max(window.innerWidth, 320);
    const h = Math.max(window.innerHeight, 320);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.z = w < 720 ? 9.6 : w < 1024 ? 7.1 : 6.4;
    heroGroup.position.x = 0;
    heroGroup.position.y = w < 720 ? -0.9 : 0.2;
    platePivot.position.x = w < 900 ? 0 : 1.42;
    camera.updateProjectionMatrix();
    updateScrollProgress();
  }

  window.addEventListener('resize', resize);
  resize();

  let rafId = 0;
  let lastNow = performance.now();

  function animate(now) {
    if (state.disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;

    state.smoothX = lerp(state.smoothX, state.pointerX, 1 - Math.exp(-7.5 * dt));
    state.smoothY = lerp(state.smoothY, state.pointerY, 1 - Math.exp(-7.5 * dt));

    // Buttery damped scroll timeline interpolation (Buttermax-style smooth inertia)
    const scrollDamp = 1 - Math.exp(-6.5 * dt);
    state.smoothHeroToDark = lerp(state.smoothHeroToDark, state.scrollHeroToDark, scrollDamp);
    state.smoothDarkToStudio = lerp(state.smoothDarkToStudio, state.scrollDarkToStudio, scrollDamp);
    state.smoothStudioToFinale = lerp(state.smoothStudioToFinale, state.scrollStudioToFinale, scrollDamp);
    state.scrollVelocity *= Math.exp(-6.0 * dt);
    state.pointerSpeed *= Math.exp(-5.0 * dt);

    if (!state.paused) {
      state.time += dt;
      state.dragSpinYaw += state.dragSpinVel;
      state.dragSpinVel *= Math.exp(-4.5 * dt);
    }

    cursorLight.position.x = lerp(cursorLight.position.x, state.smoothX * 4.2, 1 - Math.exp(-9 * dt));
    cursorLight.position.y = lerp(cursorLight.position.y, state.smoothY * 2.8, 1 - Math.exp(-9 * dt));

    const p1 = smoothstep(0.05, 0.94, state.smoothHeroToDark);
    const p2 = smoothstep(0.05, 0.95, state.smoothDarkToStudio);
    const p3 = smoothstep(0.05, 0.95, state.smoothStudioToFinale);
    const waveAmp = state.paused ? 0.01 : 0.082;

    // ZONE 0: Sculpted Mannequin Bust, Pleated Silk Ribbons & 8 Bevelled Punched Hangtags
    heroGroup.position.y = lerp(window.innerWidth < 720 ? -0.9 : 0.2, 4.9, p1);
    heroGroup.scale.setScalar(lerp(1.0, 0.72, p1));
    heroGroup.visible = p1 < 0.98;

    if (heroGroup.visible) {
      const autoSpin = state.paused ? 0 : state.time * 0.34;
      centerPivot.rotation.y = autoSpin + state.dragSpinYaw + state.smoothX * 0.62;
      centerPivot.rotation.x = -state.smoothY * 0.26;
      bustHaloOuter.rotation.z = state.paused ? 0.1 : state.time * 0.36;
      bustHaloInner.rotation.x = -0.62 + (state.paused ? 0 : Math.sin(state.time * 0.8) * 0.22);

      // Keep hangtags facing forward smoothly so embossed typography never mirrors backwards
      tagsPivot.rotation.y = (state.paused ? 0 : Math.sin(state.time * 0.42) * 0.24) + clamp(state.dragSpinYaw * 0.25, -0.45, 0.45) + state.smoothX * 0.28;
      tagsPivot.rotation.x = 0.08 - state.smoothY * 0.22;
      tagsPivot.rotation.z = state.paused ? 0 : Math.sin(state.time * 0.31) * 0.08;

      rippleRibbon(heroRibbonMainGeom, state.time, state.smoothX, state.smoothY, waveAmp);
      rippleRibbon(heroRibbonLowerGeom, state.time + 1.5, -state.smoothX * 0.85, state.smoothY, waveAmp * 0.75);

      if (p1 < 0.35 && Math.abs(pointerNDC.x) <= 1 && Math.abs(pointerNDC.y) <= 1) {
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(interactiveMeshes, false);
        const nextIdx = hits.length > 0 ? hits[0].object.userData.tagIndex : -1;
        if (nextIdx !== state.hoveredIdx) {
          state.hoveredIdx = nextIdx;
          if (onTagHover) onTagHover(nextIdx >= 0 ? tagEntries[nextIdx].item : null);
        }
      } else if (state.hoveredIdx !== -1) {
        state.hoveredIdx = -1;
        if (onTagHover) onTagHover(null);
      }

      for (let i = 0; i < tagEntries.length; i++) {
        const entry = tagEntries[i];
        const targetPop = i === state.hoveredIdx ? 0.32 : 0.0;
        entry.popAmount = lerp(entry.popAmount, targetPop, 1 - Math.exp(-12 * dt));
        entry.clickPulse = lerp(entry.clickPulse, 0, 1 - Math.exp(-7 * dt));

        const totalPop = entry.popAmount + entry.clickPulse * 0.38;
        entry.holder.position.copy(entry.basePos).addScaledVector(entry.normalDir, totalPop);
        entry.holder.scale.setScalar(1 + entry.popAmount * 0.22 + entry.clickPulse * 0.2);
      }
    }

    // ZONE 1: Dark showcase sweeping silk sash, motes & Crystal-Brass Vitrine
    showcaseGroup.position.y = lerp(-5.4, 0.0, p1) + p2 * 5.6;
    showcaseGroup.visible = p1 > 0.04 && p2 < 0.98;

    if (showcaseGroup.visible) {
      if (!state.paused) liveVitrine.update(state.time);
      rippleRibbon(darkSilkGeom, state.time * 0.95, state.smoothX * 1.1, state.smoothY * 1.1, waveAmp * 1.0);
      showcaseBrassArc.rotation.z = -0.4 + p1 * 0.8 + p2 * 1.2 + state.smoothX * 0.25;
      darkMotes.rotation.y = state.paused ? 0 : state.time * 0.05;
      platePivot.rotation.y = -0.26 + state.smoothX * 0.38 + (state.paused ? 0 : Math.sin(state.time * 0.85) * 0.05);
      platePivot.rotation.x = 0.04 - state.smoothY * 0.24;
      platePivot.position.y = 0.08 + (state.paused ? 0 : Math.sin(state.time * 1.25) * 0.055);
    }

    // ZONE 2: Ambient gold-edged silk framing ribbons strictly in outer wide margins
    const isWide = window.innerWidth >= 1520;
    const studioActive = p2 * (1 - p3);
    studioEdgeGroup.visible = isWide && studioActive > 0.05;
    if (studioEdgeGroup.visible) {
      const spread = lerp(2.2, 0.0, studioActive);
      studioEdgeGroup.children[0].position.x = -spread;
      studioEdgeGroup.children[1].position.x = spread;
      rippleRibbon(leftEdgeSilkGeom, state.time * 0.9 + state.scrollTotal * 4, state.smoothX * 0.5, state.smoothY * 0.7, waveAmp * 0.8);
      rippleRibbon(rightEdgeSilkGeom, state.time * 0.9 - state.scrollTotal * 4, -state.smoothX * 0.5, state.smoothY * 0.7, waveAmp * 0.8);
    }

    // ZONE 3: Sculpted Contoured Coat Hanger + Pleated Silk Loop + Twin Brass Rings
    finaleGroup.visible = p3 > 0.05;
    if (finaleGroup.visible) {
      const finX = window.innerWidth < 900 ? 0.0 : -1.95;
      finaleGroup.scale.setScalar(0.76);
      finaleGroup.position.set(finX, lerp(-5.2, -1.28, p3), -0.35);
      const scrollRot = state.scrollTotal * 6.0;
      finaleHanger.rotation.y = scrollRot + state.smoothX * 0.75 + (state.paused ? 0 : state.time * 0.35);
      finaleHanger.rotation.x = 0.12 - state.smoothY * 0.35;
      finaleRing.rotation.z = -scrollRot * 0.65 + (state.paused ? 0 : state.time * 0.42);
      finaleRingInner.rotation.y = scrollRot * 0.5 + (state.paused ? 0 : -state.time * 0.35);
      finaleSilkLoop.rotation.y = (state.paused ? 0 : -state.time * 0.28) + state.smoothX * 0.4;
      rippleRibbon(finaleSilkGeom, state.time * 1.05, state.smoothX * 0.7, state.smoothY * 0.7, waveAmp * 0.7);
    }

    // Drive velocity-reactive optical chromatic dispersion & subtle cinema grain
    const dynamicAberration = state.paused
      ? 0.001
      : 0.0018 + (state.scrollVelocity * 0.0085) + (state.pointerSpeed * 0.0045);
    opticalPass.uniforms.uAberration.value = lerp(opticalPass.uniforms.uAberration.value, dynamicAberration, 1 - Math.exp(-8 * dt));
    opticalPass.uniforms.uTime.value = state.time;

    composer.render();
  }

  rafId = requestAnimationFrame(animate);
  if (onReady) onReady();

  return {
    setPaused(paused) {
      state.paused = Boolean(paused);
    },
    setShowcaseGarment(garmentId) {
      liveVitrine.setGarment(garmentId);
    },
    dispose() {
      state.disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('scroll', updateScrollProgress);
      window.removeEventListener('resize', resize);
      composer.dispose();
      rt.dispose();
      renderer.dispose();
    }
  };
}
