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
    this.height = 800;
    // Smart DPR cap keeps sharp visuals on QHD phones while locking 60 FPS!
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);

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
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.scene = new THREE.Scene();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.24;
    this.scene.fog = new THREE.Fog(0xb8e0f8, 30, 108);

    this.camera = new THREE.PerspectiveCamera(64, 1, 0.08, 220);
    this.camera.rotation.order = "YXZ";
    this.camState = { x: 0, y: 1.65, z: 0, yaw: 0, pitch: 0, roll: 0 };

    // Balanced High-Contrast Lighting Rig (Crisp Real-Time Shadows @ 60 FPS!)
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.36);
    this.scene.add(this.hemiLight);

    this.sunOffset = new THREE.Vector3(18, 16, 12);
    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 3.1);
    this.sunLight.position.copy(this.sunOffset);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1536, 1536);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 72;
    const d = 18;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.032;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.skyGroup = new THREE.Group();
    this._buildSkyElements();
    this.scene.add(this.skyGroup);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.textures = new PBRTextureLibrary();
    this.assets = new AssetPipeline();

    this.colliders = [];
    this.interactableMeshes = [];
    this.hudLabels = [];
    this.mixers = [];
    this.showAllLabels = false; // Clean commercial mobile HUD by default!

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._projVec = new THREE.Vector3();

    this.resize();
    window.addEventListener("resize", () => this.resize());
    if (typeof ResizeObserver !== "undefined" && glCanvas.parentElement) {
      new ResizeObserver(() => this.resize()).observe(glCanvas.parentElement);
    }
  }

  _buildSkyElements() {
    this.sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false });
    this.sunHaloMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.28, fog: false });
    this.sunOrb = new THREE.Group();
    this.sunOrb.add(new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12), this.sunDiscMat));
    this.sunOrb.add(new THREE.Mesh(new THREE.SphereGeometry(8.2, 16, 12), this.sunHaloMat));
    this.skyGroup.add(this.sunOrb);

    this.clouds = [];
    this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0, fog: false });
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      const angle = (i / 10) * Math.PI * 2;
      const rad = 56 + (i % 3) * 18;
      cg.position.set(Math.cos(angle) * rad, 25 + (i % 4) * 5, Math.sin(angle) * rad);
      const puffCount = 3 + (i % 2);
      for (let p = 0; p < puffCount; p++) {
        const s = 3.2 + ((p + i) % 3) * 1.4;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), this.cloudMat);
        puff.position.set((p - 1.2) * 3.6, (p % 2) * 1.1, ((p * 7) % 3 - 1) * 1.6);
        puff.scale.set(1.3, 0.58, 0.95);
        cg.add(puff);
      }
      this.skyGroup.add(cg);
      this.clouds.push({ group: cg, angle, rad, speed: 0.007 + (i % 3) * 0.003 });
    }

    this.hillMat = new THREE.MeshStandardMaterial({ color: 0x3f6e49, roughness: 1.0, metalness: 0.0 });
    const hillsGroup = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 96;
      const h = 10 + (i % 4) * 4.5;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(28 + (i % 3) * 8, h, 7), this.hillMat);
      hill.position.set(Math.cos(a) * dist, h * 0.32 - 2, Math.sin(a) * dist);
      hillsGroup.add(hill);
    }
    this.hillsGroup = hillsGroup;
    this.skyGroup.add(hillsGroup);
  }

  resize() {
    const rect = this.glCanvas.parentElement.getBoundingClientRect();
    this.width = Math.max(280, Math.floor(rect.width));
    this.height = Math.max(280, Math.floor(rect.height));
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();

    this.hudCanvas.width = Math.floor(this.width * this.dpr);
    this.hudCanvas.height = Math.floor(this.height * this.dpr);
    this.hudCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /**
   * Properly frees GPU geometries & unshared materials on scene switches so mobile VRAM never leaks!
   */
  clearWorld() {
    this.worldGroup.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry && !obj.geometry.userData?.shared) {
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.shared) {
            m.dispose();
          }
        }
      }
    });
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.colliders = [];
    this.interactableMeshes = [];
    this.hudLabels = [];
    this.mixers = [];
  }

  addMixer(mixer) {
    if (mixer) this.mixers.push(mixer);
  }

  configureAtmosphere(hour, { isIndoor = false, isCruise = false, weather = "clear" } = {}) {
    let skyTop = "#0369a1";
    let skyHorizon = "#bae6fd";
    let fogHex = 0xb8e0f8;

    this.skyGroup.visible = !isIndoor;
    this.hillsGroup.visible = !isIndoor && !isCruise;

    if (isIndoor) {
      skyTop = "#cbd5e1"; skyHorizon = "#e2e8f0"; fogHex = 0xe2e8f0;
      this.scene.environmentIntensity = 0.28;
      this.hemiLight.color.setHex(0xfffbeb);
      this.hemiLight.groundColor.setHex(0x475569);
      this.hemiLight.intensity = 0.56;
      this.sunLight.intensity = 0.45;
      this.sunLight.castShadow = false; // Fast single-pass SpotLight casts indoor shadows!
      this.scene.fog.near = 20; this.scene.fog.far = 58;
    } else if (isCruise) {
      skyTop = "#0284c7"; skyHorizon = "#bae6fd"; fogHex = 0xbae6fd;
      this.scene.environmentIntensity = 0.28;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x0369a1);
      this.hemiLight.intensity = 0.42;
      this.sunLight.castShadow = true;
      this.sunLight.intensity = 3.2;
      this.sunLight.color.setHex(0xfffbeb);
      this.sunOffset.set(20, 17, 10);
      this.sunDiscMat.color.setHex(0xfffbeb);
      this.sunHaloMat.color.setHex(0xfde68a);
      this.cloudMat.color.setHex(0xffffff);
      this.scene.fog.near = 42; this.scene.fog.far = 135;
    } else if (hour >= 20 || hour < 6) {
      skyTop = "#040814"; skyHorizon = "#172554"; fogHex = 0x172554;
      this.scene.environmentIntensity = 0.14;
      this.hemiLight.color.setHex(0x3b82f6);
      this.hemiLight.groundColor.setHex(0x0b1220);
      this.hemiLight.intensity = 0.25;
      this.sunLight.castShadow = true;
      this.sunLight.intensity = 1.05;
      this.sunLight.color.setHex(0x93c5fd);
      this.sunOffset.set(16, 18, 12);
      this.sunDiscMat.color.setHex(0xe0f2fe);
      this.sunHaloMat.color.setHex(0x60a5fa);
      this.cloudMat.color.setHex(0x334155);
      this.hillMat.color.setHex(0x0f172a);
      this.scene.fog.near = 24; this.scene.fog.far = 92;
    } else if (hour >= 17) {
      skyTop = "#1e3a5f"; skyHorizon = "#fb923c"; fogHex = 0xef9c66;
      this.scene.environmentIntensity = 0.22;
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.groundColor.setHex(0x27272a);
      this.hemiLight.intensity = 0.30;
      this.sunLight.castShadow = true;
      this.sunLight.intensity = 2.95;
      this.sunLight.color.setHex(0xfdba74);
      this.sunOffset.set(-22, 10, 12);
      this.sunDiscMat.color.setHex(0xfef08a);
      this.sunHaloMat.color.setHex(0xfb923c);
      this.cloudMat.color.setHex(0xfed7aa);
      this.hillMat.color.setHex(0x475569);
      this.scene.fog.near = 30; this.scene.fog.far = 104;
    } else if (weather === "drizzle") {
      skyTop = "#475569"; skyHorizon = "#94a3b8"; fogHex = 0x94a3b8;
      this.scene.environmentIntensity = 0.26;
      this.hemiLight.color.setHex(0xcbd5e1);
      this.hemiLight.groundColor.setHex(0x1e293b);
      this.hemiLight.intensity = 0.45;
      this.sunLight.castShadow = true;
      this.sunLight.intensity = 1.45;
      this.sunLight.color.setHex(0xe2e8f0);
      this.sunOffset.set(14, 18, 10);
      this.sunDiscMat.color.setHex(0xe2e8f0);
      this.sunHaloMat.color.setHex(0x94a3b8);
      this.cloudMat.color.setHex(0x94a3b8);
      this.hillMat.color.setHex(0x475569);
      this.scene.fog.near = 22; this.scene.fog.far = 82;
    } else {
      skyTop = "#0369a1"; skyHorizon = "#bae6fd"; fogHex = 0xb8e0f8;
      this.scene.environmentIntensity = 0.24;
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.34;
      this.sunLight.castShadow = true;
      this.sunLight.intensity = 3.15;
      this.sunLight.color.setHex(0xfffbeb);
      this.sunOffset.set(19, 15, 13);
      this.sunDiscMat.color.setHex(0xfffbeb);
      this.sunHaloMat.color.setHex(0xfde68a);
      this.cloudMat.color.setHex(0xffffff);
      this.hillMat.color.setHex(0x3b6e47);
      this.scene.fog.near = 34; this.scene.fog.far = 114;
    }

    this.sunOrb.position.copy(this.sunOffset).normalize().multiplyScalar(86);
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

  syncCamera(dt = 0.016) {
    const c = this.camState;
    this.camera.position.set(c.x, c.y, c.z);
    this.camera.rotation.set(c.pitch, -c.yaw, c.roll || 0);

    if (this.sunLight.castShadow) {
      this.sunLight.position.set(c.x + this.sunOffset.x, this.sunOffset.y, c.z + this.sunOffset.z);
      this.sunLight.target.position.set(c.x, 0, c.z - 2);
      this.sunLight.target.updateMatrixWorld();
    }

    if (this.skyGroup.visible) {
      this.skyGroup.position.set(c.x, 0, c.z);
      for (const cl of this.clouds) {
        cl.angle += dt * cl.speed;
        cl.group.position.x = Math.cos(cl.angle) * cl.rad;
        cl.group.position.z = Math.sin(cl.angle) * cl.rad;
      }
    }

    for (const m of this.mixers) m.update(dt);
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

  render(overlayDrawFn = null, dt = 0.016) {
    this.syncCamera(dt);
    this.renderer.render(this.scene, this.camera);

    const ctx = this.hudCtx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Clean Mobile Sim Look: only render sparse landmark beacons unless user opts into All 3D Labels!
    const camPos = this.camera.position;
    const projected = [];
    for (const l of this.hudLabels) {
      if (l.visible === false) continue;
      if (!this.showAllLabels && !l.beacon) continue;
      const dist = Math.hypot(l.x - camPos.x, l.y - camPos.y, l.z - camPos.z);
      if (dist > (l.maxDist ?? 11)) continue;
      this._projVec.set(l.x, l.y, l.z).project(this.camera);
      if (this._projVec.z > 1 || this._projVec.z < -1) continue;
      if (Math.abs(this._projVec.x) > 1.12 || Math.abs(this._projVec.y) > 1.12) continue;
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
      const bw = Math.max(tw1, tw2) + 16;
      const bh = p.sub ? 29 : 20;
      const bx = p.sx - bw / 2;
      const by = p.sy - bh / 2;

      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fillStyle = p.bg || "rgba(10, 16, 30, 0.72)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = p.color || "#ffffff";
      ctx.font = "800 10.5px system-ui, sans-serif";
      ctx.fillText(p.text, p.sx, by + 13);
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
