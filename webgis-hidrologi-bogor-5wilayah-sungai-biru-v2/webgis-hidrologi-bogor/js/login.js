/* ==========================================================================
   login.js - halaman masuk (login) untuk WebGIS Hidrologi Kabupaten Bogor

   PENTING (baca sekali):
   Situs ini hanya berkas statis (HTML/JS), tanpa server. Karena itu login di sini
   adalah PEMBATAS TAMPILAN: cukup untuk membatasi orang awam, tetapi BUKAN keamanan
   sungguhan. Siapa pun yang paham DevTools bisa melewatinya, dan semua data peta tetap
   terkirim ke browser. Jangan dipakai untuk melindungi data rahasia. Untuk keamanan
   sungguhan, pakai layanan login (Firebase Auth / Supabase / server sendiri).

   Cara menambah atau mengganti akun:
     1. Buka situs, tekan F12 > Console, lalu ketik:   await AUTH.hash('katasandi-baru')
     2. Salin hasil hex-nya ke daftar AKUN di bawah (kolom hash).
   Kata sandi tidak pernah disimpan polos; yang disimpan hanya hash SHA-256 + garam.

   Akun bawaan:  admin  /  Bogor2026!     <- GANTI sebelum dipakai sungguhan.
   ========================================================================== */
(() => {
  'use strict';

  /* ---------------- Pengaturan ---------------- */
  const GARAM = 'webgis-bogor:';        // jangan diubah setelah membuat hash, atau hash lama tidak cocok
  const AKUN = [
    { user: 'admin', nama: 'Administrator', peran: 'admin',
      hash: 'f7f6c47b70db4840c54aa846e10a69b12913104b861b4066acb35125d20ccae2' }
    // { user: 'petugas', nama: 'Petugas Lapangan', peran: 'petugas', hash: '...' },
  ];
  const WAJIB_LOGIN = false;            // false = situs terbuka, login lewat tombol di menu; true = halaman terkunci sampai masuk
  const SESI_JAM = 8;                   // lama sesi sebelum diminta masuk lagi
  const MAKS_GAGAL = 5;                 // salah sandi berturut-turut sebelum dikunci sementara
  const KUNCI_DETIK = 30;
  const KUNCI_SESI = 'webgis-sesi';

  /* ---------------- Penyimpanan ---------------- */
  const simpanan = (jenis) => { try { return window[jenis]; } catch (e) { return null; } };
  const lokal = () => simpanan('localStorage');
  const sesiMem = () => simpanan('sessionStorage');
  const ambil = (s) => { try { return s && JSON.parse(s.getItem(KUNCI_SESI)); } catch (e) { return null; } };

  function sesiSaatIni() {
    for (const s of [sesiMem(), lokal()]) {
      const d = ambil(s);
      if (d && d.user && d.exp > Date.now() && AKUN.some((a) => a.user === d.user)) return d;
      if (d && s) { try { s.removeItem(KUNCI_SESI); } catch (e) { /* abaikan */ } }
    }
    return null;
  }

  function simpanSesi(akun, ingat) {
    const d = { user: akun.user, nama: akun.nama, peran: akun.peran, exp: Date.now() + SESI_JAM * 36e5 };
    const s = ingat ? lokal() : sesiMem();
    try { (ingat ? sesiMem() : lokal())?.removeItem(KUNCI_SESI); s.setItem(KUNCI_SESI, JSON.stringify(d)); } catch (e) { /* abaikan */ }
    return d;
  }

  function hapusSesi() {
    [sesiMem(), lokal()].forEach((s) => { try { s && s.removeItem(KUNCI_SESI); } catch (e) { /* abaikan */ } });
  }

  /* ---------------- Hash ---------------- */
  async function hash(kata) {
    if (!(window.crypto && crypto.subtle)) {
      throw new Error('Browser tidak mendukung enkripsi di alamat ini. Buka lewat http://127.0.0.1 atau https://.');
    }
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(GARAM + kata));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // perbandingan dengan waktu tetap (tidak berhenti di karakter pertama yang beda)
  function samaTeks(a, b) {
    if (a.length !== b.length) return false;
    let beda = 0;
    for (let i = 0; i < a.length; i++) beda |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return beda === 0;
  }

  async function periksa(user, sandi) {
    const akun = AKUN.find((a) => a.user.toLowerCase() === user.trim().toLowerCase());
    const h = await hash(sandi);
    // tetap membandingkan walau akun tidak ada, supaya waktu jawab tidak membocorkan nama akun
    const cocok = samaTeks(h, akun ? akun.hash : '0'.repeat(64));
    return akun && cocok ? akun : null;
  }

  /* ---------------- Keadaan awal: kunci halaman bila belum masuk ---------------- */
  let sesi = sesiSaatIni();
  if (!sesi && WAJIB_LOGIN) document.documentElement.classList.add('terkunci');

  /* ---------------- Tampilan ---------------- */
  function buatLayarLogin() {
    if (document.getElementById('layarLogin')) return;
    const el = document.createElement('div');
    el.id = 'layarLogin';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'judulLogin');
    el.innerHTML = `
      <form class="kartu-login" id="formLogin" autocomplete="on" novalidate>
        ${WAJIB_LOGIN ? '' : '<button type="button" class="tutup-login" id="loginTutup" aria-label="Tutup">&times;</button>'}
        <div class="logo-login" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2.5C12 2.5 5 10.5 5 15a7 7 0 0 0 14 0c0-4.5-7-12.5-7-12.5Z"/><path d="M8.5 15.5c.5 1.8 1.8 3 3.5 3"/>
          </svg>
        </div>
        <h1 id="judulLogin">WebGIS Hidrologi</h1>
        <p class="sub-login">Kabupaten Bogor &middot; silakan masuk</p>

        <label for="loginUser">Nama pengguna</label>
        <input id="loginUser" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required>

        <label for="loginSandi">Kata sandi</label>
        <div class="kolom-sandi">
          <input id="loginSandi" name="password" type="password" autocomplete="current-password" required>
          <button type="button" id="loginLihat" aria-label="Tampilkan kata sandi" aria-pressed="false">Lihat</button>
        </div>

        <label class="ingat"><input type="checkbox" id="loginIngat"> Tetap masuk di perangkat ini</label>

        <p class="galat-login" id="loginGalat" role="alert" hidden></p>
        <button type="submit" class="tombol-login" id="loginKirim">Masuk</button>
      </form>`;
    document.body.appendChild(el);

    const form = el.querySelector('#formLogin');
    const user = el.querySelector('#loginUser');
    const sandi = el.querySelector('#loginSandi');
    const galat = el.querySelector('#loginGalat');
    const kirim = el.querySelector('#loginKirim');
    let gagal = 0, kunciSampai = 0, penghitung = null;

    const tampilGalat = (t) => { galat.textContent = t; galat.hidden = !t; };

    // Bila login tidak wajib: jendela bisa ditutup (tombol ×, tombol Esc, atau klik di luar kartu)
    const tutup = () => {
      clearInterval(penghitung);
      document.removeEventListener('keydown', saatEsc);
      el.remove();
      const t = document.getElementById('btnLogin');
      if (t) t.focus({ preventScroll: true });
    };
    const saatEsc = (e) => { if (e.key === 'Escape') tutup(); };
    if (!WAJIB_LOGIN) {
      el.querySelector('#loginTutup').addEventListener('click', tutup);
      el.addEventListener('mousedown', (e) => { if (e.target === el) tutup(); });
      document.addEventListener('keydown', saatEsc);
    }

    el.querySelector('#loginLihat').addEventListener('click', (e) => {
      const lihat = sandi.type === 'password';
      sandi.type = lihat ? 'text' : 'password';
      e.currentTarget.textContent = lihat ? 'Sembunyi' : 'Lihat';
      e.currentTarget.setAttribute('aria-pressed', String(lihat));
      e.currentTarget.setAttribute('aria-label', lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    });

    function mulaiKunci() {
      kunciSampai = Date.now() + KUNCI_DETIK * 1000;
      kirim.disabled = true;
      clearInterval(penghitung);
      penghitung = setInterval(() => {
        const sisa = Math.ceil((kunciSampai - Date.now()) / 1000);
        if (sisa <= 0) {
          clearInterval(penghitung);
          kirim.disabled = false;
          gagal = 0;
          tampilGalat('');
        } else {
          tampilGalat(`Terlalu banyak percobaan. Coba lagi dalam ${sisa} detik.`);
        }
      }, 250);
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (Date.now() < kunciSampai) return;
      if (!user.value.trim() || !sandi.value) { tampilGalat('Isi nama pengguna dan kata sandi.'); return; }
      kirim.disabled = true;
      kirim.textContent = 'Memeriksa…';
      let akun = null;
      try {
        akun = await periksa(user.value, sandi.value);
      } catch (err) {
        kirim.disabled = false;
        kirim.textContent = 'Masuk';
        tampilGalat(err.message);
        return;
      }
      kirim.textContent = 'Masuk';
      if (!akun) {
        gagal += 1;
        sandi.value = '';
        sandi.focus();
        if (gagal >= MAKS_GAGAL) { mulaiKunci(); return; }
        kirim.disabled = false;
        tampilGalat(`Nama pengguna atau kata sandi salah. (${gagal}/${MAKS_GAGAL})`);
        return;
      }
      sesi = simpanSesi(akun, el.querySelector('#loginIngat').checked);
      sandi.value = '';
      clearInterval(penghitung);
      document.removeEventListener('keydown', saatEsc);
      el.remove();
      document.documentElement.classList.remove('terkunci');
      pasangTombolNav();
      window.dispatchEvent(new Event('resize')); // supaya peta Leaflet menyesuaikan ukuran
      document.dispatchEvent(new CustomEvent('auth:masuk', { detail: { ...sesi } }));
    });

    user.focus({ preventScroll: true });
  }

  /* Menu header: tombol "Login" bila belum masuk, "Keluar (nama)" bila sudah. Diletakkan di sebelah menu Data. */
  function pasangTombolNav() {
    const nav = document.querySelector('.nav');
    if (!nav) return;
    ['btnLogin', 'btnKeluar'].forEach((id) => { const lama = document.getElementById(id); if (lama) lama.remove(); });
    const a = document.createElement('a');
    a.href = '#';
    if (sesi) {
      a.id = 'btnKeluar';
      a.className = 'nav-keluar';
      a.title = 'Keluar dari akun';
      a.textContent = `Keluar (${sesi.nama || sesi.user})`;
      a.addEventListener('click', (e) => { e.preventDefault(); keluar(); });
    } else {
      a.id = 'btnLogin';
      a.className = 'nav-login';
      a.title = 'Masuk ke akun';
      a.textContent = 'Login';
      a.addEventListener('click', (e) => { e.preventDefault(); buatLayarLogin(); });
    }
    nav.appendChild(a);
  }

  function keluar() {
    hapusSesi();
    location.reload();
  }

  /* ---------------- API untuk bagian lain aplikasi ---------------- */
  window.AUTH = {
    pengguna: () => (sesi ? { user: sesi.user, nama: sesi.nama, peran: sesi.peran } : null),
    adalah: (peran) => !!sesi && sesi.peran === peran,
    keluar,
    hash
  };

  document.addEventListener('DOMContentLoaded', () => {
    pasangTombolNav();
    if (!sesi && WAJIB_LOGIN) buatLayarLogin();
  });
})();
