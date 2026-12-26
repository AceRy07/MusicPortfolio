// 4Th — Hand-Crafted Studio 3D Smoked-Walnut Turntable & Record Crate (Three.js + GSAP)
import * as THREE from "three";
import gsap from "gsap";

// ---------------------------------------------------------------------------
// Custom Dark Photographic Studio Environment (replaces clinical white RoomEnvironment!)
// Creates liquid gunmetal chrome reflections & subtle two-arc photographic vinyl sheen
// ---------------------------------------------------------------------------
function createDarkStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050506);

  // Dark matte studio ceiling & walls (gives chrome & brass deep real contrast!)
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(26, 18, 26),
    new THREE.MeshBasicMaterial({ color: 0x09080a, side: THREE.BackSide })
  );
  envScene.add(room);

  // 1. Primary soft warm photographic key softbox (overhead left-front)
  const softboxKey = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 4.2),
    new THREE.MeshBasicMaterial({ color: 0xffe8cb, side: THREE.DoubleSide })
  );
  softboxKey.position.set(-6.5, 8.2, 5.5);
  softboxKey.lookAt(0, 0, 0);
  envScene.add(softboxKey);

  // 2. Delicate warm champagne rim strip (back-right — catches tonearm curve & platter bevel)
  const rimStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 1.4),
    new THREE.MeshBasicMaterial({ color: 0xffcfa0, side: THREE.DoubleSide })
  );
  rimStrip.position.set(7.2, 5.8, -5.8);
  rimStrip.lookAt(0, 0, 0);
  envScene.add(rimStrip);

  // 3. Very faint warm mahogany floor bounce
  const bounce = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ color: 0x1b1410, side: THREE.DoubleSide })
  );
  bounce.rotation.x = -Math.PI / 2;
  bounce.position.y = -4;
  envScene.add(bounce);

  const envRT = pmrem.fromScene(envScene, 0.06);
  pmrem.dispose();
  return envRT.texture;
}

// ---------------------------------------------------------------------------
// Procedural High-Res Organic PBR Textures (with baked micro-imperfections & edge AO)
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

function fbm(x, y) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i++) {
    v += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

function createWalnutTextures() {
  const w = 1024;
  const h = 512;

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cctx = colorCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext("2d");

  const cImg = cctx.createImageData(w, h);
  const bImg = bctx.createImageData(w, h);
  const rImg = rctx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    // Soft edge darkening near wood bevel joints
    const edgeShade = 0.86 + 0.14 * Math.sin(v * Math.PI);
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warp = fbm(u * 1.9, v * 2.8) * 1.35;
      const rings = Math.sin((v * 6.5 + warp * 1.7) * Math.PI) * 0.5 + 0.5;
      const fine = smoothNoise(u * 90, v * 320);
      const med = smoothNoise(u * 16, v * 90);
      const poreMask = smoothNoise(u * 210, v * 24) > 0.85 ? 1 : 0;

      const t = Math.max(
        0,
        Math.min(1, (rings * 0.42 + med * 0.36 + fine * 0.22 - poreMask * 0.16) * edgeShade)
      );

      // Authentic hand-rubbed smoked black walnut (#170e09 -> #372114)
      const r = Math.round((22 + t * 36) * edgeShade);
      const g = Math.round((13 + t * 21) * edgeShade);
      const b = Math.round((8 + t * 13) * edgeShade);

      const idx = (y * w + x) * 4;
      cImg.data[idx] = r;
      cImg.data[idx + 1] = g;
      cImg.data[idx + 2] = b;
      cImg.data[idx + 3] = 255;

      const bump = Math.round(Math.max(0, Math.min(255, (t * 0.78 + (1 - poreMask) * 0.22) * 255)));
      bImg.data[idx] = bump;
      bImg.data[idx + 1] = bump;
      bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;

      // Oil-rubbed satin roughness variation (pores slightly rougher than flat grain)
      const rough = Math.round(135 + poreMask * 65 + (1 - fine) * 28);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }

  cctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

function createBrushedAluminumTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#121215";
  ctx.fillRect(0, 0, size, size);

  // Fine anodized hairline brushing
  for (let y = 0; y < size; y++) {
    const shade = 14 + Math.floor(Math.random() * 10);
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 2},0.45)`;
    ctx.fillRect(0, y, size, 1);
  }
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 40 + Math.random() * 190;
    ctx.fillStyle = `rgba(255,255,255,${0.008 + Math.random() * 0.016})`;
    ctx.fillRect(x, y, len, 1);
  }

  // Subtle baked vignette around outer recessed perimeter (realistic crevice AO!)
  const rad = ctx.createRadialGradient(256, 256, 130, 256, 256, 350);
  rad.addColorStop(0, "rgba(0,0,0,0)");
  rad.addColorStop(1, "rgba(0,0,0,0.48)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVinylPBRTextures() {
  const size = 1024;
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
        // Real vinyl structure: outer lead-in rim, track band gaps, shiny inner run-out mirror
        const isRunOut = r >= 0.35 && r < 0.44;
        const isTrackGap =
          (r > 0.625 && r < 0.637) ||
          (r > 0.805 && r < 0.816) ||
          r > 0.948;

        if (isRunOut || isTrackGap) {
          bumpVal = 128;
          roughVal = 46; // glossy mirror band
          anisoStrength = 105;
        } else {
          // Ultra-fine concentric micro-grooves + organic loudness modulation
          const fineGroove = Math.sin(r * 580) * 0.5 + 0.5;
          const micro = Math.sin(r * 1120) * 0.25 + 0.75;
          const loudness = smoothNoise(r * 38, 2.4) * 0.4 + 0.6;
          bumpVal = Math.round(92 + fineGroove * micro * loudness * 118);
          roughVal = Math.round(78 + (1 - fineGroove) * 32);
          anisoStrength = 255;
        }

        // Tiny authentic microscopic dust specks (barely perceptible organic realism!)
        if (hash2D(x * 1.3, y * 1.7) > 0.9994) {
          roughVal = 185;
          bumpVal = 220;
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

function createCenterLabelTexture(track, coverImg = null) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const bg = track.labelBg || "#18181b";
  const fg = track.labelText || "#e6dfd3";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  if (coverImg) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(coverImg, 0, 0, size, size);
    ctx.restore();
    const grad = ctx.createRadialGradient(256, 256, 25, 256, 256, 256);
    grad.addColorStop(0, bg === "#dcd6ca" ? "rgba(220,214,202,0.58)" : "rgba(18,18,22,0.56)");
    grad.addColorStop(1, bg === "#dcd6ca" ? "rgba(205,197,183,0.9)" : "rgba(11,11,14,0.94)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Subtle matte uncoated paper fiber grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = bg === "#dcd6ca" ? "rgba(0,0,0,0.035)" : "rgba(255,255,255,0.025)";
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Pressed-in vinyl stamper ridge ring (classic real vinyl detail!)
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 94, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 222, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.92;
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.font = "600 48px 'Inter', sans-serif";
  ctx.fillText((track.shortLabel || track.title).slice(0, 14), 256, 192);

  ctx.globalAlpha = 0.56;
  ctx.font = "500 18px 'Inter', sans-serif";
  ctx.fillText("4Th  ·  33⅓ RPM", 256, 336);

  ctx.globalAlpha = 0.42;
  ctx.font = "400 14px 'Inter', sans-serif";
  ctx.fillText("SIDE A  ·  STEREO", 256, 366);

  // Center spindle recess
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#08080a";
  ctx.beginPath();
  ctx.arc(256, 256, 20, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createArchivalSleeveTexture(labelText, tone = "#151518") {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = `rgba(230,223,211,${Math.random() * 0.03})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle worn cardboard top edge patina
  const topWear = ctx.createLinearGradient(0, 0, 0, 16);
  topWear.addColorStop(0, "rgba(230,223,211,0.12)");
  topWear.addColorStop(1, "rgba(230,223,211,0)");
  ctx.fillStyle = topWear;
  ctx.fillRect(0, 0, size, 16);

  ctx.fillStyle = "rgba(230,223,211,0.34)";
  ctx.font = "500 18px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(labelText, size / 2, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Helper: Chamfered/Beveled Wooden Slab (eliminates razor-sharp CG 90-degree box corners!)
