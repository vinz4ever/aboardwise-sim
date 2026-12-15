import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { PBRTextureLibrary } from "./TexturesPBR.js";
import { AssetPipeline } from "./AssetPipeline.js";

export class ThreeEngine {
  constructor(glCanvas, hudCanvas) {
    this.glCanvas = glCanvas;
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext("2d");

    this.width = 390;
    this.height = 500;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Offline procedural studio environment map -> metallic car paint, glass & stainless steel glints!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.scene = new THREE.Scene();
    this.scene.environment = this.envTex;
    this.scene.fog = new THREE.Fog(0xb8e0f8, 28, 98);

    this.camera = new THREE.PerspectiveCamera(62, 1, 0.08, 160);
    this.camera.rotation.order = "YXZ";

    this.camState = { x: 0, y: 1.65, z: 0, yaw: 0, pitch: 0, roll: 0 };

    // Primary Scene Lighting Rig (Hemisphere + Shadow-Casting Directional Sun)
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    this.sunLight.position.set(16, 28, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 90;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Dynamic world group cleared & rebuilt cleanly on scene transitions (zero per-frame rebuilds!)
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.textures = new PBRTextureLibrary();
    this.assets = new AssetPipeline();

    this.colliders = [];
    this.interactableMeshes = [];
    this.hudLabels = [];

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._projVec = new THREE.Vector3();

    this.resize();
    window.addEventListener("resize", () => this.resize());
    if (typeof ResizeObserver !== "undefined" && glCanvas.parentElement) {
      new ResizeObserver(() => this.resize()).observe(glCanvas.parentElement);
    }
  }

  resize() {
    const rect = this.glCanvas.parentElement.getBoundingClientRect();
    this.width = Math.max(280, Math.floor(rect.width));
    this.height = Math.max(240, Math.floor(rect.height));
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();

    this.hudCanvas.width = Math.floor(this.width * this.dpr);
    this.hudCanvas.height = Math.floor(this.height * this.dpr);
    this.hudCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  clearWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.colliders = [];
    this.interactableMeshes = [];
    this.hudLabels = [];
  }

  configureAtmosphere(hour, { isIndoor = false, isCruise = false, weather = "clear" } = {}) {
    let skyTop = "#0369a1";
    let skyHorizon = "#bae6fd";
    let fogHex = 0xb8e0f8;

    if (isIndoor) {
      skyTop = "#cbd5e1"; skyHorizon = "#e2e8f0"; fogHex = 0xe2e8f0;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x64748b);
      this.hemiLight.intensity = 1.05;
      this.sunLight.intensity = 0.85;
      this.sunLight.color.setHex(0xfffbeb);
      this.scene.fog.near = 18; this.scene.fog.far = 52;
    } else if (isCruise) {
      skyTop = "#0284c7"; skyHorizon = "#bae6fd"; fogHex = 0xbae6fd;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x0369a1);
      this.hemiLight.intensity = 1.1;
      this.sunLight.intensity = 1.75;
      this.sunLight.color.setHex(0xfffbeb);
      this.scene.fog.near = 36; this.scene.fog.far = 118;
    } else if (hour >= 20 || hour < 6) {
      skyTop = "#040814"; skyHorizon = "#172554"; fogHex = 0x172554;
      this.hemiLight.color.setHex(0x3b82f6);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.55;
      this.sunLight.intensity = 0.45;
      this.sunLight.color.setHex(0x93c5fd);
      this.scene.fog.near = 22; this.scene.fog.far = 85;
    } else if (hour >= 17) {
      skyTop = "#1e3a5f"; skyHorizon = "#fb923c"; fogHex = 0xf09c64;
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.90;
      this.sunLight.intensity = 1.45;
      this.sunLight.color.setHex(0xfdba74);
      this.scene.fog.near = 28; this.scene.fog.far = 96;
    } else if (weather === "drizzle") {
      skyTop = "#475569"; skyHorizon = "#94a3b8"; fogHex = 0x94a3b8;
      this.hemiLight.color.setHex(0xcbd5e1);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.95;
      this.sunLight.intensity = 0.65;
      this.sunLight.color.setHex(0xe2e8f0);
      this.scene.fog.near = 18; this.scene.fog.far = 72;
    } else {
      skyTop = "#0369a1"; skyHorizon = "#bae6fd"; fogHex = 0xb8e0f8;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x475569);
      this.hemiLight.intensity = 0.98;
      this.sunLight.intensity = 1.65;
      this.sunLight.color.setHex(0xfffbeb);
      this.scene.fog.near = 30; this.scene.fog.far = 104;
    }

    this.scene.fog.color.setHex(fogHex);
    this.glCanvas.style.background = `linear-gradient(180deg, ${skyTop} 0%, ${skyHorizon} 58%, ${skyHorizon} 100%)`;
  }

  registerInteractable(obj3d, data) {
    obj3d.traverse((child) => {
      if (child.isMesh) {
        child.userData.interact = data;
        this.interactableMeshes.push(child);
      }
    });
  }

  addCollider(minX, maxX, minZ, maxZ) {
    this.colliders.push({ minX, maxX, minZ, maxZ });
  }

  addLabel(label) {
    this.hudLabels.push(label);
    return label;
  }

  moveWithCollisions(px, pz, dx, dz, radius = 0.34, bounds = null) {
    let nx = px + dx;
    let nz = pz + dz;
    if (bounds) {
      nx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, nx));
      nz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, nz));
    }
    for (const c of this.colliders) {
      if (nz + radius > c.minZ && nz - radius < c.maxZ) {
        if (nx + radius > c.minX && nx - radius < c.maxX) {
          if (px <= c.minX) nx = c.minX - radius;
          else if (px >= c.maxX) nx = c.maxX + radius;
          else nx = px;
        }
      }
    }
    for (const c of this.colliders) {
      if (nx + radius > c.minX && nx - radius < c.maxX) {
        if (nz + radius > c.minZ && nz - radius < c.maxZ) {
          if (pz <= c.minZ) nz = c.minZ - radius;
          else if (pz >= c.maxZ) nz = c.maxZ + radius;
          else nz = pz;
        }
      }
    }
    return { x: nx, z: nz };
  }

  syncCamera() {
    const c = this.camState;
    this.camera.position.set(c.x, c.y, c.z);
    // In Three.js YXZ order: camera looks down -Z when rotation.y = 0; positive yaw in our game turns RIGHT => rotation.y = -c.yaw!
    this.camera.rotation.set(c.pitch, -c.yaw, c.roll || 0);
    // Keep directional shadow frustum centred near the player so shadows stay razor-sharp even down a 240m road!
    this.sunLight.position.set(c.x + 14, 26, c.z + 10);
    this.sunLight.target.position.set(c.x, 0, c.z - 4);
  }

  raycastTap(clientX, clientY, maxRange = 9.0) {
    const rect = this.glCanvas.getBoundingClientRect();
    this._ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    return this._raycastNdc(maxRange);
  }

  raycastCenter(maxRange = 5.4) {
    this._ndc.set(0, 0);
    return this._raycastNdc(maxRange);
  }

  _raycastNdc(maxRange) {
    this._raycaster.setFromCamera(this._ndc, this.camera);
    this._raycaster.far = maxRange;
    const hits = this._raycaster.intersectObjects(this.interactableMeshes, false);
    for (const h of hits) {
      if (!h.object.visible) continue;
      // Check ancestor visibility too (for picked supermarket items!)
      let vis = true;
      let p = h.object.parent;
      while (p) { if (!p.visible) { vis = false; break; } p = p.parent; }
      if (!vis) continue;
      const data = h.object.userData.interact;
      if (data && h.distance <= (data.range ?? maxRange)) {
        return { ...data, dist: h.distance };
      }
    }
    return null;
  }

  render(overlayDrawFn = null) {
    this.syncCamera();
    this.renderer.render(this.scene, this.camera);

    const ctx = this.hudCtx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Project 3D floating diegetic labels onto crisp 2D HUD canvas
    const camPos = this.camera.position;
    const projected = [];

    for (const l of this.hudLabels) {
      if (l.visible === false) continue;
      const dist = Math.hypot(l.x - camPos.x, l.y - camPos.y, l.z - camPos.z);
      if (dist > (l.maxDist ?? 11)) continue;
      this._projVec.set(l.x, l.y, l.z).project(this.camera);
      if (this._projVec.z > 1 || this._projVec.z < -1) continue;
      if (Math.abs(this._projVec.x) > 1.15 || Math.abs(this._projVec.y) > 1.15) continue;

      projected.push({
        ...l,
        sx: (this._projVec.x * 0.5 + 0.5) * this.width,
        sy: (-this._projVec.y * 0.5 + 0.5) * this.height,
        dist,
      });
    }
    projected.sort((a, b) => b.dist - a.dist);

    for (const p of projected) {
      ctx.font = "800 10.5px system-ui, sans-serif";
      const tw1 = ctx.measureText(p.text).width;
      ctx.font = "700 9px system-ui, sans-serif";
      const tw2 = p.sub ? ctx.measureText(p.sub).width : 0;
      const bw = Math.max(tw1, tw2) + 14;
      const bh = p.sub ? 29 : 19;
      const bx = p.sx - bw / 2;
      const by = p.sy - bh / 2;

      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 7);
      ctx.fillStyle = p.bg || "rgba(15, 23, 42, 0.85)";
      ctx.fill();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = p.color || "#ffffff";
      ctx.font = "800 10.5px system-ui, sans-serif";
      ctx.fillText(p.text, p.sx, by + 12);
      if (p.sub) {
        ctx.fillStyle = "#fde047";
        ctx.font = "700 9px system-ui, sans-serif";
        ctx.fillText(p.sub, p.sx, by + 23);
      }
      ctx.textAlign = "left";
    }

    if (overlayDrawFn) overlayDrawFn(ctx, this.width, this.height);
  }
}
