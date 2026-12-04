# WebGIS Hidrologi Bogor · Depok · Bekasi

Peta interaktif inventaris situ, jaringan sungai, DAS, wilayah sungai, curah hujan, debit, tinggi muka air, dan irigasi untuk Bodebek (WS Ciliwung–Cisadane) (Leaflet).

## 0. Tampilan awal peta (5 kabupaten/kota)

Saat dibuka (zoom 10, peta dasar Polos), peta menyalakan enam layer ini, sama dengan gambar pratinjau:

| Layer | Isi | Berkas / sumber |
|---|---|---|
| Jaringan Sungai | garis biru bertingkat menurut orde, dengan pinggiran putih | `data/vektor.js` (HydroRIVERS) |
| Label nama DAS | teks miring biru tua searah sungai | `data/vektor.js` (`label_sungai`) |
| Peta Lokasi Situ Bodebek | peta cetak sebagai latar: sungai biru muda, batas & simbol abu-abu | `data/peta-situ-bodebek.png` (sudah disertakan) |
| Batas Kabupaten/Kota Bodebek (BIG) | 5 wilayah, pola garis berbeda, nama wilayah kapital abu-abu | layanan BIG (butuh internet saat pertama dibuka) |
| Batas & Nama Kecamatan Bodebek (BIG) | 92 kecamatan, garis tipis | layanan BIG |
| Situ | 136 titik situ WS Ciliwung–Cisadane di Bodebek | `data/vektor.js` (dari SIGI PUPR) |

Layer lain (pos pantau, hujan, debit, WS, batas DAS, irigasi) tetap ada di panel tetapi mati secara bawaan. Layanan yang memakai `potongKab` kini disaring ke kelima kabupaten/kota (`KONFIG.peta.saringKe = 'batas_bodebek'`), bukan hanya Kabupaten Bogor.

## 1. Membuka di VS Code

1. Ekstrak zip, lalu di VS Code pilih **File → Open Folder…** dan pilih folder `webgis-hidrologi-bogor`.
2. Pasang ekstensi **Live Server** (VS Code akan menawarkannya otomatis di pojok kanan bawah).
3. Klik **Go Live** di bilah bawah VS Code. Peta terbuka di browser dan ikut segar setiap kali file disimpan.

Tanpa Live Server pun bisa: klik dua kali `index.html`. Komputer harus tersambung internet (peta dasar, Leaflet, dan data cuaca diambil dari internet).

## 2. Isi folder

| File | Isi | Perlu diubah? |
|---|---|---|
| `index.html` | Susunan halaman: header, hero, fitur, peta, tabel, footer | Kalau mau ganti teks halaman |
| `css/style.css` | Warna, huruf, tata letak | Kalau mau ganti tampilan |
| `js/config.js` | Daftar layer, warna kelas, sumber data, metadata katalog | Kalau mau menambah/mengubah layer |
| `js/app.js` | Logika peta, popup, tabel, provenansi | Tidak perlu |
| `js/katalog.js` | Dialog “Katalog data” dan unduhan `catalog.json` | Tidak perlu |
| **`data/tma.js`** | **Bacaan tinggi muka air Katulampa & Depok** | **Ya, diisi sendiri** |
| **`data/data-sendiri.js`** | **GeoJSON milikmu (DAS, WS, situ, saluran, pos)** | **Opsional** |
| `data/stasiun.js` | Profil stasiun yang sudah diketahui (kode, tipe, DAS, kode wilayah) | Bila ada data stasiun baru |
| `data/vektor.js` | Batas kabupaten, 40 kecamatan, sungai, titik pantau | Sudah terisi |
| `catalog.json` | Indeks machine-readable semua layer | Dibuat ulang dengan `node scripts/buat-katalog.js` |

## 3. Mengisi bacaan TMA (`data/tma.js`)

