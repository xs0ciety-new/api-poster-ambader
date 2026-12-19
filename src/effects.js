"use strict";

const { createCanvas } = require("canvas");

let _noiseTile = null;
/** Noise tile kecil (di-cache) supaya grain murah dihitung di canvas besar. */
function getNoiseTile() {
  if (_noiseTile) return _noiseTile;
  const size = 160;
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");
  const imgData = ctx.createImageData(size, size);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  _noiseTile = c;
  return c;
}

/** Cahaya spotlight lembut, diblend "lighter" biar nyatu kayak cahaya asli. */
function applyLight(ctx, w, h, { x = 0.5, y = 0.3, intensity = 0.5, color = "#ffd27a" } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const cx = w * x;
  const cy = h * y;
  const r = Math.max(w, h) * 0.6;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  const rgb = hexToRgb(color);
  g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${0.55 * intensity})`);
  g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Film grain (noise halus) di-tile ke seluruh kanvas. */
function applyGrain(ctx, w, h, amount = 0.08) {
  const tile = getNoiseTile();
  ctx.save();
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = "overlay";
  const pattern = ctx.createPattern(tile, "repeat");
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Vignette gelap di tepi. */
function applyVignette(ctx, w, h, strength = 0.45) {
  ctx.save();
  const g = ctx.createRadialGradient(
    w / 2, h / 2, Math.min(w, h) * 0.35,
    w / 2, h / 2, Math.max(w, h) * 0.72
  );
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Color grade sederhana: overlay tint warna translucent. */
function applyGrade(ctx, w, h, grade = "none") {
  const tints = {
    warm: "rgba(255,150,60,0.08)",
    cool: "rgba(60,140,255,0.08)",
    mono: "rgba(120,120,120,0.18)",
    none: null,
  };
  const tint = tints[grade];
  if (!tint) return;
  ctx.save();
  ctx.fillStyle = tint;
  ctx.globalCompositeOperation = grade === "mono" ? "saturation" : "soft-light";
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Bayangan kontak di bawah kartu, intensitasnya naik kalau physics aktif. */
function applyCardShadow(ctx, cardW, cardH, { physics = false, depth = 1 } = {}) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = physics ? 35 + depth * 10 : 20;
  ctx.shadowOffsetY = physics ? 18 + depth * 6 : 12;
  ctx.shadowOffsetX = physics ? depth * 2 : 0;
}

function hexToRgb(hex) {
  const m = hex.replace("#", "");
  const bigint = parseInt(m.length === 3 ? m.split("").map((c) => c + c).join("") : m, 16);
  return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
}

module.exports = { applyLight, applyGrain, applyVignette, applyGrade, applyCardShadow };
