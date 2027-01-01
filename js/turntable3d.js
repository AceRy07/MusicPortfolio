// 4Th — Hand-Crafted Blender GLB 3D Smoked-Walnut Hi-Fi Studio
// Turntable, Transparent Dust Cover, Record Crate, Live-VU Tube Amp, Bass Studio Monitors & Braided RCA Cables
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import gsap from "gsap";

// ---------------------------------------------------------------------------
// Custom Dark Photographic Studio Environment
// ---------------------------------------------------------------------------
function createDarkStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060608);

  const room = new THREE.Mesh(
    new THREE.BoxGeometry(28, 18, 28),
    new THREE.MeshBasicMaterial({ color: 0x0b0a0c, side: THREE.BackSide })
  );
  envScene.add(room);

  const softboxKey = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 4.6),
    new THREE.MeshBasicMaterial({ color: 0xffe8cb, side: THREE.DoubleSide })
  );
  softboxKey.position.set(-6.8, 8.4, 5.8);
  softboxKey.lookAt(0, 0, 0);
  envScene.add(softboxKey);

  const rimStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 1.6),
    new THREE.MeshBasicMaterial({ color: 0xffcfa0, side: THREE.DoubleSide })
  );
  rimStrip.position.set(7.6, 5.8, -5.8);
  rimStrip.lookAt(0, 0, 0);
  envScene.add(rimStrip);

  const topStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 1.5),
    new THREE.MeshBasicMaterial({ color: 0xf7eee3, side: THREE.DoubleSide })
  );
  topStrip.rotation.x = Math.PI / 2;
  topStrip.position.set(0.2, 8.8, 0.5);
  envScene.add(topStrip);

  const bounce = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 18),
    new THREE.MeshBasicMaterial({ color: 0x201712, side: THREE.DoubleSide })
  );
  bounce.rotation.x = -Math.PI / 2;
  bounce.position.y = -4;
  envScene.add(bounce);

  const envRT = pmrem.fromScene(envScene, 0.045);
  pmrem.dispose();
  return envRT.texture;
}

// ---------------------------------------------------------------------------
// Fast Procedural Vinyl Grooves (512x512 — 4x faster cold init!), Labels & Sleeves
// ---------------------------------------------------------------------------
function hash2D(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function createVinylPBRTextures() {
  const size = 512;
  const half = size / 2;

  const grooveCanvas = document.createElement("canvas");
  grooveCanvas.width = size;
  grooveCanvas.height = size;
  const gctx = grooveCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext("2d");

  const anisoCanvas = document.createElement("canvas");
  anisoCanvas.width = size;
  anisoCanvas.height = size;
  const actx = anisoCanvas.getContext("2d");

  const gImg = gctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const aImg = actx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const dy = (y - half) / half;
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const r = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * size + x) * 4;

      let bumpVal = 128;
      let roughVal = 68;
      let anisoStrength = 0;

      if (r >= 0.35 && r <= 0.97) {
        const isRunOut = r >= 0.35 && r < 0.44;
        const isTrackGap =
          (r > 0.625 && r < 0.637) ||
          (r > 0.805 && r < 0.816) ||
          r > 0.948;

        if (isRunOut || isTrackGap) {
          bumpVal = 128;
          roughVal = 46;
          anisoStrength = 105;
        } else {
          const fineGroove = Math.sin(r * 340) * 0.5 + 0.5;
          const micro = Math.sin(r * 680) * 0.25 + 0.75;
          const loudness = smoothNoise(r * 32, 2.4) * 0.4 + 0.6;
          bumpVal = Math.round(92 + fineGroove * micro * loudness * 118);
          roughVal = Math.round(78 + (1 - fineGroove) * 32);
          anisoStrength = 255;
        }
      }

      let tx = 0;
      let ty = 1;
      if (r > 0.001) {
        tx = -dy / r;
        ty = dx / r;
      }

      gImg.data[idx] = bumpVal;
      gImg.data[idx + 1] = bumpVal;
      gImg.data[idx + 2] = bumpVal;
      gImg.data[idx + 3] = 255;

      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      aImg.data[idx] = Math.round((tx * 0.5 + 0.5) * 255);
      aImg.data[idx + 1] = Math.round((ty * 0.5 + 0.5) * 255);
      aImg.data[idx + 2] = anisoStrength;
      aImg.data[idx + 3] = 255;
    }
  }

  gctx.putImageData(gImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  actx.putImageData(aImg, 0, 0);

  return {
    bumpMap: new THREE.CanvasTexture(grooveCanvas),
    roughnessMap: new THREE.CanvasTexture(roughCanvas),
    anisotropyMap: new THREE.CanvasTexture(anisoCanvas),
  };
}

