/* app.js — EstimaIoT v2 (AI + realtime harga) */
(function () {
  "use strict";

  const LS_KATALOG = "estimaiot_katalog";
  const LS_PROYEK = "estimaiot_proyek_v2";

  let katalog = loadKatalog();
  let itemProyek = [];       // {nama, kategori, harga, qty, alasan}
  let hargaTs = null;

  const rp = (n) => "Rp " + (Math.round(+n) || 0).toLocaleString("id-ID");
  const $ = (id) => document.getElementById(id);
  const num = (id) => parseFloat($(id).value) || 0;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function loadKatalog() {
    try { const s = JSON.parse(localStorage.getItem(LS_KATALOG)); if (Array.isArray(s) && s.length) return s; } catch (e) {}
    return (typeof KATALOG_DEFAULT !== "undefined" ? KATALOG_DEFAULT.slice() : []);
  }
  const saveKatalog = () => localStorage.setItem(LS_KATALOG, JSON.stringify(katalog));
  const getSaved = () => { try { return JSON.parse(localStorage.getItem(LS_PROYEK)) || []; } catch (e) { return []; } };
  const setSaved = (a) => localStorage.setItem(LS_PROYEK, JSON.stringify(a));

  function toast(m) {
    const t = $("toast"); t.textContent = m; t.hidden = false;
    clearTimeout(t._t); t._t = setTimeout(() => (t.hidden = true), 2600);
  }

  // ---------- Perhitungan ----------
  function hitung() {
    const subKomponen = itemProyek.reduce((s, it) => s + (+it.harga || 0) * (+it.qty || 0), 0);
    const tambahan = num("biaya-pcb") + num("biaya-casing") + num("biaya-ongkir");
    const jasa = subKomponen * num("persen-jasa") / 100;
    const takTerduga = subKomponen * num("persen-tak-terduga") / 100;
    const sebelumMargin = subKomponen + tambahan + jasa + takTerduga;
    const margin = sebelumMargin * num("persen-margin") / 100;
    return { subKomponen, tambahan, jasa, takTerduga, margin, total: sebelumMargin + margin };
  }
  function renderRingkasan() {
    const h = hitung();
    $("subtotal-komponen").textContent = rp(h.subKomponen);
    $("s-komponen").textContent = rp(h.subKomponen);
    $("s-tambahan").textContent = rp(h.tambahan);
    $("s-jasa").textContent = rp(h.jasa);
    $("s-tak-terduga").textContent = rp(h.takTerduga);
    $("s-margin").textContent = rp(h.margin);
    $("s-total").textContent = rp(h.total);
  }

  // ---------- Render tabel item ----------
  function renderItem() {
    const body = $("body-item");
    body.innerHTML = "";
    if (!itemProyek.length) {
      body.innerHTML = '<tr class="empty"><td colspan="5">Belum ada komponen. Gunakan AI atau tab Manual.</td></tr>';
    } else {
      itemProyek.forEach((it, i) => {
        const tr = document.createElement("tr");
        const info = it.alasan ? `<span class="info" title="${esc(it.alasan)}">i</span>` : "";
        tr.innerHTML =
          `<td><div class="komp-nama">${esc(it.nama)} ${info}</div><div class="komp-kat">${esc(it.kategori || "")}</div></td>` +
          `<td class="num"><input class="cell-input" type="number" min="0" data-i="${i}" data-f="harga" value="${+it.harga || 0}" /></td>` +
          `<td class="num"><input class="cell-input qtyc" type="number" min="1" data-i="${i}" data-f="qty" value="${+it.qty || 1}" /></td>` +
          `<td class="num sub">${rp((+it.harga || 0) * (+it.qty || 0))}</td>` +
          `<td class="num"><button class="btn-del" data-del="${i}" aria-label="Hapus">✕</button></td>`;
        body.appendChild(tr);
      });
    }
    $("proyek-area").hidden = itemProyek.length === 0 && !$("proyek-area").dataset.force;
    renderRingkasan();
  }

  function showProyekArea() { $("proyek-area").hidden = false; $("proyek-area").dataset.force = "1"; }

  // ---------- AI Generate ----------
  async function requestAI(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) return data;
      if (data?.pesan) throw data;
      if (response.status === 504) throw new Error("Waktu tunggu layanan AI habis. Silakan coba lagi.");
      if (response.status === 503) throw new Error("Layanan AI sedang sibuk. Silakan coba lagi.");
      throw new Error("Layanan AI gagal merespons (HTTP " + response.status + ").");
    } catch (err) {
      if (controller.signal.aborted) throw new Error("Waktu tunggu layanan AI habis. Silakan coba lagi.");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function generateAI() {
    const nama = $("ai-nama").value.trim();
    if (!nama) { toast("Isi nama proyek dulu"); $("ai-nama").focus(); return; }
    const btn = $("btn-generate"); const st = $("ai-status");
    btn.disabled = true; btn.textContent = "⏳ AI sedang menyusun komponen...";
    st.hidden = false; st.className = "ai-status loading"; st.textContent = "Menghubungi AI, mohon tunggu…";
    try {
      const data = await requestAI("/api/suggest", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama,
          deskripsi: $("ai-deskripsi").value.trim(),
          kompleksitas: $("ai-kompleksitas").value,
          tujuan: $("ai-tujuan").value
        })
      });
      itemProyek = data.komponen.map((k) => ({ nama: k.nama, kategori: k.kategori, harga: k.hargaSatuan, qty: k.qty, alasan: k.alasan }));
      hargaTs = data.ts || Date.now();
      // summary
      $("proyek-summary").hidden = false;
      $("ps-nama").textContent = (data.proyek && data.proyek.nama) || nama;
      $("ps-ringkasan").textContent = (data.proyek && data.proyek.ringkasan) || "";
      const cat = $("ps-catatan");
      if (data.catatan) { cat.hidden = false; cat.textContent = "Catatan: " + data.catatan; } else cat.hidden = true;
      showProyekArea();
      renderItem();
      updateHargaTs();
      st.className = "ai-status ok"; st.textContent = "✓ " + itemProyek.length + " komponen dihasilkan AI.";
      toast("Komponen dibuat oleh AI");
    } catch (e) {
      const msg = (e && e.pesan) || (e && e.message) || "Gagal memanggil AI.";
      const noKey = e && e.code === "NO_KEY";
      st.className = "ai-status err";
      st.innerHTML = "⚠ " + esc(msg) + (noKey
        ? "<br><small>Admin perlu mengisi GEMINI_API_KEY di Cloudflare Pages.</small>"
        : "<br><small>Coba lagi, atau pakai tab <b>Manual</b> untuk menyusun komponen sendiri.</small>");
    } finally {
      btn.disabled = false; btn.textContent = "✨ Generate Komponen dengan AI";
    }
  }

  // ---------- Refresh harga ----------
  async function refreshHarga() {
    if (!itemProyek.length) { toast("Belum ada komponen"); return; }
    const btn = $("btn-refresh-harga"); const old = btn.textContent;
    btn.disabled = true; btn.textContent = "⏳ Memperbarui…";
    try {
      const data = await requestAI("/api/harga", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ komponen: itemProyek.map((it) => it.nama) })
      });
      let n = 0;
      itemProyek.forEach((it) => { if (data.harga[it.nama] != null) { it.harga = data.harga[it.nama]; n++; } });
      hargaTs = data.ts || Date.now();
      renderItem(); updateHargaTs();
      toast(n + " harga diperbarui");
    } catch (e) {
      toast(e?.pesan || e?.message || "Gagal memperbarui harga");
    } finally {
      btn.disabled = false; btn.textContent = old;
    }
  }
  function updateHargaTs() {
    const el = $("harga-ts");
    if (!hargaTs) { el.hidden = true; return; }
    const d = new Date(hargaTs);
    el.hidden = false;
    el.textContent = "Harga oleh AI · diperbarui " + d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
  }

  // ---------- Manual catalog ----------
  function renderPilihKomponen() {
    const sel = $("pilih-komponen"); sel.innerHTML = "";
    const byCat = {};
    katalog.forEach((k) => (byCat[k.kategori] = byCat[k.kategori] || []).push(k));
    (typeof KATEGORI !== "undefined" ? KATEGORI : Object.keys(byCat)).forEach((cat) => {
      if (!byCat[cat]) return;
      const og = document.createElement("optgroup"); og.label = cat;
      byCat[cat].forEach((k) => { const o = document.createElement("option"); o.value = k.nama; o.textContent = `${k.nama} — ${rp(k.harga)}`; og.appendChild(o); });
      sel.appendChild(og);
    });
  }
  function renderKatalog() {
    const f = ($("cari-katalog").value || "").toLowerCase();
    const body = $("body-katalog"); body.innerHTML = "";
    katalog.filter((k) => k.nama.toLowerCase().includes(f)).forEach((k) => {
      const idx = katalog.indexOf(k);
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${esc(k.nama)}</td><td>${esc(k.kategori)}</td><td class="num">${rp(k.harga)}</td>` +
        `<td class="num"><button class="btn-add" data-add="${idx}" aria-label="Tambah">+</button></td>`;
      body.appendChild(tr);
    });
  }
  function addKatalogItem(idx) {
    const k = katalog[idx]; if (!k) return;
    const ada = itemProyek.find((it) => it.nama === k.nama);
    if (ada) ada.qty += 1; else itemProyek.push({ nama: k.nama, kategori: k.kategori, harga: k.harga, qty: 1, alasan: "" });
    showProyekArea(); renderItem(); toast("Ditambahkan ke proyek");
  }

  // ---------- Saved projects ----------
  function renderTersimpan() {
    const wrap = $("daftar-tersimpan"); const list = getSaved(); wrap.innerHTML = "";
    if (!list.length) { wrap.innerHTML = '<p class="empty">Belum ada proyek tersimpan.</p>'; return; }
    list.forEach((p, i) => {
      const div = document.createElement("div"); div.className = "saved-item";
      div.innerHTML = `<div><strong>${esc(p.nama || "(tanpa nama)")}</strong><span class="muted tiny"> · ${p.item.length} komponen · ${rp(p.total)}</span></div>` +
        `<div class="saved-actions"><button class="btn-ghost small" data-load="${i}">Buka</button><button class="btn-ghost small" data-remove="${i}">Hapus</button></div>`;
      wrap.appendChild(div);
    });
  }
  function simpanProyek() {
    const nama = ($("ai-nama").value.trim()) || ($("ps-nama").textContent.trim()) || "Proyek IoT";
    if (!itemProyek.length) { toast("Belum ada komponen"); return; }
    const h = hitung();
    const proyek = {
      nama, tanggal: new Date().toISOString(), item: itemProyek.slice(),
      ringkasan: $("ps-ringkasan").textContent || "",
      biaya: { pcb: num("biaya-pcb"), casing: num("biaya-casing"), ongkir: num("biaya-ongkir"), persenJasa: num("persen-jasa"), persenTakTerduga: num("persen-tak-terduga"), persenMargin: num("persen-margin") },
      total: h.total
    };
    const list = getSaved(); const idx = list.findIndex((p) => p.nama === nama);
    if (idx >= 0) list[idx] = proyek; else list.push(proyek);
    setSaved(list); renderTersimpan(); toast("Proyek tersimpan");
  }
  function bukaProyek(i) {
    const p = getSaved()[i]; if (!p) return;
    $("ai-nama").value = p.nama;
    $("ps-nama").textContent = p.nama; $("ps-ringkasan").textContent = p.ringkasan || "";
    $("proyek-summary").hidden = false;
    itemProyek = p.item.slice();
    $("biaya-pcb").value = p.biaya.pcb; $("biaya-casing").value = p.biaya.casing; $("biaya-ongkir").value = p.biaya.ongkir;
    $("persen-jasa").value = p.biaya.persenJasa; $("persen-tak-terduga").value = p.biaya.persenTakTerduga; $("persen-margin").value = p.biaya.persenMargin;
    showProyekArea(); renderItem(); switchTab("ai"); toast("Proyek dibuka");
  }
  function proyekBaru() {
    itemProyek = []; hargaTs = null;
    ["ai-nama", "ai-deskripsi"].forEach((id) => ($(id).value = ""));
    ["biaya-pcb", "biaya-casing", "biaya-ongkir", "persen-jasa"].forEach((id) => ($(id).value = 0));
    $("persen-tak-terduga").value = 5; $("persen-margin").value = 10;
    $("proyek-summary").hidden = true; $("proyek-area").hidden = true; delete $("proyek-area").dataset.force;
    $("ai-status").hidden = true; renderItem(); updateHargaTs(); toast("Proyek baru");
  }
  function exportJson() {
    const h = hitung();
    const data = { nama: $("ps-nama").textContent || $("ai-nama").value || "proyek-iot", tanggal: new Date().toISOString(), item: itemProyek, ringkasan: h };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = (data.nama.replace(/\s+/g, "-").toLowerCase()) + ".json"; a.click(); URL.revokeObjectURL(a.href);
  }

  // ---------- Tabs ----------
  function switchTab(name) {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
    document.querySelectorAll(".tabpanel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + name));
    if (name === "manual") { renderPilihKomponen(); renderKatalog(); }
    if (name === "tersimpan") renderTersimpan();
  }

  // ---------- Bind ----------
  function bind() {
    document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));
    $("btn-generate").addEventListener("click", generateAI);
    $("ai-nama").addEventListener("keydown", (e) => { if (e.key === "Enter") generateAI(); });
    $("btn-refresh-harga").addEventListener("click", refreshHarga);

    $("body-item").addEventListener("input", (e) => {
      const inp = e.target.closest(".cell-input"); if (!inp) return;
      const i = +inp.dataset.i, f = inp.dataset.f;
      if (!itemProyek[i]) return;
      itemProyek[i][f] = f === "qty" ? Math.max(1, parseInt(inp.value) || 1) : Math.max(0, parseFloat(inp.value) || 0);
      const row = inp.closest("tr"); if (row) row.querySelector(".sub").textContent = rp((+itemProyek[i].harga || 0) * (+itemProyek[i].qty || 0));
      renderRingkasan();
    });
    $("body-item").addEventListener("click", (e) => {
      const d = e.target.closest(".btn-del"); if (d) { itemProyek.splice(+d.dataset.del, 1); renderItem(); }
    });
    $("btn-add-manual-row").addEventListener("click", () => {
      itemProyek.push({ nama: "Komponen baru", kategori: "Pendukung", harga: 0, qty: 1, alasan: "" });
      renderItem();
      const rows = $("body-item").querySelectorAll("tr"); const last = rows[rows.length - 1];
      if (last) last.querySelector(".komp-nama").setAttribute("contenteditable", "false");
      toast("Baris ditambahkan — edit harga/qty, atau pakai tab Manual");
    });
    ["biaya-pcb", "biaya-casing", "biaya-ongkir", "persen-jasa", "persen-tak-terduga", "persen-margin"].forEach((id) => $(id).addEventListener("input", renderRingkasan));

    $("btn-simpan").addEventListener("click", simpanProyek);
    $("btn-baru").addEventListener("click", proyekBaru);
    $("btn-export-json").addEventListener("click", exportJson);
    $("btn-cetak").addEventListener("click", () => window.print());

    // manual tab
    $("btn-tambah-item").addEventListener("click", () => {
      const nama = $("pilih-komponen").value; const qty = Math.max(1, parseInt($("qty-komponen").value) || 1);
      const k = katalog.find((x) => x.nama === nama); if (!k) return;
      const ada = itemProyek.find((it) => it.nama === nama);
      if (ada) ada.qty += qty; else itemProyek.push({ nama: k.nama, kategori: k.kategori, harga: k.harga, qty, alasan: "" });
      showProyekArea(); renderItem(); toast("Ditambahkan ke proyek");
    });
    $("cari-katalog").addEventListener("input", renderKatalog);
    $("body-katalog").addEventListener("click", (e) => { const a = e.target.closest(".btn-add"); if (a) addKatalogItem(+a.dataset.add); });
    $("btn-reset-katalog").addEventListener("click", () => { katalog = (typeof KATALOG_DEFAULT !== "undefined" ? KATALOG_DEFAULT.slice() : []); saveKatalog(); renderKatalog(); renderPilihKomponen(); toast("Katalog dikembalikan"); });

    // saved
    $("daftar-tersimpan").addEventListener("click", (e) => {
      const l = e.target.closest("[data-load]"), r = e.target.closest("[data-remove]");
      if (l) bukaProyek(+l.dataset.load);
      if (r) { const list = getSaved(); list.splice(+r.dataset.remove, 1); setSaved(list); renderTersimpan(); toast("Dihapus"); }
    });
  }

  // ---------- Install prompt ----------
  let deferred = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferred = e; const b = $("btn-install"); b.hidden = false;
    b.addEventListener("click", async () => { b.hidden = true; deferred.prompt(); await deferred.userChoice; deferred = null; }, { once: true });
  });

  function init() { renderItem(); bind(); }
  document.addEventListener("DOMContentLoaded", init);
})();