Tulis satu bacaan per baris di antara tanda `` ` ``:

```js
window.DATA_TMA = `
id_pos,waktu,nilai
PDA-KTL,2026-11-25 06:00,40
PDA-KTL,2026-11-25 07:00,60
PDA-DPK,2026-11-25 07:00,120
`;
```

- `PDA-KTL` = Bendung Katulampa, `PDA-DPK` = Pos Pantau Depok (Jembatan Panus).
- Waktu dalam WIB, nilai dalam cm. Pemisah boleh koma, titik koma, atau tab, jadi tabel dari Excel bisa langsung ditempel.
- Simpan, muat ulang halaman, lalu nyalakan layer **Tinggi muka air (TMA) Ciliwung**. Warna penanda mengikuti batas siaga tiap pos, dan grafik 48 jam muncul di popup serta tab **Tinggi Muka Air**.
- Bacaan terkini bisa dilihat di Posko Banjir DSDA DKI: https://poskobanjirdsda.jakarta.go.id/

## 4. Mengisi data milikmu (`data/data-sendiri.js`)

Layer DAS, WS, situ, saluran irigasi, serta pos hujan dan pos duga air Dinas SDA secara bawaan diambil langsung dari layanan internet. Kalau kamu punya file sendiri, isian di sini dipakai lebih dulu:

1. Di QGIS: klik kanan layer → **Export → Save Features As…**, format **GeoJSON**, CRS **EPSG:4326**.
2. Buka file `.geojson` di VS Code, salin seluruh isinya.
3. Di `data/data-sendiri.js`, ganti `null` pada kunci yang sesuai, misalnya:

```js
window.DATA_SENDIRI = {
  das: null,
  ws: null,
  situ: { "type": "FeatureCollection", "features": [ /* ...isi file... */ ] },
  saluran: null,
  pch_dsda: null,
  pda_dsda: null
};
```

Data dari internet juga bisa dijadikan permanen: buka tombol ⓘ di samping layer, klik **Unduh GeoJSON**, lalu tempel isinya ke kunci yang sama.

## 5. Sumber data

| Layer | Sumber | Cara diambil |
|---|---|---|
| Batas kabupaten, kecamatan, sungai | File GeoJSON milik pengguna (sungai berformat HydroRIVERS) | Tersimpan di `data/vektor.js` |
| Curah hujan per kecamatan & prediksi 7 hari | Open-Meteo (CC BY 4.0), estimasi model | Langsung, disimpan 30 menit di browser |
| Debit sungai utama | GloFAS v4 Copernicus lewat Open-Meteo Flood API (simulasi) | Langsung, disimpan 30 menit |
| Hujan satelit | NASA GPM IMERG (layanan NASA Disasters) | Langsung (gambar) |
| Wilayah sungai, situ, daerah irigasi | Kementerian PUPR, portal SIGI | Langsung, disimpan 30 hari |
| DAS | KLHK lewat Satu Peta Jabar, cadangan InaRISK BNPB | Langsung, disimpan 30 hari |
| Pos curah hujan & pos duga air | Dinas SDA Jawa Barat (server ArcGIS Pemprov Jabar) | Langsung, disimpan 30 hari |
| Saluran irigasi | © OpenStreetMap contributors (ODbL), lewat Overpass API | Langsung, disimpan 30 hari |
| Batas siaga Katulampa & Depok | Skema BPBD DKI Jakarta | Tertulis di `data/vektor.js` |

Catatan:
- Server pemerintah dan Overpass kadang sibuk. Bila layer gagal dimuat, keterangan penyebabnya muncul di panel; matikan lalu nyalakan lagi beberapa saat kemudian.
- Koordinat Bendung Katulampa masih perkiraan (±500 m). Betulkan di `data/vektor.js` bila punya koordinat pastinya (urutan `[bujur, lintang]`).
- Nilai curah hujan dan debit adalah hasil model, bukan pengukuran alat di pos.

## 5a. Katalog data, metadata, dan provenansi

Tombol **Katalog data** di footer membuka daftar semua layer beserta metadata:
slug, instansi, frekuensi pembaruan, tanggal terakhir diperbarui, lisensi, akses,
geometri, status ketersediaan, dan jenis ekspor. Dialog ini juga menyediakan
tombol **Unduh catalog.json** dan daftar layer yang belum tersedia (misalnya
Peta Kerawanan Banjir yang menunggu metodologi).

- Metadata ditulis di `KONFIG.katalog` (`js/config.js`). Setiap layer sebaiknya
  punya entri di sana. Nilai yang belum diketahui ditulis “Tidak tersedia”,
  bukan dikarang.
- `catalog.json` adalah indeks machine-readable. Setelah mengubah layer atau
  metadata, jalankan `node scripts/buat-katalog.js` dari folder aplikasi.
- Popup pengukuran menampilkan **sumber**, **kualitas data** (`raw`,
  `verified`, `estimated`), **waktu observasi**, dan **waktu pengambilan**.
  Ini memenuhi kebutuhan provenance tanpa membuat data baru.
- Popup pos menampilkan **Profil stasiun** (kode, tipe, mode data, status aktif,
  DAS, kode kabupaten/kecamatan, elevasi, tanggal terpasang). Field yang belum
  tersedia ditandai “Belum tersedia”.

## 6. Bila ada masalah

| Gejala | Penyebab & solusi |
|---|---|
| Peta kosong, muncul "File data/vektor.js tidak terbaca" | Folder `data/` tidak ikut tersalin. Pastikan struktur folder utuh. |
| Layer TMA tetap "belum ada nilai" | `data/tma.js` belum diisi, baris masih diawali `#`, atau `id_pos` salah ketik. |
| Semua angka hujan/debit hilang | Internet terputus atau Open-Meteo tidak bisa diakses. Klik **Ambil ulang sekarang** di bagian Data. |
| Halaman putih setelah mengedit file di `data/` | Ada salah ketik (kurang koma, tanda `` ` `` terhapus). Buka Developer Tools (F12) → Console untuk melihat baris yang salah. |

## 7. Peta cetak Lokasi Situ Bodebek (`data/peta-situ-bodebek.png`)

Layer **Peta Lokasi Situ Bodebek (peta cetak)** adalah foto peta dari dokumen Inventarisasi Situ Bodebek yang sudah digeoreferensi:
1. Perspektif foto diluruskan memakai empat sudut bingkai peta.
2. Peta diselaraskan dengan batas resmi 5 kabupaten/kota dari BIG (model orde 2 yang bisa mengikuti sedikit lengkungan kertas).
3. Latar putih kertas dibuat transparan dan kotak legenda dibuang, sehingga hanya garis dan simbolnya yang tampil (abu-abu).
4. Garis sungai diwarnai **biru** secara otomatis. Garis yang berimpit dengan batas BIG (±1 km) atau tepi luar peta (pantai), simbol situ/kota, dan tulisan nama tempat tetap **abu-abu**.
   Karena peta aslinya hitam-putih, pemisahan ini perkiraan: bisa ada potongan pendek yang warnanya keliru.

Ketelitian (diukur terhadap batas BIG): selisih median 171 m, dan 80% titik batas berada dalam 541 m.
Jadi layer ini hanya **gambar acuan**, bukan data untuk mengukur posisi. Bila instansi punya pindaian (scan) yang lurus atau file digitalnya,
ganti berkas PNG ini dan angka `batas` di `js/config.js` (layer `peta_cetak`).

Titik situ (layer **Situ**) kini 136 situ Bodebek dalam WS Ciliwung–Cisadane dari SIGI PUPR (diunduh 1 Desember 2026), tersimpan di `data/vektor.js`.
Tampilan awal peta mencakup seluruh Bodebek (`tampilanAwal` di `js/config.js`).

## 8. Nama DAS dan wilayah yang dilewati sungai

Data sungai (HydroRIVERS) tidak memuat nama sungai. Karena itu setiap ruas diberi **nama DAS**, bukan nama alurnya:
- **DAS**: diambil dari kolom `das_name` pada data situ SIGI yang terdekat dengan tiap sistem sungai. Nama dipakai bila minimal 5 situ dan 70% di antaranya sepakat
  (Cisadane 37/38, Bekasi 26/29, Cimanceuri 16/16, Angke 14/16, Ciliwung 11/12). Ruas di timur dan barat kabupaten belum diketahui DAS-nya karena tidak ada situ di sana.
- **Kecamatan & kabupaten/kota yang dilewati ruas**: dihitung dari batas kecamatan dan batas kabupaten (lubang di tengah = Kota Bogor).
- **Kabupaten/kota Bodebek dalam DAS**: data sungai berhenti di batas Kab. Bogor, jadi wilayah di luar kabupaten (Depok, Bekasi) dibaca dari lokasi situ di DAS yang sama.
- **Label di peta** (layer *Label nama DAS*) menuliskan nama DAS di tengah alur utama tiap jaringan. Label "DAS Cisadane" bisa jatuh di anak sungainya (misalnya Cianten), karena label ini menandai DAS, bukan nama alur.

Untuk nama sungai per alur (Cisadane, Cianten, Cikaniki, Cileungsi, Cikeas, dan lain-lain) dibutuhkan data sungai yang bernama,
misalnya hasil unduhan OpenStreetMap atau data instansi.

## 9. Batas wilayah resmi (BIG)

Layer **Batas Kabupaten/Kota Bodebek (BIG)** dan **Batas & Nama Kecamatan Bodebek (BIG)** diambil langsung dari layanan
Badan Informasi Geospasial (geoservices.big.go.id): batas kabupaten/kota skala 1:50.000 (5 wilayah) dan batas kecamatan (92 kecamatan).
Data disimpan di peramban 30 hari, ditampilkan dengan penyederhanaan ±11 m (kabupaten/kota) dan ±22 m (kecamatan).
- Supaya tidak bergantung pada internet: buka ⓘ layer tersebut → **Unduh GeoJSON** → tempel ke `data/data-sendiri.js` pada kunci `batas_bodebek` / `kecamatan_bodebek`.
- Bila server BIG tidak terjangkau dan belum ada salinan di peramban, layer memakai file batas Kab. Bogor milikmu sebagai cadangan (ditulis di ⓘ).
- Layer file lama (*Batas Kab. Bogor* dan *Kecamatan Kab. Bogor*, file milikmu) masih ada di panel tetapi dimatikan; keduanya tetap dipakai di balik layar.

## 10. Layer GeoJSON mandiri dan nilai stasiun (Phase 1–2)

Layer **Titik pantau hujan** dimuat dari berkas GeoJSON mandiri, bukan lagi dari `data/vektor.js`:

- Sumber: `data/lapisan/titik-hujan.geojson` — 40 titik, EPSG:4326, hanya berisi `id_titik` dan `kecamatan`.
- Dibuat ulang dengan `node scripts/ekspor-lapisan.js` (membaca `data/vektor.js`).
- `js/config.js` memakai `url: 'data/lapisan/titik-hujan.geojson'`, jadi layer ini dimuat lewat HTTP/Live Server. Bila halaman dibuka dengan klik dua kali (`file://`), aplikasi memakai salinan di `data/vektor.js` lewat `cadanganLokal` supaya tetap tampil.

Klik penanda titik hujan menampilkan:

- nama kecamatan dan **ID titik** (mis. `KEC-RANCABUNGUR`);
- nilai hujan 24 jam terakhir dari Open-Meteo, satuan **mm**, waktu observasi WIB, kelas intensitas, serta sumber/kualitas;
- **Belum tersedia** bila sumber tidak mengembalikan nilai untuk titik itu;
- pesan galat dan tombol **Coba lagi** bila sumber tidak bisa dihubungi.

Nilai diambil lewat jalur yang sama dengan layer **Curah hujan 24 jam per kecamatan** (`ch_kec`), memakai `id_titik` sebagai penghubung. Ini tetap **estimasi model**, bukan pembacaan pos hujan. Pos curah hujan resmi Dinas SDA Jabar (`pch_dsda`) hanya menyediakan lokasi/atribut, jadi nilai hariannya tidak ditampilkan.

## 11. Verifikasi akhir (4 Desember 2026)

Pemeriksaan terakhir dijalankan pada server statis lokal dan browser Chromium:

- `node --check` untuk semua berkas JS: lulus.
- `node scripts/ekspor-lapisan.js`: 40 titik, `data/lapisan/titik-hujan.geojson` tidak berubah.
- `node scripts/buat-katalog.js`: 23 dataset, 3 belum tersedia; `catalog.json` tidak berubah.
- Desktop 1440×900: peta, 23 layer, tabel (541 ruas sungai, 136 situ), katalog, metadata/provenansi, profil stasiun, pencarian, dan login/logout.
- Layer titik hujan: berkas GeoJSON dimuat dengan status 200, 40 penanda tampil, popup menampilkan ID titik, nilai 24 jam (mm), waktu WIB, dan sumber/kualitas. Keadaan tanpa nilai dan sumber yang tidak bisa dihubungi diuji dengan respons tiruan; keduanya menampilkan pesan eksplisit, yang kedua dengan tombol **Coba lagi**.
- Mobile 390×844 dan 320×568: tidak ada gulir horizontal; panel dapat ditutup lewat tombol **Tutup panel**, tombol panel di peta, atau Esc; dialog muat dan bisa digulir; popup titik hujan tetap di dalam layar.
- Keadaan kosong/galat: katalog, tabel, dan pencarian tanpa hasil menampilkan pesan; simulasi API mati menampilkan banner galat, kartu galat per tab, dan tombol coba lagi.
- Lighthouse desktop: Aksesibilitas 97, Praktik Terbaik 100, SEO 100. Satu catatan tersisa: target sentuh penanda situ yang berdekatan pada zoom awal; perbesar peta untuk memisahkannya.

Logo resmi bersifat opsional. Letakkan berkas di `img/logo.png`, lalu hapus tanda komentar pada potongan `<img class="logo-gambar">` di `index.html`. Tanpa berkas itu, ikon tetes air bawaan yang dipakai dan tidak ada permintaan gambar yang gagal.

Catatan rinci ada di `GAP_ANALYSIS.md` §7 dan `PRD.md` §14.