function createBeveledBoxGeometry(width, height, depth, bevel = 0.024) {
  const w = Math.max(0.01, width - bevel * 2);
  const h = Math.max(0.01, height - bevel * 2);
  const d = Math.max(0.01, depth - bevel * 2);

  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, -h / 2);
  shape.lineTo(w / 2, -h / 2);
  shape.lineTo(w / 2, h / 2);
  shape.lineTo(-w / 2, h / 2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 1,
  });
  geo.center();

  // Normalize UVs smoothly so walnut grain flows cleanly along wood length
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uv.setXY(i, (x + z) * 0.24 + 0.5, (y + z * 0.4) * 0.45 + 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

// ---------------------------------------------------------------------------
// Main 3D Studio Turntable + Record Crate Controller
// ---------------------------------------------------------------------------

export class Turntable3DScene {
  constructor(canvas, tracks, callbacks = {}) {
    this.canvas = canvas;
    this.tracks = tracks;
    this.callbacks = callbacks;

    this.browseIndex = 0;
    this.loadedIndex = -1;
    this.isPlaying = false;
    this.progress = 0;
    this.isDraggingCrate = false;

    this.angularVelocity = 0;
    this.targetAngularVelocity = 0;

    // Geometrically locked 3D tonearm angles
    this.ARM_PARK_Y = 0;
    this.ARM_OUTER_Y = -0.52;
    this.ARM_INNER_Y = -0.80;
    this.ARM_LIFT_UP_X = -0.09;
    this.ARM_SEATED_X = 0.0;

    this.activeTimeline = null;
    this.pointerNDC = { x: 0, y: 0 };
    this.smoothPointer = { x: 0, y: 0 };
    this.lastTime = performance.now();
    this.disposed = false;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin("anonymous");
    this.labelTextures = new Map();

    this._initRenderer();
    this._initLighting();
    this._initMaterials();
    this._buildTurntable();
    this._buildRecordCrate();
    this._buildVinylDisc();
    this._applyResponsiveCamera(
      this.canvas.clientWidth || 960,
      this.canvas.clientHeight || 520
    );
    this._bindResizeAndParallax();

    this._updateCrateVisuals(0, true);
    this._parkVinylInFrontSleeve(true);
    this._loadTrackTextures();

    this._rafId = requestAnimationFrame((t) => this._animate(t));
  }

  _initRenderer() {
    this.scene = new THREE.Scene();

    const width = this.canvas.clientWidth || 960;
    const height = this.canvas.clientHeight || 520;

    this.camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 60);
    this.baseCamPos = new THREE.Vector3(0.0, 6.7, 8.7);
    this.camTarget = new THREE.Vector3(-0.05, 0.48, 0.12);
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Dark photographic studio reflections (authentic dark metal & silky vinyl!)
    this.scene.environment = createDarkStudioEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.85;
  }

  _initLighting() {
    const hemi = new THREE.HemisphereLight(0xeee2d2, 0x09080a, 0.32);
    this.scene.add(hemi);

    // Primary Photographic Key Light (warm softbox top-left front)
    const keyLight = new THREE.DirectionalLight(0xfff1de, 2.45);
    keyLight.position.set(-5.6, 10.2, 6.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -7.5;
    keyLight.shadow.camera.right = 7.5;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.radius = 3.5;
    this.scene.add(keyLight);

    // Subtle Warm Bronze Rim Light (back-right — carves tonearm & bevel edges)
    const rimLight = new THREE.DirectionalLight(0xffcf9b, 1.3);
    rimLight.position.set(6.8, 5.4, -5.2);
    this.scene.add(rimLight);

    // Soft Focused Overhead Studio Highlight (gives vinyl two clean natural arcs)
    const vinylKey = new THREE.SpotLight(0xfff4e2, 13, 20, Math.PI / 4.4, 0.78, 1.6);
    vinylKey.position.set(0.4, 8.6, 2.8);
    vinylKey.target.position.set(1.05, 0.85, 0.1);
    this.scene.add(vinylKey);
    this.scene.add(vinylKey.target);

    // Seamless Ground Shadow Catcher
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 28),
      new THREE.ShadowMaterial({ opacity: 0.62 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _initMaterials() {
    const walnut = createWalnutTextures();
    this.walnutMat = new THREE.MeshStandardMaterial({
      map: walnut.map,
      bumpMap: walnut.bumpMap,
      bumpScale: 0.013,
      roughnessMap: walnut.roughnessMap,
      roughness: 0.82,
      metalness: 0.03,
    });

    const brushed = createBrushedAluminumTexture();
    this.deckPlateMat = new THREE.MeshStandardMaterial({
      map: brushed,
      roughness: 0.42,
      metalness: 0.68,
    });

    this.darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x16161a,
      roughness: 0.36,
      metalness: 0.84,
    });

    // Real liquid gunmetal-chrome (dark specular depth instead of milky white!)
    this.chromeMat = new THREE.MeshStandardMaterial({
      color: 0xc8c3bc,
      roughness: 0.18,
      metalness: 0.96,
    });

    // Aged satin antique bronze / champagne-brass (NOT bright yellow gold!)
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0x9b7e54,
      roughness: 0.34,
      metalness: 0.86,
    });

    this.cartridgeAccentMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d23, // subtle vintage Ortofon crimson-oxblood stylus accent
      roughness: 0.42,
      metalness: 0.15,
    });

    this.platterEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x201f23,
      roughness: 0.3,
      metalness: 0.88,
    });

    this.slipmatMat = new THREE.MeshStandardMaterial({
      color: 0x0f0f12,
      roughness: 0.95,
      metalness: 0.02,
    });

    this.rubberMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0c,
      roughness: 0.88,
      metalness: 0.04,
    });

    this.innerPaperMat = new THREE.MeshStandardMaterial({
      color: 0xded9cf,
      roughness: 0.92,
      metalness: 0,
    });

    // Rich velvety obsidian PVC vinyl with subtle photographic anisotropic arc sheen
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
      envMapIntensity: 0.72,
    });

    this.ledMat = new THREE.MeshStandardMaterial({
      color: 0x4e3922,
      emissive: 0xe3a258,
      emissiveIntensity: 0.15,
      roughness: 0.25,
    });
  }

  _buildTurntable() {
    this.turntableGroup = new THREE.Group();
    this.turntableGroup.position.set(1.42, 0, 0.04);
    this.scene.add(this.turntableGroup);

    // 4 Machined Rubber + Brass Ring Isolation Feet
    const footGeo = new THREE.CylinderGeometry(0.22, 0.19, 0.12, 28);
    const footRingGeo = new THREE.TorusGeometry(0.20, 0.012, 8, 28);
    [
      [-1.94, 0.06, -1.44],
      [1.94, 0.06, -1.44],
      [-1.94, 0.06, 1.44],
      [1.94, 0.06, 1.44],
    ].forEach(([x, y, z]) => {
      const foot = new THREE.Mesh(footGeo, this.rubberMat);
      foot.position.set(x, y, z);
      foot.castShadow = true;
      this.turntableGroup.add(foot);

      const ring = new THREE.Mesh(footRingGeo, this.brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.11, z);
      this.turntableGroup.add(ring);
    });

    // Recessed Dark Shadow Sub-Base
    const subBase = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.12, 3.4),
      this.rubberMat
    );
    subBase.position.set(0, 0.14, 0);
    subBase.castShadow = true;
    subBase.receiveShadow = true;
    this.turntableGroup.add(subBase);

    // Chamfered / Beveled Smoked-Walnut Plinth Frame (no sharp CG edges!)
    const plinthH = 0.56;
    const plinthY = 0.18 + plinthH / 2;
    const frameThick = 0.23;

    const frontWall = new THREE.Mesh(
      createBeveledBoxGeometry(4.66, plinthH, frameThick, 0.025),
      this.walnutMat
    );
    frontWall.position.set(0, plinthY, 1.8 - frameThick / 2);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    this.turntableGroup.add(frontWall);

    const backWall = new THREE.Mesh(
      createBeveledBoxGeometry(4.66, plinthH, frameThick, 0.025),
      this.walnutMat
    );
    backWall.position.set(0, plinthY, -1.8 + frameThick / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.turntableGroup.add(backWall);

    const leftWall = new THREE.Mesh(
      createBeveledBoxGeometry(frameThick, plinthH, 3.6 - frameThick * 2 + 0.02, 0.025),
      this.walnutMat
    );
    leftWall.position.set(-2.33 + frameThick / 2, plinthY, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.turntableGroup.add(leftWall);

    const rightWall = new THREE.Mesh(
      createBeveledBoxGeometry(frameThick, plinthH, 3.6 - frameThick * 2 + 0.02, 0.025),
      this.walnutMat
    );
    rightWall.position.set(2.33 - frameThick / 2, plinthY, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    this.turntableGroup.add(rightWall);

    // Recessed Shadow Reveal + Brushed Dark Aluminum Top Deck Plate
    const deckShadowGap = new THREE.Mesh(
      new THREE.BoxGeometry(4.24, 0.44, 3.18),
      this.rubberMat
    );
    deckShadowGap.position.set(0, 0.45, 0);
    this.turntableGroup.add(deckShadowGap);

    const deckPlate = new THREE.Mesh(
      createBeveledBoxGeometry(4.18, 0.46, 3.12, 0.015),
      this.deckPlateMat
    );
    deckPlate.position.set(0, 0.455, 0);
    deckPlate.receiveShadow = true;
    this.turntableGroup.add(deckPlate);

    // --- PLATTER ASSEMBLY ---
    this.platterLocalCenter = new THREE.Vector3(-0.36, 0.858, 0.06);

    this.platterGroup = new THREE.Group();
    this.platterGroup.position.set(-0.36, 0.688, 0.06);
    this.turntableGroup.add(this.platterGroup);

    const platterBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.48, 1.56, 0.14, 80),
      this.platterEdgeMat
    );
    platterBase.position.y = 0.07;
    platterBase.castShadow = true;
    platterBase.receiveShadow = true;
    this.platterGroup.add(platterBase);

    const platterRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.476, 0.012, 12, 88),
      this.brassMat
    );
    platterRim.rotation.x = Math.PI / 2;
    platterRim.position.y = 0.14;
    this.platterGroup.add(platterRim);

    // 144 Precision Antique-Brass Strobe Dots
    const dotGeo = new THREE.SphereGeometry(0.015, 8, 8);
    const strobeMesh = new THREE.InstancedMesh(dotGeo, this.brassMat, 144);
    const dummy = new THREE.Object3D();
    let idx = 0;
    [
      { count: 72, radius: 1.505, y: 0.105, scale: 1.0 },
      { count: 72, radius: 1.536, y: 0.055, scale: 0.76 },
    ].forEach((row) => {
      for (let i = 0; i < row.count; i++) {
        const a = (i / row.count) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * row.radius, row.y, Math.sin(a) * row.radius);
        dummy.scale.setScalar(row.scale);
        dummy.updateMatrix();
        strobeMesh.setMatrixAt(idx++, dummy.matrix);
      }
    });
    strobeMesh.instanceMatrix.needsUpdate = true;
    this.platterGroup.add(strobeMesh);

    const slipmat = new THREE.Mesh(
      new THREE.CylinderGeometry(1.43, 1.43, 0.018, 64),
      this.slipmatMat
    );
    slipmat.position.y = 0.148;
    slipmat.receiveShadow = true;
    this.platterGroup.add(slipmat);

    // Machined Center Spindle Pin
    const spindleBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.115, 0.02, 24),
      this.darkMetalMat
    );
    spindleBase.position.set(-0.36, 0.852, 0.06);
    this.turntableGroup.add(spindleBase);

    const spindlePin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.036, 0.15, 24),
      this.chromeMat
    );
    spindlePin.position.set(-0.36, 0.918, 0.06);
    spindlePin.castShadow = true;
    this.turntableGroup.add(spindlePin);

    // --- TACTILE HARDWARE DETAILS ON DECK PLATE ---
    // 45-RPM Recessed Adapter Well
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.185, 0.014, 32),
      this.rubberMat
    );
    well.position.set(-1.80, 0.687, -1.22);
    this.turntableGroup.add(well);

    const wellRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.185, 0.008, 8, 32),
      this.darkMetalMat
    );
    wellRim.rotation.x = Math.PI / 2;
    wellRim.position.set(-1.80, 0.692, -1.22);
    this.turntableGroup.add(wellRim);

    // Front-Left Knurled Rotary Volume Knob (rotates live with volume slider!)
    this.volumeKnobGroup = new THREE.Group();
    this.volumeKnobGroup.position.set(-1.82, 0.685, 1.24);
    this.turntableGroup.add(this.volumeKnobGroup);

    const knobCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.148, 0.158, 0.026, 32),
      this.brassMat
    );
    knobCollar.position.y = 0.013;
    this.volumeKnobGroup.add(knobCollar);

    const knobBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.128, 0.105, 32),
      this.darkMetalMat
    );
    knobBody.position.y = 0.068;
    knobBody.castShadow = true;
    this.volumeKnobGroup.add(knobBody);

    const knobNotch = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.014, 0.064),
      this.brassMat
    );
    knobNotch.position.set(0, 0.122, -0.052);
    this.volumeKnobGroup.add(knobNotch);
    this.volumeKnobGroup.rotation.y = -0.9;

    // Beveled Start/Stop Hardware Pad + Speed Micro-Buttons
    const startPad = new THREE.Mesh(
      createBeveledBoxGeometry(0.32, 0.042, 0.16, 0.008),
      this.darkMetalMat
    );
    startPad.position.set(-1.40, 0.70, 1.29);
    startPad.castShadow = true;
    this.turntableGroup.add(startPad);

    // Warm Strobe Pilot Tower
    const ledHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.06, 0.075, 20),
      this.darkMetalMat
    );
    ledHousing.position.set(0.68, 0.72, 1.30);
    ledHousing.castShadow = true;
    this.turntableGroup.add(ledHousing);

    const ledBulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), this.ledMat);
    ledBulb.position.set(0.68, 0.76, 1.30);
    this.turntableGroup.add(ledBulb);

    // Right-Front Micro Toggle
    const cueSwitch = new THREE.Mesh(
      createBeveledBoxGeometry(0.11, 0.032, 0.24, 0.006),
      this.darkMetalMat
    );
    cueSwitch.position.set(1.66, 0.70, 1.16);
    this.turntableGroup.add(cueSwitch);

    // --- PRECISION SCULPTED S-SHAPED TONEARM ASSEMBLY (Gimbal at +1.58, 0.685, -0.96) ---
    const gimbalBase = new THREE.Group();
    gimbalBase.position.set(1.58, 0.685, -0.96);
    this.turntableGroup.add(gimbalBase);

    const gOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.49, 0.055, 44),
      this.darkMetalMat
    );
    gOuter.position.y = 0.028;
    gOuter.castShadow = true;
    gOuter.receiveShadow = true;
    gimbalBase.add(gOuter);

    const gRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.01, 10, 44),
      this.brassMat
    );
    gRim.rotation.x = Math.PI / 2;
    gRim.position.y = 0.055;
    gimbalBase.add(gRim);

    const gCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.33, 0.11, 36),
      this.darkMetalMat
    );
    gCollar.position.y = 0.095;
    gCollar.castShadow = true;
    gimbalBase.add(gCollar);

    const gAccent = new THREE.Mesh(
      new THREE.CylinderGeometry(0.285, 0.285, 0.025, 36),
      this.brassMat
    );
    gAccent.position.y = 0.145;
    gimbalBase.add(gAccent);

    // Anti-Skate Micrometer Dial
    const antiSkate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.09, 0.085, 24),
      this.darkMetalMat
    );
    antiSkate.position.set(0.35, 0.085, 0.24);
    antiSkate.castShadow = true;
    gimbalBase.add(antiSkate);

    const antiSkateTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.012, 24),
      this.brassMat
    );
    antiSkateTop.position.set(0.35, 0.13, 0.24);
    gimbalBase.add(antiSkateTop);

    // Arm Rest Post + Locking Fork
    const restPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.038, 0.27, 16),
      this.darkMetalMat
    );
    restPost.position.set(1.58, 0.82, 0.14);
    restPost.castShadow = true;
    this.turntableGroup.add(restPost);

    const restFork = new THREE.Mesh(
      createBeveledBoxGeometry(0.13, 0.036, 0.06, 0.008),
      this.darkMetalMat
    );
    restFork.position.set(1.58, 0.955, 0.14);
    this.turntableGroup.add(restFork);

    // Rotating Tonearm Swing Group
    this.armSwingGroup = new THREE.Group();
    this.armSwingGroup.position.set(1.58, 0.96, -0.96);
    this.turntableGroup.add(this.armSwingGroup);

    // Sculpted Dual-Pillar Gimbal Yoke with Bearing Screws
    const yokeBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.145, 0.22, 28),
      this.darkMetalMat
    );
    yokeBase.position.y = -0.05;
    yokeBase.castShadow = true;
    this.armSwingGroup.add(yokeBase);

    const yokeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.022, 12, 28),
      this.brassMat
    );
    yokeRing.position.y = 0.02;
    this.armSwingGroup.add(yokeRing);

    [-0.155, 0.155].forEach((sx) => {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.03, 14),
        this.chromeMat
      );
      screw.rotation.z = Math.PI / 2;
      screw.position.set(sx, 0.02, 0);
      this.armSwingGroup.add(screw);
    });

    // Vertical Lift Group
    this.armLiftGroup = new THREE.Group();
    this.armSwingGroup.add(this.armLiftGroup);

    // Rear Counterweight with Brass Tracking Force Ring
    const rearShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.56, 16),
      this.chromeMat
    );
    rearShaft.rotation.x = Math.PI / 2;
    rearShaft.position.set(0, 0.02, -0.28);
    rearShaft.castShadow = true;
    this.armLiftGroup.add(rearShaft);

    const counterweight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.112, 0.26, 28),
      this.darkMetalMat
    );
    counterweight.rotation.x = Math.PI / 2;
    counterweight.position.set(0, 0.02, -0.40);
    counterweight.castShadow = true;
    this.armLiftGroup.add(counterweight);

    const cwDial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.116, 0.116, 0.04, 28),
      this.brassMat
    );
    cwDial.rotation.x = Math.PI / 2;
    cwDial.position.set(0, 0.02, -0.29);
    this.armLiftGroup.add(cwDial);

    // Sculpted S-Shaped Liquid-Chrome Tonearm Tube
    const sCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.02, 0.0),
      new THREE.Vector3(0.0, 0.02, 0.65),
      new THREE.Vector3(0.14, 0.015, 1.18),
      new THREE.Vector3(0.10, 0.005, 1.54),
      new THREE.Vector3(0.01, -0.015, 1.78),
    ]);
    const armTube = new THREE.Mesh(
      new THREE.TubeGeometry(sCurve, 48, 0.027, 16, false),
      this.chromeMat
    );
    armTube.castShadow = true;
    this.armLiftGroup.add(armTube);

    // Knurled SME Locking Collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.075, 20),
      this.darkMetalMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0.01, -0.015, 1.78);
    this.armLiftGroup.add(collar);

    // Detailed Machined Headshell + Mounting Screws + Ortofon-style Cartridge + Stylus
    const headshellGroup = new THREE.Group();
    headshellGroup.position.set(0.01, -0.02, 1.80);
    headshellGroup.rotation.y = -0.18;
    this.armLiftGroup.add(headshellGroup);

    const headshellTop = new THREE.Mesh(
      createBeveledBoxGeometry(0.155, 0.032, 0.31, 0.007),
      this.darkMetalMat
    );
    headshellTop.position.set(0, 0.014, 0.14);
    headshellTop.castShadow = true;
    headshellGroup.add(headshellTop);

    // 2 Brass Cartridge Mounting Bolts on top of headshell
    [-0.036, 0.036].forEach((bx) => {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10),
        this.brassMat
      );
      bolt.position.set(bx, 0.032, 0.16);
      headshellGroup.add(bolt);
    });

    // Delicate Chrome Finger-Lift Wire
    const fingerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.075, 0.018, 0.12),
      new THREE.Vector3(0.165, 0.028, 0.15),
      new THREE.Vector3(0.20, 0.062, 0.21),
    ]);
    const fingerLift = new THREE.Mesh(
      new THREE.TubeGeometry(fingerCurve, 14, 0.009, 8, false),
      this.chromeMat
    );
    headshellGroup.add(fingerLift);

    // Cartridge Body + Subtle Crimson Stylus Guard + Diamond Needle Tip
    const cartridge = new THREE.Mesh(
      createBeveledBoxGeometry(0.11, 0.06, 0.18, 0.008),
      this.darkMetalMat
    );
    cartridge.position.set(0, -0.03, 0.175);
    cartridge.castShadow = true;
    headshellGroup.add(cartridge);

    const stylusHousing = new THREE.Mesh(
      createBeveledBoxGeometry(0.088, 0.032, 0.065, 0.005),
      this.cartridgeAccentMat
    );
    stylusHousing.position.set(0, -0.056, 0.235);
    headshellGroup.add(stylusHousing);

    const stylusTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.012, 0.038, 8),
      this.chromeMat
    );
    stylusTip.rotation.x = Math.PI;
    stylusTip.position.set(0, -0.082, 0.235);
    headshellGroup.add(stylusTip);
  }

  _buildRecordCrate() {
    this.crateGroup = new THREE.Group();
    this.crateGroup.position.set(-2.92, 0, 0.22);
    this.crateGroup.rotation.y = 0.28;
    this.scene.add(this.crateGroup);

    const cw = 2.5;
    const cd = 2.02;
    const wallT = 0.12;
    const sideH = 1.22;
    const frontH = 0.66;
    const backH = 1.3;

    // Chamfered Wooden Crate Walls (warm bevel highlights on every edge!)
    const floor = new THREE.Mesh(
      createBeveledBoxGeometry(cw, 0.12, cd, 0.018),
      this.walnutMat
    );
    floor.position.set(0, 0.06, 0);
    floor.castShadow = true;
    floor.receiveShadow = true;
    this.crateGroup.add(floor);

    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(cw - wallT * 2, 0.015, cd - wallT * 2),
      this.slipmatMat
    );
    felt.position.set(0, 0.122, 0);
    this.crateGroup.add(felt);

    [-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(
        createBeveledBoxGeometry(wallT, sideH, cd, 0.018),
        this.walnutMat
      );
      wall.position.set(side * (cw / 2 - wallT / 2), sideH / 2 + 0.02, 0);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.crateGroup.add(wall);
    });

    const frontLip = new THREE.Mesh(
      createBeveledBoxGeometry(cw - wallT * 2 + 0.02, frontH, wallT, 0.018),
      this.walnutMat
    );
    frontLip.position.set(0, frontH / 2 + 0.02, cd / 2 - wallT / 2);
    frontLip.castShadow = true;
    frontLip.receiveShadow = true;
    this.crateGroup.add(frontLip);

    const backWall = new THREE.Mesh(
      createBeveledBoxGeometry(cw - wallT * 2 + 0.02, backH, wallT, 0.018),
      this.walnutMat
    );
    backWall.position.set(0, backH / 2 + 0.02, -cd / 2 + wallT / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.crateGroup.add(backWall);

    // --- 3D PHYSICAL ALBUM SLEEVES WITH INNER PAPER LINER EDGE ---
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

      // Authentic white paper inner dust-sleeve peeking 1mm from the right jacket opening!
      const liner = new THREE.Mesh(innerLinerGeo, this.innerPaperMat);
      liner.position.set(1.045, 0, 0);
      sleeveHolder.add(liner);

      sleeveHolder.userData.trackIndex = i;
      this.crateGroup.add(sleeveHolder);
      this.sleeveMeshes.push({ mesh: sleeveHolder, frontMat });
    });

    // Archival studio sleeves tucked in back of crate for natural density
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
      mesh.position.set(0, 1.15 + idx * 0.02, -0.44 - idx * 0.24);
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

    // 12-inch Black PVC Vinyl Disc with subtle outer bead rim
    const discMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.40, 1.40, 0.024, 96),
      this.vinylMat
    );
    discMesh.castShadow = true;
    discMesh.receiveShadow = true;
    this.vinylSpinGroup.add(discMesh);

    const outerBead = new THREE.Mesh(
      new THREE.TorusGeometry(1.395, 0.013, 10, 96),
      this.vinylMat
    );
    outerBead.rotation.x = Math.PI / 2;
    this.vinylSpinGroup.add(outerBead);

    // Matte Paper Center Label
    const initialLabelTex = createCenterLabelTexture(this.tracks[0]);
    this.labelTextures.set(0, initialLabelTex);
    this.labelMat = new THREE.MeshStandardMaterial({
      map: initialLabelTex,
      roughness: 0.86,
      metalness: 0.02,
    });
    const labelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.027, 64),
      this.labelMat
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
          const labelTex = createCenterLabelTexture(track, tex.image);
          this.labelTextures.set(index, labelTex);
          if (
            this.loadedIndex === index ||
            (this.loadedIndex === -1 && index === this.browseIndex)
          ) {
            this.labelMat.map = labelTex;
            this.labelMat.needsUpdate = true;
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

  // Exact world pose of the prominently lifted active front sleeve in the crate
  _getFrontSleeveWorldPose() {
    this.crateGroup.updateMatrixWorld(true);
    const localPos = new THREE.Vector3(0, 1.54, 0.68);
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
    return this.platterLocalCenter.clone().applyMatrix4(this.turntableGroup.matrixWorld);
  }

  _parkVinylInFrontSleeve(peekOut = true) {
    const { worldPos, euler, rightDir } = this._getFrontSleeveWorldPose();
    const peekDist = peekOut ? 0.64 : 0.04;
    this.vinylMover.position.copy(worldPos).addScaledVector(rightDir, peekDist);
    this.vinylMover.rotation.copy(euler);
    this.vinylMover.scale.setScalar(0.72);
  }

  // Distinct, unmistakable 3D crate flip transition (active sleeve visibly pulls UP & FORWARD!)
  _updateCrateVisuals(dragPull = 0, immediate = false, flipDir = 0) {
    const n = this.sleeveMeshes.length;
    if (n === 0) return;

    this.sleeveMeshes.forEach(({ mesh }, i) => {
      const rel = (i - this.browseIndex + n) % n;
      let targetZ, targetY, targetRotX, targetRotZ;

      if (rel === 0) {
        // Active front sleeve rises boldly UP and tilts forward toward the viewer!
        targetZ = 0.68 + Math.max(-0.16, Math.min(0.22, dragPull * 0.003));
        targetY = 1.54 + Math.max(-0.14, Math.min(0.22, -dragPull * 0.0025));
        targetRotX = 0.04 + Math.max(-0.18, Math.min(0.22, dragPull * 0.003));
        targetRotZ = Math.max(-0.04, Math.min(0.04, dragPull * 0.0005));
      } else {
        // Non-active sleeves sit lower and leaned neatly back in the wooden crate
        targetZ = 0.22 - (rel - 1) * 0.30;
        targetY = 1.18;
        targetRotX = -0.18 - (rel - 1) * 0.03;
        targetRotZ = 0;
      }

      if (immediate || this.isDraggingCrate || this.reducedMotion) {
        gsap.killTweensOf(mesh.position);
        gsap.killTweensOf(mesh.rotation);
        mesh.position.set(0, targetY, targetZ);
        mesh.rotation.set(targetRotX, 0, targetRotZ);
      } else {
        // Give the newly selected front sleeve a physical "pulled up out of the crate" spring arc!
        if (rel === 0 && flipDir !== 0) {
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
      }
    });

    // Keep peeking vinyl synced with active sleeve before first play
    if (this.loadedIndex === -1) {
      const tex = this.labelTextures.get(this.browseIndex);
      if (tex) {
        this.labelMat.map = tex;
        this.labelMat.needsUpdate = true;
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

  loadAndPlayTrack(index, autoplay = true) {
    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }

    const switchingRecord = this.loadedIndex !== -1 && this.loadedIndex !== index;
    const alreadySeatedSameRecord = this.loadedIndex === index;

    if (alreadySeatedSameRecord) {
      if (autoplay && !this.isPlaying) this.resume();
      return;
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
      this.progress = 0;
      const tex =
        this.labelTextures.get(index) || createCenterLabelTexture(this.tracks[index]);
      this.labelTextures.set(index, tex);
      this.labelMat.map = tex;
      this.labelMat.needsUpdate = true;

      const startPos = sleevePos.clone().addScaledVector(rightDir, switchingRecord ? 0.05 : 0.64);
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
        z: 0,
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

      tl.call(() => {
        this.callbacks.onNeedleLanded?.(index);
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

    const dur = this.reducedMotion ? 0.01 : 1;
    const tl = gsap.timeline();
    this.activeTimeline = tl;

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
    tl.call(() => {
      this.callbacks.onNeedleLanded?.(this.loadedIndex);
      this.callbacks.onStateChange?.("playing");
    });
  }

  setVolumeKnob(level) {
    if (!this.volumeKnobGroup) return;
    const clamped = Math.max(0, Math.min(1, level));
    const angle = (0.75 - clamped * 1.5) * Math.PI;
    gsap.to(this.volumeKnobGroup.rotation, {
      y: angle,
      duration: 0.16,
      ease: "power2.out",
      overwrite: "auto",
    });
  }

  setProgress(ratio) {
    this.progress = Math.max(0, Math.min(1, ratio));
    if (this.isPlaying && !this.activeTimeline?.isActive()) {
      const targetArmY =
        this.ARM_OUTER_Y + this.progress * (this.ARM_INNER_Y - this.ARM_OUTER_Y);
      this.armSwingGroup.rotation.y = targetArmY;
    }
  }

  _applyResponsiveCamera(width, height) {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;

    if (aspect < 1.05) {
      this.turntableGroup.position.set(0.0, 0, 1.48);
      this.crateGroup.position.set(0.0, 0, -2.18);
      this.crateGroup.rotation.y = 0.05;
      this.baseCamPos.set(0.0, 10.6, 12.2);
      this.camTarget.set(0.0, 0.38, -0.1);
    } else if (aspect < 1.45) {
      this.turntableGroup.position.set(1.25, 0, 0.08);
      this.crateGroup.position.set(-2.65, 0, 0.24);
      this.crateGroup.rotation.y = 0.24;
      this.baseCamPos.set(0.0, 7.6, 10.1);
      this.camTarget.set(-0.08, 0.48, 0.14);
    } else {
      this.turntableGroup.position.set(1.42, 0, 0.04);
      this.crateGroup.position.set(-2.92, 0, 0.22);
      this.crateGroup.rotation.y = 0.28;
      this.baseCamPos.set(0.0, 6.7, 8.7);
      this.camTarget.set(-0.05, 0.52, 0.12);
    }

    this.camera.updateProjectionMatrix();

    if (this.loadedIndex === -1 && this.vinylMover) {
      this._parkVinylInFrontSleeve(true);
    } else if (this.loadedIndex >= 0 && this.vinylMover && !this.activeTimeline?.isActive()) {
      this.vinylMover.position.copy(this._getPlatterWorldPos());
    }
  }

  _bindResizeAndParallax() {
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

    this._onPointerMove = (e) => {
      if (this.reducedMotion) return;
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      this.pointerNDC.y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    };

    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
  }

  _animate(now) {
    if (this.disposed) return;
    this._rafId = requestAnimationFrame((t) => this._animate(t));

    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    const accel = this.targetAngularVelocity > this.angularVelocity ? 4.2 : 2.6;
    this.angularVelocity +=
      (this.targetAngularVelocity - this.angularVelocity) * Math.min(1, dt * accel);

    if (Math.abs(this.angularVelocity) > 0.005) {
      const step = this.angularVelocity * dt;
      this.platterGroup.rotation.y -= step;
      if (this.loadedIndex >= 0 && !this.activeTimeline?.isActive()) {
        this.vinylSpinGroup.rotation.y -= step;
      }
    }

    const targetEmissive = this.isPlaying ? 2.2 : 0.1;
    this.ledMat.emissiveIntensity +=
      (targetEmissive - this.ledMat.emissiveIntensity) * Math.min(1, dt * 6);

    this.smoothPointer.x += (this.pointerNDC.x - this.smoothPointer.x) * Math.min(1, dt * 3.5);
    this.smoothPointer.y += (this.pointerNDC.y - this.smoothPointer.y) * Math.min(1, dt * 3.5);
    this.camera.position.set(
      this.baseCamPos.x + this.smoothPointer.x * 0.24,
      this.baseCamPos.y - this.smoothPointer.y * 0.13,
      this.baseCamPos.z
    );
    this.camera.lookAt(this.camTarget);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._rafId);
    this._resizeObserver?.disconnect();
    window.removeEventListener("pointermove", this._onPointerMove);
    this.activeTimeline?.kill();
    this.renderer.dispose();
  }
}
