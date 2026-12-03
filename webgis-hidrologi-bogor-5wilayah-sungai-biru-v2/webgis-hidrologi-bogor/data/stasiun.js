/* ==========================================================================
   PROFIL STASIUN (F-B)
   Data identitas stasiun yang sudah diketahui. Field yang belum diketahui
   sengaja dibiarkan null dan tidak diisi dengan perkiraan.
   Dipakai oleh js/app.js untuk menampilkan "Profil stasiun" di popup.
   ========================================================================== */
window.DATA_STASIUN = {
  pda: {
    'PDA-KTL': {
      kode: 'PDA-KTL',
      nama: 'Bendung Katulampa',
      tipe: 'Pos duga air (TMA)',
      mode: 'Manual',
      elevasi_m: null,
      das: 'Ciliwung',
      kode_kabupaten: '3271',
      kode_kecamatan: null,
      aktif: true,
      terpasang: null,
      catatan: 'Koordinat masih perkiraan (±500 m). Batas siaga mengikuti BPBD DKI Jakarta.'
    },
    'PDA-DPK': {
      kode: 'PDA-DPK',
      nama: 'Pos Pantau Depok (Jembatan Panus)',
      tipe: 'Pos duga air (TMA)',
      mode: 'Manual',
      elevasi_m: null,
      das: 'Ciliwung',
      kode_kabupaten: '3276',
      kode_kecamatan: null,
      aktif: true,
      terpasang: null,
      catatan: 'Koordinat mengikuti Jembatan Panus. Batas siaga mengikuti BPBD DKI Jakarta.'
    }
  }
};
