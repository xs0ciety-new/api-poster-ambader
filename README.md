# Poster API (Studio Poster Lagu)

Backend generate **poster lagu lengkap**: background bertema, banyak model susunan kartu, tilt 3D-ish, efek cahaya/film/physics, teks & stiker bebas, **upload foto sendiri dengan auto-cutout background (AI)**, zoom/geser foto, logo opsional (TANPA watermark bawaan), dan endpoint varian buat carousel "geser ganti gaya". Semua digambar/diproses di server sendiri — tidak ada ketergantungan ke app atau API pihak lain.

## Install & Jalankan

```bash
npm install
npm start
# server jalan di http://localhost:3000
```

> **Linux build note**: `canvas` butuh library native. Kalau `npm install` gagal:
> ```bash
> apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
> ```
> Kalau node-gyp gak nemu Node headers (error `node_version.h` dsb) dan instalasi offline/sandbox, arahkan manual ke headers lokal:
> ```bash
> mkdir -p /tmp/nodehdrs/include
> ln -sfn /usr/include/node /tmp/nodehdrs/include/node   # sesuaikan path node kamu
> cp /usr/include/node/common.gypi /tmp/nodehdrs/common.gypi
> npm install --nodedir=/tmp/nodehdrs
> ```
> `@imgly/background-removal-node` (buat fitur cutout foto) sudah membawa model ONNX-nya sendiri di dalam paket npm (~130MB) — tidak perlu download model terpisah saat runtime.

## Endpoint

### `GET /api/poster/options`
```json
{ "formats": [...], "moods": [...], "layouts": [...] }
```

### `POST /api/poster`
Generate satu poster. Response default `image/png`. Tambah `?format=json` buat base64.

**Body (JSON) lengkap:**

```jsonc
{
  "format": "story",                 // "story"(9:16) | "square"(1:1) | "post"(4:5)
  "background": { "mood": "senja", "customUrl": null, "customOpacity": 0.85 },

  // ---- FOTO SENDIRI (baru) ----
  "subject": {
    "url": "https://.../foto-user.jpg",  // atau path lokal/Buffer
    "autoCut": true,     // true = potong background otomatis (AI, open-source ONNX)
    "zoom": 1.1,         // perbesar (>1 = lebih besar/dekat)
    "panX": 0,           // geser kiri(-)/kanan(+) dalam px
    "panY": 0,           // geser atas(-)/bawah(+) dalam px
    "sharpen": 1         // 0 (off) .. 2 — unsharp mask dasar, BUKAN AI upscaler
  },

  "layout": "utama",                 // utama|klip|rak|menara|lingkar|korsel|tumpuk|tanggap
  "cards": [
    {
      "title": "Judul Lagu", "artist": "Nama Artis",
      "coverUrl": "https://.../cover.jpg", "label": "Lagi diputar",
      "rotate": 0, "tiltX": 0, "tiltY": 0, "scale": 1, "x": 0.5, "y": 0.5
    }
  ],
  "effects": {
    "physics": true,
    "light": { "enabled": true, "x": 0.5, "y": 0.25, "intensity": 0.6, "color": "#ffd27a" },
    "film": { "grain": true, "grainAmount": 0.08, "vignette": true, "vignetteStrength": 0.45, "grade": "warm" }
  },
  "texts": [{ "content": "Favorit kamu", "x": 0.5, "y": 0.08, "size": 34, "weight": "bold" }],
  "stickers": [{ "emoji": "🔥", "x": 0.85, "y": 0.12, "size": 70, "rotate": 15, "color": "#fff" }],
  "logo": null  // { "url","x","y","width","opacity" } -- OPSIONAL, bawa brand sendiri
}
```

Hanya `cards` (minimal 1, wajib `title` & `artist`) yang wajib. `subject` sepenuhnya opsional.

> **Soal performa**: `autoCut: true` menjalankan model AI (beberapa detik per foto, CPU-bound). Kalau foto sumbernya sama dan cuma zoom/pan yang berubah, idealnya cache hasil cutout-nya di sisi kamu (simpan PNG transparan hasil potongan sekali, pakai ulang) — generator ini belum cache otomatis.

**Contoh dengan foto sendiri:**

