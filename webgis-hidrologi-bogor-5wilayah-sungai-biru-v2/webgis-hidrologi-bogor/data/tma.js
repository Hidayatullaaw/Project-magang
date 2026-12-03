/* =====================================================================
   ISI DI SINI: BACAAN TINGGI MUKA AIR (TMA)
   ---------------------------------------------------------------------
   Tulis satu bacaan per baris di antara tanda ` (backtick) di bawah.
   Kolom: id_pos, waktu, nilai
     id_pos : PDA-KTL = Bendung Katulampa
              PDA-DPK = Pos Pantau Depok (Jembatan Panus)
     waktu  : WIB, format 2026-11-25 07:00  (atau 25/11/2026 07:00)
     nilai  : tinggi muka air dalam cm
   Pemisah boleh koma, titik koma, atau tab (bisa langsung tempel dari Excel).
   Baris yang diawali # diabaikan.

   Bacaan terkini bisa dilihat di https://poskobanjirdsda.jakarta.go.id/
   Setelah diisi: simpan (Ctrl+S / Cmd+S), muat ulang halaman, lalu nyalakan
   layer "Tinggi muka air (TMA) Ciliwung" di panel Data Semi-Dinamis.

   Batas siaga (skema BPBD DKI):
     Katulampa : Siaga 3 mulai 80 cm, Siaga 2 mulai 150 cm, Siaga 1 di atas 200 cm
     Depok     : Siaga 3 mulai 200 cm, Siaga 2 mulai 270 cm, Siaga 1 mulai 350 cm
   ===================================================================== */
window.DATA_TMA = `
id_pos,waktu,nilai
# contoh (hapus tanda # supaya terbaca):
# PDA-KTL,2026-11-25 07:00,60
# PDA-DPK,2026-11-25 07:00,120
`;
