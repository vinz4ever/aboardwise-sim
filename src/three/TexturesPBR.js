import * as THREE from "three";

function makeCanvasTex(size, drawFn, { repeat = true, isSRGB = true, repX = 1, repY = 1 } = {}) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  drawFn(c.getContext("2d"), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeat) tex.repeat.set(repX, repY);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function drawProductPackagingCanvas(ctx, sku, isYellow = false) {
  const S = 128;
  const col = sku.colour || "#f8fafc";
  const acc = sku.accent || "#0284c7";
  const isFinest = sku.tier === "premium";
  const isValue = sku.tier === "value";

  ctx.fillStyle = col;
  ctx.fillRect(0, 0, S, S);

  const sheen = ctx.createLinearGradient(0, 0, S, 0);
  sheen.addColorStop(0, "rgba(0,0,0,0.12)");
  sheen.addColorStop(0.25, "rgba(255,255,255,0.16)");
  sheen.addColorStop(0.85, "rgba(0,0,0,0.02)");
  sheen.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, S, S);

  ctx.fillStyle = isFinest ? "#0f172a" : acc;
  ctx.fillRect(0, 0, S, 26);
  if (isFinest) {
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(0, 24, S, 3);
  }
  ctx.fillStyle = isFinest ? "#fbbf24" : "#ffffff";
  ctx.font = "900 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(sku.brandTag || "UK FRESH", S / 2, 18);

  const shape = sku.shape || "box";
  ctx.save();
  if (shape === "milk") {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(10, 34, S - 20, 52);
    ctx.fillStyle = acc; ctx.fillRect(10, 34, S - 20, 14);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 11px sans-serif";
    ctx.fillText(isValue ? "2 PINTS" : isFinest ? "ORGANIC 2PT" : "FRESH 2PT", S / 2, 45);
    ctx.fillStyle = "#22c55e";
    ctx.beginPath(); ctx.ellipse(S / 2, 86, 52, 18, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#0f172a"; ctx.font = "800 11px sans-serif";
    ctx.fillText("BRITISH MILK", S / 2, 69);
  } else if (shape === "bread") {
    ctx.fillStyle = "#d97706"; ctx.fillRect(14, 34, S - 28, 52);
    ctx.fillStyle = isValue ? "#fef3c7" : isFinest ? "#92400e" : "#f59e0b";
    for (let x = 20; x < S - 24; x += 14) ctx.fillRect(x, 38, 10, 44);
    ctx.fillStyle = isFinest ? "#0f172a" : "#ffffff"; ctx.fillRect(18, 50, S - 36, 20);
    ctx.fillStyle = isFinest ? "#f59e0b" : "#78350f"; ctx.font = "900 12px sans-serif";
    ctx.fillText("800g SLICED", S / 2, 64);
  } else if (shape === "wraps") {
    ctx.beginPath(); ctx.arc(S / 2, 60, 28, 0, Math.PI * 2);
    ctx.fillStyle = "#fde68a"; ctx.fill(); ctx.strokeStyle = "#d97706"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#9a3412"; ctx.font = "900 12px sans-serif";
    ctx.fillText("6 SOFT", S / 2, 58); ctx.fillText("WRAPS", S / 2, 72);
  } else if (shape === "pasta") {
    ctx.fillStyle = "#fef08a"; ctx.fillRect(16, 34, S - 32, 50);
    ctx.strokeStyle = "#ca8a04"; ctx.lineWidth = 2; ctx.strokeRect(16, 34, S - 32, 50);
    ctx.fillStyle = "#f59e0b";
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      ctx.save(); ctx.translate(28 + c * 22, 42 + r * 11); ctx.rotate(((r + c) % 3 - 1) * 0.35);
      ctx.fillRect(-7, -3, 14, 6); ctx.restore();
    }
  } else if (shape === "jar") {
    ctx.fillStyle = "#b91c1c"; ctx.fillRect(0, 26, S, S - 26);
    ctx.fillStyle = isFinest ? "#0f172a" : "#fefce8"; ctx.fillRect(8, 36, S - 16, 56);
    ctx.strokeStyle = isFinest ? "#f59e0b" : "#dc2626"; ctx.lineWidth = 3; ctx.strokeRect(8, 36, S - 16, 56);
    ctx.beginPath(); ctx.arc(46, 62, 13, 0, Math.PI * 2); ctx.fillStyle = "#dc2626"; ctx.fill();
    ctx.beginPath(); ctx.arc(64, 66, 11, 0, Math.PI * 2); ctx.fillStyle = "#ef4444"; ctx.fill();
    ctx.beginPath(); ctx.ellipse(82, 58, 12, 6, -0.4, 0, Math.PI * 2); ctx.fillStyle = "#16a34a"; ctx.fill();
  } else if (shape === "veg") {
    ctx.fillStyle = "#dcfce7"; ctx.fillRect(12, 32, S - 24, 56);
    ctx.fillStyle = "#15803d";
    ctx.beginPath(); ctx.arc(42, 54, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(54, 60, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f97316";
    ctx.beginPath(); ctx.moveTo(74, 42); ctx.lineTo(100, 48); ctx.lineTo(78, 80); ctx.closePath(); ctx.fill();
  } else if (shape === "mushrooms") {
    ctx.fillStyle = "#1e3a8a"; ctx.fillRect(10, 34, S - 20, 52);
    for (const [mx, my] of [[38, 60], [64, 54], [90, 62]]) {
      ctx.fillStyle = "#d6d3d1"; ctx.fillRect(mx - 5, my, 10, 16);
      ctx.beginPath(); ctx.arc(mx, my, 14, Math.PI, 0); ctx.fillStyle = "#a8a29e"; ctx.fill();
    }
  } else if (shape === "tin") {
    ctx.fillStyle = "#059669"; ctx.fillRect(0, 26, S, 64);
    ctx.fillStyle = "#fef3c7";
    for (let i = 0; i < 12; i++) {
      ctx.beginPath(); ctx.arc(24 + (i % 4) * 26, 42 + Math.floor(i / 4) * 16, 7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (shape === "eggs") {
    ctx.fillStyle = "#d6d3d1"; ctx.fillRect(8, 32, S - 16, 56);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      ctx.beginPath(); ctx.ellipse(32 + c * 32, 48 + r * 24, 11, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#fed7aa"; ctx.fill(); ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1.5; ctx.stroke();
    }
  } else if (shape === "tray") {
    ctx.fillStyle = "#0f172a"; ctx.fillRect(8, 30, S - 16, 60);
    ctx.fillStyle = "#fda4af";
    ctx.beginPath(); ctx.ellipse(44, 60, 22, 13, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(82, 60, 22, 13, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, 38); ctx.lineTo(112, 82); ctx.stroke();
  } else if (shape === "cheese" || shape === "cheese_block") {
    ctx.fillStyle = "#f59e0b"; ctx.fillRect(14, 34, S - 28, 52);
    ctx.fillStyle = "#fef08a";
    ctx.beginPath(); ctx.moveTo(28, 78); ctx.lineTo(100, 78); ctx.lineTo(84, 42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#92400e"; ctx.lineWidth = 2; ctx.stroke();
  } else if (shape === "tub") {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(10, 32, S - 20, 56);
    ctx.fillStyle = "#0284c7"; ctx.beginPath(); ctx.arc(S / 2, 60, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "900 12px sans-serif";
    ctx.fillText("GREEK", S / 2, 58); ctx.fillText("500g", S / 2, 72);
  } else if (shape === "meal") {
    ctx.fillStyle = isFinest ? "#1e293b" : acc; ctx.fillRect(10, 32, S - 20, 56);
    ctx.beginPath(); ctx.arc(S / 2 + 12, 60, 22, 0, Math.PI * 2); ctx.fillStyle = "#f8fafc"; ctx.fill();
    ctx.beginPath(); ctx.arc(S / 2 + 12, 60, 17, 0, Math.PI * 2);
    ctx.fillStyle = isValue ? "#ea580c" : isFinest ? "#78350f" : "#eab308"; ctx.fill();
  } else {
    ctx.fillStyle = "#fdf2f8"; ctx.fillRect(10, 32, S - 20, 56);
    ctx.fillStyle = "#fde68a";
    ctx.beginPath(); ctx.moveTo(20, 80); ctx.lineTo(74, 80); ctx.lineTo(44, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#16a34a"; ctx.fillRect(28, 66, 36, 5);
    ctx.fillStyle = "#ec4899"; ctx.fillRect(84, 42, 22, 40);
  }
  ctx.restore();

  ctx.fillStyle = isFinest ? "#0f172a" : "#ffffff";
  ctx.fillRect(0, 92, S, 36);
  ctx.fillStyle = isFinest ? "#f8fafc" : "#0f172a";
  ctx.font = "900 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(sku.short.toUpperCase(), S / 2, 110);
  ctx.fillStyle = isFinest ? "#f59e0b" : "#475569";
  ctx.font = "700 10px system-ui, sans-serif";
  ctx.fillText(`${sku.servings} SERVINGS • ${sku.storage.toUpperCase()}`, S / 2, 123);

  if (isYellow) {
    ctx.save();
    ctx.translate(S * 0.62, S * 0.42);
    ctx.rotate(-0.26);
    ctx.fillStyle = "#facc15"; ctx.fillRect(-44, -15, 88, 30);
    ctx.strokeStyle = "#854d0e"; ctx.lineWidth = 3; ctx.strokeRect(-44, -15, 88, 30);
    ctx.fillStyle = "#0f172a"; ctx.font = "900 13px system-ui, sans-serif";
    ctx.fillText("REDUCED!", 0, 5);
    ctx.restore();
  }
  ctx.textAlign = "left";
}

const previewUrlCache = new Map();
export function getProductPreviewDataUrl(sku, isYellow = false) {
  const key = `${sku.id}_${isYellow ? "y" : "n"}`;
  if (previewUrlCache.has(key)) return previewUrlCache.get(key);
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  drawProductPackagingCanvas(c.getContext("2d"), sku, isYellow);
  const url = c.toDataURL("image/png");
  previewUrlCache.set(key, url);
  return url;
}

export class PBRTextureLibrary {
  constructor() {
    this.maps = {};
    this.bumps = {};
    this.productMats = new Map();
    this._buildCore();
  }

  _buildCore() {
    // 1. UK Red Brick + Mortar Bump Map
    this.maps.brick = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#cbd5e1"; ctx.fillRect(0, 0, s, s);
      const rows = 10, cols = 5, rh = s / rows, cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw / 2);
        for (let c = -1; c <= cols; c++) {
          const sh = ((r * 7 + c * 13) & 3) * 9;
          ctx.fillStyle = `rgb(${164 + sh}, ${74 + Math.floor(sh / 2)}, ${52 + Math.floor(sh / 3)})`;
          ctx.fillRect(c * cw + off + 2.5, r * rh + 2.5, cw - 5, rh - 4);
        }
      }
    });
    this.bumps.brick = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#404040"; ctx.fillRect(0, 0, s, s);
      const rows = 10, cols = 5, rh = s / rows, cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw / 2);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = "#dcdcdc";
          ctx.fillRect(c * cw + off + 2.5, r * rh + 2.5, cw - 5, rh - 4);
        }
      }
    }, { isSRGB: false });

    // 2. Paved UK Block Driveway + Bump
    this.maps.paving = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#525c6b"; ctx.fillRect(0, 0, s, s);
      const rows = 10, cols = 5, rh = s / rows, cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw / 2);
        for (let c = -1; c <= cols; c++) {
          const v = 132 + (((r * 11 + c * 5) & 3) * 11);
          ctx.fillStyle = `rgb(${v},${v - 5},${v - 11})`;
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    });
    this.bumps.paving = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#303030"; ctx.fillRect(0, 0, s, s);
      const rows = 10, cols = 5, rh = s / rows, cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw / 2);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = "#d0d0d0";
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    }, { isSRGB: false });

    // 3. UK Tarmac Road + Aggregate Grain Bump
    this.maps.road = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#262e3a"; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 650; i++) {
        const x = (i * 53) % s, y = (i * 97) % s;
        ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.12)";
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(9, 0, 7, s); ctx.fillRect(s - 16, 0, 7, s);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(s / 2 - 4, 24, 8, 122);
    });
    this.bumps.road = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const x = (i * 41) % s, y = (i * 83) % s;
        ctx.fillStyle = i % 2 ? "#a8a8a8" : "#585858";
        ctx.fillRect(x, y, 2, 2);
      }
    }, { isSRGB: false });

    // 4. Grass Lawn
    this.maps.grass = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#2d7a36"; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const x = (i * 37) % s, y = (i * 71) % s;
        ctx.fillStyle = i % 3 === 0 ? "#43a04c" : "#1f5f27";
        ctx.fillRect(x, y, 3, 7);
      }
    });

    // 5. Warm Oak Wood Planks + Grain Bump
    this.maps.wood = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#9c6637"; ctx.fillRect(0, 0, s, s);
      const planks = 8, ph = s / planks;
      for (let i = 0; i < planks; i++) {
        const sh = (i % 3) * 10;
        ctx.fillStyle = `rgb(${154 + sh}, ${104 + Math.floor(sh * 0.7)}, ${60 + Math.floor(sh * 0.4)})`;
        ctx.fillRect(0, i * ph + 1.5, s, ph - 3);
        ctx.fillStyle = "rgba(55,25,8,0.32)";
        ctx.fillRect(0, i * ph, s, 2);
        ctx.fillRect(((i * 83) % 190) + 30, i * ph, 2, ph);
      }
    });

    // 6. Glossy Supermarket Floor Tiles
    this.maps.tile = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#cbd5e1"; ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#f8fafc" : "#e2e8f0";
        ctx.fillRect(x * 128 + 2, y * 128 + 2, 124, 124);
      }
    });

    // 7. Cream Living Room Wallpaper
    this.maps.wallpaper = makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = "#f2ede2"; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "rgba(175, 160, 135, 0.16)";
      for (let x = 0; x < s; x += 16) ctx.fillRect(x, 0, 2, s);
    });

    // 8. Living Room Rug
    this.maps.rug = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#1e3a5f"; ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 10; ctx.strokeRect(18, 18, s - 36, s - 36);
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 5; ctx.strokeRect(42, 42, s - 84, s - 84);
    }, { repeat: false });

    // 9. Ocean Ripples
    this.maps.water = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#0369a1"; ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 16) {
        ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
        ctx.fillRect((y * 5) % s, y, 64, 5);
      }
    });

    // 10. Slate Roof Tiles
    this.maps.roof = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#2b3544"; ctx.fillRect(0, 0, s, s);
      for (let r = 0; r < 10; r++) {
        ctx.fillStyle = r % 2 ? "#475569" : "#3b4758";
        ctx.fillRect(0, r * 25.6, s, 23);
      }
    });

    // 11. Window Glass
    this.maps.window = makeCanvasTex(128, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, "#7dd3fc"); g.addColorStop(0.5, "#e0f2fe"); g.addColorStop(1, "#38bdf8");
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 8; ctx.strokeRect(4, 4, s - 8, s - 8);
      ctx.beginPath(); ctx.moveTo(s / 2, 0); ctx.lineTo(s / 2, s);
      ctx.moveTo(0, s * 0.55); ctx.lineTo(s, s * 0.55); ctx.stroke();
    }, { repeat: false });

    // 12. UK Composite Navy Front Door
    this.maps.door = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = "#1e3a8a"; ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 10; ctx.strokeRect(5, 5, s - 10, s - 10);
      ctx.fillStyle = "#bae6fd"; ctx.fillRect(72, 32, 112, 72);
      ctx.strokeStyle = "#172554"; ctx.lineWidth = 6; ctx.strokeRect(48, 132, 160, 92);
      ctx.fillStyle = "#fbbf24"; ctx.fillRect(192, 116, 24, 12);
    }, { repeat: false });

    // 13. UK 30 MPH Speed Sign
    this.maps.speed30 = makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, s, s);
      ctx.beginPath(); ctx.arc(s / 2, s / 2, 54, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff"; ctx.fill();
      ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 14; ctx.stroke();
      ctx.fillStyle = "#0f172a"; ctx.font = "900 50px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("30", s / 2, s / 2 + 17);
    }, { repeat: false });
  }

  getTiledMaterial(name, repX = 1, repY = 1, { roughness = 0.85, metalness = 0.05, bumpScale = 0.04, color = 0xffffff } = {}) {
    const base = this.maps[name];
    const map = base ? base.clone() : null;
    if (map) {
      map.repeat.set(repX, repY);
      map.needsUpdate = true;
    }
    const baseBump = this.bumps[name];
    const bumpMap = baseBump ? baseBump.clone() : null;
    if (bumpMap) {
      bumpMap.repeat.set(repX, repY);
      bumpMap.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({
      color,
      map,
      bumpMap,
      bumpScale: bumpMap ? bumpScale : 0,
      roughness,
      metalness,
    });
  }

  getProductMaterial(sku, isYellow = false) {
    const key = `${sku.id}_${isYellow ? "y" : "n"}`;
    if (this.productMats.has(key)) return this.productMats.get(key);
    const tex = makeCanvasTex(128, (ctx) => drawProductPackagingCanvas(ctx, sku, isYellow), { repeat: false });
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: sku.shape === "jar" || sku.shape === "tin" ? 0.25 : 0.48,
      metalness: sku.shape === "tin" ? 0.55 : 0.08,
    });
    this.productMats.set(key, mat);
    return mat;
  }

  makeSignMaterial(drawFn, width = 256, height = 128, emissiveIntensity = 0.35) {
    const c = document.createElement("canvas");
    c.width = width; c.height = height;
    drawFn(c.getContext("2d"), width, height);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return {
      canvas: c,
      texture: tex,
      material: new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: tex,
        emissiveIntensity,
        roughness: 0.35,
      }),
    };
  }
}
