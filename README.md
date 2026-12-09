# EstimaIoT v2 — Estimasi Harga Proyek IoT bertenaga AI

Aplikasi **PWA full-stack** untuk estimasi harga (RAB) proyek Internet of Things. Pengguna cukup mengetik nama/deskripsi proyek, lalu **AI (Google Gemini)** menyusun daftar komponen hardware beserta **estimasi harga pasaran terkini**. Dibuat sebagai Tugas Besar mata kuliah Pemrograman.

**Live:** https://tugasamar.k7store.my.id

## Fitur
- **Generate komponen dengan AI** — ketik nama proyek → daftar komponen + qty + harga + alasan.
- **Harga realtime via AI** — tombol "Perbarui Harga" mengambil estimasi harga terkini (di-cache di Cloudflare KV).
- Tabel komponen editable (ubah harga/qty, tambah/hapus baris).
- Perhitungan RAB otomatis: fabrikasi, casing, ongkir, jasa (%), biaya tak terduga (%), margin (%).
- Mode **Manual** (katalog bawaan) yang tetap jalan tanpa AI.
- Simpan proyek (localStorage), ekspor JSON, cetak/PDF.
- PWA — dapat dipasang sebagai aplikasi Android.

## Arsitektur
```
Frontend (PWA)  ──POST /api/suggest──▶  Cloudflare Pages Function  ──▶  Google Gemini API
                ──POST /api/harga────▶        (functions/)          ──▶  Cloudflare KV (cache harga)
```

## Struktur
```
estimaiot/
├── index.html, manifest.webmanifest, sw.js, _headers
├── css/style.css
├── js/app.js          # logika UI, panggilan AI, perhitungan
├── js/data.js         # katalog komponen fallback (mode manual)
├── icons/             # ikon PWA
└── functions/
    ├── _lib.js        # helper + integrasi Gemini + KV
    └── api/
        ├── suggest.js # POST: AI menyusun komponen + harga
        └── harga.js   # POST: perbarui harga terkini
```

## Konfigurasi Cloudflare Pages
Pada **Settings → Environment variables / Bindings**:
| Nama | Tipe | Isi |
|---|---|---|
| `GEMINI_API_KEY` | Secret | API key dari https://aistudio.google.com |
| `GEMINI_MODEL` | Variable (opsional) | default `gemini-2.0-flash` |
| `ESTIMA` | KV namespace binding | namespace KV untuk cache harga |

## Catatan
Harga dari AI bersifat estimasi dan dapat berbeda dengan harga toko sebenarnya.

---
Dibuat oleh Amar (ayongg12) · 2026
