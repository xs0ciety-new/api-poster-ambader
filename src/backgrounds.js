"use strict";

/**
 * Semua background di sini DIGAMBAR PROSEDURAL (gradient, shape, noise)
 * dengan kode sendiri — bukan aset/ilustrasi hasil trace dari app lain.
 */

function rand(seed) {
  // simple deterministic PRNG kalau butuh hasil konsisten per request
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function fillGradient(ctx, w, h, stops, angle = 90) {
  const rad = (angle * Math.PI) / 180;
  const x1 = w / 2 - (Math.cos(rad) * w) / 2;
  const y1 = h / 2 - (Math.sin(rad) * h) / 2;
  const x2 = w / 2 + (Math.cos(rad) * w) / 2;
  const y2 = h / 2 + (Math.sin(rad) * h) / 2;
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  stops.forEach(([pos, color]) => g.addColorStop(pos, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function glow(ctx, x, y, radius, color, alpha = 0.55) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color.replace("ALPHA", alpha));
  g.addColorStop(1, color.replace("ALPHA", "0"));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

const MOODS = {
  konser(ctx, w, h, rng) {
    fillGradient(ctx, w, h, [
      [0, "#1a0a08"],
      [0.5, "#431407"],
      [1, "#0c0403"],
    ], 90);
    // beberapa lampu panggung
    const lights = [
      ["rgba(255,140,60,ALPHA)", w * 0.3, h * 0.25],
      ["rgba(255,60,120,ALPHA)", w * 0.75, h * 0.35],
      ["rgba(255,210,100,ALPHA)", w * 0.5, h * 0.15],
    ];
    for (const [color, x, y] of lights) glow(ctx, x, y, w * 0.45, color, 0.5);
    // garis sinar lampu tipis
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#ffd27a";
    for (let i = 0; i < 10; i++) {
      const x = rng() * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rng() - 0.5) * 200, h * 0.6);
      ctx.lineWidth = 2 + rng() * 3;
      ctx.stroke();
    }
    ctx.restore();
  },

  kamar(ctx, w, h, rng) {
    fillGradient(ctx, w, h, [
      [0, "#3a2b22"],
      [1, "#17110c"],
    ], 90);
    glow(ctx, w * 0.5, h * 0.3, w * 0.6, "rgba(255,200,140,ALPHA)", 0.35);
    // jendela lembut
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = "#ffe9c7";
    ctx.fillRect(w * 0.1, h * 0.08, w * 0.22, h * 0.3);
    ctx.restore();
  },

  hujan(ctx, w, h, rng) {
    fillGradient(ctx, w, h, [
      [0, "#1b2733"],
      [1, "#05080c"],
    ], 90);
    ctx.save();
    ctx.strokeStyle = "rgba(180,210,255,0.25)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const len = 30 + rng() * 50;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.25, y + len);
      ctx.stroke();
    }
    ctx.restore();
  },

  kota(ctx, w, h, rng) {
    fillGradient(ctx, w, h, [
      [0, "#120c29"],
      [1, "#2b1b4d"],
    ], 90);
    // skyline siluet
    ctx.save();
    ctx.fillStyle = "#0a0716";
    let x = 0;
    while (x < w) {
      const bw = 60 + rng() * 90;
      const bh = h * (0.18 + rng() * 0.3);
      ctx.fillRect(x, h - bh, bw, bh);
      // jendela
      ctx.fillStyle = "rgba(255,221,150,0.5)";
      for (let wy = h - bh + 20; wy < h - 20; wy += 28) {
        for (let wx = x + 10; wx < x + bw - 10; wx += 22) {
          if (rng() > 0.55) ctx.fillRect(wx, wy, 8, 12);
        }
      }
      ctx.fillStyle = "#0a0716";
      x += bw + 8;
    }
    ctx.restore();
    glow(ctx, w * 0.5, h * 0.12, w * 0.5, "rgba(170,140,255,ALPHA)", 0.3);
  },

  senja(ctx, w, h, rng) {
    fillGradient(ctx, w, h, [
      [0, "#ff9966"],
      [0.45, "#ff5e62"],
      [0.75, "#6a3093"],
      [1, "#1a1035"],
    ], 90);
    glow(ctx, w * 0.5, h * 0.42, w * 0.35, "rgba(255,255,220,ALPHA)", 0.6);
    // horizon siluet
    ctx.save();
    ctx.fillStyle = "rgba(10,6,20,0.85)";
    ctx.fillRect(0, h * 0.62, w, h * 0.4);
    ctx.restore();
  },

  galeri(ctx, w, h, rng) {
    fillGradient(ctx, w, h, [
      [0, "#e9e2d5"],
      [1, "#bfb6a6"],
    ], 90);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.strokeRect(50, 90, w - 100, h - 260);
    ctx.restore();
  },
};

const MOOD_NAMES = Object.keys(MOODS);

function drawBackground(ctx, w, h, moodName, seed = 42) {
  const rng = rand(seed);
  const mood = moodName === "random"
    ? MOOD_NAMES[Math.floor(rng() * MOOD_NAMES.length)]
    : moodName;

  const fn = MOODS[mood] || MOODS.konser;
  fn(ctx, w, h, rng);
  return mood;
}

module.exports = { drawBackground, MOOD_NAMES };
