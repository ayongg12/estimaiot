// POST /api/harga  { komponen: ["ESP32 DevKit V1", ...] }
// → { ok, harga: { "<nama>": <rupiah> }, ts }
import { json, bad, aiHarga } from "../_lib.js";

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return bad("Body harus JSON."); }
  const list = Array.isArray(b?.komponen) ? b.komponen : [];
  if (!list.length) return bad("Daftar komponen kosong.");
  try {
    const res = await aiHarga(env, list);
    return json({ ok: true, ...res });
  } catch (e) {
    const code = e?.code || "AI_ERR";
    const status = e?.status || (code === "NO_KEY" ? 503 : 502);
    return json({ ok: false, code, pesan: e?.message || "Gagal memperbarui harga." }, status);
  }
}

export const onRequestGet = () => bad("Gunakan metode POST.", 405);
