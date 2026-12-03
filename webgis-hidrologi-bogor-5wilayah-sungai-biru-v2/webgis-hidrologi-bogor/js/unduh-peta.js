/* ===== Unduh Peta sebagai PDF - WebGIS Hidrologi Kabupaten Bogor =====
   Pasang SETELAH leaflet.js dan SEBELUM js/app.js di index.html.
   Tombol dipasang sebagai kontrol Leaflet di pojok kanan atas peta.
   Yang diunduh adalah tampilan peta saat ini (area yang sedang Anda lihat). */
(function () {
  'use strict';

  if (!window.L) {
    console.warn('unduh-peta.js: Leaflet belum dimuat. Letakkan skrip ini setelah leaflet.js.');
    return;
  }

  var URL_HTML2CANVAS = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  var URL_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  var JUDUL_PDF = 'Peta Hidrologi Kabupaten Bogor';
  var busy = false;

  // Gaya tombol (disuntikkan lewat JS, tidak perlu mengubah style.css)
  var style = document.createElement('style');
  style.textContent =
    '.leaflet-control-pdf.leaflet-bar{border:none;background:#fff;border-radius:12px;margin-top:10px;' +
    'box-shadow:0 2px 8px rgba(0,0,0,.18);overflow:hidden}' +
    '.leaflet-control-pdf a{display:flex;align-items:center;justify-content:center;cursor:pointer;' +
    'width:40px;height:40px;line-height:40px;border:none;border-radius:12px;background:#fff;color:#0b3c5d}' +
    '.leaflet-control-pdf a:hover{background:#eef6fa;color:#0b3c5d}' +
    '.leaflet-control-pdf a svg{width:20px;height:20px}' +
    '.leaflet-control-pdf a.is-busy{opacity:.5;pointer-events:none;cursor:progress}';
  document.head.appendChild(style);

  var ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/></svg>';

  function loadScript(src, testGlobal) {
    return new Promise(function (resolve, reject) {
      if (testGlobal()) { resolve(); return; }
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Gagal memuat ' + src)); };
      document.head.appendChild(s);
    });
  }

  function tanggalIndonesia() {
    try {
      return new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    } catch (e) {
      return new Date().toLocaleString();
    }
  }

  function buatPdf(map, canvas) {
    var jsPDF = window.jspdf.jsPDF;
    var w = canvas.width, h = canvas.height;
    var pdf = new jsPDF({ orientation: w >= h ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    var pw = pdf.internal.pageSize.getWidth();
    var ph = pdf.internal.pageSize.getHeight();
    var m = 10, kepala = 16, kaki = 10;

    // Judul
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.text(JUDUL_PDF, m, m + 5);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(90);
    pdf.text('Dicetak: ' + tanggalIndonesia(), m, m + 11);

    // Gambar peta, diskalakan agar muat dan proporsinya terjaga
    var y0 = m + kepala;
    var availW = pw - 2 * m;
    var availH = ph - y0 - m - kaki;
    var r = Math.min(availW / w, availH / h);
    var iw = w * r, ih = h * r;
    var x = m + (availW - iw) / 2;
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', x, y0, iw, ih);
    pdf.setDrawColor(150);
    pdf.rect(x, y0, iw, ih);

    // Keterangan posisi peta
    var c = map.getCenter();
    pdf.setFontSize(8);
    pdf.text(
      'Pusat peta: ' + c.lat.toFixed(5) + ', ' + c.lng.toFixed(5) +
      ' | Zoom: ' + map.getZoom() + ' | Sumber: WebGIS Hidrologi Kabupaten Bogor',
      m, y0 + ih + 6
    );

    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    pdf.save('peta-hidrologi-bogor-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.pdf');
  }

  function unduh(map, tombol) {
    if (busy) return;
    busy = true;
    tombol.classList.add('is-busy');
    var judulAsli = tombol.title;
    tombol.title = 'Memproses PDF...';

    Promise.all([
      loadScript(URL_HTML2CANVAS, function () { return !!window.html2canvas; }),
      loadScript(URL_JSPDF, function () { return !!(window.jspdf && window.jspdf.jsPDF); })
    ])
      .then(function () {
        // Beri jeda singkat agar tile peta selesai tergambar
        return new Promise(function (r) { setTimeout(r, 300); });
      })
      .then(function () {
        return window.html2canvas(map.getContainer(), {
          useCORS: true,
          allowTaint: false,
          logging: false,
          backgroundColor: '#ffffff',
          scale: 2,
          scrollX: -window.scrollX,
          scrollY: -window.scrollY,
          // Tombol/kontrol di sisi atas peta tidak ikut tercetak; skala & atribusi di bawah tetap ada
          ignoreElements: function (el) {
            return el.classList && el.classList.contains('leaflet-top');
          }
        });
      })
      .then(function (canvas) { buatPdf(map, canvas); })
      .catch(function (err) {
        console.error(err);
        alert('Gagal membuat PDF. Pastikan koneksi internet aktif, lalu coba lagi.\n(' + err.message + ')');
      })
      .then(function () {
        busy = false;
        tombol.classList.remove('is-busy');
        tombol.title = judulAsli;
      });
  }

  var KontrolPdf = L.Control.extend({
    options: { position: 'topright' },
    onAdd: function (map) {
      var bar = L.DomUtil.create('div', 'leaflet-bar leaflet-control-pdf');
      var a = L.DomUtil.create('a', '', bar);
      a.href = '#';
      a.title = 'Unduh peta (PDF)';
      a.setAttribute('role', 'button');
      a.setAttribute('aria-label', 'Unduh peta sebagai PDF');
      a.innerHTML = ICON;
      L.DomEvent.disableClickPropagation(bar);
      L.DomEvent.on(a, 'click', function (e) {
        L.DomEvent.preventDefault(e);
        unduh(map, a);
      });
      return bar;
    }
  });

  // Pasang ke setiap peta SETELAH semua skrip selesai, supaya tombol ini
  // muncul paling bawah, di bawah tombol-tombol bawaan aplikasi.
  L.Map.addInitHook(function () {
    var map = this;
    var dipasang = false;
    function pasang() {
      if (dipasang) return;
      dipasang = true;
      map.addControl(new KontrolPdf());
    }
    if (document.readyState === 'complete') {
      setTimeout(pasang, 0);
    } else {
      window.addEventListener('load', function () { setTimeout(pasang, 300); });
    }
  });
})();