function createCenterLabelTexture(track, coverImg = null, side = "A") {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const isSideB = side === "B";
  const bg = isSideB
    ? track.sideBLabelBg || track.labelBg || "#18181b"
    : track.labelBg || "#18181b";
  const fg = isSideB
    ? track.sideBLabelText || track.labelText || "#e6dfd3"
    : track.labelText || "#e6dfd3";
  const isLightBg = bg === "#dcd6ca" || bg === "#e6dfd3";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  if (coverImg) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(coverImg, 0, 0, size, size);
    ctx.restore();
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    grad.addColorStop(
      0,
      isLightBg ? "rgba(230,223,211,0.68)" : "rgba(18,18,22,0.56)"
    );
    grad.addColorStop(
      1,
      isLightBg ? "rgba(218,210,196,0.92)" : "rgba(11,11,14,0.94)"
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 47, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(128, 128, 111, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.92;
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.font = "600 24px 'Inter', sans-serif";
  ctx.fillText((track.shortLabel || track.title).slice(0, 14), 128, 96);

  ctx.globalAlpha = 0.62;
  ctx.font = "500 9px 'Inter', sans-serif";
  ctx.fillText("4Th  ·  33⅓ RPM", 128, 168);

  ctx.globalAlpha = 0.52;
  ctx.font = "600 8px 'Inter', sans-serif";
  ctx.fillText(isSideB ? "SIDE B  ·  STEREO" : "SIDE A  ·  STEREO", 128, 183);

  ctx.globalAlpha = 1;
  ctx.fillStyle = "#08080a";
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createArchivalSleeveTexture(labelText, tone = "#151518") {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, size, size);

  const topWear = ctx.createLinearGradient(0, 0, 0, 10);
  topWear.addColorStop(0, "rgba(230,223,211,0.12)");
  topWear.addColorStop(1, "rgba(230,223,211,0)");
  ctx.fillStyle = topWear;
  ctx.fillRect(0, 0, size, 10);

  ctx.fillStyle = "rgba(230,223,211,0.34)";
  ctx.font = "500 10px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(labelText, size / 2, 38);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Main 3D Studio Hi-Fi Rig Controller
// ---------------------------------------------------------------------------
export class Turntable3DScene {
  constructor(canvas, tracks, callbacks = {}) {
    this.canvas = canvas;
    this.tracks = tracks;
    this.callbacks = callbacks;

    this.browseIndex = 0;
    this.loadedIndex = -1;
    this.currentSide = "A";
    this.isPlaying = false;
    this.progress = 0;
    this.isDraggingCrate = false;
    this.dustCoverOpen = true;
    this.ampPowered = true;
    this.currentVolumeLevel = 0.85;

    this.angularVelocity = 0;
    this.targetAngularVelocity = 0;

    // Geometrically locked 3D tonearm angles
    this.ARM_PARK_Y = 0;
    this.ARM_OUTER_Y = -0.52;
    this.ARM_INNER_Y = -0.80;
    this.ARM_LIFT_UP_X = -0.09;
    this.ARM_SEATED_X = 0.0;

    // Dust cover hinge angles
    this.COVER_CLOSED_X = 0.0;
    this.COVER_OPEN_X = -0.74;

    // Analog VU meter needle angles (Three.js rotation.z: +0.72 left/-20dB -> -0.70 right/+3dB)
    this.VU_REST_Z = 0.72;
    this.VU_PEAK_Z = -0.70;
    this.vuTargetL = 0;
    this.vuTargetR = 0;
    this.vuCurrentL = 0;
    this.vuCurrentR = 0;
    this.vuVelocityL = 0;
    this.vuVelocityR = 0;

    // Sub-bass speaker woofer excursion
    this.bassTarget = 0;
    this.bassCurrent = 0;

    // GLB dynamic node references
    this.platterGroup = null;
    this.platterTargetObj = null;
    this.armSwingGroup = null;
    this.armLiftGroup = null;
    this.volumeKnobGroup = null;
    this.dustCoverHinge = null;
    this.strobeLedMat = null;

    this.vuNeedleL = null;
    this.vuNeedleR = null;
    this.ampGainKnob = null;
    this.ampPowerToggle = null;
    this.ampPilotMat = null;
    this.tubeGlowMats = [];
    this.vuFaceMats = [];
    this.tubeLights = [];

    this.wooferConeL = null;
    this.wooferConeR = null;
    this.wooferBaseZL = 0;
    this.wooferBaseZR = 0;

    this.platterLocalCenter = new THREE.Vector3(-0.36, 0.858, 0.06);

    // Direct 3D Raycasting interaction state
    this.raycaster = new THREE.Raycaster();
    this.hitNDC = new THREE.Vector2();
    this.interactiveTargets = [];
    this.isDraggingKnob = false;
    this.knobDragStartX = 0;
    this.knobDragStartY = 0;
    this.knobDragStartVol = 0.85;
    this.pointerDownPos = { x: 0, y: 0 };

    this.activeTimeline = null;
    this.pointerNDC = { x: 0, y: 0 };
    this.smoothPointer = { x: 0, y: 0 };
    this.lastTime = performance.now();
    this.disposed = false;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin("anonymous");

    // Draco-enabled GLTFLoader for ultra-fast ~870KB total download!
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(
      "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/"
    );
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.labelTextures = new Map();
    this.labelTexturesB = new Map();

    this._initRenderer();
    this._initLighting();
    this._initSharedMaterials();
    this._initRigContainers();
    this._buildDynamicSleeves();
    this._buildVinylDisc();
    this._applyResponsiveCamera(
      this.canvas.clientWidth || 960,
      this.canvas.clientHeight || 520
    );
    this._rebuildInterconnectCables();
    this._bindResizeParallaxAndRaycasting();

    this._updateCrateVisuals(0, true);
    this._parkVinylInFrontSleeve(true);
    this._loadTrackTextures();
    this._loadStudioGLBs();

    this._rafId = requestAnimationFrame((t) => this._animate(t));
  }

  _initRenderer() {
    this.scene = new THREE.Scene();

    const width = this.canvas.clientWidth || 960;
    const height = this.canvas.clientHeight || 520;

    this.camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 80);
    this.baseCamPos = new THREE.Vector3(0.12, 6.4, 13.0);
    this.camTarget = new THREE.Vector3(0.12, 0.85, -0.15);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camTarget);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.environment = createDarkStudioEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.95;
  }

  _initLighting() {
    const hemi = new THREE.HemisphereLight(0xf3e6d6, 0x0b090c, 0.44);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1de, 2.55);
    keyLight.position.set(-6.8, 11.2, 7.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 34;
    keyLight.shadow.camera.left = -11;
    keyLight.shadow.camera.right = 11;
    keyLight.shadow.camera.top = 8.5;
    keyLight.shadow.camera.bottom = -8.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 3.2;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffcf9b, 1.45);
    rimLight.position.set(8.2, 6.0, -6.2);
    this.scene.add(rimLight);

    const frontFill = new THREE.DirectionalLight(0xf4e8da, 0.65);
    frontFill.position.set(4.5, 4.2, 8.8);
    this.scene.add(frontFill);

    const vinylKey = new THREE.SpotLight(0xfff4e2, 14, 26, Math.PI / 4.2, 0.78, 1.6);
    vinylKey.position.set(0.2, 8.8, 3.0);
    vinylKey.target.position.set(0.0, 0.85, 0.1);
    this.scene.add(vinylKey);
    this.scene.add(vinylKey.target);

    // Seamless Ground Shadow Catcher + Subtle Dark Studio Console Shelf
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 36),
      new THREE.ShadowMaterial({ opacity: 0.60 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _initSharedMaterials() {
    this.innerPaperMat = new THREE.MeshStandardMaterial({
      color: 0xded9cf,
      roughness: 0.92,
      metalness: 0,
    });

    const vinylTex = createVinylPBRTextures();
    this.vinylMat = new THREE.MeshPhysicalMaterial({
      color: 0x070709,
      roughness: 0.36,
      roughnessMap: vinylTex.roughnessMap,
      metalness: 0.08,
      bumpMap: vinylTex.bumpMap,
      bumpScale: 0.017,
      clearcoat: 0.48,
      clearcoatRoughness: 0.32,
      anisotropy: 0.82,
      anisotropyMap: vinylTex.anisotropyMap,
      envMapIntensity: 0.78,
    });

    // Braided dark studio cable jacket + antique brass RCA connectors
    this.cableJacketMat = new THREE.MeshStandardMaterial({
      color: 0x161416,
      roughness: 0.78,
      metalness: 0.14,
    });
    this.cableBrassMat = new THREE.MeshStandardMaterial({
      color: 0xb28a52,
      roughness: 0.28,
      metalness: 0.92,
    });
    this.cableRedMat = new THREE.MeshStandardMaterial({
      color: 0x8d231d,
      roughness: 0.45,
      metalness: 0.12,
    });
    this.cableIvoryMat = new THREE.MeshStandardMaterial({
      color: 0xd8d0c3,
      roughness: 0.45,
      metalness: 0.12,
    });
  }

  _initRigContainers() {
    this.turntableGroup = new THREE.Group();
    this.turntableGroup.name = "Rig_Turntable";
    this.scene.add(this.turntableGroup);

    this.crateGroup = new THREE.Group();
    this.crateGroup.name = "Rig_RecordCrate";
    this.scene.add(this.crateGroup);

    this.ampGroup = new THREE.Group();
    this.ampGroup.name = "Rig_TubeAmp";
    this.scene.add(this.ampGroup);

    this.speakerLGroup = new THREE.Group();
    this.speakerLGroup.name = "Rig_SpeakerL";
    this.scene.add(this.speakerLGroup);

    this.speakerRGroup = new THREE.Group();
    this.speakerRGroup.name = "Rig_SpeakerR";
    this.scene.add(this.speakerRGroup);

    this.cablesGroup = new THREE.Group();
    this.cablesGroup.name = "Rig_InterconnectCables";
    this.scene.add(this.cablesGroup);
  }

  // Dynamic braided RCA audio cables linking Turntable rear jacks -> Tube Amp rear inputs
  _rebuildInterconnectCables() {
    while (this.cablesGroup.children.length > 0) {
      const child = this.cablesGroup.children[0];
      if (child.geometry) child.geometry.dispose();
      this.cablesGroup.remove(child);
    }

    this.turntableGroup.updateMatrixWorld(true);
    this.ampGroup.updateMatrixWorld(true);

    const pairs = [
      { ttLocal: new THREE.Vector3(1.15, 0.36, -1.78), ampLocal: new THREE.Vector3(-0.62, 0.42, -1.32), ringMat: this.cableIvoryMat, offsetZ: -0.45 },
      { ttLocal: new THREE.Vector3(1.38, 0.36, -1.78), ampLocal: new THREE.Vector3(-0.36, 0.42, -1.32), ringMat: this.cableRedMat, offsetZ: -0.62 },
    ];

    const plugGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.16, 12);
    const ringGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.036, 12);

    pairs.forEach(({ ttLocal, ampLocal, ringMat, offsetZ }) => {
      const start = ttLocal.clone().applyMatrix4(this.turntableGroup.matrixWorld);
      const end = ampLocal.clone().applyMatrix4(this.ampGroup.matrixWorld);

      const mid1 = start.clone().lerp(end, 0.28);
      mid1.y = 0.045;
      mid1.z = Math.min(start.z, end.z) + offsetZ;

      const mid2 = start.clone().lerp(end, 0.72);
      mid2.y = 0.045;
      mid2.z = Math.min(start.z, end.z) + offsetZ * 0.92;

      const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
      const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.026, 8, false);
      const cableMesh = new THREE.Mesh(tubeGeo, this.cableJacketMat);
      cableMesh.castShadow = true;
      cableMesh.receiveShadow = true;
      this.cablesGroup.add(cableMesh);

      // Antique brass RCA plugs + L/R color rings at both endpoints
      [start, end].forEach((pt) => {
        const plug = new THREE.Mesh(plugGeo, this.cableBrassMat);
        plug.rotation.x = Math.PI / 2;
        plug.position.copy(pt);
        this.cablesGroup.add(plug);

        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(pt.x, pt.y, pt.z - 0.055);
        this.cablesGroup.add(ring);
      });
    });
  }

  _registerInteractive(obj, action) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactiveAction = action;
        this.interactiveTargets.push(child);
      }
    });
  }

  _tuneImportedMaterials(root, role) {
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const matName = obj.material.name || "";

      ["map", "roughnessMap", "normalMap", "emissiveMap"].forEach((k) => {
        if (obj.material[k]) {
          obj.material[k].anisotropy = maxAniso;
          obj.material[k].needsUpdate = true;
        }
      });

      const isGlass =
        matName.includes("DustCover_Acrylic") ||
        matName.includes("TubeGlass") ||
        matName.includes("VUGlass");

      if (isGlass) {
        obj.castShadow = false;
        obj.receiveShadow = false;

        if (matName.includes("DustCover_Acrylic")) {
          obj.material = new THREE.MeshPhysicalMaterial({
            name: matName,
            color: new THREE.Color(0xdbe0e8),
            metalness: 0.06,
            roughness: 0.045,
            ior: 1.49,
            reflectivity: 0.95,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
            side: THREE.DoubleSide,
            envMapIntensity: 2.3,
          });
          obj.renderOrder = 4;
        } else if (matName.includes("TubeGlass")) {
          obj.material = new THREE.MeshPhysicalMaterial({
            name: matName,
            color: new THREE.Color(0xf6f4f0),
            metalness: 0.05,
            roughness: 0.03,
            ior: 1.47,
            reflectivity: 1.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.02,
            transparent: true,
            opacity: 0.28,
            depthWrite: false,
            envMapIntensity: 2.5,
          });
          obj.renderOrder = 3;
        } else if (matName.includes("VUGlass")) {
          obj.material = new THREE.MeshPhysicalMaterial({
            name: matName,
            color: new THREE.Color(0xf8f6f2),
            metalness: 0.04,
            roughness: 0.03,
            clearcoat: 1.0,
            clearcoatRoughness: 0.02,
            transparent: true,
            opacity: 0.14,
            depthWrite: false,
            envMapIntensity: 1.8,
          });
          obj.renderOrder = 3;
        }
        return;
      }

      obj.castShadow = true;
      obj.receiveShadow = true;

      if (matName.includes("Walnut")) {
        obj.material.envMapIntensity = 0.85;
      } else if (matName.includes("Chrome") || matName.includes("AntiqueBrass")) {
        obj.material.envMapIntensity = 1.25;
      } else if (matName.includes("StrobeLED")) {
        this.strobeLedMat = obj.material;
        this.strobeLedMat.emissiveIntensity = 0.25;
      } else if (matName.includes("AmpPilotLED")) {
        this.ampPilotMat = obj.material;
        this.ampPilotMat.emissiveIntensity = 2.8;
      } else if (matName.includes("TubeGlow")) {
        obj.material.emissive = new THREE.Color(0xff6414);
        obj.material.emissiveIntensity = 3.4;
        obj.castShadow = false;
        if (!this.tubeGlowMats.includes(obj.material)) {
          this.tubeGlowMats.push(obj.material);
        }
      } else if (matName.includes("VUMeter_Face")) {
        obj.material.emissive = new THREE.Color(0xfff0d6);
        obj.material.emissiveIntensity = 1.15;
        obj.castShadow = false;
        if (!this.vuFaceMats.includes(obj.material)) {
          this.vuFaceMats.push(obj.material);
        }
      } else if (matName.includes("VUNeedle")) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });

    if (role === "amp") {
      const leftGlowLight = new THREE.PointLight(0xff7722, 0.85, 3.4, 2.0);
      leftGlowLight.position.set(-0.64, 1.72, 0.36);
      this.ampGroup.add(leftGlowLight);

      const rightGlowLight = new THREE.PointLight(0xff7722, 0.85, 3.4, 2.0);
      rightGlowLight.position.set(0.64, 1.72, 0.36);
      this.ampGroup.add(rightGlowLight);

      this.tubeLights.push(leftGlowLight, rightGlowLight);
    }
  }

  _loadStudioGLBs() {
    const loadGLB = (url) =>
      new Promise((resolve, reject) => {
        this.gltfLoader.load(url, resolve, undefined, reject);
      });

    Promise.all([
      loadGLB("assets/models/turntable.glb"),
      loadGLB("assets/models/record-crate.glb"),
      loadGLB("assets/models/tube-amp.glb"),
      loadGLB("assets/models/speaker.glb"),
    ])
      .then(([ttGltf, crateGltf, ampGltf, spkGltf]) => {
        if (this.disposed) return;

        // 1. Dark Walnut Hi-Fi Turntable + Transparent Dust Cover
        const ttScene = ttGltf.scene;
        this._tuneImportedMaterials(ttScene, "turntable");
        this.turntableGroup.add(ttScene);

        this.platterGroup = ttScene.getObjectByName("Platter_Pivot") || null;
        this.platterTargetObj = ttScene.getObjectByName("Platter_Target") || null;
        this.armSwingGroup = ttScene.getObjectByName("Tonearm_Swing") || null;
        this.armLiftGroup = ttScene.getObjectByName("Tonearm_Lift") || null;
        this.volumeKnobGroup = ttScene.getObjectByName("Volume_Knob") || null;
        this.dustCoverHinge = ttScene.getObjectByName("DustCover_Hinge") || null;

        if (this.platterTargetObj) {
          this.platterLocalCenter.copy(this.platterTargetObj.position);
        }
        if (this.dustCoverHinge) {
          this.dustCoverHinge.rotation.x = this.dustCoverOpen
            ? this.COVER_OPEN_X
            : this.COVER_CLOSED_X;
        }
        if (this.armSwingGroup) this.armSwingGroup.rotation.y = this.ARM_PARK_Y;
        if (this.armLiftGroup) this.armLiftGroup.rotation.x = this.ARM_SEATED_X;

        // Register direct 3D raycasting targets on Turntable
        this._registerInteractive(this.dustCoverHinge, "toggle_cover");
        this._registerInteractive(this.platterGroup, "toggle_play");
        this._registerInteractive(this.armSwingGroup, "toggle_play");
        this._registerInteractive(ttScene.getObjectByName("TT_StartPad"), "toggle_play");
        this._registerInteractive(this.volumeKnobGroup, "drag_volume");
        this._registerInteractive(this.vinylSpinGroup, "toggle_play");

        // 2. Dark Walnut Record Crate
        const crateScene = crateGltf.scene;
        this._tuneImportedMaterials(crateScene, "crate");
        this.crateGroup.add(crateScene);

        // 3. Tube Amplifier with Live Dual VU Meters
        const ampScene = ampGltf.scene;
        this._tuneImportedMaterials(ampScene, "amp");
        this.ampGroup.add(ampScene);

        this.vuNeedleL = ampScene.getObjectByName("VU_Needle_L") || null;
        this.vuNeedleR = ampScene.getObjectByName("VU_Needle_R") || null;
        this.ampGainKnob = ampScene.getObjectByName("Amp_GainKnob") || null;
        this.ampPowerToggle = ampScene.getObjectByName("Amp_PowerToggle") || null;

        if (this.vuNeedleL) this.vuNeedleL.rotation.z = this.VU_REST_Z;
        if (this.vuNeedleR) this.vuNeedleR.rotation.z = this.VU_REST_Z;

        // Register direct 3D raycasting targets on Tube Amp
        this._registerInteractive(this.ampPowerToggle, "toggle_amp");
        this._registerInteractive(ampScene.getObjectByName("Amp_PowerCollar"), "toggle_amp");
        this._registerInteractive(ampScene.getObjectByName("Amp_Pilot_LED"), "toggle_amp");
        this._registerInteractive(ampScene.getObjectByName("Amp_PilotBezel"), "toggle_amp");
        this._registerInteractive(this.ampGainKnob, "drag_volume");

        // 4. Pair of Bookshelf Studio Monitors (reusing single speaker.glb!)
        const spkL = spkGltf.scene;
        this._tuneImportedMaterials(spkL, "speaker");
        this.speakerLGroup.add(spkL);
        this.wooferConeL = spkL.getObjectByName("Woofer_Cone") || null;
        if (this.wooferConeL) this.wooferBaseZL = this.wooferConeL.position.z;

        const spkR = spkL.clone(true);
        this.speakerRGroup.add(spkR);
        this.wooferConeR = spkR.getObjectByName("Woofer_Cone") || null;
        if (this.wooferConeR) this.wooferBaseZR = this.wooferConeR.position.z;

        this.setVolumeKnob(this.currentVolumeLevel, true);

        if (this.loadedIndex === -1) {
          this._parkVinylInFrontSleeve(true);
        } else if (!this.activeTimeline?.isActive()) {
          this.vinylMover.position.copy(this._getPlatterWorldPos());
        }

        // Smooth fade-in class for zero flash on cold load
        this.canvas.classList.add("is-loaded");
        this.callbacks.onModelsLoaded?.();
      })
      .catch((err) => {
        console.error("4Th 3D GLB modelleri yüklenirken hata oluştu:", err);
      });
  }

  _buildDynamicSleeves() {
    this.sleeveMeshes = [];
    const sleeveGeo = new THREE.BoxGeometry(2.08, 2.08, 0.058);
    const innerLinerGeo = new THREE.BoxGeometry(0.02, 2.02, 0.036);
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x151417,
      roughness: 0.86,
      metalness: 0.02,
    });

    this.tracks.forEach((track, i) => {
      const sleeveHolder = new THREE.Group();
      const frontMat = new THREE.MeshStandardMaterial({
        map: createArchivalSleeveTexture(track.shortLabel || track.title, "#19191d"),
        roughness: 0.78,
        metalness: 0.02,
      });
      const mats = [spineMat, spineMat, spineMat, spineMat, frontMat, spineMat];
      const mesh = new THREE.Mesh(sleeveGeo, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      sleeveHolder.add(mesh);

      const liner = new THREE.Mesh(innerLinerGeo, this.innerPaperMat);
      liner.position.set(1.045, 0, 0);
      sleeveHolder.add(liner);

      sleeveHolder.userData.trackIndex = i;
      this.crateGroup.add(sleeveHolder);
      this.sleeveMeshes.push({ mesh: sleeveHolder, frontMat });
    });

    [
      { label: "4Th · ARCHIVE 03", tone: "#151518" },
      { label: "4Th · SESSION TAPES", tone: "#111114" },
    ].forEach((f, idx) => {
      const fMat = new THREE.MeshStandardMaterial({
        map: createArchivalSleeveTexture(f.label, f.tone),
        roughness: 0.86,
        metalness: 0.02,
      });
      const mats = [spineMat, spineMat, spineMat, spineMat, fMat, spineMat];
      const mesh = new THREE.Mesh(sleeveGeo, mats);
      mesh.position.set(0, 1.20 + idx * 0.02, -0.44 - idx * 0.24);
      mesh.rotation.x = -0.18 - idx * 0.03;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.crateGroup.add(mesh);
    });
  }

  _buildVinylDisc() {
    this.vinylMover = new THREE.Group();
    this.scene.add(this.vinylMover);

    this.vinylSpinGroup = new THREE.Group();
    this.vinylMover.add(this.vinylSpinGroup);

    const discMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.40, 1.40, 0.024, 72),
      this.vinylMat
    );
    discMesh.castShadow = true;
    discMesh.receiveShadow = true;
    this.vinylSpinGroup.add(discMesh);

    const outerBead = new THREE.Mesh(
      new THREE.TorusGeometry(1.395, 0.013, 8, 72),
      this.vinylMat
    );
    outerBead.rotation.x = Math.PI / 2;
    this.vinylSpinGroup.add(outerBead);

    const initialLabelTexA = createCenterLabelTexture(this.tracks[0], null, "A");
    const initialLabelTexB = createCenterLabelTexture(this.tracks[0], null, "B");
    this.labelTextures.set(0, initialLabelTexA);
    this.labelTexturesB.set(0, initialLabelTexB);
    this.labelMat = new THREE.MeshStandardMaterial({
      map: initialLabelTexA,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.labelMatB = new THREE.MeshStandardMaterial({
      map: initialLabelTexB,
      roughness: 0.86,
      metalness: 0.02,
    });
    const labelEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x111114,
      roughness: 0.85,
      metalness: 0.05,
    });
    const labelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.027, 48),
      [labelEdgeMat, this.labelMat, this.labelMatB]
    );
    labelMesh.receiveShadow = true;
    this.vinylSpinGroup.add(labelMesh);
  }

  _loadTrackTextures() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.tracks.forEach((track, index) => {
      if (!track.cover) return;
      this.textureLoader.load(
        track.cover,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(8, maxAniso);
          if (this.sleeveMeshes[index]) {
            this.sleeveMeshes[index].frontMat.map = tex;
            this.sleeveMeshes[index].frontMat.needsUpdate = true;
          }
          const labelTexA = createCenterLabelTexture(track, tex.image, "A");
          const labelTexB = createCenterLabelTexture(track, tex.image, "B");
          this.labelTextures.set(index, labelTexA);
          this.labelTexturesB.set(index, labelTexB);
          if (
            this.loadedIndex === index ||
            (this.loadedIndex === -1 && index === this.browseIndex)
          ) {
            this.labelMat.map = labelTexA;
            this.labelMat.needsUpdate = true;
            this.labelMatB.map = labelTexB;
            this.labelMatB.needsUpdate = true;
          }
        },
        undefined,
        () => {}
      );
    });
  }

  refreshTracks(newTracks) {
    this.tracks = newTracks;
    this._loadTrackTextures();
  }

  setDustCoverOpen(open, immediate = false) {
    this.dustCoverOpen = Boolean(open);
    if (!this.dustCoverHinge) return this.dustCoverOpen;
    const targetX = this.dustCoverOpen ? this.COVER_OPEN_X : this.COVER_CLOSED_X;
    if (immediate || this.reducedMotion) {
      gsap.killTweensOf(this.dustCoverHinge.rotation);
      this.dustCoverHinge.rotation.x = targetX;
    } else {
      gsap.to(this.dustCoverHinge.rotation, {
        x: targetX,
        duration: 0.65,
        ease: "power3.inOut",
        overwrite: "auto",
      });
    }
    return this.dustCoverOpen;
  }

  toggleDustCover() {
    return this.setDustCoverOpen(!this.dustCoverOpen);
  }

  setAmpPowered(powered) {
    this.ampPowered = Boolean(powered);
    if (this.ampPowerToggle) {
      // Flip physical chrome toggle switch up (ON) or down (Standby)
      const targetRotX = this.ampPowered ? Math.PI * 0.40 : Math.PI * 0.62;
      gsap.to(this.ampPowerToggle.rotation, {
        x: targetRotX,
        duration: 0.16,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    return this.ampPowered;
  }

  toggleAmpPower() {
    const next = this.setAmpPowered(!this.ampPowered);
    this.callbacks.onAmpPowerChange?.(next);
    return next;
  }

  setAudioLevels(left, right, bass = 0) {
    this.vuTargetL = Math.max(0, Math.min(1, Number.isFinite(left) ? left : 0));
    this.vuTargetR = Math.max(0, Math.min(1, Number.isFinite(right) ? right : 0));
    this.bassTarget = Math.max(0, Math.min(1, Number.isFinite(bass) ? bass : 0));
  }

  _getFrontSleeveWorldPose() {
    this.crateGroup.updateMatrixWorld(true);
    const localPos = new THREE.Vector3(0, 1.56, 0.68);
    const worldPos = localPos.clone().applyMatrix4(this.crateGroup.matrixWorld);

    const crateQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0, this.crateGroup.rotation.y, 0)
    );
    const sleeveTiltQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(Math.PI / 2 + 0.04, 0, 0)
    );
    const combinedQuat = crateQuat.multiply(sleeveTiltQuat);
    const euler = new THREE.Euler().setFromQuaternion(combinedQuat, "YXZ");

    const rightDir = new THREE.Vector3(1, 0, 0).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.crateGroup.rotation.y
    );

    return { worldPos, euler, rightDir };
  }

  _getPlatterWorldPos() {
    this.turntableGroup.updateMatrixWorld(true);
    if (this.platterTargetObj) {
      return this.platterTargetObj.getWorldPosition(new THREE.Vector3());
    }
    return this.platterLocalCenter.clone().applyMatrix4(this.turntableGroup.matrixWorld);
  }

  _parkVinylInFrontSleeve(peekOut = true) {
    const { worldPos, euler, rightDir } = this._getFrontSleeveWorldPose();
    const peekDist = peekOut ? 0.64 : 0.04;
    this.vinylMover.position.copy(worldPos).addScaledVector(rightDir, peekDist);
    this.vinylMover.rotation.copy(euler);
    this.vinylMover.scale.setScalar(0.72);
  }

  _updateCrateVisuals(dragPull = 0, immediate = false, flipDir = 0) {
    const n = this.sleeveMeshes.length;
    if (n === 0) return;

    this.sleeveMeshes.forEach(({ mesh }, i) => {
      const rel = (i - this.browseIndex + n) % n;
      let targetZ, targetY, targetRotX, targetRotZ;

      if (rel === 0) {
        targetZ = 0.68 + Math.max(-0.16, Math.min(0.22, dragPull * 0.003));
        targetY = 1.56 + Math.max(-0.14, Math.min(0.22, -dragPull * 0.0025));
        targetRotX = 0.04 + Math.max(-0.18, Math.min(0.22, dragPull * 0.003));
        targetRotZ = Math.max(-0.04, Math.min(0.04, dragPull * 0.0005));
      } else {
        targetZ = 0.22 - (rel - 1) * 0.30;
        targetY = 1.22;
        targetRotX = -0.18 - (rel - 1) * 0.03;
        targetRotZ = 0;
      }

      if (immediate || this.isDraggingCrate || this.reducedMotion) {
        gsap.killTweensOf(mesh.position);
        gsap.killTweensOf(mesh.rotation);
        mesh.position.set(0, targetY, targetZ);
        mesh.rotation.set(targetRotX, 0, targetRotZ);
      } else if (rel === 0 && flipDir !== 0) {
        gsap.killTweensOf(mesh.position);
        gsap.killTweensOf(mesh.rotation);
        const tl = gsap.timeline();
        tl.to(mesh.position, {
          y: targetY + 0.22,
          z: targetZ + 0.08,
          duration: 0.18,
          ease: "power2.out",
        }).to(mesh.position, {
          y: targetY,
          z: targetZ,
          duration: 0.28,
          ease: "back.out(1.4)",
        });
        gsap.to(mesh.rotation, {
          x: targetRotX,
          z: targetRotZ,
          duration: 0.42,
          ease: "back.out(1.3)",
          overwrite: "auto",
        });
      } else {
        gsap.to(mesh.position, {
          y: targetY,
          z: targetZ,
          duration: 0.4,
          ease: "power3.out",
          overwrite: "auto",
        });
        gsap.to(mesh.rotation, {
          x: targetRotX,
          z: targetRotZ,
          duration: 0.4,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
    });

    if (this.loadedIndex === -1) {
      const texA = this.labelTextures.get(this.browseIndex);
      const texB = this.labelTexturesB.get(this.browseIndex);
      if (texA) {
        this.labelMat.map = texA;
        this.labelMat.needsUpdate = true;
      }
      if (texB) {
        this.labelMatB.map = texB;
        this.labelMatB.needsUpdate = true;
      }
      if (!immediate && !this.isDraggingCrate && !this.reducedMotion) {
        const { worldPos, euler, rightDir } = this._getFrontSleeveWorldPose();
        const peekPos = worldPos.clone().addScaledVector(rightDir, 0.64);
        gsap.to(this.vinylMover.position, {
          x: peekPos.x,
          y: peekPos.y,
          z: peekPos.z,
          duration: 0.36,
          ease: "power3.out",
          overwrite: "auto",
        });
        gsap.to(this.vinylMover.rotation, {
          x: euler.x,
          y: euler.y,
          z: euler.z,
          duration: 0.36,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
    }
  }

  setBrowseIndex(index, dragPull = 0, flipDir = 0) {
    const n = this.tracks.length;
    this.browseIndex = ((index % n) + n) % n;
    this._updateCrateVisuals(dragPull, false, flipDir);
  }

  setCrateDragPreview(pullPx) {
    this.isDraggingCrate = Math.abs(pullPx) > 0.5;
    this._updateCrateVisuals(pullPx, false, 0);
  }

  loadAndPlayTrack(index, autoplay = true, targetSide = "A") {
    const desiredSide = targetSide === "B" ? "B" : "A";
    const switchingRecord = this.loadedIndex !== -1 && this.loadedIndex !== index;
    const alreadySeatedSameRecord = this.loadedIndex === index;

    if (alreadySeatedSameRecord) {
      if (this.currentSide !== desiredSide) {
        this.flipToSide(desiredSide, autoplay);
        return;
      }
      if (autoplay && !this.isPlaying) this.resume();
      return;
    }

    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }

    if (!this.dustCoverOpen) {
      this.setDustCoverOpen(true);
      this.callbacks.onDustCoverChange?.(true);
    }

    const dur = this.reducedMotion ? 0.01 : 1;
    const tl = gsap.timeline();
    this.activeTimeline = tl;

    const { worldPos: sleevePos, euler: sleeveEuler, rightDir } = this._getFrontSleeveWorldPose();
    const platterPos = this._getPlatterWorldPos();

    if (switchingRecord) {
      this.isPlaying = false;
      this.targetAngularVelocity = 0;
      this.callbacks.onStateChange?.("returning");

      if (this.armLiftGroup && this.armSwingGroup) {
        tl.to(this.armLiftGroup.rotation, {
          x: this.ARM_LIFT_UP_X,
          duration: 0.14 * dur,
          ease: "power2.out",
        });
        tl.to(this.armSwingGroup.rotation, {
          y: this.ARM_PARK_Y,
          duration: 0.24 * dur,
          ease: "power2.inOut",
        });
        tl.to(this.armLiftGroup.rotation, {
          x: this.ARM_SEATED_X,
          duration: 0.1 * dur,
          ease: "power2.in",
        });
      }

      tl.to(
        this.vinylMover.position,
        {
          y: platterPos.y + 0.72,
          duration: 0.18 * dur,
          ease: "power2.out",
        },
        "-=0.18"
      );

      const exitPoint = sleevePos.clone().addScaledVector(rightDir, 1.75);
      tl.to(this.vinylMover.position, {
        x: exitPoint.x,
        y: exitPoint.y + 0.12,
        z: exitPoint.z,
        duration: 0.26 * dur,
        ease: "power2.inOut",
      });
      tl.to(
        this.vinylMover.rotation,
        {
          x: sleeveEuler.x,
          y: sleeveEuler.y,
          z: sleeveEuler.z,
          duration: 0.26 * dur,
          ease: "power2.inOut",
        },
        "<"
      );
      tl.to(
        this.vinylMover.scale,
        {
          x: 0.72,
          y: 0.72,
          z: 0.72,
          duration: 0.24 * dur,
          ease: "power2.inOut",
        },
        "<"
      );
      tl.to(this.vinylMover.position, {
        x: sleevePos.x + rightDir.x * 0.05,
        y: sleevePos.y,
        z: sleevePos.z + rightDir.z * 0.05,
        duration: 0.15 * dur,
        ease: "power2.in",
      });
    }

    tl.call(() => {
      this.loadedIndex = index;
      this.currentSide = desiredSide;
      this.progress = 0;
      const texA =
        this.labelTextures.get(index) || createCenterLabelTexture(this.tracks[index], null, "A");
      const texB =
        this.labelTexturesB.get(index) || createCenterLabelTexture(this.tracks[index], null, "B");
      this.labelTextures.set(index, texA);
      this.labelTexturesB.set(index, texB);
      this.labelMat.map = texA;
      this.labelMat.needsUpdate = true;
      this.labelMatB.map = texB;
      this.labelMatB.needsUpdate = true;

      const startPos = sleevePos
        .clone()
        .addScaledVector(rightDir, switchingRecord ? 0.05 : 0.64);
      this.vinylMover.position.copy(startPos);
      this.vinylMover.rotation.copy(sleeveEuler);
      this.vinylMover.scale.setScalar(0.72);

      this.callbacks.onStateChange?.("extracting");
    });

    const pulledPos = sleevePos.clone().addScaledVector(rightDir, 1.98);
    tl.to(this.vinylMover.position, {
      x: pulledPos.x,
      y: pulledPos.y + 0.24,
      z: pulledPos.z,
      duration: 0.38 * dur,
      ease: "power2.out",
    });
    tl.to(
      this.vinylSpinGroup.rotation,
      {
        y: "+=0.65",
        duration: 0.38 * dur,
        ease: "power2.out",
      },
      "<"
    );

    tl.call(() => this.callbacks.onStateChange?.("placing"));
    tl.to(this.vinylMover.position, {
      x: platterPos.x,
      y: platterPos.y + 0.84,
      z: platterPos.z,
      duration: 0.44 * dur,
      ease: "power2.inOut",
    });
    tl.to(
      this.vinylMover.rotation,
      {
        x: 0,
        y: 0,
        z: desiredSide === "B" ? Math.PI : 0,
        duration: 0.42 * dur,
        ease: "power2.inOut",
      },
      "<"
    );
    tl.to(
      this.vinylMover.scale,
      {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.42 * dur,
        ease: "power2.inOut",
      },
      "<"
    );

    tl.to(this.vinylMover.position, {
      y: platterPos.y,
      duration: 0.22 * dur,
      ease: "power2.in",
    });

    if (autoplay) {
      tl.call(() => {
        this.isPlaying = true;
        this.targetAngularVelocity = 2.15;
        this.callbacks.onStateChange?.("dropping_needle");
      });

      if (this.armLiftGroup && this.armSwingGroup) {
        tl.to(this.armLiftGroup.rotation, {
          x: this.ARM_LIFT_UP_X,
          duration: 0.16 * dur,
          ease: "power2.out",
        });
        tl.to(this.armSwingGroup.rotation, {
          y: this.ARM_OUTER_Y,
          duration: 0.4 * dur,
          ease: "power2.inOut",
        });
        tl.to(this.armLiftGroup.rotation, {
          x: this.ARM_SEATED_X,
          duration: 0.22 * dur,
          ease: "power2.in",
        });
      }

      tl.call(() => {
        this.callbacks.onNeedleLanded?.(index);
        this.callbacks.onStateChange?.("playing");
      });
    }
  }

  flipToSide(targetSide = "B", autoplay = true) {
    const desiredSide = targetSide === "B" ? "B" : "A";
    if (this.loadedIndex === -1) return;
    if (this.currentSide === desiredSide) {
      if (autoplay && !this.isPlaying) this.resume();
      return;
    }

    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }

    if (!this.dustCoverOpen) {
      this.setDustCoverOpen(true);
      this.callbacks.onDustCoverChange?.(true);
    }

    const dur = this.reducedMotion ? 0.01 : 1;
    const platterPos = this._getPlatterWorldPos();
    const recordIndex = this.loadedIndex;

    this.isPlaying = false;
    this.targetAngularVelocity = 0;
    this.vuTargetL = 0;
    this.vuTargetR = 0;
    this.bassTarget = 0;
    this.callbacks.onStateChange?.(desiredSide === "B" ? "flipping_b" : "flipping_a");

    const tl = gsap.timeline();
    this.activeTimeline = tl;

    // 1. Lift tonearm and swing out of the way
    if (this.armLiftGroup && this.armSwingGroup) {
      tl.to(this.armLiftGroup.rotation, {
        x: this.ARM_LIFT_UP_X,
        duration: 0.14 * dur,
        ease: "power2.out",
      });
      tl.to(this.armSwingGroup.rotation, {
        y: this.ARM_PARK_Y,
        duration: 0.24 * dur,
        ease: "power2.inOut",
      });
      tl.to(this.armLiftGroup.rotation, {
        x: this.ARM_SEATED_X,
        duration: 0.1 * dur,
        ease: "power2.in",
      });
    }

    // 2. Lift vinyl off the spindle
    tl.call(() => {
      this.vinylMover.rotation.order = "XYZ";
    });
    tl.to(
      this.vinylMover.position,
      {
        y: platterPos.y + 1.18,
        duration: 0.28 * dur,
        ease: "power2.out",
      },
      "-=0.12"
    );
    tl.to(
      this.vinylMover.rotation,
      {
        x: 0.14,
        duration: 0.24 * dur,
        ease: "power2.out",
      },
      "<"
    );

    // 3. Flip 180 degrees in mid-air (Side A <-> Side B)
    tl.to(this.vinylMover.rotation, {
      z: desiredSide === "B" ? Math.PI : 0,
      x: 0,
      duration: 0.56 * dur,
      ease: "power2.inOut",
    });

    tl.call(() => {
      this.currentSide = desiredSide;
      this.progress = 0;
    });

    // 4. Seat flipped vinyl smoothly back onto the platter
    tl.to(this.vinylMover.position, {
      y: platterPos.y,
      duration: 0.26 * dur,
      ease: "power2.in",
    });

    // 5. Spin up and drop needle on the new side
    if (autoplay) {
      tl.call(() => {
        this.isPlaying = true;
        this.targetAngularVelocity = 2.15;
        this.callbacks.onStateChange?.("dropping_needle");
      });

      if (this.armLiftGroup && this.armSwingGroup) {
        tl.to(this.armLiftGroup.rotation, {
          x: this.ARM_LIFT_UP_X,
          duration: 0.15 * dur,
          ease: "power2.out",
        });
        tl.to(this.armSwingGroup.rotation, {
          y: this.ARM_OUTER_Y,
          duration: 0.38 * dur,
          ease: "power2.inOut",
        });
        tl.to(this.armLiftGroup.rotation, {
          x: this.ARM_SEATED_X,
          duration: 0.2 * dur,
          ease: "power2.in",
        });
      }

      tl.call(() => {
        this.callbacks.onNeedleLanded?.(recordIndex);
        this.callbacks.onStateChange?.("playing");
      });
    }
  }

  pause() {
    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }
    this.isPlaying = false;
    this.targetAngularVelocity = 0;
    this.vuTargetL = 0;
    this.vuTargetR = 0;
    this.bassTarget = 0;

    const dur = this.reducedMotion ? 0.01 : 1;
    const tl = gsap.timeline();
    this.activeTimeline = tl;

    if (this.armLiftGroup && this.armSwingGroup) {
      tl.to(this.armLiftGroup.rotation, {
        x: this.ARM_LIFT_UP_X,
        duration: 0.16 * dur,
        ease: "power2.out",
      });
      tl.to(this.armSwingGroup.rotation, {
        y: this.ARM_PARK_Y,
        duration: 0.32 * dur,
        ease: "power2.inOut",
      });
      tl.to(this.armLiftGroup.rotation, {
        x: this.ARM_SEATED_X,
        duration: 0.14 * dur,
        ease: "power2.in",
      });
    }
    this.callbacks.onStateChange?.("paused");
  }

  resume() {
    if (this.loadedIndex === -1) {
      this.loadAndPlayTrack(this.browseIndex, true);
      return;
    }
    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }

    const dur = this.reducedMotion ? 0.01 : 1;
    const targetArmY =
      this.ARM_OUTER_Y + this.progress * (this.ARM_INNER_Y - this.ARM_OUTER_Y);

    this.isPlaying = true;
    this.targetAngularVelocity = 2.15;
    this.callbacks.onStateChange?.("dropping_needle");

    const tl = gsap.timeline();
    this.activeTimeline = tl;

    if (this.armLiftGroup && this.armSwingGroup) {
      tl.to(this.armLiftGroup.rotation, {
        x: this.ARM_LIFT_UP_X,
        duration: 0.15 * dur,
        ease: "power2.out",
      });
      tl.to(this.armSwingGroup.rotation, {
        y: targetArmY,
        duration: 0.36 * dur,
        ease: "power2.inOut",
      });
      tl.to(this.armLiftGroup.rotation, {
        x: this.ARM_SEATED_X,
        duration: 0.2 * dur,
        ease: "power2.in",
      });
    }
    tl.call(() => {
      this.callbacks.onNeedleLanded?.(this.loadedIndex);
      this.callbacks.onStateChange?.("playing");
    });
  }

  setVolumeKnob(level, immediate = false) {
    const clamped = Math.max(0, Math.min(1, level));
    this.currentVolumeLevel = clamped;
    const angle = (0.75 - clamped * 1.5) * Math.PI;

    if (this.volumeKnobGroup) {
      if (immediate) {
        this.volumeKnobGroup.rotation.y = angle;
      } else {
        gsap.to(this.volumeKnobGroup.rotation, {
          y: angle,
          duration: 0.16,
          ease: "power2.out",
          overwrite: "auto",
        });
      }
    }

    if (this.ampGainKnob) {
      const ampAngleZ = (0.75 - clamped * 1.5) * Math.PI;
      if (immediate) {
        this.ampGainKnob.rotation.z = ampAngleZ;
      } else {
        gsap.to(this.ampGainKnob.rotation, {
          z: ampAngleZ,
          duration: 0.18,
          ease: "power2.out",
          overwrite: "auto",
        });
      }
    }
  }

  setProgress(ratio) {
    this.progress = Math.max(0, Math.min(1, ratio));
    if (this.isPlaying && this.armSwingGroup && !this.activeTimeline?.isActive()) {
      const targetArmY =
        this.ARM_OUTER_Y + this.progress * (this.ARM_INNER_Y - this.ARM_OUTER_Y);
      this.armSwingGroup.rotation.y = targetArmY;
    }
  }

  _applyResponsiveCamera(width, height) {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;

    if (aspect < 1.05) {
      // Mobile portrait: clean stacked layout with flanking rear studio monitors
      this.crateGroup.position.set(-2.05, 0, -2.55);
      this.crateGroup.rotation.y = 0.12;
      this.ampGroup.position.set(2.10, 0, -2.45);
      this.ampGroup.rotation.y = -0.14;
      this.turntableGroup.position.set(0.0, 0, 1.65);
      this.turntableGroup.rotation.y = 0.0;
      this.speakerLGroup.position.set(-4.35, 0, -3.55);
      this.speakerLGroup.rotation.y = 0.28;
      this.speakerRGroup.position.set(4.45, 0, -3.55);
      this.speakerRGroup.rotation.y = -0.28;
      this.baseCamPos.set(0.0, 12.2, 16.4);
      this.camTarget.set(0.0, 0.72, -0.45);
    } else if (aspect < 1.45) {
      // Tablet / compact desktop
      this.crateGroup.position.set(-4.22, 0, 0.36);
      this.crateGroup.rotation.y = 0.22;
      this.turntableGroup.position.set(0.0, 0, 0.08);
      this.turntableGroup.rotation.y = 0.0;
      this.ampGroup.position.set(4.62, 0, 0.18);
      this.ampGroup.rotation.y = -0.20;
      this.speakerLGroup.position.set(-5.05, 0, -2.35);
      this.speakerLGroup.rotation.y = 0.28;
      this.speakerRGroup.position.set(5.35, 0, -2.35);
      this.speakerRGroup.rotation.y = -0.28;
      this.baseCamPos.set(0.12, 7.6, 15.6);
      this.camTarget.set(0.12, 0.85, -0.15);
    } else {
      // Wide desktop hero: Crate (L) · Turntable (C) · Tube Amp (R) + Rear Studio Monitors
      this.crateGroup.position.set(-4.35, 0, 0.34);
      this.crateGroup.rotation.y = 0.24;
      this.turntableGroup.position.set(0.0, 0, 0.08);
      this.turntableGroup.rotation.y = 0.0;
      this.ampGroup.position.set(4.72, 0, 0.16);
      this.ampGroup.rotation.y = -0.22;
      this.speakerLGroup.position.set(-5.35, 0, -2.42);
      this.speakerLGroup.rotation.y = 0.30;
      this.speakerRGroup.position.set(5.65, 0, -2.42);
      this.speakerRGroup.rotation.y = -0.30;
      this.baseCamPos.set(0.12, 6.4, 13.4);
      this.camTarget.set(0.12, 0.90, -0.18);
    }

    this.camera.updateProjectionMatrix();
    this._rebuildInterconnectCables();

    if (this.loadedIndex === -1 && this.vinylMover) {
      this._parkVinylInFrontSleeve(true);
    } else if (
      this.loadedIndex >= 0 &&
      this.vinylMover &&
      !this.activeTimeline?.isActive()
    ) {
      this.vinylMover.position.copy(this._getPlatterWorldPos());
    }
  }

  _hitTestCanvas(clientX, clientY) {
    if (!this.interactiveTargets.length) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.hitNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.hitNDC.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
    this.raycaster.setFromCamera(this.hitNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveTargets, false);
    return hits.length ? hits[0].object.userData.interactiveAction || null : null;
  }

  _bindResizeParallaxAndRaycasting() {
    this._onResize = () => {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this._applyResponsiveCamera(w, h);
    };

    this._resizeObserver = new ResizeObserver(this._onResize);
    if (this.canvas.parentElement) {
      this._resizeObserver.observe(this.canvas.parentElement);
    }

    this._onWindowPointerMove = (e) => {
      if (this.isDraggingKnob) {
        const dx = e.clientX - this.knobDragStartX;
        const dy = this.knobDragStartY - e.clientY;
        const delta = (dx + dy) / 140;
        const nextVol = Math.max(0, Math.min(1, this.knobDragStartVol + delta));
        this.callbacks.onVolumeDrag?.(nextVol);
        return;
      }

      if (!this.reducedMotion) {
        const rect = this.canvas.getBoundingClientRect();
        this.pointerNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        this.pointerNDC.y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      }
    };

    this._onCanvasPointerMove = (e) => {
      if (this.isDraggingKnob) return;
      const action = this._hitTestCanvas(e.clientX, e.clientY);
      if (action === "drag_volume") {
        this.canvas.style.cursor = "ew-resize";
      } else if (action) {
        this.canvas.style.cursor = "pointer";
      } else {
        this.canvas.style.cursor = "";
      }
    };

    this._onCanvasPointerDown = (e) => {
      if (e.button !== 0) return;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      const action = this._hitTestCanvas(e.clientX, e.clientY);
      if (action === "drag_volume") {
        this.isDraggingKnob = true;
        this.knobDragStartX = e.clientX;
        this.knobDragStartY = e.clientY;
        this.knobDragStartVol = this.currentVolumeLevel;
        this.canvas.style.cursor = "ew-resize";
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
    };

    this._onCanvasPointerUp = (e) => {
      if (this.isDraggingKnob) {
        this.isDraggingKnob = false;
        this.canvas.style.cursor = "";
        try {
          this.canvas.releasePointerCapture(e.pointerId);
        } catch (_) {}
        return;
      }

      const dist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      if (dist > 8) return; // ignore drags

      const action = this._hitTestCanvas(e.clientX, e.clientY);
      if (action === "toggle_play") {
        this.callbacks.onPlatterClick?.();
      } else if (action === "toggle_cover") {
        const open = this.toggleDustCover();
        this.callbacks.onDustCoverChange?.(open);
      } else if (action === "toggle_amp") {
        this.toggleAmpPower();
      }
    };

    window.addEventListener("pointermove", this._onWindowPointerMove, { passive: true });
    this.canvas.addEventListener("pointermove", this._onCanvasPointerMove, { passive: true });
    this.canvas.addEventListener("pointerdown", this._onCanvasPointerDown);
    this.canvas.addEventListener("pointerup", this._onCanvasPointerUp);
  }

  _animate(now) {
    if (this.disposed) return;
    this._rafId = requestAnimationFrame((t) => this._animate(t));

    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // 1. Platter & Vinyl 33⅓ RPM inertia spin
    const accel = this.targetAngularVelocity > this.angularVelocity ? 4.2 : 2.6;
    this.angularVelocity +=
      (this.targetAngularVelocity - this.angularVelocity) * Math.min(1, dt * accel);

    if (Math.abs(this.angularVelocity) > 0.005) {
      const step = this.angularVelocity * dt;
      if (this.platterGroup) this.platterGroup.rotation.y -= step;
      if (this.loadedIndex >= 0 && !this.activeTimeline?.isActive()) {
        const spinDir = this.currentSide === "B" ? -1 : 1;
        this.vinylSpinGroup.rotation.y -= step * spinDir;
      }
    }

    // 2. Turntable Strobe Pilot LED
    if (this.strobeLedMat) {
      const targetEmissive = this.isPlaying ? 3.2 : 0.25;
      this.strobeLedMat.emissiveIntensity +=
        (targetEmissive - this.strobeLedMat.emissiveIntensity) * Math.min(1, dt * 6);
    }

    // 3. Ballistic Analog VU Meter Needles (active when playing & amp powered ON)
    const stepVU = (current, target, vel) => {
      const stiffness = target > current ? 155 : 52;
      const damping = target > current ? 17 : 12;
      const force = (target - current) * stiffness - vel * damping;
      const nextVel = vel + force * dt;
      const nextVal = Math.max(0, Math.min(1.04, current + nextVel * dt));
      return [nextVal, nextVel];
    };

    const vuActive = this.isPlaying && this.ampPowered;
    [this.vuCurrentL, this.vuVelocityL] = stepVU(
      this.vuCurrentL,
      vuActive ? this.vuTargetL : 0,
      this.vuVelocityL
    );
    [this.vuCurrentR, this.vuVelocityR] = stepVU(
      this.vuCurrentR,
      vuActive ? this.vuTargetR : 0,
      this.vuVelocityR
    );

    if (this.vuNeedleL) {
      this.vuNeedleL.rotation.z = THREE.MathUtils.lerp(
        this.VU_REST_Z,
        this.VU_PEAK_Z,
        this.vuCurrentL
      );
    }
    if (this.vuNeedleR) {
      this.vuNeedleR.rotation.z = THREE.MathUtils.lerp(
        this.VU_REST_Z,
        this.VU_PEAK_Z,
        this.vuCurrentR
      );
    }

    // 4. Vacuum Tube Warm Tungsten Glow + Amp Pilot Lamp + Backlit VU Lamps
    const avgLevel = (this.vuCurrentL + this.vuCurrentR) * 0.5;
    const subtleFlicker = 1.0 + Math.sin(now * 0.0045) * 0.04;
    const targetTubeGlow = this.ampPowered
      ? (this.isPlaying ? 4.8 + avgLevel * 2.6 : 2.8) * subtleFlicker
      : 0.05;
    for (const mat of this.tubeGlowMats) {
      mat.emissiveIntensity +=
        (targetTubeGlow - mat.emissiveIntensity) * Math.min(1, dt * 4.2);
    }
    const targetLightInt = this.ampPowered
      ? (this.isPlaying ? 1.15 + avgLevel * 0.85 : 0.65) * subtleFlicker
      : 0.0;
    for (const light of this.tubeLights) {
      light.intensity += (targetLightInt - light.intensity) * Math.min(1, dt * 4.2);
    }
    const targetVuLamp = this.ampPowered
      ? this.isPlaying
        ? 1.42 + avgLevel * 0.16
        : 1.08
      : 0.08;
    for (const vmat of this.vuFaceMats) {
      vmat.emissiveIntensity +=
        (targetVuLamp - vmat.emissiveIntensity) * Math.min(1, dt * 4.2);
    }
    if (this.ampPilotMat) {
      const targetPilot = this.ampPowered ? 3.2 : 0.05;
      this.ampPilotMat.emissiveIntensity +=
        (targetPilot - this.ampPilotMat.emissiveIntensity) * Math.min(1, dt * 6);
    }

    // 5. Sub-Bass Speaker Woofer Micro-Excursion
    const targetBass = vuActive ? this.bassTarget : 0;
    this.bassCurrent += (targetBass - this.bassCurrent) * Math.min(1, dt * 24);
    const excursion = this.bassCurrent * 0.055;
    if (this.wooferConeL) this.wooferConeL.position.z = this.wooferBaseZL + excursion;
    if (this.wooferConeR) this.wooferConeR.position.z = this.wooferBaseZR + excursion;

    // 6. Gentle Camera Studio Parallax
    this.smoothPointer.x +=
      (this.pointerNDC.x - this.smoothPointer.x) * Math.min(1, dt * 3.5);
    this.smoothPointer.y +=
      (this.pointerNDC.y - this.smoothPointer.y) * Math.min(1, dt * 3.5);
    this.camera.position.set(
      this.baseCamPos.x + this.smoothPointer.x * 0.28,
      this.baseCamPos.y - this.smoothPointer.y * 0.14,
      this.baseCamPos.z
    );
    this.camera.lookAt(this.camTarget);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._rafId);
    this._resizeObserver?.disconnect();
    window.removeEventListener("pointermove", this._onWindowPointerMove);
    this.canvas.removeEventListener("pointermove", this._onCanvasPointerMove);
    this.canvas.removeEventListener("pointerdown", this._onCanvasPointerDown);
    this.canvas.removeEventListener("pointerup", this._onCanvasPointerUp);
    this.activeTimeline?.kill();
    this.dracoLoader?.dispose();
    this.renderer.dispose();
  }
}
