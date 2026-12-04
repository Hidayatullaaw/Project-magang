/* ==========================================================================
   KONFIGURASI WEBGIS HIDROLOGI KABUPATEN BOGOR
   File inilah yang diubah bila ingin mengganti judul, peta dasar, kelas warna, atau daftar layer.
   Data yang kamu isi sendiri ada di folder data/:
     data/tma.js           bacaan tinggi muka air pos Katulampa & Depok
     data/data-sendiri.js  GeoJSON milikmu (DAS, WS, situ, saluran, pos) bila punya
     data/vektor.js        batas kabupaten, kecamatan, sungai, titik pantau (sudah terisi)
   ========================================================================== */
/* Huruf kapital di awal kata (CILIWUNG-CISADANE -> Ciliwung-Cisadane), singkatan tetap kapital */
function rapikan(teks) {
  return String(teks ?? '').toLowerCase().replace(/(^|[\s\-/(])([a-z])/g, (m, a, b) => a + b.toUpperCase())
    .replace(/\b(Ws|Das|Bbws|Bws|Pupr|Di)\b/g, (m) => m.toUpperCase());
}

window.KONFIG = {
  aplikasi: {
    judul: 'WebGIS Hidrologi',
    subjudul: 'Bogor · Depok · Bekasi'
  },

  peta: {
    pusat: [-6.40, 106.86], // [lintang, bujur], dipakai sebelum batas wilayah termuat
    zoom: 10,
    zoomMin: 8,
    zoomMaks: 18,
    paskanKe: 'batas_kab',  // Kabupaten Bogor (file lokal): wilayah kajian raster hujan & cadangan tampilan awal
    saringKe: 'batas_bodebek', // layanan dengan potongKab hanya menyimpan fitur yang menyentuh 5 kabupaten/kota ini
    zoomLabel: 11,          // label nama kecamatan muncul mulai zoom ini
    tampilanAwal: [[-6.80, 106.40], [-6.15, 107.25]], // tampilan awal & tombol "rumah": seluruh Bodebek (hapus baris ini untuk kembali ke Kab. Bogor)
    bbox: [106.30, -6.85, 107.32, -5.95] // [barat, selatan, timur, utara] untuk mengambil data layanan (seluruh Bodebek)
  },

  tabelAwal: 'situ', // layer yang pertama tampil di Tabel Atribut

  /* ---------- Data langsung dari internet ----------
     Open-Meteo (https://open-meteo.com) gratis tanpa kunci API untuk penggunaan non-komersial,
     maksimal 10.000 panggilan per hari. Hasilnya disimpan sementara di peramban supaya
     membuka ulang halaman tidak memanggil API lagi. */
  dataLangsung: {
    simpanMenit: 30,
    apiCuaca: 'https://api.open-meteo.com/v1/forecast',
    apiBanjir: 'https://flood-api.open-meteo.com/v1/flood',
    // kisi titik untuk raster curah hujan (derajat); 10 x 7 = 70 titik
    kisi: { barat: 106.35, timur: 107.25, selatan: -6.85, utara: -6.25, langkah: 0.1 },
    atribusi: 'Data cuaca &amp; debit: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0), GloFAS Copernicus'
  },

  /* ---------- Peta dasar ---------- */
  petaDasarAwal: 'polos',
  petaDasar: [
    { id: 'polos', nama: 'Polos', jenis: 'kosong' },
    { id: 'topo', nama: 'Topografi', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', atribusi: 'Tiles &copy; Esri', zoomMaks: 17 },
    { id: 'jalan', nama: 'Jalan', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', atribusi: 'Tiles &copy; Esri', zoomMaks: 17 },
    { id: 'abu', nama: 'Abu-abu', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', atribusi: 'Tiles &copy; Esri', zoomMaks: 16 },
    { id: 'satelit', nama: 'Satelit', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', atribusi: 'Tiles &copy; Esri', zoomMaks: 18 },
    { id: 'osm', nama: 'OSM', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', atribusi: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', zoomMaks: 19 }
    // Citra latar milikmu (.tif) lewat GeoServer:
    // { id: 'citra', nama: 'Citra', jenis: 'wms', url: 'http://localhost:8080/geoserver/sda/wms', layers: 'sda:citra_latar' },
  ],

  /* ---------- Kelas warna ---------- */
  kategori: {
    // Curah hujan harian (mm/hari), kelas intensitas yang biasa dipakai BMKG
    hujan: [
      { min: 0,   maks: 0.5,  label: 'Tidak hujan',  warna: '#9aa8b5' },
      { min: 0.5, maks: 20,   label: 'Ringan',       warna: '#5fb4ea' },
      { min: 20,  maks: 50,   label: 'Sedang',       warna: '#1976d2' },
      { min: 50,  maks: 100,  label: 'Lebat',        warna: '#ffb703' },
      { min: 100, maks: 150,  label: 'Sangat lebat', warna: '#fb8500' },
      { min: 150, maks: null, label: 'Ekstrem',      warna: '#e63946' }
    ],
    // Warna raster curah hujan harian; di bawah 1 mm dibiarkan transparan
    hujanRaster: [
      { min: 1,   maks: 5,    label: 'Sangat ringan', warna: '#c6e8f7' },
      { min: 5,   maks: 20,   label: 'Ringan',        warna: '#7cc4ec' },
      { min: 20,  maks: 50,   label: 'Sedang',        warna: '#2b8fd6' },
      { min: 50,  maks: 100,  label: 'Lebat',         warna: '#f2b134' },
      { min: 100, maks: 150,  label: 'Sangat lebat',  warna: '#e8661c' },
      { min: 150, maks: null, label: 'Ekstrem',       warna: '#c81d25' }
    ],
    // Status TMA, dihitung dari batas siaga tiap pos (skema BPBD DKI: Siaga 4 = normal)
    tma: [
      { label: 'Siaga 4 (normal)', warna: '#2e9e57' },
      { label: 'Siaga 3',          warna: '#ffb703' },
      { label: 'Siaga 2',          warna: '#fb8500' },
      { label: 'Siaga 1',          warna: '#e63946' }
    ],
    // Debit hari ini dibagi rata-rata 92 hari terakhir di titik yang sama (bukan status siaga resmi)
    debit: [
      { min: 0, maks: 1,    label: 'Di bawah rata-rata', warna: '#5fb4ea' },
      { min: 1, maks: 2,    label: 'Di atas rata-rata',  warna: '#1976d2' },
      { min: 2, maks: 4,    label: 'Tinggi',             warna: '#fb8500' },
      { min: 4, maks: null, label: 'Sangat tinggi',      warna: '#e63946' }
    ]
  },

  /* ---------- Grup dan layer ----------
     Asal data layer vektor (pilih salah satu):
       data: 'kunci'   -> GeoJSON di data/vektor.js (window.DATA_ASLI.kunci)
       url: '...'      -> file GeoJSON / WFS GeoServer (butuh Live Server atau server, bukan dobel klik)
       cadanganLokal: 'kunci' -> salinan di data/vektor.js yang dipakai bila halaman dibuka lewat file://
     jenis:
       'titik' | 'garis' | 'poligon'  -> vektor
       'pengukuran' -> nilai ukur yang ditempel ke layer titik (lokasi). sumber:
            'openmeteo-hujan' curah hujan per jam dari Open-Meteo
            'glofas'          debit sungai harian dari GloFAS (lewat Open-Meteo)
            'csv'             tabel id_pos, waktu, nilai (csvVar = nama variabel di data/*.js, atau url)
       'raster' -> sumber 'openmeteo-kisi' | 'arcgis' | 'gambar' | 'wms'
       'ubin'   -> ubin peta {z}/{y}/{x} dari layanan (hanya gambar)
     layanan: { tipe: 'arcgis' | 'overpass', ... } -> vektor diambil langsung dari layanan resmi/terbuka,
       disimpan di peramban 30 hari (simpanHari). potongKab: true = hanya fitur yang menyentuh wilayah KONFIG.peta.saringKe (5 kabupaten/kota).
       Bila data/data-sendiri.js berisi GeoJSON dengan kunci yang sama dengan id layer, data itu yang dipakai.
     belumAda: true -> layer ditampilkan sebagai slot kosong beserta cara mendapatkan datanya
  */
  grup: [
    {
      id: 'hidrologi', nama: 'Hidrologi', ikon: 'i-tetes', warna: '#0e9aa7', buka: true,
      catatan: 'Pos pantau, data semi-dinamis & raster hujan',
      layer: [
        {
          id: 'pda', nama: 'Pos Duga Air Ciliwung', jenis: 'titik', data: 'pda',
          sub: 'Pos Pantau (Statis)',
          simbol: { ikon: 'duga', warna: '#0b3d5c' },
          kolomNama: 'nama_pos',
          kolomPopup: ['sungai', 'wilayah', 'siaga3_cm', 'siaga2_cm', 'siaga1_cm', 'das_hulu_km2', 'ketelitian'],
          alias: {
            id_pos: 'ID pos', nama_pos: 'Nama pos', sungai: 'Sungai', wilayah: 'Wilayah',
            siaga3_cm: 'Siaga 3 mulai (cm)', siaga2_cm: 'Siaga 2 mulai (cm)', siaga1_cm: 'Siaga 1 mulai (cm)',
            sumber_batas: 'Sumber batas siaga', ketelitian: 'Ketelitian lokasi', ruas_HYRIV_ID: 'Ruas sungai terdekat', das_hulu_km2: 'Luas DAS hulu (km²)'
          },
          tautan: { teks: 'Lihat TMA terkini (Posko Banjir DSDA DKI)', url: 'https://poskobanjirdsda.jakarta.go.id/' },
          info: 'Dua pos pantau Sungai Ciliwung yang menjadi acuan peringatan banjir: Bendung Katulampa (Kota Bogor) dan Pos Depok di Jembatan Panus. Batas siaga mengikuti skema BPBD DKI Jakarta: Katulampa Siaga 3 mulai 80 cm, Siaga 2 mulai 150 cm, Siaga 1 di atas 200 cm; Depok Siaga 3 mulai 200 cm, Siaga 2 mulai 270 cm, Siaga 1 mulai 350 cm. Koordinat Katulampa masih perkiraan.'
        },
        {
          id: 'pch_dsda', nama: 'Pos Curah Hujan (Dinas SDA Jabar)', jenis: 'titik', eksternal: true,
          sub: 'Pos Pantau (Statis)',
          layanan: {
            tipe: 'arcgis', format: 'esri', nama: 'Dinas SDA Provinsi Jawa Barat (server ArcGIS Pemprov Jabar)',
            url: [4, 8, 6].map((n) => `https://arcgis.jabarprov.go.id/arcgis/rest/services/perangkat_daerah/DSDA/MapServer/${n}`),
            potongKab: true
          },
          atribusi: 'Pos hujan &amp; duga air: Dinas SDA Jawa Barat',
          simbol: { ikon: 'hujan', warna: '#0b6fb8' },
          kolomNama: 'NAMOBJ',
          info: 'Lokasi pos curah hujan milik Dinas Sumber Daya Air Jawa Barat (sumber yang sama dengan SISDA) di WS Ciliwung-Cisadane, Citarum, dan Cisadea-Cibareno, diambil langsung dari server ArcGIS Pemprov Jabar lalu disaring yang berada di Bodebek (Kabupaten Bogor, Kota Bogor, Kota Depok, Kota Bekasi, Kabupaten Bekasi). Yang tersedia untuk umum hanya lokasi dan atribut posnya, bukan nilai hujan hariannya. Bila gagal dimuat, server Pemprov Jabar sedang tidak bisa diakses dari jaringanmu.'
        },
        {
          id: 'pda_dsda', nama: 'Pos Duga Air (Dinas SDA Jabar)', jenis: 'titik', eksternal: true,
          sub: 'Pos Pantau (Statis)',
          layanan: {
            tipe: 'arcgis', format: 'esri', nama: 'Dinas SDA Provinsi Jawa Barat (server ArcGIS Pemprov Jabar)',
            url: [9, 13, 11].map((n) => `https://arcgis.jabarprov.go.id/arcgis/rest/services/perangkat_daerah/DSDA/MapServer/${n}`),
            potongKab: true
          },
          atribusi: 'Pos hujan &amp; duga air: Dinas SDA Jawa Barat',
          simbol: { ikon: 'duga', warna: '#13567a' },
          kolomNama: 'NAMOBJ',
          info: 'Lokasi pos duga air (tinggi muka air) milik Dinas Sumber Daya Air Jawa Barat di WS Ciliwung-Cisadane, Citarum, dan Cisadea-Cibareno, diambil langsung dari server ArcGIS Pemprov Jabar lalu disaring yang berada di Bodebek (Kabupaten Bogor, Kota Bogor, Kota Depok, Kota Bekasi, Kabupaten Bekasi). Yang tersedia untuk umum hanya lokasi dan atribut posnya. Bila gagal dimuat, server Pemprov Jabar sedang tidak bisa diakses dari jaringanmu.'
        },
        {
          id: 'titik_hujan', nama: 'Titik pantau hujan', jenis: 'titik',
          // GeoJSON mandiri (EPSG:4326), diekspor dari data/vektor.js lewat scripts/ekspor-lapisan.js
          url: 'data/lapisan/titik-hujan.geojson',
          // Salinan di data/vektor.js dipakai hanya bila halaman dibuka lewat file://
          cadanganLokal: 'titik_hujan',
          sub: 'Pos Pantau (Statis)',
          simbol: { ikon: 'hujan', warna: '#1976d2' },
          kolomNama: 'kecamatan',
          kolomId: 'id_titik',
          // Klik penanda menampilkan nilai hujan terbaru lewat ID titik yang sama.
          nilaiStasiun: true,
          judulFitur: (p) => `Titik hujan Kec. ${p.kecamatan}`,
          alias: { id_titik: 'ID titik', kecamatan: 'Kecamatan' },
          info: 'Satu titik di bagian tengah setiap kecamatan (titik yang paling jauh dari batasnya). Geometri diambil dari file GeoJSON mandiri; nilai curah hujan Open-Meteo diambil di titik-titik ini dan dihubungkan lewat ID titik. Ini titik kisi model, bukan pos hujan pengukuran.'
        },
        {
          id: 'titik_debit', nama: 'Titik pantau debit', jenis: 'titik', data: 'titik_debit',
          sub: 'Pos Pantau (Statis)',
          simbol: { ikon: 'duga', warna: '#5b6ee1' },
          kolomNama: 'nama_titik',
          alias: {
            id_titik: 'ID titik', nama_titik: 'Nama titik', sungai: 'Sungai', kecamatan: 'Kecamatan', das_hulu_km2: 'Luas DAS hulu (km²)',
            debit_rerata_hydrorivers: 'Debit rata-rata HydroRIVERS (m³/s)', orde: 'Orde Strahler', ruas_HYRIV_ID: 'ID ruas', MAIN_RIV: 'ID sungai utama'
          },
          info: 'Ruas paling hilir di dalam kabupaten dari enam sungai utama (luas DAS hulu di atas 150 km²), dipilih dari data sungaimu. Hanya Ciliwung yang diberi nama karena cocok dengan lokasi pos Katulampa; nama sungai lain bisa kamu isi sendiri di data/vektor.js (kolom sungai).'
        },
        {
          id: 'ch_kec', nama: 'Curah hujan 24 jam per kecamatan', jenis: 'pengukuran',
          sub: 'Data Semi-Dinamis',
          sumber: 'openmeteo-hujan', lokasi: 'titik_hujan', kolomId: 'id_titik',
          besaran: 'Curah hujan 24 jam terakhir', satuan: 'mm', klasifikasi: 'hujan',
          grafik: { jenis: 'batang', hari: 14, judul: 'Curah hujan harian, 14 hari terakhir' },
          info: 'Jumlah hujan 24 jam terakhir di titik tengah tiap kecamatan dari model cuaca Open-Meteo (gabungan beberapa model global). Ini estimasi model, bukan hasil alat ukur di pos hujan. Popup juga memuat prakiraan hujan besok dan lusa.'
        },
        {
          id: 'debit', nama: 'Debit sungai utama (GloFAS)', jenis: 'pengukuran',
          sub: 'Data Semi-Dinamis',
          sumber: 'glofas', lokasi: 'titik_debit', kolomId: 'id_titik', harian: true,
          besaran: 'Debit sungai simulasi', satuan: 'm³/s', klasifikasi: 'debit',
          grafik: { jenis: 'garis', hariLalu: 30, hariDepan: 14, judul: 'Debit 30 hari terakhir & prakiraan 14 hari' },
          info: 'Debit harian hasil simulasi GloFAS (Copernicus) dengan resolusi sekitar 5 km, diambil lewat Open-Meteo Flood API. API memilih sungai terbesar dalam radius 5 km dari titik, sehingga untuk sungai kecil nilainya bisa kurang tepat. Warna membandingkan debit hari ini dengan rata-rata 92 hari terakhir di titik yang sama; ini bukan status siaga resmi.'
        },
        {
          id: 'tma_pos', nama: 'Tinggi muka air (TMA) Ciliwung', jenis: 'pengukuran',
          sub: 'Data Semi-Dinamis',
          sumber: 'csv', csvVar: 'DATA_TMA', berkasIsi: 'data/tma.js', lokasi: 'pda', kolomId: 'id_pos',
          besaran: 'Tinggi muka air', satuan: 'cm', klasifikasi: 'tma',
          kolomSiaga: ['siaga3_cm', 'siaga2_cm', 'siaga1_cm'],
          grafik: { jenis: 'garis', jam: 48, judul: 'TMA 48 jam terakhir' },
          info: 'Tinggi muka air di Katulampa dan Depok. Data telemetri resmi tidak terbuka lewat API, jadi isi file data/tma.js (kolom id_pos, waktu, nilai) dengan bacaan dari Posko Banjir DSDA DKI atau BPBD DKI. Warna penanda mengikuti batas siaga tiap pos.'
        },
        {
          id: 'ch_lalu', nama: 'Curah hujan 7 hari terakhir', jenis: 'raster', sumber: 'openmeteo-kisi', bagian: 'lalu',
          sub: 'Data Dinamis (Raster)',
          opasitas: 0.75, legenda: 'hujanRaster',
          info: 'Peta curah hujan harian 7 hari terakhir dari model cuaca Open-Meteo, dihitung di 70 titik kisi 0,1° lalu dihaluskan (interpolasi bilinear) dan dipotong mengikuti batas kabupaten. Ini estimasi model, bukan citra satelit.'
        },
        {
          id: 'ch_prediksi', nama: 'Prediksi curah hujan 7 hari', jenis: 'raster', sumber: 'openmeteo-kisi', bagian: 'prediksi',
          sub: 'Data Dinamis (Raster)',
          opasitas: 0.75, legenda: 'hujanRaster', waktuAwal: 'awal',
          info: 'Prakiraan curah hujan harian hari ini sampai 7 hari ke depan dari model cuaca Open-Meteo, dengan cara pembuatan peta yang sama. Makin jauh harinya, makin besar ketidakpastiannya.'
        },
        {
          id: 'ch_satelit', nama: 'Hujan satelit GPM IMERG (1 hari)', jenis: 'raster', sumber: 'arcgis', eksternal: true,
          sub: 'Data Dinamis (Raster)',
          url: 'https://maps.disasters.nasa.gov/ags03/rest/services/GPM_NRT/GPM_NRT_1day/ImageServer',
          batas: [[-6.85, 106.35], [-6.25, 107.25]], opasitas: 0.7,
          waktu: [{ label: 'Akumulasi 1 hari terakhir' }],
          info: 'Estimasi hujan 1 hari dari satelit GPM IMERG Early Run (NASA), diambil langsung dari layanan ImageServer NASA Disasters. Warnanya mengikuti layanan NASA (hijau ke merah = makin lebat), resolusinya sekitar 10 km. Layanan ini milik pihak luar: bila gambarnya tidak muncul, layanan sedang tidak tersedia.'
        }
      ]
    },
    {
      id: 'petadasar', nama: 'Peta Dasar', ikon: 'i-peta', warna: '#1976d2', buka: false,
      catatan: 'Batas wilayah, sungai, DAS, WS, situ & irigasi',
      layer: [
        {
          id: 'sungai', nama: 'Jaringan Sungai', jenis: 'garis', data: 'sungai', aktif: true,
          simbol: { warna: '#1565d8', tebal: 2 },
          // Supaya jalur sungai menonjol:
          //  1. tebal & warna bertingkat menurut orde Strahler (makin besar orde, makin tebal dan gelap)
          //  2. halo: garis tepi putih di bawah sungai, supaya terbaca di atas peta dasar apa pun
          //  3. skalaZoom: garis ikut menebal saat peta diperbesar
          gayaFitur: (p) => {
            const o = Number(p.ORD_STRA) || 1;
            if (o >= 4) return { weight: o >= 5 ? 5.5 : 4.5, color: '#0a3d91', opacity: 1 };
            if (o === 3) return { weight: 3, color: '#1565d8', opacity: 1 };
            return { weight: o === 2 ? 1.9 : 1.4, color: '#4a90e8', opacity: 1 };
          },
          halo: { warna: '#ffffff', tebal: 3, opasitas: 0.9 },
          skalaZoom: true,
          legendaGaris: [
            { label: 'Sungai utama (orde 4–5)', warna: '#0a3d91', tebal: 5 },
            { label: 'Sungai sedang (orde 3)', warna: '#1565d8', tebal: 3 },
            { label: 'Anak sungai (orde 1–2)', warna: '#4a90e8', tebal: 1.6 }
          ],
          judulFitur: (p) => (p.DAS ? `Ruas sungai ${p.DAS} · orde ${p.ORD_STRA}` : `Ruas sungai orde ${p.ORD_STRA}`),
          kolomPopup: ['DAS', 'kecamatan_ruas', 'wilayah_ruas', 'kecamatan_das', 'wilayah_das', 'ORD_STRA', 'LENGTH_KM', 'DIS_AV_CMS', 'UPLAND_SKM', 'HYRIV_ID'],
          alias: {
            DAS: 'DAS (dari data situ SIGI)', kecamatan_ruas: 'Kecamatan dilewati ruas ini', wilayah_ruas: 'Kabupaten/kota dilewati ruas ini',
            kecamatan_das: 'Kecamatan dilalui sungai-sungai DAS ini (Kab. Bogor)', wilayah_das: 'Kabupaten/kota Bodebek dalam DAS ini (menurut lokasi situ)',
            HYRIV_ID: 'ID ruas', NEXT_DOWN: 'ID ruas hilir', MAIN_RIV: 'ID sungai utama',
            ORD_STRA: 'Orde Strahler', ORD_CLAS: 'Orde klasik', ORD_FLOW: 'Kelas debit',
            LENGTH_KM: 'Panjang ruas (km)', DIS_AV_CMS: 'Debit rata-rata model (m³/s)',
            UPLAND_SKM: 'Luas DAS hulu (km²)', CATCH_SKM: 'Luas tangkapan ruas (km²)',
            DIST_UP_KM: 'Jarak ke hulu (km)', DIST_DN_KM: 'Jarak ke muara (km)', HYBAS_L12: 'ID HydroBASINS lv.12'
          },
          info: 'Jaringan sungai Kabupaten Bogor (file GeoJSON milikmu, format HydroRIVERS): orde sungai, panjang ruas, luas DAS hulu, dan debit rata-rata jangka panjang hasil model (bukan pengukuran). HydroRIVERS tidak memuat nama sungai, jadi tiap ruas diberi nama DAS-nya: nama DAS diambil dari situ SIGI terdekat (kolom das_name), dan dipakai hanya bila minimal 5 situ dan 70% di antaranya sepakat. Kecamatan dan kabupaten/kota yang dilewati dihitung dari batas kecamatan dan batas kabupaten (lubang di tengah = Kota Bogor). Data sungai berhenti di batas Kabupaten Bogor, jadi wilayah DAS di luar kabupaten (Depok, Bekasi) dibaca dari lokasi situ di DAS yang sama. Ruas di timur dan barat kabupaten belum diketahui DAS-nya karena tidak ada situ di sana.'
        },
        {
          id: 'label_sungai', nama: 'Label nama DAS', jenis: 'titik', data: 'label_sungai', aktif: true, labelSaja: true,
          kolomNama: 'nama',
          alias: { nama: 'Nama DAS', sudut: 'Sudut tulisan (°)', dukungan: 'Dukungan data', wilayah_das: 'Kabupaten/kota Bodebek dalam DAS' },
          info: 'Tulisan nama DAS di sepanjang sungai. Yang ditulis adalah nama DAS, bukan nama alur sungai, karena data sungai (HydroRIVERS) tidak memuat nama. Contohnya, label "DAS Cisadane" bisa berada di anak sungainya. Nama DAS berasal dari kolom das_name pada data situ SIGI yang terdekat dengan tiap sistem sungai.'
        },
        {
          id: 'peta_cetak', nama: 'Peta Lokasi Situ Bodebek (peta cetak)', jenis: 'raster', sumber: 'gambar', aktif: true,
          pane: 'cetak', opasitas: 0.65,   // atur lewat penggeser di panel
          // batas gambar hasil georeferensi foto peta cetak: [[selatan, barat], [utara, timur]]
          batas: [[-6.82072, 106.31705], [-5.94514, 107.48087]],
          waktu: [{ label: 'hasil georeferensi foto', url: 'data/peta-situ-bodebek.png' }],
          keteranganLegenda: 'Garis biru muda = sungai pada peta cetak; garis abu-abu = batas wilayah, simbol situ & kota, dan tulisan. Posisinya umumnya bergeser 0,1–0,5 km dari batas resmi BIG.',
          info: 'Peta Lokasi Situ di Bodebek dari dokumen Inventarisasi Situ Bodebek (WS Ciliwung–Cisadane), difoto lalu digeoreferensi: perspektif foto diluruskan memakai empat sudut bingkai peta, kemudian diselaraskan dengan batas resmi 5 kabupaten/kota dari BIG memakai model yang bisa mengikuti sedikit lengkungan kertas. Diukur terhadap batas BIG: selisih median 171 m, dan 80% titik batas berada dalam 541 m (paling tepat di Kab. Bogor dan Kota Bogor ±110 m, paling longgar di Kab. Bekasi ±315 m). Garis sungai pada gambar diwarnai biru secara otomatis (garis yang berimpit dengan batas BIG atau tepi luar peta, simbol, dan tulisan tetap abu-abu), jadi bisa ada potongan pendek yang warnanya keliru. Layer ini hanya gambar acuan: tidak bisa diklik dan tidak masuk tabel. Geser pengatur kecerahan untuk menebalkan atau memudarkannya.'
        },
        {
          id: 'batas_bodebek', nama: 'Batas Kabupaten/Kota Bodebek (BIG)', jenis: 'poligon', aktif: true,
          pane: 'batas', topeng: true, latar: true, label: true, labelKelas: 'label-wilayah', labelDalam: true,
          layanan: {
            tipe: 'arcgis', nama: 'Badan Informasi Geospasial (BIG), Batas Wilayah Kabupaten/Kota 1:50.000',
            url: 'https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/Administrasi_AR_KabKota_50K/MapServer/0',
            where: "WADMKK IN ('Bogor','Kota Bogor','Kota Depok','Kota Bekasi','Bekasi') AND WADMPR = 'Jawa Barat'",
            kolom: 'WADMKK,WADMPR,KDPKAB,LUASWH', sederhana: 0.0001,          // ±11 m
            bbox: [106.38, -6.82, 107.33, -5.90]                                // seluruh Bodebek
          },
          // bila server BIG tidak terjangkau dan belum ada salinan di browser: pakai batas Kab. Bogor milikmu
          cadanganData: { kunci: 'batas_kab', nama: 'file batas Kab. Bogor milikmu', ubah: (p) => ({ WADMKK: 'Bogor', WADMPR: 'Jawa Barat', LUASWH: p.luas_km2 }) },
          atribusi: 'Batas wilayah: Badan Informasi Geospasial (BIG)',
          ubahAtribut: (p) => ({ ...p, nama: /^Kota /i.test(p.WADMKK || '') ? p.WADMKK : `Kabupaten ${p.WADMKK}` }),
          kolomNama: 'nama',
          simbol: { warna: '#97a3ab', tebal: 1.8, isi: false },
          // pola garis tiap wilayah (seperti legenda peta cetak), tetap abu-abu supaya menjadi latar
          gayaFitur: (p) => ({
            'Kabupaten Bogor': { dashArray: null, weight: 2.1 },
            'Kota Bogor': { dashArray: '9 3 2 3', weight: 1.7 },
            'Kota Depok': { dashArray: '7 4', weight: 1.7 },
            'Kota Bekasi': { dashArray: '2 3', weight: 1.9 },
            'Kabupaten Bekasi': { dashArray: '12 4 2 4 2 4', weight: 2.1 }
          }[p.nama] || {}),
          legendaGaris: [
            { label: 'Kabupaten Bogor', warna: '#97a3ab', tebal: 2.1 },
            { label: 'Kota Bogor', warna: '#97a3ab', tebal: 1.7, putus: '9 3 2 3' },
            { label: 'Kota Depok', warna: '#97a3ab', tebal: 1.7, putus: '7 4' },
            { label: 'Kota Bekasi', warna: '#97a3ab', tebal: 1.9, putus: '2 3' },
            { label: 'Kabupaten Bekasi', warna: '#97a3ab', tebal: 2.1, putus: '12 4 2 4 2 4' }
          ],
          judulFitur: (p) => p.nama,
          kolomPopup: ['KDPKAB', 'LUASWH', 'WADMPR'],
          alias: { nama: 'Kabupaten/kota', WADMKK: 'Nama (BIG)', WADMPR: 'Provinsi', KDPKAB: 'Kode BPS', LUASWH: 'Luas wilayah (km²)' },
          info: 'Batas resmi 5 kabupaten/kota Bodebek dari Badan Informasi Geospasial (BIG), layanan Batas Wilayah Kabupaten/Kota skala 1:50.000 (geoservices.big.go.id), diambil langsung saat dinyalakan dan disimpan di peramban 30 hari. Garis ditampilkan dengan penyederhanaan ±11 m, jauh lebih teliti daripada peta cetak. Area di luar Bodebek dibuat pudar. Untuk menyimpannya permanen: klik Unduh GeoJSON di bawah, lalu tempel ke data/data-sendiri.js pada kunci batas_bodebek. Bila server BIG tidak terjangkau, layer ini memakai file batas Kab. Bogor milikmu sebagai cadangan.'
        },
        {
          id: 'kecamatan_bodebek', nama: 'Batas & Nama Kecamatan Bodebek (BIG)', jenis: 'poligon', aktif: true,
          pane: 'batas', latar: true, label: true,
          layanan: {
            tipe: 'arcgis', nama: 'Badan Informasi Geospasial (BIG), Batas Wilayah Kecamatan',
            url: 'https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/BATAS_KECAMATAN_AR/MapServer/0',
            where: "WADMKK IN ('Bogor','Kota Bogor','Kota Depok','Kota Bekasi','Bekasi') AND WADMPR = 'Jawa Barat'",
            kolom: 'WADMKC,WADMKK,LUASWH', sederhana: 0.0002,                  // ±22 m
            bbox: [106.38, -6.82, 107.33, -5.90]
          },
          cadanganData: { kunci: 'kecamatan', nama: 'file kecamatan Kab. Bogor milikmu', ubah: (p) => ({ WADMKK: 'Bogor', LUASWH: p.luas_km2 }) },
          atribusi: 'Batas wilayah: Badan Informasi Geospasial (BIG)',
          ubahAtribut: (p) => ({ ...p, kabkota: /^Kota /i.test(p.WADMKK || '') ? p.WADMKK : `Kabupaten ${p.WADMKK}` }),
          simbol: { warna: '#d5dce1', tebal: 0.7, isi: '#1976d2', opasitasIsi: 0 },   // abu sangat muda, nyaris samar
          kolomNama: 'WADMKC',
          judulFitur: (p) => `Kecamatan ${p.WADMKC}`,
          kolomPopup: ['kabkota', 'LUASWH'],
          alias: { WADMKC: 'Nama kecamatan', kabkota: 'Kabupaten/kota', LUASWH: 'Luas wilayah (km²)' },
          info: '92 kecamatan di Bodebek (Kab. Bogor 40, Kota Bogor 6, Kota Depok 11, Kota Bekasi 12, Kab. Bekasi 23) dari Badan Informasi Geospasial (BIG), diambil langsung saat dinyalakan dan disimpan di peramban 30 hari; ditampilkan dengan penyederhanaan ±22 m. Nama kecamatan muncul mulai zoom 11. Untuk menyimpannya permanen: Unduh GeoJSON, lalu tempel ke data/data-sendiri.js pada kunci kecamatan_bodebek.'
        },
        {
          // file milikmu: tetap dipakai di balik layar (penyaring layanan, potongan raster hujan, cadangan batas BIG)
          id: 'batas_kab', nama: 'Batas Kab. Bogor (file milikmu)', jenis: 'poligon', data: 'batas_kab',
          pane: 'batas', latar: true,   // latar: hanya konteks, tanpa efek sorot/tooltip
          simbol: { warna: '#aeb8bf', tebal: 1.6, isi: false },   // abu terang: cukup untuk tahu batas wilayah
          judulFitur: () => 'Kabupaten Bogor',
          kolomPopup: ['luas_km2'],
          alias: { KAB_KOTA: 'Nama', luas_km2: 'Luas dari peta (km²)' },
          info: 'Batas administrasi Kabupaten Bogor (file GeoJSON milikmu). Lubang di tengah adalah Kota Bogor. Area di luar kabupaten dibuat pudar supaya wilayah kajian menonjol.'
        },
        {
          id: 'kecamatan', nama: 'Kecamatan Kab. Bogor (file milikmu)', jenis: 'poligon', data: 'kecamatan',
          pane: 'batas', label: true, latar: true,
          simbol: { warna: '#d5dce1', tebal: 0.7, isi: '#1976d2', opasitasIsi: 0 },   // abu sangat muda, nyaris samar
          kolomNama: 'WADMKC',
          judulFitur: (p) => `Kecamatan ${p.WADMKC}`,
          kolomPopup: ['luas_km2'],
          alias: { WADMKC: 'Nama kecamatan', luas_km2: 'Luas dari peta (km²)' },
          info: 'Batas 40 kecamatan di Kabupaten Bogor (file GeoJSON milikmu). Nama kecamatan muncul saat peta di-zoom lebih dekat.'
        },
        {
          id: 'ws', nama: 'Wilayah Sungai (WS)', jenis: 'poligon',
          layanan: {
            tipe: 'arcgis', nama: 'Peta Wilayah Sungai Kementerian PUPR (SIGI)',
            url: 'https://sigi.pu.go.id/serverpu/rest/services/Hosted/ws3/FeatureServer/0',
            kolom: 'nmws,kodews,nmbalai', sederhana: 0.002, potongKab: true
          },
          atribusi: 'WS &amp; situ: Kementerian PUPR (SIGI)',
          simbol: { warna: '#7b5cd6', isi: '#7b5cd6', opasitasIsi: 0.05, tebal: 2.5, putus: '8 6' },
          ubahAtribut: (p) => ({ ...p, nmbalai: rapikan(p.nmbalai) }),
          kolomNama: 'nmws',
          judulFitur: (p) => rapikan(p.nmws),
          alias: { nmws: 'Nama WS', kodews: 'Kode WS', nmbalai: 'Balai pengelola' },
          info: 'Batas wilayah sungai (satuan pengelolaan sumber daya air) dari Kementerian PUPR, diambil langsung dari portal SIGI. Ditampilkan WS yang menyentuh Bodebek (Kabupaten Bogor, Kota Bogor, Kota Depok, Kota Bekasi, Kabupaten Bekasi).'
        },
        {
          id: 'das', nama: 'Daerah Aliran Sungai (DAS)', jenis: 'poligon',
          // dua sumber resmi; bila yang pertama gagal, otomatis mencoba yang kedua
          layanan: {
            tipe: 'arcgis', format: 'esri', nama: 'Batas DAS 1:50.000 (Satu Peta Jabar, sumber KLHK)',
            url: 'https://satupeta.jabarprov.go.id/arcgis/rest/services/tematik/Sebaran_Bangunan_di_Atas_Sungai/MapServer/1',
            kolom: 'KODE_DAS,NAMA_DAS', sederhana: 0.001, potongKab: true,
            cadangan: [{
              tipe: 'arcgis', nama: 'Klasifikasi DAS KLHK (layanan InaRISK BNPB)',
              url: 'https://gis.bnpb.go.id/server/rest/services/inarisk/Klasifikasi_DAS_KLHK/MapServer/0',
              kolom: 'NAMA_DAS,KODE_DAS,KRITERIA,BPDASHL,LUAS_HA', sederhana: 0.002, potongKab: true
            }]
          },
          atribusi: 'DAS: KLHK (Satu Peta Jabar / InaRISK BNPB)',
          simbol: { warna: '#2a9d8f', isi: '#2a9d8f', opasitasIsi: 0.07, tebal: 2 },
          // DAS yang daya dukungnya harus dipulihkan diberi warna jingga
          gayaFitur: (p) => (/pulih/i.test(p.KRITERIA || '') ? { color: '#d9822b', fillColor: '#f4a259' } : {}),
          legendaGaris: [
            { label: 'DAS dipertahankan', warna: '#2a9d8f', tebal: 3 },
            { label: 'DAS dipulihkan', warna: '#d9822b', tebal: 3 }
          ],
          ubahAtribut: (p) => (p.BPDASHL ? { ...p, BPDASHL: rapikan(p.BPDASHL) } : p),
          kolomNama: 'NAMA_DAS',
          judulFitur: (p) => (/^das\b/i.test(p.NAMA_DAS || '') ? rapikan(p.NAMA_DAS) : `DAS ${rapikan(p.NAMA_DAS)}`),
          alias: { NAMA_DAS: 'Nama DAS', KODE_DAS: 'Kode DAS', KRITERIA: 'Klasifikasi KLHK', BPDASHL: 'Balai pengelola (BPDASHL)', LUAS_HA: 'Luas seluruh DAS (ha)' },
          info: 'Batas daerah aliran sungai resmi KLHK, diambil langsung dari server Satu Peta Jawa Barat (skala 1:50.000). Bila server itu tidak bisa diakses, data diambil dari layanan InaRISK BNPB yang juga memuat klasifikasi DAS (dipulihkan atau dipertahankan daya dukungnya). Yang ditampilkan hanya DAS yang menyentuh Bodebek (Kabupaten Bogor, Kota Bogor, Kota Depok, Kota Bekasi, Kabupaten Bekasi). Kedua server kadang sibuk: bila gagal, matikan lalu nyalakan lagi layer ini beberapa saat kemudian.'
        },
        {
          id: 'situ', nama: 'Situ', jenis: 'titik', data: 'situ', aktif: true,
          atribusi: 'Situ: Kementerian PUPR (SIGI)',
          simbol: { ikon: 'situ', warna: '#0e7cc4', ukuran: 14 },   // kecil supaya 136 titik tidak menutupi sungai
          // teks dari SIGI berhuruf kapital semua; dirapikan supaya enak dibaca
          //   SIGI menulis kabupaten tanpa awalan ('BOGOR', 'BEKASI') dan kota dengan 'KOTA ...'
          ubahAtribut: (p) => ({
            ...p,
            ...Object.fromEntries(['name', 'kecamatan', 'kelurahan', 'das_name', 'pengelola_name'].filter((k) => k in p).map((k) => [k, rapikan(String(p[k] ?? '').trim())])),
            ...('kabupaten' in p ? { kabupaten: /^KOTA /i.test(p.kabupaten) ? rapikan(p.kabupaten) : `Kabupaten ${rapikan(p.kabupaten)}` } : {})
          }),
          kolomNama: 'name',
          judulFitur: (p) => rapikan(p.name),
          alias: { name: 'Nama', kabupaten: 'Kabupaten/kota', kecamatan: 'Kecamatan', kelurahan: 'Desa/kelurahan', das_name: 'DAS', ws_name: 'Wilayah sungai', kewenangan: 'Kewenangan', pengelola_name: 'Pengelola', ref_id: 'Kode SIGI' },
          info: '136 situ di Bodebek (Kab. Bogor 89, Kota Bogor 7, Kota Depok 26, Kota Bekasi 5, Kab. Bekasi 9) dalam WS Ciliwung–Cisadane, dari inventaris Kementerian PUPR (portal SIGI) yang diunduh 1 Desember 2026 dan disimpan di data/vektor.js. Dokumen Inventarisasi Situ Bodebek mencatat 150 situ, jadi selisihnya perlu dicek ke instansi. Data berupa titik, bukan batas genangan.'
        },
        {
          id: 'irigasi', nama: 'Daerah Irigasi (PUPR)', jenis: 'ubin',
          url: 'https://sigi.pu.go.id/serverpu/rest/services/Hosted/Daerah_Irigasi_Indonesia/MapServer/tile/{z}/{y}/{x}',
          opasitas: 0.85, atribusi: 'Daerah irigasi: Kementerian PUPR (SIGI)',
          legendaKotak: [
            { label: 'DI baku', warna: '#e7f2cb' },
            { label: 'DI fungsional', warna: '#e3d2f7' },
            { label: 'DI potensial', warna: '#e5c7f2' }
          ],
          info: 'Sebaran daerah irigasi (DI baku, fungsional, dan potensial) dari Kementerian PUPR, ditampilkan sebagai gambar peta (ubin) langsung dari portal SIGI. Layanan ini hanya menyediakan gambar, jadi tidak bisa diklik atau ditampilkan di tabel.'
        },
        {
          id: 'saluran', nama: 'Saluran irigasi (OpenStreetMap)', jenis: 'garis',
          layanan: {
            tipe: 'overpass', nama: 'OpenStreetMap lewat Overpass API',
            url: ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'],
            kueri: ['way["waterway"="canal"]', 'way["waterway"="ditch"]["name"]'],
            potongKab: true
          },
          atribusi: 'Saluran: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
          simbol: { warna: '#0e9aa7', tebal: 2.2, putus: '6 4' },
          kolomNama: 'name',
          judulFitur: (p) => p.name || 'Saluran tanpa nama',
          alias: { osm_id: 'ID OSM', name: 'Nama', waterway: 'Jenis (tag OSM)' },
          info: 'Saluran irigasi dan kanal yang dipetakan relawan OpenStreetMap (waterway=canal, ditambah ditch yang bernama). Kelengkapannya tergantung pemetaan relawan, jadi bisa ada saluran yang belum tergambar. Server Overpass gratis sering penuh atau lambat (bisa lebih dari 1 menit); bila gagal, coba nyalakan lagi beberapa saat kemudian. Setelah berhasil sekali, datanya disimpan di peramban 30 hari.'
        }
      ]
    }
  ],

  /* ---------- Katalog data (F-A, F-C, F-E) ----------
     Metadata ringkas untuk setiap layer. Dipakai dialog "Katalog data",
     dialog keterangan layer, dan pembuatan catalog.json.
     Nilai yang tidak diketahui ditulis apa adanya, tidak dikarang. */
  katalogInfo: {
    versi: '1.0.0',
    dibuat: '2026-12-03',
    judul: 'Katalog data WebGIS Hidrologi Bodebek',
    catatan: 'Katalog ini merangkum metadata layer yang tersedia di aplikasi. Nilai yang tidak diketahui ditulis "Tidak tersedia" dan tidak diisi dengan perkiraan.'
  },

  katalog: {
    pda: {
      slug: 'pos-duga-air-ciliwung',
      deskripsi: 'Lokasi dua pos duga air Ciliwung (Katulampa dan Depok) beserta batas siaga.',
      satuan: 'cm',
      instansi: 'BPBD DKI Jakarta (batas siaga); data/tma.js (input manual)',
      frekuensi: 'Statis untuk lokasi; nilai TMA manual',
      diperbarui: 'Mengikuti isi data/tma.js',
      lisensi: 'Tidak dinyatakan',
      publik: true,
      geometri: 'Point',
      status: 'sebagian',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'BPBD DKI Jakarta / Posko Banjir DSDA DKI (rujukan)', kualitas: 'raw', observasi: 'Waktu pada data/tma.js', diambil: 'Saat halaman dimuat' },
      catatan: 'Nilai TMA resmi tidak tersedia lewat API terbuka; isi manual di data/tma.js.'
    },
    pch_dsda: {
      slug: 'pos-curah-hujan-dsda-jabar',
      deskripsi: 'Lokasi pos curah hujan Dinas SDA Jawa Barat yang berada di Bodebek.',
      satuan: null,
      instansi: 'Dinas Sumber Daya Air Provinsi Jawa Barat',
      frekuensi: 'Statis (atribut pos)',
      diperbarui: 'Mengikuti layanan ArcGIS DSDA',
      lisensi: 'Sesuai ketentuan Pemprov Jawa Barat',
      publik: true,
      geometri: 'Point',
      status: 'sebagian',
      ekspor: ['geojson'],
      provenansi: { sumber: 'ArcGIS Dinas SDA Jawa Barat', kualitas: 'raw', observasi: 'Atribut pos', diambil: 'Saat layer dinyalakan; cache 30 hari' },
      catatan: 'Hanya lokasi dan atribut pos yang tersedia publik, bukan nilai hujan harian.'
    },
    pda_dsda: {
      slug: 'pos-duga-air-dsda-jabar',
      deskripsi: 'Lokasi pos duga air Dinas SDA Jawa Barat yang berada di Bodebek.',
      satuan: null,
      instansi: 'Dinas Sumber Daya Air Provinsi Jawa Barat',
      frekuensi: 'Statis (atribut pos)',
      diperbarui: 'Mengikuti layanan ArcGIS DSDA',
      lisensi: 'Sesuai ketentuan Pemprov Jawa Barat',
      publik: true,
      geometri: 'Point',
      status: 'sebagian',
      ekspor: ['geojson'],
      provenansi: { sumber: 'ArcGIS Dinas SDA Jawa Barat', kualitas: 'raw', observasi: 'Atribut pos', diambil: 'Saat layer dinyalakan; cache 30 hari' },
      catatan: 'Hanya lokasi dan atribut pos yang tersedia publik, bukan nilai TMA harian.'
    },
    titik_hujan: {
      slug: 'titik-pantau-hujan-kecamatan',
      deskripsi: 'Satu titik tengah kecamatan untuk pengambilan estimasi hujan Open-Meteo.',
      satuan: 'mm',
      instansi: 'Turunan batas kecamatan BIG; nilai dari Open-Meteo',
      frekuensi: 'Statis (geometri); nilai mengikuti Open-Meteo',
      diperbarui: 'Geometri: data/lapisan/titik-hujan.geojson; nilai: saat halaman dibuka',
      lisensi: 'CC BY 4.0 (Open-Meteo)',
      publik: true,
      geometri: 'Point',
      status: 'sebagian',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'Open-Meteo Forecast API', kualitas: 'estimated', observasi: 'Jam model (WIB)', diambil: 'Saat halaman dibuka; cache 30 menit' },
      catatan: 'Bukan stasiun pengukuran; ini titik kisi model di tengah kecamatan.'
    },
    titik_debit: {
      slug: 'titik-pantau-debit-sungai',
      deskripsi: 'Titik simulasi debit di ruas sungai utama, dipilih dari data HydroRIVERS.',
      satuan: 'm³/s',
      instansi: 'HydroRIVERS (geometri); GloFAS Copernicus (nilai)',
      frekuensi: 'Statis (geometri); nilai harian',
      diperbarui: 'Geometri: data/vektor.js; nilai: saat halaman dibuka',
      lisensi: 'HydroRIVERS; Copernicus (atribusi)',
      publik: true,
      geometri: 'Point',
      status: 'sebagian',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'GloFAS v4 Copernicus via Open-Meteo', kualitas: 'estimated', observasi: 'Tanggal model (harian)', diambil: 'Saat halaman dibuka; cache 30 menit' },
      catatan: 'Bukan stasiun pengukuran; nilai adalah simulasi model.'
    },
    ch_kec: {
      slug: 'curah-hujan-24-jam-kecamatan',
      deskripsi: 'Estimasi curah hujan 24 jam terakhir di titik tengah setiap kecamatan.',
      satuan: 'mm',
      instansi: 'Open-Meteo Forecast API',
      frekuensi: 'Setiap 30 menit (cache)',
      diperbarui: 'Saat halaman dibuka',
      lisensi: 'CC BY 4.0',
      publik: true,
      geometri: 'Point (nilai per titik)',
      status: 'sebagian',
      ekspor: ['csv'],
      provenansi: { sumber: 'Open-Meteo Forecast API', kualitas: 'estimated', observasi: 'Jam model (WIB)', diambil: 'Saat halaman dibuka; cache 30 menit' },
      catatan: 'Estimasi model, bukan hasil alat ukur di pos hujan.'
    },
    debit: {
      slug: 'debit-sungai-utama-glofas',
      deskripsi: 'Debit sungai simulasi GloFAS untuk enam sungai utama.',
      satuan: 'm³/s',
      instansi: 'GloFAS v4 Copernicus via Open-Meteo Flood API',
      frekuensi: 'Harian; cache 30 menit',
      diperbarui: 'Saat halaman dibuka',
      lisensi: 'Copernicus (atribusi)',
      publik: true,
      geometri: 'Point (nilai per titik)',
      status: 'sebagian',
      ekspor: ['csv'],
      provenansi: { sumber: 'GloFAS v4 Copernicus via Open-Meteo', kualitas: 'estimated', observasi: 'Tanggal model (harian)', diambil: 'Saat halaman dibuka; cache 30 menit' },
      catatan: 'Simulasi model, bukan status siaga resmi.'
    },
    tma_pos: {
      slug: 'tinggi-muka-air-ciliwung',
      deskripsi: 'Tinggi muka air Katulampa dan Depok dari file manual.',
      satuan: 'cm',
      instansi: 'BPBD DKI Jakarta (rujukan); data/tma.js (input manual)',
      frekuensi: 'Manual',
      diperbarui: 'Mengikuti isi data/tma.js',
      lisensi: 'Tidak dinyatakan',
      publik: true,
      geometri: 'Point (nilai per titik)',
      status: 'sebagian',
      ekspor: ['csv'],
      provenansi: { sumber: 'Input manual data/tma.js (rujukan BPBD DKI)', kualitas: 'raw', observasi: 'Waktu pada baris CSV', diambil: 'Saat halaman dimuat' },
      catatan: 'Data telemetri resmi tidak tersedia lewat API terbuka.'
    },
    ch_lalu: {
      slug: 'curah-hujan-7-hari-terakhir',
      deskripsi: 'Raster estimasi curah hujan harian 7 hari terakhir.',
      satuan: 'mm/hari',
      instansi: 'Open-Meteo Forecast API',
      frekuensi: 'Harian; cache 30 menit',
      diperbarui: 'Saat halaman dibuka',
      lisensi: 'CC BY 4.0',
      publik: true,
      geometri: 'Raster',
      status: 'sebagian',
      ekspor: [],
      provenansi: { sumber: 'Open-Meteo Forecast API', kualitas: 'estimated', observasi: 'Tanggal model', diambil: 'Saat halaman dibuka; cache 30 menit' },
      catatan: 'Estimasi model yang diinterpolasi, bukan citra satelit.'
    },
    ch_prediksi: {
      slug: 'prediksi-curah-hujan-7-hari',
      deskripsi: 'Raster prakiraan curah hujan harian sampai 7 hari ke depan.',
      satuan: 'mm/hari',
      instansi: 'Open-Meteo Forecast API',
      frekuensi: 'Harian; cache 30 menit',
      diperbarui: 'Saat halaman dibuka',
      lisensi: 'CC BY 4.0',
      publik: true,
      geometri: 'Raster',
      status: 'sebagian',
      ekspor: [],
      provenansi: { sumber: 'Open-Meteo Forecast API', kualitas: 'estimated', observasi: 'Tanggal model', diambil: 'Saat halaman dibuka; cache 30 menit' },
      catatan: 'Prakiraan model; ketidakpastian meningkat untuk hari yang lebih jauh.'
    },
    ch_satelit: {
      slug: 'hujan-satelit-gpm-imerg',
      deskripsi: 'Estimasi hujan 1 hari dari satelit GPM IMERG Early Run.',
      satuan: 'mm/hari',
      instansi: 'NASA GPM IMERG Early Run',
      frekuensi: 'Harian (layanan NASA)',
      diperbarui: 'Mengikuti layanan NASA',
      lisensi: 'NASA open data',
      publik: true,
      geometri: 'Raster',
      status: 'sebagian',
      ekspor: [],
      provenansi: { sumber: 'NASA GPM IMERG Early Run', kualitas: 'estimated', observasi: 'Akumulasi 1 hari terakhir', diambil: 'Langsung dari layanan NASA' },
      catatan: 'Citra hujan satelit, bukan citra cuaca umum.'
    },
    sungai: {
      slug: 'jaringan-sungai',
      deskripsi: 'Jaringan sungai HydroRIVERS di wilayah kajian.',
      satuan: null,
      instansi: 'HydroRIVERS (data pengguna)',
      frekuensi: 'Statis',
      diperbarui: 'Sesuai data/vektor.js',
      lisensi: 'Milik pengguna',
      publik: true,
      geometri: 'LineString',
      status: 'tersedia',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'HydroRIVERS', kualitas: 'raw', observasi: 'Atribut ruas sungai', diambil: 'Saat halaman dimuat' },
      catatan: 'Data tidak memuat nama sungai; label memakai nama DAS.'
    },
    label_sungai: {
      slug: 'label-nama-das',
      deskripsi: 'Label nama DAS di sepanjang jaringan sungai.',
      satuan: null,
      instansi: 'Turunan HydroRIVERS dan situ SIGI',
      frekuensi: 'Statis',
      diperbarui: 'Sesuai data/vektor.js',
      lisensi: 'Milik pengguna',
      publik: true,
      geometri: 'Point (label)',
      status: 'tersedia',
      ekspor: ['geojson'],
      provenansi: { sumber: 'Turunan HydroRIVERS dan situ SIGI', kualitas: 'raw', observasi: 'Atribut label', diambil: 'Saat halaman dimuat' },
      catatan: 'Label adalah nama DAS, bukan nama alur sungai.'
    },
    peta_cetak: {
      slug: 'peta-lokasi-situ-bodebek',
      deskripsi: 'Peta cetak Inventarisasi Situ Bodebek hasil georeferensi.',
      satuan: null,
      instansi: 'Dokumen Inventarisasi Situ Bodebek',
      frekuensi: 'Statis',
      diperbarui: 'Sesuai dokumen sumber',
      lisensi: 'Tidak dinyatakan',
      publik: true,
      geometri: 'Raster (gambar)',
      status: 'sebagian',
      ekspor: [],
      provenansi: { sumber: 'Dokumen Inventarisasi Situ Bodebek', kualitas: 'raw', observasi: 'Peta cetak', diambil: 'Saat halaman dimuat' },
      catatan: 'Posisi dapat bergeser sekitar 0,1–0,5 km dari batas resmi.'
    },
    batas_bodebek: {
      slug: 'batas-kabupaten-kota-bodebek',
      deskripsi: 'Batas resmi lima kabupaten/kota Bodebek dari BIG.',
      satuan: null,
      instansi: 'Badan Informasi Geospasial (BIG)',
      frekuensi: 'Batas 1:50.000; cache 30 hari',
      diperbarui: 'Mengikuti layanan BIG',
      lisensi: 'Sesuai ketentuan BIG',
      publik: true,
      geometri: 'Polygon',
      status: 'tersedia',
      ekspor: ['geojson'],
      provenansi: { sumber: 'BIG, Administrasi_AR_KabKota_50K', kualitas: 'raw', observasi: 'Batas wilayah', diambil: 'Saat layer dinyalakan; cache 30 hari' },
      catatan: 'Area di luar Bodebek dibuat pudar.'
    },
    kecamatan_bodebek: {
      slug: 'batas-kecamatan-bodebek',
      deskripsi: 'Batas dan nama 92 kecamatan di Bodebek dari BIG.',
      satuan: null,
      instansi: 'Badan Informasi Geospasial (BIG)',
      frekuensi: 'Batas kecamatan; cache 30 hari',
      diperbarui: 'Mengikuti layanan BIG',
      lisensi: 'Sesuai ketentuan BIG',
      publik: true,
      geometri: 'Polygon',
      status: 'tersedia',
      ekspor: ['geojson'],
      provenansi: { sumber: 'BIG, BATAS_KECAMATAN_AR', kualitas: 'raw', observasi: 'Batas kecamatan', diambil: 'Saat layer dinyalakan; cache 30 hari' },
      catatan: 'Nama kecamatan muncul mulai zoom 11.'
    },
    batas_kab: {
      slug: 'batas-kabupaten-bogor',
      deskripsi: 'Batas administrasi Kabupaten Bogor dari file pengguna.',
      satuan: null,
      instansi: 'Data pengguna',
      frekuensi: 'Statis',
      diperbarui: 'Sesuai data/vektor.js',
      lisensi: 'Milik pengguna',
      publik: true,
      geometri: 'Polygon',
      status: 'tersedia',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'data/vektor.js', kualitas: 'raw', observasi: 'Batas administrasi', diambil: 'Saat halaman dimuat' },
      catatan: 'Dipakai juga sebagai cadangan batas BIG dan penyaring layanan.'
    },
    kecamatan: {
      slug: 'kecamatan-kabupaten-bogor',
      deskripsi: 'Batas 40 kecamatan Kabupaten Bogor dari file pengguna.',
      satuan: null,
      instansi: 'Data pengguna',
      frekuensi: 'Statis',
      diperbarui: 'Sesuai data/vektor.js',
      lisensi: 'Milik pengguna',
      publik: true,
      geometri: 'Polygon',
      status: 'tersedia',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'data/vektor.js', kualitas: 'raw', observasi: 'Batas kecamatan', diambil: 'Saat halaman dimuat' },
      catatan: 'Nama kecamatan muncul saat peta diperbesar.'
    },
    ws: {
      slug: 'wilayah-sungai',
      deskripsi: 'Batas wilayah sungai yang menyentuh Bodebek.',
      satuan: null,
      instansi: 'Kementerian PUPR (SIGI)',
      frekuensi: 'Layanan; cache 30 hari',
      diperbarui: 'Mengikuti layanan SIGI',
      lisensi: 'Sesuai ketentuan PUPR',
      publik: true,
      geometri: 'Polygon',
      status: 'tersedia',
      ekspor: ['geojson'],
      provenansi: { sumber: 'SIGI Kementerian PUPR', kualitas: 'raw', observasi: 'Batas WS', diambil: 'Saat layer dinyalakan; cache 30 hari' },
      catatan: 'Hanya WS yang menyentuh Bodebek.'
    },
    das: {
      slug: 'daerah-aliran-sungai',
      deskripsi: 'Batas DAS resmi KLHK yang menyentuh Bodebek.',
      satuan: null,
      instansi: 'KLHK via Satu Peta Jabar / InaRISK BNPB',
      frekuensi: 'Layanan; cache 30 hari',
      diperbarui: 'Mengikuti layanan sumber',
      lisensi: 'Sesuai ketentuan KLHK',
      publik: true,
      geometri: 'Polygon',
      status: 'tersedia',
      ekspor: ['geojson'],
      provenansi: { sumber: 'Satu Peta Jabar (KLHK) / InaRISK BNPB', kualitas: 'raw', observasi: 'Batas DAS', diambil: 'Saat layer dinyalakan; cache 30 hari' },
      catatan: 'DAS dipulihkan diberi warna jingga.'
    },
    situ: {
      slug: 'situ-bodebek',
      deskripsi: '136 titik situ di Bodebek dari inventaris PUPR.',
      satuan: null,
      instansi: 'Kementerian PUPR (SIGI)',
      frekuensi: 'Statis (unduhan)',
      diperbarui: '2026-12-01',
      lisensi: 'Sesuai ketentuan PUPR',
      publik: true,
      geometri: 'Point',
      status: 'tersedia',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'SIGI Kementerian PUPR', kualitas: 'raw', observasi: 'Titik situ', diambil: 'Diunduh 1 Desember 2026' },
      catatan: 'Data berupa titik, bukan batas genangan.'
    },
    irigasi: {
      slug: 'daerah-irigasi',
      deskripsi: 'Sebaran daerah irigasi dari layanan ubin PUPR.',
      satuan: null,
      instansi: 'Kementerian PUPR (SIGI)',
      frekuensi: 'Layanan ubin',
      diperbarui: 'Mengikuti layanan SIGI',
      lisensi: 'Sesuai ketentuan PUPR',
      publik: true,
      geometri: 'Tile',
      status: 'tersedia',
      ekspor: [],
      provenansi: { sumber: 'SIGI Kementerian PUPR', kualitas: 'raw', observasi: 'Kelas daerah irigasi', diambil: 'Saat layer dinyalakan' },
      catatan: 'Hanya gambar; tidak bisa diklik atau masuk tabel.'
    },
    saluran: {
      slug: 'saluran-irigasi-osm',
      deskripsi: 'Saluran irigasi dan kanal dari OpenStreetMap.',
      satuan: null,
      instansi: 'OpenStreetMap contributors',
      frekuensi: 'Layanan; cache 30 hari',
      diperbarui: 'Mengikuti data OSM',
      lisensi: 'ODbL',
      publik: true,
      geometri: 'LineString',
      status: 'sebagian',
      ekspor: ['csv', 'geojson'],
      provenansi: { sumber: 'OpenStreetMap via Overpass API', kualitas: 'raw', observasi: 'Tag waterway', diambil: 'Saat layer dinyalakan; cache 30 hari' },
      catatan: 'Kelengkapan tergantung pemetaan relawan.'
    }
  },

  katalogBelum: [
    { id: 'kerawanan_banjir', nama: 'Peta Kerawanan Banjir', rujukan: 'S-03, F-D', status: 'blocked', alasan: 'Metodologi dan definisi kelas belum tersedia; tidak dipublikasikan agar warna tidak menyesatkan.' },
    { id: 'pch_manual', nama: 'Pos Curah Hujan Manual', rujukan: 'S-06', status: 'blocked', alasan: 'Belum ada dataset pos hujan manual atau alur input.' },
    { id: 'iot_realtime', nama: 'Ingesti Data IoT Realtime', rujukan: 'S-11', status: 'blocked', alasan: 'Aplikasi statis belum memiliki backend atau API IoT.' }
  ],

  /* ---------- Profil stasiun (F-B) ----------
     Dipakai popup layer pos. Field yang tidak diketahui tidak diisi. */
  profilStasiun: {
    pda: { tipe: 'Pos duga air (TMA)', mode: 'Manual', aktif: true, catatan: 'Batas siaga mengikuti skema BPBD DKI Jakarta.' },
    pch_dsda: { tipe: 'Pos curah hujan', mode: 'Tidak diketahui', catatan: 'Hanya lokasi dan atribut pos yang tersedia publik.' },
    pda_dsda: { tipe: 'Pos duga air', mode: 'Tidak diketahui', catatan: 'Hanya lokasi dan atribut pos yang tersedia publik.' },
    titik_hujan: { tipe: 'Titik kisi model', mode: 'Model', catatan: 'Bukan stasiun pengukuran; titik tengah kecamatan.' },
    titik_debit: { tipe: 'Titik simulasi debit', mode: 'Model', catatan: 'Bukan stasiun pengukuran.' }
  }
};
