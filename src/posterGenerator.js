"use strict";

const { createCanvas, loadImage } = require("canvas");
const sharp = require("sharp");
const { drawBackground, MOOD_NAMES } = require("./backgrounds");
const { computeLayout, LAYOUT_NAMES } = require("./layouts");
const { applyLight, applyGrain, applyVignette, applyGrade } = require("./effects");
const { cutoutSubject, sharpenKernel } = require("./subject");

const FORMATS = {
  story: [1080, 1920], // 9:16
  square: [1080, 1080], // 1:1
  post: [1080, 1350], // 4:5
};

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function safeLoadImage(src) {
  if (!src) return null;
  try {
    return await loadImage(src);
  } catch {
    return null;
  }
}

function drawCoverFit(ctx, image, x, y, w, h) {
  const imgRatio = image.width / image.height;
  const boxRatio = w / h;
  let sx, sy, sw, sh;
  if (imgRatio > boxRatio) {
    sh = image.height;
    sw = sh * boxRatio;
    sx = (image.width - sw) / 2;
    sy = 0;
  } else {
    sw = image.width;
    sh = sw / boxRatio;
    sx = 0;
    sy = (image.height - sh) / 2;
  }
  ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
}

/** Satu kartu lagu: cover + judul + artis + label + mini player bar. */
async function drawCard(ctx, transform, data, opts) {
  const { cx, cy, rotate, tiltX, tiltY, cardW, cardH } = transform;
  const { physics = false, depth = 0 } = opts;

  const shearX = Math.tan((tiltY * Math.PI) / 180) * 0.6;
  const shearY = Math.tan((tiltX * Math.PI) / 180) * 0.6;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.transform(1, shearY, shearX, 1, 0, 0);

  // --- bayangan kontak ---
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = physics ? 34 + depth * 8 : 20;
  ctx.shadowOffsetY = physics ? 20 + depth * 5 : 14;
  roundRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, cardW * 0.06);
  ctx.fillStyle = "rgba(18,16,22,0.001)";
  ctx.fill();
  ctx.restore();

  // --- panel kartu ---
  roundRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, cardW * 0.06);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#15131a";
  ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);

  const coverH = cardH * 0.68;
  const image = await safeLoadImage(data.coverUrl || null);
  if (image) {
    drawCoverFit(ctx, image, -cardW / 2, -cardH / 2, cardW, coverH);
  } else {
    const g = ctx.createLinearGradient(-cardW / 2, -cardH / 2, cardW / 2, -cardH / 2 + coverH);
    g.addColorStop(0, "#4b4166");
    g.addColorStop(1, "#1f1b2e");
    ctx.fillStyle = g;
    ctx.fillRect(-cardW / 2, -cardH / 2, cardW, coverH);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = `${Math.round(cardW * 0.12)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("\u266A", 0, -cardH / 2 + coverH / 2 + cardW * 0.04);
  }

  const fade = ctx.createLinearGradient(0, -cardH / 2 + coverH * 0.55, 0, -cardH / 2 + coverH);
  fade.addColorStop(0, "rgba(21,19,26,0)");
  fade.addColorStop(1, "rgba(21,19,26,1)");
  ctx.fillStyle = fade;
  ctx.fillRect(-cardW / 2, -cardH / 2 + coverH * 0.55, cardW, coverH * 0.45);

  if (data.label) {
    const padX = cardW * 0.045;
    ctx.font = `bold ${Math.round(cardW * 0.055)}px sans-serif`;
    const textW = ctx.measureText(data.label).width;
    const badgeW = textW + padX * 2;
    const badgeH = cardW * 0.11;
    const bx = -cardW / 2 + cardW * 0.05;
    const by = -cardH / 2 + cardW * 0.05;
    roundRectPath(ctx, bx, by, badgeW, badgeH, badgeH / 2);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(data.label, bx + padX, by + badgeH / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  const textX = -cardW / 2 + cardW * 0.06;
  let textY = -cardH / 2 + coverH + cardH * 0.1;
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${Math.round(cardW * 0.075)}px sans-serif`;
  const titleLines = wrapText(ctx, data.title || "Untitled", cardW * 0.88);
  titleLines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, textX, textY + i * cardW * 0.085);
  });
  textY += titleLines.slice(0, 2).length * cardW * 0.085 + cardW * 0.02;

  ctx.font = `${Math.round(cardW * 0.055)}px sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText(data.artist || "Unknown Artist", textX, textY);

  const barY = cardH / 2 - cardH * 0.1;
  const barX = -cardW / 2 + cardW * 0.06;
  const barW = cardW * 0.88;
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(barX, barY);
  ctx.lineTo(barX + barW * 0.4, barY);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.moveTo(barX + barW * 0.4, barY);
  ctx.lineTo(barX + barW, barY);
  ctx.stroke();
  const btnCx = barX + cardW * 0.03;
  const btnCy = barY + cardH * 0.06;
  const triSize = cardW * 0.05;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(btnCx, btnCy - triSize / 2);
  ctx.lineTo(btnCx, btnCy + triSize / 2);
  ctx.lineTo(btnCx + triSize * 0.9, btnCy);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  roundRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, cardW * 0.06);
  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

/**
 * Gambar "subjek" (foto user, opsional sudah di-cutout) di tengah poster,
 * dengan anchor bawah seperti orang berdiri, plus zoom & geser.
 */
function drawSubjectImage(ctx, W, H, image, { zoom = 1, panX = 0, panY = 0 } = {}) {
  const targetH = H * 0.95 * zoom;
  const ratio = image.width / image.height;
  const targetW = targetH * ratio;

  const x = W / 2 - targetW / 2 + panX;
  const y = H * 0.92 - targetH + panY;

  ctx.save();
  ctx.drawImage(image, x, y, targetW, targetH);
  ctx.restore();
}

/**
 * Siapkan gambar subjek: load dari url/buffer, opsional cutout background
 * (model ONNX open-source, lihat src/subject.js), opsional sharpen dasar.
 * Mengembalikan canvas Image siap gambar, atau null kalau gagal.
 */
async function prepareSubjectImage(subject) {
  if (!subject || !subject.url) return null;
  const { url, autoCut = true, sharpen = 0 } = subject;

  let buffer;
  try {
    if (autoCut) {
      buffer = await cutoutSubject(url); // -> PNG transparan
    } else {
      const res = await fetch(url).catch(() => null);
      if (res && res.ok) {
        buffer = Buffer.from(await res.arrayBuffer());
      } else {
        buffer = url; // biar loadImage yang coba (file lokal/base64/dll)
      }
    }
  } catch {
    return null;
  }

  if (sharpen > 0 && Buffer.isBuffer(buffer)) {
    try {
      const { width, height, kernel } = sharpenKernel(sharpen);
      buffer = await sharp(buffer).convolve({ width, height, kernel }).png().toBuffer();
    } catch {
      // kalau sharpen gagal, tetap pakai buffer sebelum sharpen
    }
  }

  return safeLoadImage(buffer);
}

function drawText(ctx, W, H, t) {
  const {
    content = "",
    x = 0.5,
    y = 0.5,
    size = 42,
    color = "#ffffff",
    align = "center",
    weight = "normal",
    rotate = 0,
    font = "sans-serif",
  } = t;
  ctx.save();
  ctx.translate(W * x, H * y);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  const lines = wrapText(ctx, content, W * 0.85);
  lines.forEach((line, i) => ctx.fillText(line, 0, i * size * 1.2));
  ctx.restore();
}

function drawSticker(ctx, W, H, s) {
  const { emoji = "\u2728", x = 0.5, y = 0.5, size = 80, rotate = 0, color = "#ffffff" } = s;
  ctx.save();
  ctx.translate(W * x, H * y);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.font = `${size}px sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, 0, 0);
  ctx.restore();
}