```bash
curl -X POST http://localhost:3000/api/poster \
  -H "Content-Type: application/json" \
  -d '{
    "background": { "mood": "kota" },
    "subject": { "url": "https://contoh.com/foto-saya.jpg", "autoCut": true, "zoom": 1.1 },
    "layout": "klip",
    "cards": [{ "title": "Lagu Favorit", "artist": "Aku Sendiri", "label": "Lagi diputar" }],
    "effects": { "physics": true, "film": { "grain": true, "vignette": true } }
  }' --output poster.png
```

### `POST /api/poster/variants`
Body sama seperti `/api/poster`, ditambah `"variantCount"` (default 4, max 8). Balikin **beberapa variasi mood/layout sekaligus** (JSON array base64) — ini yang dipakai frontend buat bikin UI "geser naik-turun ganti gaya poster". Kalau kamu kirim `subject`, foto di-cutout **sekali** lalu dipakai ulang di semua varian (biar gak lambat berkali-kali).

```json
{
  "variants": [
    { "index": 0, "mood": "konser", "layout": "utama", "image": "data:image/png;base64,..." },
    { "index": 1, "mood": "kamar", "layout": "klip", "image": "data:image/png;base64,..." }
  ]
}
```

## Model susunan kartu (layout)
`utama` (satu besar di tengah) · `klip` (dijepit miring selang-seling) · `rak` (berjejer agak condong ke belakang) · `menara` (tumpuk menurun) · `lingkar` (memancar kipas) · `korsel` (horizontal, tengah fokus) · `tumpuk` (berantakan) · `tanggap` (auto pilih sesuai jumlah kartu).

## Mood background
`konser`, `kamar`, `hujan`, `kota`, `senja`, `galeri` — digambar prosedural (gradient+shape+noise), bukan aset jiplakan.

## Soal fitur foto & AI (penting dibaca)

- **Auto-cutout background** pakai `@imgly/background-removal-node` — paket open-source asli, model ONNX publik, **bukan** model/aset dari aplikasi manapun. Kualitasnya baik buat foto orang berdiri/setengah badan dengan background cukup kontras; untuk kasus rambut halus/background mirip warna kulit, hasilnya bisa kurang rapi (wajar untuk model open-source, beda dengan model proprietary yang dilatih khusus).
- **Sharpen dasar** (`subject.sharpen`) itu unsharp-mask konvensional (penajaman tepi biasa), **bukan** AI super-resolution/HD enhance sungguhan. Kalau butuh upscale kualitas tinggi beneran, itu perlu model terpisah (misal Real-ESRGAN) yang tidak disertakan di paket ini — bisa ditambah belakangan kalau mau.

## Struktur

```
poster-api/
├── package.json
├── src/
│   ├── backgrounds.js     # mood background prosedural
│   ├── layouts.js         # algoritma susunan kartu
│   ├── effects.js         # cahaya, grain, vignette, grade
│   ├── subject.js         # cutout background foto (AI) + sharpen dasar
│   ├── posterGenerator.js # engine utama (gabung semua + render kartu)
│   └── server.js          # Express API (termasuk /variants)
```

## Nambah fitur sendiri
- **Upload file langsung (bukan URL)**: tambah endpoint `multipart/form-data` pakai `multer`, simpan ke temp file / Buffer, lempar path/Buffer-nya ke `subject.url` atau `coverUrl` (keduanya terima Buffer juga).
- **Cache hasil cutout**: simpan buffer PNG transparan hasil `cutoutSubject()` (src/subject.js) di storage kamu (hash dari file asal), biar gak rerun model tiap generate ulang.
- **Export video/animasi**: saat ini output cuma PNG statis per request. Mau versi animasi (kartu goyang pelan dsb) bisa render banyak frame dengan parameter tilt digeser sedikit tiap frame, lalu digabung pakai `ffmpeg` (di luar paket ini).

## Catatan
- Ukuran kanvas: `story` 1080x1920, `square` 1080x1080, `post` 1080x1350.
- `coverUrl`/`subject.url` gagal dimuat -> fallback (placeholder / dilewati), tidak bikin request error 500.
- Semua teks/stiker/logo pakai koordinat relatif (0–1) biar konsisten di semua `format`.
