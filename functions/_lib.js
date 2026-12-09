// _lib.js — Helper bersama untuk Cloudflare Pages Functions EstimaIoT.
// Binding yang dibutuhkan (Cloudflare Pages → Settings):
//   KV namespace : ESTIMA        (cache harga komponen)
//   Secret       : GEMINI_API_KEY (API key Google Gemini / AI Studio)
//   Variable opsi: GEMINI_MODEL   (default "gemini-2.0-flash")

export const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra }
  });

export const bad = (pesan, status = 400) => json({ ok: false, pesan }, status);

export const KATEGORI = [
  "Mikrokontroler", "Sensor", "Aktuator & Output",
  "Display", "Konektivitas & Modul", "Catu Daya", "Pendukung"
];

export const slug = (s) =>
  String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

const clampInt = (v, min, max, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

// Normalisasi satu komponen hasil AI
export function cleanKomponen(k) {
  const nama = String(k?.nama || "").trim().slice(0, 120);
  if (!nama) return null;
  const kategori = KATEGORI.includes(k?.kategori) ? k.kategori : "Pendukung";
  return {
    nama,
    kategori,
    qty: clampInt(k?.qty, 1, 999, 1),
    hargaSatuan: clampInt(k?.hargaSatuan, 0, 100000000, 0),
    alasan: String(k?.alasan || "").trim().slice(0, 240)
  };
}

// ---------- KV cache harga ----------
export async function cacheHarga(env, list) {
  if (!env.ESTIMA) return;
  const now = Date.now();
  await Promise.all(
    list.map((k) =>
      env.ESTIMA.put(
        "harga:" + slug(k.nama),
        JSON.stringify({ nama: k.nama, harga: k.hargaSatuan, ts: now }),
        { expirationTtl: 60 * 60 * 24 * 14 } // 14 hari
      ).catch(() => {})
    )
  );
}

export async function getHargaCache(env, nama) {
  if (!env.ESTIMA) return null;
  try { return await env.ESTIMA.get("harga:" + slug(nama), "json"); }
  catch { return null; }
}

// ---------- Panggilan Google Gemini ----------
const SCHEMA_SUGGEST = {
  type: "object",
  properties: {
    proyek: {
      type: "object",
      properties: { nama: { type: "string" }, ringkasan: { type: "string" } }
    },
    komponen: {
      type: "array",
      items: {
        type: "object",
        properties: {
          nama: { type: "string" },
          kategori: { type: "string", enum: KATEGORI },
          qty: { type: "integer" },
          hargaSatuan: { type: "integer" },
          alasan: { type: "string" }
        },
        required: ["nama", "kategori", "qty", "hargaSatuan"]
      }
    },
    catatan: { type: "string" }
  },
  required: ["komponen"]
};

const SCHEMA_HARGA = {
  type: "object",
  properties: {
    harga: {
      type: "array",
      items: {
        type: "object",
        properties: { nama: { type: "string" }, hargaSatuan: { type: "integer" } },
        required: ["nama", "hargaSatuan"]
      }
    }
  },
  required: ["harga"]
};

async function callGemini(env, prompt, schema) {
  if (!env.GEMINI_API_KEY) {
    const e = new Error("GEMINI_API_KEY belum diset di Cloudflare Pages (Settings → Environment variables).");
    e.code = "NO_KEY";
    throw e;
  }
  const model = env.GEMINI_MODEL || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      responseMimeType: "application/json",
      responseSchema: schema
    }
  };
  // Satu batas waktu untuk seluruh proses, termasuk membaca respons dan retry.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let data;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      if (r.ok) {
        data = await r.json();
        break;
      }
      await r.body?.cancel();
      if (r.status === 503 && attempt === 0) {
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 500));
        continue;
      }
      if (r.status === 503) {
        throw Object.assign(new Error("Gemini sedang sibuk. Coba lagi sebentar atau gunakan tab Manual."), { code: "AI_BUSY", status: 503 });
      }
      throw Object.assign(new Error("Permintaan ke Gemini gagal (HTTP " + r.status + ")."), { code: "AI_HTTP" });
    }
  } catch (e) {
    if (controller.signal.aborted) {
      throw Object.assign(new Error("Gemini belum merespons dalam 30 detik. Silakan coba lagi."), { code: "AI_TIMEOUT", status: 504 });
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  if (!text) { const e = new Error("AI tidak mengembalikan jawaban."); e.code = "AI_EMPTY"; throw e; }
  try { return JSON.parse(text); }
  catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    const e = new Error("Gagal membaca JSON dari AI."); e.code = "AI_PARSE"; throw e;
  }
}

