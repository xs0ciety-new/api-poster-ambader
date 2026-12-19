"use strict";

/**
 * Setiap fungsi layout menerima (count, w, h) dan mengembalikan array
 * transform per-kartu: { cx, cy, rotate, tiltX, tiltY, scale }
 * - cx, cy : titik tengah kartu (px)
 * - rotate : derajat rotasi 2D
 * - tiltX  : derajat "kemiringan kiri-kanan" (di-approx dengan shear)
 * - tiltY  : derajat "kemiringan atas-bawah" (di-approx dengan shear)
 * - scale  : skala ukuran relatif kartu
 */

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

const LAYOUTS = {
  // satu kartu besar di tengah
  utama(count, w, h) {
    return [{ cx: w / 2, cy: h * 0.46, rotate: 0, tiltX: 0, tiltY: 0, scale: 1 }];
  },

  // kartu berjejer seperti foto dijepit, miring selang-seling
  klip(count, w, h) {
    const n = Math.max(1, count);
    const spacing = w / (n + 1);
    return Array.from({ length: n }, (_, i) => ({
      cx: spacing * (i + 1),
      cy: h * 0.46 + (i % 2 === 0 ? -18 : 18),
      rotate: i % 2 === 0 ? -7 : 7,
      tiltX: 0,
      tiltY: 4,
      scale: n > 2 ? 0.8 : 1,
    }));
  },

  // kartu berdiri di "rak", agak condong ke belakang (perspektif)
  rak(count, w, h) {
    const n = Math.max(1, count);
    const spacing = w / (n + 1);
    return Array.from({ length: n }, (_, i) => ({
      cx: spacing * (i + 1),
      cy: h * 0.5,
      rotate: (i - (n - 1) / 2) * 3,
      tiltX: 0,
      tiltY: -10,
      scale: n > 3 ? 0.65 : 0.85,
    }));
  },

  // menumpuk vertikal menurun seperti menara
  menara(count, w, h) {
    const n = Math.max(1, count);
    const step = 110;
    const startY = h / 2 - ((n - 1) * step) / 2;
    return Array.from({ length: n }, (_, i) => ({
      cx: w / 2 + (i % 2 === 0 ? -14 : 14),
      cy: startY + i * step,
      rotate: (i % 2 === 0 ? -1 : 1) * (4 + i),
      tiltX: 0,
      tiltY: 0,
      scale: 1 - i * 0.06,
    }));
  },

  // kartu memancar melingkar dari titik tengah bawah (seperti kipas kartu)
  lingkar(count, w, h) {
    const n = Math.max(1, count);
    const centerX = w / 2;
    const centerY = h * 0.62;
    const radius = 260;
    const spread = Math.min(70, 18 * n);
    const startAngle = -spread / 2;
    return Array.from({ length: n }, (_, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const angle = startAngle + spread * t; // derajat, 0 = lurus ke atas
      const rad = ((angle - 90) * Math.PI) / 180;
      return {
        cx: centerX + Math.cos(rad) * radius,
        cy: centerY + Math.sin(rad) * radius,
        rotate: angle,
        tiltX: 0,
        tiltY: 0,
        scale: 0.78,
      };
    });
  },

  // carousel horizontal: tengah besar, samping mengecil & transparan dikit
  korsel(count, w, h) {
    const n = Math.max(1, count);
    const mid = (n - 1) / 2;
    const spacing = Math.min(240, (w * 0.7) / n);
    return Array.from({ length: n }, (_, i) => {
      const dist = i - mid;
      return {
        cx: w / 2 + dist * spacing,
        cy: h * 0.46,
        rotate: dist * 4,
        tiltX: 0,
        tiltY: 0,
        scale: 1 - Math.min(0.35, Math.abs(dist) * 0.18),
      };
    });
  },

  // tumpukan berantakan seperti foto polaroid dilempar ke meja
  tumpuk(count, w, h) {
    const n = Math.max(1, count);
    // pseudo-random tapi deterministik biar konsisten
    const seeded = (i, salt) => {
      const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    return Array.from({ length: n }, (_, i) => ({
      cx: w / 2 + (seeded(i, 1) - 0.5) * 220,
      cy: h * 0.46 + (seeded(i, 2) - 0.5) * 180,
      rotate: (seeded(i, 3) - 0.5) * 50,
      tiltX: 0,
      tiltY: 0,
      scale: 0.9,
    }));
  },

  // auto pilih layout enak sesuai jumlah kartu
  tanggap(count, w, h) {
    if (count <= 1) return LAYOUTS.utama(count, w, h);
    if (count === 2) return LAYOUTS.klip(count, w, h);
    if (count <= 4) return LAYOUTS.korsel(count, w, h);
    return LAYOUTS.lingkar(count, w, h);
  },
};

function computeLayout(name, count, w, h) {
  const fn = LAYOUTS[name] || LAYOUTS.tanggap;
  return fn(count, w, h);
}

module.exports = { computeLayout, LAYOUT_NAMES: Object.keys(LAYOUTS) };
