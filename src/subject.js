"use strict";

const { removeBackground } = require("@imgly/background-removal-node");

/**
 * Potong background dari foto (orang/objek) jadi PNG transparan.
 * Model ONNX open-source (bukan model Auvalys) — berjalan on-device/on-server,
 * bukan API eksternal berbayar.
 *
 * @param {string|Buffer} input - path/URL/Buffer gambar sumber
 * @returns {Promise<Buffer>} PNG dengan alpha channel (background transparan)
 */
async function cutoutSubject(input) {
  const blob = await removeBackground(input);
  const arrBuf = await blob.arrayBuffer();
  return Buffer.from(arrBuf);
}

/**
 * Sharpen dasar (unsharp mask sederhana) - BUKAN AI super-resolution.
 * Dipakai buat tombol "Perjelas foto" versi non-ML: menajamkan tepi
 * dengan convolution kernel umum. Kalau butuh kualitas setara AI upscaler,
 * itu perlu model terpisah (mis. Real-ESRGAN) yang tidak disertakan di sini.
 */
function sharpenKernel(level = 1) {
  // level 0..2, dipetakan ke kekuatan kernel
  const amount = 0.15 + level * 0.25;
  return {
    width: 3,
    height: 3,
    kernel: [
      0, -amount, 0,
      -amount, 1 + 4 * amount, -amount,
      0, -amount, 0,
    ],
  };
}

module.exports = { cutoutSubject, sharpenKernel };
