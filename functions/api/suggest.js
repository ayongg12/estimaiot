// POST /api/suggest  { nama, deskripsi?, kompleksitas?, tujuan? }
// → { ok, proyek, komponen:[{nama,kategori,qty,hargaSatuan,alasan}], catatan, ts }
import { json, bad, aiSuggest } from "../_lib.js";

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return bad("Body harus JSON."); }
  const nama = String(b?.nama || "").trim();
  if (!nama) return bad("Nama proyek wajib diisi.");
  if (nama.length > 160) return bad("Nama proyek terlalu panjang.");
  try {
    const res = await aiSuggest(env, {
      nama,
      deskripsi: String(b?.deskripsi || "").slice(0, 600),
      kompleksitas: String(b?.kompleksitas || "").slice(0, 30),
      tujuan: String(b?.tujuan || "").slice(0, 60)
    });
    return json({ ok: true, ...res, ts: Date.now() });
  } catch (e) {
    const code = e?.code || "AI_ERR";
    const status = e?.status || (code === "NO_KEY" ? 503 : 502);
    return json({ ok: false, code, pesan: e?.message || "Gagal memanggil AI." }, status);
  }
}

export const onRequestGet = () => bad("Gunakan metode POST.", 405);
