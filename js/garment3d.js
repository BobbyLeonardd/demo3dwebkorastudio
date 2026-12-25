import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_PATHS = {
  'boxy-tee': new URL('../models/boxy-tee.glb', import.meta.url).href,
  'atelier-jacket': new URL('../models/atelier-jacket.glb', import.meta.url).href,
  'shell-hoodie': new URL('../models/shell-hoodie.glb', import.meta.url).href
};

const CAMERA_PRESETS = {
  front: { pos: [0, 0.04, 3.85], target: [0, -0.02, 0], yaw: 0, pitch: 0.05 },
  back: { pos: [0, 0.05, 3.85], target: [0, -0.02, 0], yaw: Math.PI, pitch: 0.05 },
  macro: { pos: [0.22, 0.34, 1.82], target: [0.02, 0.28, 0.14], yaw: -0.2, pitch: 0.08 }
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Generates procedural tangent-space RGB woven fabric normal & roughness maps
 * to enrich real GLB garment meshes that do not carry embedded micro-weave maps.
 */
function createFabricPBRMaps(weaveType) {
  const size = 512;
  const heightField = new Float32Array(size * size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      let h = 0.5;
      let rough = 222;

      if (weaveType === 'twill') {
        const diag = (x + y) * 0.52;
        const warp = Math.sin(diag) * 0.5 + 0.5;
        const weft = Math.sin((x - y * 0.35) * 1.1) * 0.5 + 0.5;
        const micro = (((x * 17 + y * 31) ^ (x * 7)) & 15) / 15;
        h = 0.32 + warp * 0.42 + weft * 0.16 + micro * 0.1;
        rough = Math.round(218 - warp * 22 + micro * 18);
      } else if (weaveType === 'wool') {
        const band = Math.floor(x / 32) % 2;
        const angleCoord = band === 0 ? x + y : x - y;
        const herring = Math.sin(angleCoord * 0.34) * 0.5 + 0.5;
        const fuzz = (((x * 43 + y * 19) ^ (y * 13)) & 31) / 31;
        h = 0.28 + herring * 0.42 + fuzz * 0.22;
        rough = Math.round(228 - herring * 18 + fuzz * 16);
      } else {
        const gx = x % 16;
        const gy = y % 16;
        const isGrid = gx < 2 || gy < 2;
        const fine = Math.sin(x * 1.57) * Math.sin(y * 1.57) * 0.14;
        h = isGrid ? 0.84 : 0.44 + fine;
        rough = isGrid ? 174 : 212;
      }

      heightField[idx] = clamp(h, 0, 1);
      const p4 = idx * 4;
      const rv = clamp(rough, 145, 250);
      rImg.data[p4] = rv;
      rImg.data[p4 + 1] = rv;
      rImg.data[p4 + 2] = rv;
      rImg.data[p4 + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const strength = weaveType === 'ripstop' ? 2.8 : 2.1;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dX = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dY = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(dX, dY, 1.0);
      const p4 = (y * size + x) * 4;
      nImg.data[p4] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(8, 8);
  normalMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(8, 8);
  roughnessMap.anisotropy = 4;

  return { normalMap, roughnessMap };
}

/**
 * Generates hangtag cardstock texture with crisp editorial typography.
 */
function createHangtagTexture(garment) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#111115';
  ctx.fillRect(0, 0, 256, 420);

  ctx.strokeStyle = '#C41E24';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 392);

  ctx.beginPath();
  ctx.arc(128, 48, 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#F2EEE7';
  ctx.textAlign = 'center';
  ctx.font = '600 44px Georgia, serif';
  ctx.fillText('KORA', 128, 146);

  ctx.fillStyle = '#D49A6A';
  ctx.font = '600 16px "DM Sans", sans-serif';
  ctx.fillText('ATELIER EDITION', 128, 178);

  ctx.fillStyle = '#2A2830';
  ctx.fillRect(46, 206, 164, 2);

  ctx.fillStyle = '#F2EEE7';
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText(garment.code, 128, 254);

  ctx.fillStyle = '#B7B0A6';
  ctx.font = '500 15px "DM Sans", sans-serif';
  ctx.fillText(garment.gsm, 128, 286);
  ctx.fillText('ARCHIVE PIECE', 128, 356);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a fashion-photography softbox studio HDRI environment map.
 */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x181920);

  const panels = [
    { pos: [0, 7.5, 1.5], rot: [Math.PI / 2, 0, 0], size: [16, 16], color: 0xfffaf2 },
    { pos: [7.5, 2.0, -1.2], rot: [0, -Math.PI / 2.2, 0], size: [7, 13], color: 0xebac78 },
    { pos: [-7.5, 1.0, 2.2], rot: [0, Math.PI / 2.3, 0], size: [6.5, 12], color: 0x8996b0 },
    { pos: [0, 1.0, 8.2], rot: [0, Math.PI, 0], size: [12, 7], color: 0xd0cdc8 }
  ];

  for (const p of panels) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(p.size[0], p.size[1]),
      new THREE.MeshBasicMaterial({ color: p.color, side: THREE.DoubleSide })
    );
    m.position.set(...p.pos);
    m.rotation.set(...p.rot);
    envScene.add(m);
  }

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Computes color tint adapted per GLB model so baked textures (especially jacket)
 * stay richly readable across dark and light fabric colorways.
 */
