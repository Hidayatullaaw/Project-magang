/* ==========================================================================
   tampilan.js - perilaku tampilan (tidak mengubah data atau layer)
   1. Merapikan label nilai di peta: label yang bertabrakan disembunyikan,
      yang bernilai lebih besar didahulukan. Titik pos tetap terlihat dan bisa diklik.
   2. Dialog "Sumber data" di footer.
   3. Di layar kecil, panel layer tertutup saat halaman dibuka.
   Dimuat SEBELUM config.js dan app.js (memasang kait pada Leaflet).
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 1. Label peta tidak saling menumpuk ---------- */
  let petaAktif = null;
  let jadwal = 0;

  function rapikanLabel() {
    jadwal = 0;
    if (!petaAktif) return;
    const daftar = Array.from(petaAktif.getContainer().querySelectorAll('.pil'));
    daftar.forEach((el) => { el.style.visibility = ''; });
    const butir = daftar
      .map((el) => ({ el, r: el.getBoundingClientRect(), v: parseFloat((el.textContent || '').replace(',', '.')) || 0 }))
      .filter((b) => b.r.width > 0)
      .sort((a, b) => b.v - a.v);
    const terpakai = [];
    const jarak = 3;
    butir.forEach((b) => {
      const bentur = terpakai.some((p) => !(
        b.r.right + jarak < p.left || b.r.left - jarak > p.right ||
        b.r.bottom + jarak < p.top || b.r.top - jarak > p.bottom
      ));
      if (bentur) b.el.style.visibility = 'hidden';
      else terpakai.push(b.r);
    });
  }
  function jadwalkan() {
    if (jadwal) return;
    jadwal = window.setTimeout(rapikanLabel, 120);
  }

  if (window.L && L.Map && L.Map.addInitHook) {
    L.Map.addInitHook(function () {
      petaAktif = this;
      this.on('zoomend moveend resize layeradd layerremove', jadwalkan);
      const pane = this.getPane('markerPane');
      if (pane && window.MutationObserver) {
        new MutationObserver(jadwalkan).observe(pane, { childList: true, subtree: true });
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    /* ---------- 2. Dialog sumber data ---------- */
    const dlg = document.getElementById('dialogSumber');
    const tombol = document.getElementById('btnSumber');
    if (dlg && tombol) {
      tombol.addEventListener('click', () => { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
      dlg.addEventListener('click', (e) => {
        if (e.target.closest('[data-tutup-sumber]') || e.target === dlg) dlg.close();
      });
    }

    /* ---------- 3. Layar kecil: panel layer tertutup di awal ---------- */
    const tata = document.getElementById('gisLayout');
    if (tata && window.matchMedia('(max-width: 980px)').matches) tata.classList.add('panel-tutup');
  });
})();