// AI: susun daftar komponen dari deskripsi proyek
export async function aiSuggest(env, { nama, deskripsi, kompleksitas, tujuan }) {
  const prompt = `Kamu adalah asisten ahli Teknik Elektro & Internet of Things (IoT) di Indonesia.
Tugas: dari informasi proyek di bawah, tentukan DAFTAR KOMPONEN HARDWARE yang dibutuhkan untuk membangun prototipe proyek IoT tersebut.

Proyek:
- Nama: ${nama}
${deskripsi ? "- Deskripsi/kebutuhan: " + deskripsi : ""}
- Tingkat kompleksitas: ${kompleksitas || "menengah"}
- Tujuan: ${tujuan || "prototipe / tugas"}

Aturan:
1. Fokus HANYA komponen hardware elektronika (mikrokontroler, sensor, aktuator/output, display, konektivitas/modul, catu daya, komponen pendukung seperti kabel/PCB/breadboard). Jangan masukkan biaya jasa, ongkir, atau software.
2. Pilih komponen yang realistis dan umum dijual di toko elektronika Indonesia (mis. ESP32, Arduino, sensor DHT, dsb).
3. "hargaSatuan" = estimasi harga pasaran terkini SATU unit komponen di Indonesia dalam RUPIAH (angka bulat, tanpa titik/koma). Perkirakan harga wajar saat ini.
4. "qty" = jumlah unit yang dibutuhkan.
5. "kategori" WAJIB salah satu dari: ${KATEGORI.join(", ")}.
6. "alasan" = kalimat singkat kenapa komponen itu dipakai dalam proyek ini.
7. Sertakan 6-15 komponen yang relevan (sesuaikan dengan kompleksitas). Jangan berlebihan.
8. Isi "proyek.ringkasan" dengan 1-2 kalimat gambaran cara kerja sistemnya, dan "catatan" dengan tips/peringatan singkat bila perlu.
Balas HANYA JSON sesuai schema.`;
  const out = await callGemini(env, prompt, SCHEMA_SUGGEST);
  const komponen = (out.komponen || []).map(cleanKomponen).filter(Boolean);
  if (!komponen.length) { const e = new Error("AI tidak menghasilkan komponen."); e.code = "AI_EMPTY"; throw e; }
  await cacheHarga(env, komponen);
  return {
    proyek: { nama: String(out?.proyek?.nama || nama).slice(0, 140), ringkasan: String(out?.proyek?.ringkasan || "").slice(0, 400) },
    komponen,
    catatan: String(out?.catatan || "").slice(0, 400)
  };
}

// AI: perbarui harga terkini untuk daftar nama komponen
export async function aiHarga(env, namaList) {
  const names = [...new Set(namaList.map((n) => String(n).trim()).filter(Boolean))].slice(0, 40);
  if (!names.length) return { harga: {} };
  const prompt = `Kamu asisten harga komponen elektronika di Indonesia.
Berikan estimasi HARGA SATUAN pasaran TERKINI (Rupiah, angka bulat) untuk tiap komponen berikut:
${names.map((n, i) => (i + 1) + ". " + n).join("\n")}
Balas HANYA JSON sesuai schema (field "harga": array {nama, hargaSatuan}). Gunakan nama persis seperti di atas.`;
  const out = await callGemini(env, prompt, SCHEMA_HARGA);
  const map = {};
  const forCache = [];
  for (const h of out.harga || []) {
    const nama = String(h?.nama || "").trim();
    const harga = clampInt(h?.hargaSatuan, 0, 100000000, 0);
    if (nama) { map[nama] = harga; forCache.push({ nama, hargaSatuan: harga }); }
  }
  await cacheHarga(env, forCache);
  return { harga: map, ts: Date.now() };
}