function resolveTintForGarment(garmentId, fabric) {
  if (garmentId === 'atelier-jacket') {
    // Jacket GLB carries a photographic brown-leather/wool albedo map; lift luminance so tint stays rich
    const jacketTints = {
      obsidian: 0x565864,
      ecru: 0xf4eee4,
      umber: 0xdca082,
      slate: 0x6f9482
    };
    return new THREE.Color(jacketTints[fabric.id] || 0xdca082);
  }
  if (garmentId === 'boxy-tee') {
    // Baked white shirt GLB tints cleanly with rich saturation
    const teeTints = {
      obsidian: 0x22232b,
      ecru: 0xe6dfd3,
      umber: 0x733a29,
      slate: 0x2d3f36
    };
    return new THREE.Color(teeTints[fabric.id] || fabric.colorHex);
  }
  // CLO3D hoodie GLB (pure mesh) uses full physical colorway
  const hoodieTints = {
    obsidian: 0x1d1e24,
    ecru: 0xe2dbd0,
    umber: 0x6a3324,
    slate: 0x273830
  };
  return new THREE.Color(hoodieTints[fabric.id] || fabric.colorHex);
}

export async function createGarmentStudio({
  canvas,
  onReady,
  onError,
  onTelemetry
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
  scene.environment = buildStudioEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(...CAMERA_PRESETS.front.pos);

  // 3-point luxury fashion photography lighting rig
  scene.add(new THREE.AmbientLight(0xf6f3ee, 0.56));

  const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.05);
  keyLight.position.set(2.6, 4.0, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xd99b66, 2.4);
  rimLight.position.set(-3.5, 2.2, -2.6);
  scene.add(rimLight);

  const backFillLight = new THREE.DirectionalLight(0x98a8c4, 1.15);
  backFillLight.position.set(3.4, 1.0, -2.8);
  scene.add(backFillLight);

  const cursorLight = new THREE.PointLight(0xfff1e0, 2.6, 8.5, 1.55);
  cursorLight.position.set(0.4, 0.4, 2.6);
  scene.add(cursorLight);

  // Obsidian brushed-stone atelier plinth with inlaid champagne-brass ring & overhead light beam
  const stageBase = new THREE.Group();
  stageBase.position.y = -1.16;
  scene.add(stageBase);

  const plinthDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.08, 0.055, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x131318, roughness: 0.42, metalness: 0.28, clearcoat: 0.45 })
  );
  plinthDisc.position.y = -0.028;
  stageBase.add(plinthDisc);

  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdca572,
    metalness: 0.96,
    roughness: 0.18,
    clearcoat: 0.55
  });

  const floorRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.008, 12, 96), brassMat);
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.y = 0.004;
  stageBase.add(floorRing);

  const outerFloorRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.26, 0.0035, 8, 96),
    new THREE.MeshBasicMaterial({ color: 0x45424e, transparent: true, opacity: 0.6 })
  );
  outerFloorRing.rotation.x = Math.PI / 2;
  stageBase.add(outerFloorRing);

  // Subtle volumetric overhead spotlight cone
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0xf6dfca) } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float fade = pow(vUv.y, 1.9) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        gl_FragColor = vec4(uColor, fade * 0.06);
      }
    `
  });
  const studioLightBeam = new THREE.Mesh(new THREE.ConeGeometry(1.65, 3.6, 48, 1, true), coneMat);
  studioLightBeam.position.set(0, 0.62, -0.15);
  scene.add(studioLightBeam);

  // Floating studio motes
  const motePos = new Float32Array(44 * 3);
  for (let i = 0; i < 44; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 4.4;
    motePos[i * 3 + 1] = (Math.random() - 0.5) * 3.0;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 2.8;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeom,
    new THREE.PointsMaterial({ color: 0xe6be98, size: 0.017, transparent: true, opacity: 0.42, depthWrite: false })
  );
  scene.add(motes);

  const garmentPivot = new THREE.Group();
  garmentPivot.position.y = 0.06;
  scene.add(garmentPivot);

  const wireframeOverlayMat = new THREE.MeshBasicMaterial({
    color: 0xd9a370,
    wireframe: true,
    transparent: true,
    opacity: 0.24,
    depthTest: true
  });

  const pbrCache = {
    twill: createFabricPBRMaps('twill'),
    wool: createFabricPBRMaps('wool'),
    ripstop: createFabricPBRMaps('ripstop')
  };

  const loader = new GLTFLoader();
  const glbCache = new Map(); // garmentId -> normalized cloned root data

  let activeModelGroup = null;
  let activeClothMaterials = [];
  let activeWireframeMeshes = [];
  let activeHangtagPivot = null;
  let activeHangtagTex = null;
  let currentGarment = null;
  let currentFabric = null;
  let loadSeq = 0;
  let initialReadyFired = false;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = {
    paused: reducedMotionQuery.matches,
    wireframe: false,
    pointerX: 0,
    pointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
    pointerVelX: 0,
    pointerVelY: 0,
    scrollTurnYaw: 0,
    isDragging: false,
    dragLastX: 0,
    dragLastY: 0,
    userYaw: 0,
    userPitch: 0.05,
    targetYaw: 0,
    targetPitch: 0.05,
    camPos: new THREE.Vector3(...CAMERA_PRESETS.front.pos),
    camTarget: new THREE.Vector3(...CAMERA_PRESETS.front.target),
    camTargetCurrent: new THREE.Vector3(...CAMERA_PRESETS.front.target),
    sizeScaleX: 1.0,
    sizeScaleY: 1.0,
    targetScaleX: 1.0,
    targetScaleY: 1.0,
    hangtagAngleZ: 0,
    hangtagAngleX: 0,
    hangtagVelZ: 0,
    hangtagVelX: 0,
    time: 0,
    disposed: false
  };

  function loadGLBTemplate(garmentId) {
    if (glbCache.has(garmentId)) {
      return Promise.resolve(glbCache.get(garmentId));
    }
    const url = MODEL_PATHS[garmentId] || MODEL_PATHS['boxy-tee'];
    return new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          const root = gltf.scene;
          // Auto-center and normalize height to 1.88 world units cleanly
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          // Normalize by garment vertical height so A-pose sleeves on jacket/hoodie match tee torso presence
          const targetHeight = garmentId === 'boxy-tee' ? 1.78 : garmentId === 'shell-hoodie' ? 1.68 : 1.62;
          const scale = targetHeight / Math.max(size.y, 0.001);

          const wrapper = new THREE.Group();
          root.position.set(-center.x, -center.y, -center.z);
          wrapper.add(root);
          wrapper.scale.setScalar(scale);

          glbCache.set(garmentId, wrapper);
          resolve(wrapper);
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  function clearActiveModel() {
    if (activeModelGroup) {
      garmentPivot.remove(activeModelGroup);
      activeModelGroup = null;
    }
    for (const m of activeClothMaterials) {
      m.dispose();
    }
    activeClothMaterials = [];
    activeWireframeMeshes = [];
    if (activeHangtagTex) {
      activeHangtagTex.dispose();
      activeHangtagTex = null;
    }
    activeHangtagPivot = null;
  }

  async function setGarment(garment, fabric) {
    currentGarment = garment;
    currentFabric = fabric;
    const seq = ++loadSeq;

    try {
      const template = await loadGLBTemplate(garment.id);
      if (state.disposed || seq !== loadSeq) return;

      clearActiveModel();

      const instance = template.clone(true);
      const container = new THREE.Group();
      container.add(instance);

      const activeFab = currentFabric || fabric;
      const maps = pbrCache[garment.weaveType] || pbrCache.twill;
      const tintColor = resolveTintForGarment(garment.id, activeFab);
      const sheenCol = new THREE.Color(activeFab.sheenHex);

      const meshes = [];
      instance.traverse((obj) => {
        if (obj.isMesh) meshes.push(obj);
      });

      for (const obj of meshes) {
        const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;

        // Upgrade GLB material into cloth-shaded MeshPhysicalMaterial preserving embedded baked maps
        const physMat = new THREE.MeshPhysicalMaterial({
          color: tintColor.clone(),
          map: origMat && origMat.map ? origMat.map : null,
          normalMap: origMat && origMat.normalMap ? origMat.normalMap : maps.normalMap,
          normalScale: new THREE.Vector2(origMat && origMat.normalMap ? 1.0 : 0.72, origMat && origMat.normalMap ? 1.0 : 0.72),
          roughnessMap: origMat && origMat.roughnessMap ? origMat.roughnessMap : maps.roughnessMap,
          aoMap: origMat && origMat.aoMap ? origMat.aoMap : null,
          aoMapIntensity: 0.85,
          roughness: garment.weaveType === 'ripstop' ? 0.78 : 0.88,
          metalness: 0.03,
          sheen: 0.72,
          sheenRoughness: 0.62,
          sheenColor: sheenCol,
          side: THREE.DoubleSide
        });

        obj.material = physMat;
        activeClothMaterials.push(physMat);

        // Matching wireframe tailor-pattern overlay mesh
        const wfMesh = new THREE.Mesh(obj.geometry, wireframeOverlayMat);
        wfMesh.scale.setScalar(1.003);
        wfMesh.visible = state.wireframe;
        obj.add(wfMesh);
        activeWireframeMeshes.push(wfMesh);
      }

      // Signature swinging KORA Atelier hangtag suspended beside shoulder
      activeHangtagTex = createHangtagTexture(garment);
      const hangtagPivot = new THREE.Group();
      hangtagPivot.position.set(-0.38, 0.3, 0.34);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.34, 8), brassMat);
      cord.position.y = -0.17;
      hangtagPivot.add(cord);

      const tagFront = new THREE.MeshStandardMaterial({ map: activeHangtagTex, roughness: 0.5, metalness: 0.14 });
      const tagEdge = new THREE.MeshStandardMaterial({ color: 0x1a191e, roughness: 0.7 });
      const tagMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.26, 0.008),
        [tagEdge, tagEdge, tagEdge, tagEdge, tagFront, tagFront]
      );
      tagMesh.position.y = -0.45;
      hangtagPivot.add(tagMesh);

      container.add(hangtagPivot);
      activeHangtagPivot = hangtagPivot;

      rimLight.color.setHex(fabric.accentRim);
      garmentPivot.add(container);
      activeModelGroup = container;
      forceOneFrame = true;

      if (!initialReadyFired) {
        initialReadyFired = true;
        if (onReady) onReady();
      }
    } catch (err) {
      console.error('[KORA GarmentStudio]', err);
      if (seq === loadSeq && onError) {
        onError('Gagal memuat berkas model pakaian.');
      }
    }
  }

  function updateFabric(garment, fabric) {
    currentGarment = garment;
    currentFabric = fabric;
    const tintColor = resolveTintForGarment(garment.id, fabric);
    const sheenCol = new THREE.Color(fabric.sheenHex);
    for (const mat of activeClothMaterials) {
      mat.color.copy(tintColor);
      mat.sheenColor.copy(sheenCol);
      mat.needsUpdate = true;
    }
    rimLight.color.setHex(fabric.accentRim);
    forceOneFrame = true;
  }

  function setSizeScale(scaleX, scaleY) {
    state.targetScaleX = scaleX;
    state.targetScaleY = scaleY;
    forceOneFrame = true;
  }

  function setCameraPreset(presetName) {
    const preset = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.front;
    state.camPos.set(...preset.pos);
    state.camTarget.set(...preset.target);
    state.targetYaw = preset.yaw;
    state.targetPitch = preset.pitch;
    forceOneFrame = true;
  }

  function setWireframe(enabled) {
    state.wireframe = Boolean(enabled);
    for (const wf of activeWireframeMeshes) {
      wf.visible = state.wireframe;
    }
    forceOneFrame = true;
  }

  function setPaused(paused) {
    state.paused = Boolean(paused);
  }

  function resetView() {
    setCameraPreset('front');
  }

  function onWindowScroll() {
    const studioEl = document.getElementById('studio');
    if (!studioEl) return;
    const rect = studioEl.getBoundingClientRect();
    const vh = Math.max(window.innerHeight, 1);
    const centerProgress = clamp((vh * 0.5 - rect.top) / Math.max(rect.height, 1), -0.6, 1.0);
    state.scrollTurnYaw = (0.35 - clamp(centerProgress, 0, 0.7) * 0.5) * 0.75;
  }

  function onWindowPointerMove(e) {
    const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
    const dx = nx - state.pointerX;
    const dy = ny - state.pointerY;

    state.pointerVelX = clamp(dx * 16, -2.5, 2.5);
    state.pointerVelY = clamp(dy * 16, -2.5, 2.5);
    state.pointerX = clamp(nx, -1, 1);
    state.pointerY = clamp(ny, -1, 1);

    if (onTelemetry) {
      onTelemetry(state.pointerX, state.pointerY);
    }
  }

  function onCanvasPointerDown(e) {
    state.isDragging = true;
    state.dragLastX = e.clientX;
    state.dragLastY = e.clientY;
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic event capture errors
      }
    }
  }

  function onCanvasPointerMove(e) {
    if (!state.isDragging) return;
    const dx = e.clientX - state.dragLastX;
    const dy = e.clientY - state.dragLastY;
    state.dragLastX = e.clientX;
    state.dragLastY = e.clientY;

    state.targetYaw += dx * 0.011;
    state.targetPitch = clamp(state.targetPitch + dy * 0.006, -0.45, 0.52);
    state.hangtagVelZ -= dx * 0.0022;
    forceOneFrame = true;
  }

  function onCanvasPointerUp(e) {
    state.isDragging = false;
    if (canvas.releasePointerCapture) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  }

  window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  canvas.addEventListener('pointermove', onCanvasPointerMove);
  window.addEventListener('pointerup', onCanvasPointerUp);
  onWindowScroll();

  let rafId = 0;
  let lastNow = performance.now();
  let isVisibleInViewport = true;
  let forceOneFrame = true;

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const width = Math.max(parent.clientWidth, 240);
    const height = Math.max(parent.clientHeight, 240);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    forceOneFrame = true;
  }

  const resizeObserver = new ResizeObserver(resize);
  if (canvas.parentElement) {
    resizeObserver.observe(canvas.parentElement);
  }
  resize();

  const visibilityObserver =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            isVisibleInViewport = Boolean(entries[0] && entries[0].isIntersecting);
            if (isVisibleInViewport) forceOneFrame = true;
          },
          { rootMargin: '200px 0px' }
        )
      : null;

  if (visibilityObserver && canvas.parentElement) {
    visibilityObserver.observe(canvas.parentElement);
  }

  function animate(now) {
    if (state.disposed) return;
    rafId = requestAnimationFrame(animate);

    if (!isVisibleInViewport && !forceOneFrame) {
      lastNow = now;
      return;
    }
    forceOneFrame = false;

    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;

    state.smoothPointerX = lerp(state.smoothPointerX, state.pointerX, 1 - Math.exp(-8 * dt));
    state.smoothPointerY = lerp(state.smoothPointerY, state.pointerY, 1 - Math.exp(-8 * dt));

    camera.position.lerp(state.camPos, 1 - Math.exp(-6.5 * dt));
    state.camTargetCurrent.lerp(state.camTarget, 1 - Math.exp(-6.5 * dt));
    camera.lookAt(state.camTargetCurrent);

    state.sizeScaleX = lerp(state.sizeScaleX, state.targetScaleX, 1 - Math.exp(-8 * dt));
    state.sizeScaleY = lerp(state.sizeScaleY, state.targetScaleY, 1 - Math.exp(-8 * dt));
    garmentPivot.scale.set(state.sizeScaleX, state.sizeScaleY, (state.sizeScaleX + 1) * 0.5);

    cursorLight.position.x = lerp(cursorLight.position.x, state.smoothPointerX * 2.5, 1 - Math.exp(-9 * dt));
    cursorLight.position.y = lerp(cursorLight.position.y, 0.35 + state.smoothPointerY * 1.7, 1 - Math.exp(-9 * dt));

    const cursorYaw = state.paused ? 0 : state.smoothPointerX * 0.56;
    const cursorPitch = state.paused ? 0 : -state.smoothPointerY * 0.22;
    const scrollYaw = state.paused ? 0 : state.scrollTurnYaw;

    state.userYaw = lerp(state.userYaw, state.targetYaw, 1 - Math.exp(-8 * dt));
    state.userPitch = lerp(state.userPitch, state.targetPitch, 1 - Math.exp(-8 * dt));

    if (!state.paused) {
      state.time += dt;
      garmentPivot.position.y = 0.06 + Math.sin(state.time * 1.4) * 0.032;
      motes.rotation.y = state.time * 0.035;
      floorRing.rotation.z = state.time * 0.08;
    }

    garmentPivot.rotation.y = state.userYaw + cursorYaw + scrollYaw;
    garmentPivot.rotation.x = clamp(state.userPitch + cursorPitch, -0.45, 0.52);
    garmentPivot.rotation.z = state.paused ? 0 : -state.smoothPointerX * 0.04;

    if (activeHangtagPivot) {
      const targetForceZ = state.paused ? 0 : -state.pointerVelX * 0.24 - Math.sin(state.time * 1.9) * 0.024;
      const targetForceX = state.paused ? 0 : state.pointerVelY * 0.16;
      state.hangtagVelZ += (targetForceZ - state.hangtagAngleZ * 26) * dt;
      state.hangtagVelX += (targetForceX - state.hangtagAngleX * 24) * dt;
      state.hangtagVelZ *= Math.exp(-4.2 * dt);
      state.hangtagVelX *= Math.exp(-4.2 * dt);
      state.hangtagAngleZ = clamp(state.hangtagAngleZ + state.hangtagVelZ * dt, -0.48, 0.48);
      state.hangtagAngleX = clamp(state.hangtagAngleX + state.hangtagVelX * dt, -0.35, 0.35);
      activeHangtagPivot.rotation.z = state.hangtagAngleZ;
      activeHangtagPivot.rotation.x = state.hangtagAngleX;
    }

    state.pointerVelX *= Math.exp(-10 * dt);
    state.pointerVelY *= Math.exp(-10 * dt);

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  return {
    setGarment,
    updateFabric,
    setSizeScale,
    setCameraPreset,
    setWireframe,
    setPaused,
    resetView,
    isPaused: () => state.paused,
    dispose() {
      state.disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (visibilityObserver) visibilityObserver.disconnect();
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('scroll', onWindowScroll);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      clearActiveModel();
      renderer.dispose();
    }
  };
}
