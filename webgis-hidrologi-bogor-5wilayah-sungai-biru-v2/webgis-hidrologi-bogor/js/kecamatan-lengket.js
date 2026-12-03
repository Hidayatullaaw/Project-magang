/* ===== Kecamatan "Lengket": klik = biru menetap, klik dua kali = lepas =====
   Pasang SETELAH leaflet.js dan SEBELUM js/app.js di index.html.
   Tidak perlu mengubah app.js. */
(function () {
  'use strict';

  if (!window.L) {
    console.warn('kecamatan-lengket.js: Leaflet belum dimuat. Letakkan skrip ini setelah leaflet.js.');
    return;
  }

  // Warna saat kecamatan terpilih (ubah sesuai selera)
  var GAYA_TERPILIH = {
    color: '#0b5ed7',      // warna garis tepi
    weight: 3,
    opacity: 1,
    fillColor: '#1976d2',  // warna isi
    fillOpacity: 0.45
  };

  var KUNCI_GAYA = ['stroke', 'color', 'weight', 'opacity', 'fill', 'fillColor', 'fillOpacity', 'dashArray', 'lineCap', 'lineJoin'];

  // Selama sebuah kecamatan terpilih, semua perubahan warna dari kode lain
  // (misalnya saat kursor keluar / resetStyle) diabaikan.
  var setStyleAsli = L.Path.prototype.setStyle;
  L.Path.prototype.setStyle = function (style) {
    if (this._lengket) return this;
    return setStyleAsli.call(this, style);
  };

  // Daftar 40 kecamatan Kabupaten Bogor (untuk mengenali poligon kecamatan dari isi datanya)
  var NAMA_KECAMATAN = {};
  ('nanggung,leuwiliang,leuwisadeng,pamijahan,cibungbulang,ciampea,tenjolaya,dramaga,ciomas,tamansari,' +
   'cijeruk,caringin,ciawi,cisarua,megamendung,sukaraja,babakan madang,sukamakmur,cariu,tanjungsari,' +
   'jonggol,cileungsi,klapanunggal,gunung putri,citeureup,cibinong,bojonggede,tajurhalang,kemang,' +
   'rancabungur,parung,ciseeng,gunung sindur,rumpin,cigudeg,sukajaya,jasinga,tenjo,parung panjang,' +
   'parungpanjang,cigombong').split(',').forEach(function (n) { NAMA_KECAMATAN[n] = true; });

  // Hanya poligon kecamatan yang dibuat lengket.
  // Kalau perlu, Anda bisa menentukan sendiri: window.FILTER_KECAMATAN = function (layer) { ... }
  function kecamatan(layer) {
    if (!(layer instanceof L.Polygon)) return false;
    if (typeof window.FILTER_KECAMATAN === 'function') return !!window.FILTER_KECAMATAN(layer);

    var p = layer.feature && layer.feature.properties;
    if (p) {
      for (var k in p) {
        // 1) nama kolom mengandung "kec" / "kc" (mis. KECAMATAN, WADMKC)
        if (/kec|kc/i.test(k)) return true;
        // 2) isi kolom berupa nama salah satu dari 40 kecamatan Kab. Bogor
        var v = p[k];
        if (typeof v === 'string' && NAMA_KECAMATAN[v.trim().toLowerCase()]) return true;
      }
    }
    try {
      var pop = layer.getPopup && layer.getPopup();
      if (pop) {
        var c = pop._content;
        if (typeof c === 'function') c = c(layer);
        if (typeof c === 'string' && /kecamatan/i.test(c)) return true;
        if (c && c.innerHTML && /kecamatan/i.test(c.innerHTML)) return true;
      }
    } catch (e) { /* abaikan */ }
    return false;
  }

  function simpanGayaAsli(layer) {
    if (layer._gayaAsli) return;
    var g = {};
    KUNCI_GAYA.forEach(function (k) {
      if (layer.options[k] !== undefined) g[k] = layer.options[k];
    });
    layer._gayaAsli = g;
  }

  function pilih(layer) {
    layer._lengket = false;
    setStyleAsli.call(layer, GAYA_TERPILIH);
    layer._lengket = true;
  }

  function lepas(layer) {
    layer._lengket = false;
    // Cara terbaik: minta GeoJSON induknya mengembalikan gaya semula
    var induk = layer._eventParents;
    if (induk) {
      for (var id in induk) {
        if (induk[id] && typeof induk[id].resetStyle === 'function') {
          induk[id].resetStyle(layer);
          return;
        }
      }
    }
    // Cadangan: pakai gaya yang disimpan saat layer ditambahkan
    if (layer._gayaAsli) setStyleAsli.call(layer, layer._gayaAsli);
  }

  console.info('[kecamatan-lengket] aktif');

  L.Polygon.addInitHook(function () {
    this.on('add', function () { simpanGayaAsli(this); });

    this.on('click', function (e) {
      var layer = e.target;
      if (!kecamatan(layer)) {
        var p = layer.feature && layer.feature.properties;
        console.info('[kecamatan-lengket] Poligon ini tidak dikenali sebagai kecamatan. Properti:',
          p ? JSON.stringify(p) : '(poligon tidak punya data feature)');
        return;
      }
      simpanGayaAsli(layer);
      if (!layer._lengket) pilih(layer);
    });

    this.on('dblclick', function (e) {
      var layer = e.target;
      if (!kecamatan(layer)) return;
      L.DomEvent.stopPropagation(e); // cegah peta ikut zoom saat klik dua kali pada kecamatan
      if (layer._lengket) lepas(layer);
    });
  });
})();