async function drawLogo(ctx, W, H, logo) {
  const { url, x = 0.5, y = 0.95, width = 160, opacity = 0.9 } = logo;
  const img = await safeLoadImage(url);
  if (!img) return;
  const w = width;
  const h = (img.height / img.width) * w;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.drawImage(img, W * x - w / 2, H * y - h / 2, w, h);
  ctx.restore();
}

async function generatePoster(config = {}) {
  const {
    format = "story",
    background = { mood: "konser" },
    subject = null,
    layout = "tanggap",
    cards = [],
    effects = {},
    texts = [],
    stickers = [],
    logo = null,
    seed = Math.floor(Math.random() * 100000),
  } = config;

  const [W, H] = FORMATS[format] || FORMATS.story;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  const moodUsed = drawBackground(ctx, W, H, background.mood || "konser", seed);

  if (background.customUrl) {
    const bgImg = await safeLoadImage(background.customUrl);
    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = background.customOpacity ?? 0.85;
      drawCoverFit(ctx, bgImg, 0, 0, W, H);
      ctx.restore();
    }
  }

  if (effects.light && effects.light.enabled !== false) {
    applyLight(ctx, W, H, effects.light);
  }

  if (subject && subject.url) {
    const subjectImg = await prepareSubjectImage(subject);
    if (subjectImg) {
      drawSubjectImage(ctx, W, H, subjectImg, {
        zoom: subject.zoom ?? 1,
        panX: subject.panX ?? 0,
        panY: subject.panY ?? 0,
      });
    }
  }

  const cardList = cards.length ? cards : [{}];
  const transforms = computeLayout(layout, cardList.length, W, H);
  const baseCardW = Math.min(W, H) * 0.62;
  const baseCardH = baseCardW * 1.15;

  for (let i = 0; i < cardList.length; i++) {
    const data = cardList[i];
    const t = transforms[i] || transforms[transforms.length - 1];
    const scale = (t.scale ?? 1) * (data.scale ?? 1);
    await drawCard(
      ctx,
      {
        cx: data.x !== undefined ? W * data.x : t.cx,
        cy: data.y !== undefined ? H * data.y : t.cy,
        rotate: data.rotate ?? t.rotate,
        tiltX: data.tiltX ?? t.tiltX,
        tiltY: data.tiltY ?? t.tiltY,
        cardW: baseCardW * scale,
        cardH: baseCardH * scale,
      },
      data,
      { physics: !!effects.physics, depth: i }
    );
  }

  for (const t of texts) drawText(ctx, W, H, t);
  for (const s of stickers) drawSticker(ctx, W, H, s);
  if (logo && logo.url) await drawLogo(ctx, W, H, logo);

  if (effects.film) {
    if (effects.film.grade && effects.film.grade !== "none") applyGrade(ctx, W, H, effects.film.grade);
    if (effects.film.vignette !== false) applyVignette(ctx, W, H, effects.film.vignetteStrength ?? 0.45);
    if (effects.film.grain) applyGrain(ctx, W, H, effects.film.grainAmount ?? 0.08);
  }

  return { buffer: canvas.toBuffer("image/png"), moodUsed, width: W, height: H };
}

module.exports = {
  generatePoster,
  MOOD_NAMES,
  LAYOUT_NAMES,
  FORMAT_NAMES: Object.keys(FORMATS),
};
