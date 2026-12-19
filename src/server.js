"use strict";

const express = require("express");
const { generatePoster, MOOD_NAMES, LAYOUT_NAMES, FORMAT_NAMES } = require("./posterGenerator");

const app = express();
app.use(express.json({ limit: "15mb" }));

/** Daftar opsi yang tersedia - buat ditampilin di UI builder frontend kamu */
app.get("/api/poster/options", (req, res) => {
  res.json({
    formats: FORMAT_NAMES,
    moods: MOOD_NAMES,
    layouts: LAYOUT_NAMES,
  });
});

function validateCards(cards) {
  if (!Array.isArray(cards) || cards.length === 0) {
    return "cards wajib diisi (minimal 1 kartu lagu)";
  }
  for (const c of cards) {
    if (!c.title || !c.artist) return "setiap card wajib punya title dan artist";
  }
  return null;
}

/**
 * POST /api/poster
 * Body: lihat README / JSDoc generatePoster() di posterGenerator.js
 * Query: ?format=json -> balas base64, default -> langsung image/png
 */
app.post("/api/poster", async (req, res) => {
  const config = req.body || {};
  const err = validateCards(config.cards);
  if (err) return res.status(400).json({ error: err });

  try {
    const { buffer, moodUsed, width, height } = await generatePoster(config);

    if (req.query.format === "json") {
      return res.json({
        image: `data:image/png;base64,${buffer.toString("base64")}`,
        moodUsed,
        width,
        height,
      });
    }

    res.set("Content-Type", "image/png");
    res.set("X-Poster-Mood", moodUsed);
    res.send(buffer);
  } catch (err2) {
    console.error("Gagal generate poster:", err2);
    res.status(500).json({ error: "Gagal membuat poster", detail: err2.message });
  }
});

/**
 * POST /api/poster/variants
 * Sama kayak /api/poster, tapi balikin BEBERAPA variasi sekaligus
 * (beda mood/layout) buat ditampilin sebagai carousel "geser naik-turun"
 * di frontend. Request subject (foto user) cuma diproses SEKALI (auto-cut
 * background itu berat), hasil potongnya dipakai ulang di semua varian.
 *
 * Body sama seperti /api/poster, ditambah:
 *   "variantCount": 4   // opsional, default 4, max 8
 * Response selalu JSON (array base64), bukan image/png langsung.
 */
app.post("/api/poster/variants", async (req, res) => {
  const config = req.body || {};
  const err = validateCards(config.cards);
  if (err) return res.status(400).json({ error: err });

  const count = Math.min(8, Math.max(1, config.variantCount || 4));
  const moodPool = MOOD_NAMES;
  const layoutPool = LAYOUT_NAMES.filter((l) => l !== "tanggap");

  try {
    const variants = [];
    for (let i = 0; i < count; i++) {
      const mood = config.background?.mood && config.background.mood !== "random"
        ? config.background.mood
        : moodPool[i % moodPool.length];
      const layout = config.layout && config.layout !== "tanggap"
        ? config.layout
        : layoutPool[i % layoutPool.length];

      const { buffer, moodUsed } = await generatePoster({
        ...config,
        background: { ...config.background, mood },
        layout,
        seed: (config.seed || 1) + i * 17,
      });
      variants.push({
        index: i,
        mood: moodUsed,
        layout,
        image: `data:image/png;base64,${buffer.toString("base64")}`,
      });
    }
    res.json({ variants });
  } catch (err2) {
    console.error("Gagal generate variants:", err2);
    res.status(500).json({ error: "Gagal membuat variants", detail: err2.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Poster API jalan di http://localhost:${PORT}`);
});

module.exports = app;
