/* =====================================================================
   ISI DI SINI (OPSIONAL): DATA GEOJSON MILIKMU
   ---------------------------------------------------------------------
   Layer di bawah ini secara bawaan mengambil data dari layanan internet
   (PUPR, KLHK, Dinas SDA Jabar, OpenStreetMap). Kalau kamu punya datanya
   sendiri, misalnya dari pembimbing atau hasil QGIS, tempel di sini:
   data milikmu akan dipakai lebih dulu daripada data internet.

   Cara mengisi:
     1. Di QGIS: klik kanan layer > Export > Save Features As...
        Format: GeoJSON, CRS: EPSG:4326 - WGS 84.
     2. Buka file .geojson itu di VS Code, Ctrl+A lalu Ctrl+C.
     3. Ganti kata null pada kunci yang sesuai dengan isi yang disalin.
        Contoh:  situ: { "type": "FeatureCollection", "features": [ ... ] },
     4. Simpan, lalu muat ulang halaman.
   Kolom nama (nama/name/NAMOBJ) dikenali otomatis untuk judul popup.

   Kunci yang bisa diisi:
     das      Daerah Aliran Sungai (poligon)
     ws       Wilayah Sungai (poligon)
     situ     Situ (titik atau poligon)
     saluran  Saluran irigasi (garis)
     pch_dsda Pos curah hujan (titik)
     pda_dsda Pos duga air (titik)
     batas_bodebek       Batas 5 kabupaten/kota Bodebek (poligon), mis. hasil Unduh GeoJSON layer BIG
     kecamatan_bodebek   Batas kecamatan Bodebek (poligon)
   Biarkan null bila tidak punya datanya.
   ===================================================================== */
window.DATA_SENDIRI = {
  das: null,
  ws: null,
  situ: null,
  saluran: null,
  pch_dsda: null,
  pda_dsda: null,
  batas_bodebek: null,
  kecamatan_bodebek: null
};
