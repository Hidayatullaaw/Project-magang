/* ==========================================================================
   KATALOG DATA (F-E)
   Membangun indeks machine-readable dari KONFIG.katalog, menampilkan dialog
   "Katalog data", dan menyediakan unduhan catalog.json.
   Tidak mengubah data atau layer; hanya membaca js/config.js.
   ========================================================================== */
(function () {
  'use strict';

  const K = window.KONFIG || {};
  const META = K.katalog || {};
  const INFO = K.katalogInfo || {};
  const state = { data: null };

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const statusKelas = (s) => (s === 'tersedia' ? 'ok' : s === 'sebagian' ? 'warn' : 'bad');

  function buatData() {
    const datasets = [];
    (K.grup || []).forEach((g) => (g.layer || []).forEach((d) => {
      const m = META[d.id];
      if (!m) return;
      const perbarui = m.diperbarui || '';
      const tanggal = /^\d{4}-\d{2}-\d{2}/.test(perbarui) ? perbarui.slice(0, 10) : null;
      datasets.push({
        id: d.id,
        slug: m.slug || d.id,
        name: d.nama,
        description: m.deskripsi || d.info || '',
        unit: m.satuan ?? d.satuan ?? null,
        source_agency: m.instansi || '',
        update_frequency: m.frekuensi || '',
        last_updated_at: tanggal,
        last_updated_note: tanggal ? '' : perbarui,
        licence: m.lisensi || '',
        is_public: m.publik !== false,
        geometry_type: m.geometri || '',
        status: m.status || '',
        group: g.nama,
        exports: m.ekspor || [],
        provenance: m.provenansi || null,
        notes: m.catatan || '',
        table: ['titik', 'garis', 'poligon', 'pengukuran'].includes(d.jenis) && !d.belumAda
      });
    }));
    return {
      version: INFO.versi || '1.0.0',
      generated_at: INFO.dibuat || '',
      title: INFO.judul || 'Katalog data',
      note: INFO.catatan || '',
      datasets,
      not_available: K.katalogBelum || []
    };
  }

  function baris(d) {
    const aksi = [
      d.table ? `<button type="button" class="tautan-tombol" data-buka-tabel="${esc(d.id)}">Tabel</button>` : '',
      `<button type="button" class="tautan-tombol" data-info-layer="${esc(d.id)}">Keterangan</button>`
    ].filter(Boolean).join(' · ');
    return `<tr>
      <td><b>${esc(d.name)}</b><br><small>${esc(d.slug)}</small></td>
      <td>${esc(d.group)}</td>
      <td>${esc(d.geometry_type)}</td>
      <td>${esc(d.source_agency)}</td>
      <td>${esc(d.update_frequency)}</td>
      <td>${esc(d.licence)}</td>
      <td><span class="katalog-status ${statusKelas(d.status)}">${esc(d.status)}</span></td>
      <td>${aksi}</td>
    </tr>`;
  }

  function render(q = '') {
    const data = state.data;
    if (!data) return;
    const kata = q.trim().toLowerCase();
    const rows = data.datasets.filter((d) => !kata
      || [d.name, d.group, d.source_agency, d.licence, d.slug, d.geometry_type].join(' ').toLowerCase().includes(kata));
    const ringkas = document.getElementById('katalogRingkas');
    if (ringkas) ringkas.textContent = `${rows.length} dari ${data.datasets.length} dataset · versi ${data.version} · dibuat ${data.generated_at}`;
    const tabel = document.getElementById('katalogTabel');
    if (tabel) {
      tabel.innerHTML = `<thead><tr>
        <th scope="col">Dataset</th><th scope="col">Kelompok</th><th scope="col">Geometri</th>
        <th scope="col">Instansi</th><th scope="col">Frekuensi</th><th scope="col">Lisensi</th>
        <th scope="col">Status</th><th scope="col">Aksi</th>
      </tr></thead><tbody>${rows.length ? rows.map(baris).join('') : '<tr><td class="kosong" colspan="8">Tidak ada dataset yang cocok.</td></tr>'}</tbody>`;
    }
    const belum = document.getElementById('katalogBelum');
    if (belum) {
      belum.innerHTML = data.not_available.length
        ? `<h3>Belum tersedia</h3><ul class="katalog-belum">${data.not_available.map((x) => `<li><b>${esc(x.nama)}</b> <small>(${esc(x.rujukan || '')})</small><br>${esc(x.alasan || '')}</li>`).join('')}</ul>`
        : '';
    }
  }

  function buka() {
    const dlg = document.getElementById('dialogKatalog');
    if (!dlg) return;
    render(document.getElementById('katalogCari')?.value || '');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function tutup() {
    const dlg = document.getElementById('dialogKatalog');
    if (dlg && dlg.close) dlg.close(); else if (dlg) dlg.removeAttribute('open');
  }

  function unduh() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' }));
    a.download = 'catalog.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  document.addEventListener('DOMContentLoaded', () => {
    state.data = buatData();
    window.KATALOG_DATA = state.data;
    render();

    const tombol = document.getElementById('btnKatalog');
    if (tombol) tombol.addEventListener('click', buka);
    const cari = document.getElementById('katalogCari');
    if (cari) cari.addEventListener('input', (e) => render(e.target.value));
    const unduhBtn = document.getElementById('katalogUnduh');
    if (unduhBtn) unduhBtn.addEventListener('click', unduh);

    const dlg = document.getElementById('dialogKatalog');
    if (dlg) {
      dlg.addEventListener('click', (e) => {
        if (e.target.closest('[data-tutup-katalog]') || e.target === dlg) tutup();
      });
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-buka-katalog]')) return;
      const sumber = document.getElementById('dialogSumber');
      if (sumber && sumber.open) sumber.close();
      buka();
    });
  });
})();
