/* ==========================================================================
   APLIKASI WEBGIS HIDROLOGI (Leaflet 1.9.4)
   File ini biasanya tidak perlu diubah: layer diatur di js/config.js,
   data diisi di folder data/ (tma.js dan data-sendiri.js).
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const K = window.KONFIG;
  const DATA = window.DATA_ASLI || {};
  const SENDIRI = window.DATA_SENDIRI || {};
  const STASIUN = window.DATA_STASIUN || {};
  const KATALOG = K.katalog || {};
  const PROFIL_STASIUN = K.profilStasiun || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
  const angka = (n, d = 1) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d });
  const metaLayer = (d) => KATALOG[d.id] || {};
  const KUALITAS = { raw: 'Mentah (belum diverifikasi)', verified: 'Terverifikasi', estimated: 'Estimasi model' };
  const labelKualitas = (k) => KUALITAS[k] || (k ? String(k) : 'Tidak diketahui');
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const pad = (n) => String(n).padStart(2, '0');
  const fTanggal = (d) => `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  const fJam = (d) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
  const fWaktu = (d) => `${fTanggal(d)}, ${fJam(d)} WIB`;
  const isoTgl = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const JAM = 36e5, HARI_MS = 864e5;
  const simpan = (k, v) => { try { localStorage.setItem('webgis-' + k, v); } catch (e) { /* abaikan */ } };
  const baca = (k) => { try { return localStorage.getItem('webgis-' + k); } catch (e) { return null; } };

  /* Semua waktu ditampilkan sebagai jam dinding WIB, apa pun zona waktu komputernya */
  const kiniWIB = () => { const n = new Date(); return new Date(n.getTime() + (n.getTimezoneOffset() + 420) * 60000); };
  const jamKini = () => { const d = kiniWIB(); d.setMinutes(0, 0, 0); return d; };
  const hariIni = () => { const d = kiniWIB(); d.setHours(0, 0, 0, 0); return d; };

  /* Warna teks yang terbaca di atas warna latar tertentu */
  function kontras(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const [r, g, b] = [0, 2, 4].map((i) => {
      const c = parseInt(h.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#13202b' : '#ffffff';
  }
  const gayaWarna = (w) => `--c:${w};--t:${kontras(w)}`;

  /* Panjang garis (km) dari koordinat GeoJSON, rumus haversine */
  function panjangKm(geom) {
    const R = 6371.0088, rad = Math.PI / 180;
    const garis = geom.type === 'LineString' ? [geom.coordinates] : geom.type === 'MultiLineString' ? geom.coordinates : [];
    let tot = 0;
    garis.forEach((g) => {
      for (let i = 1; i < g.length; i++) {
        const [x1, y1] = g[i - 1], [x2, y2] = g[i];
        const a = Math.sin(((y2 - y1) * rad) / 2) ** 2 + Math.cos(y1 * rad) * Math.cos(y2 * rad) * Math.sin(((x2 - x1) * rad) / 2) ** 2;
        tot += 2 * R * Math.asin(Math.sqrt(a));
      }
    });
    return tot;
  }

  /* ---------------- Membaca data ---------------- */
  const MODE_FILE = location.protocol === 'file:';
  const cacheUrl = new Map();
  function ambilUrl(url, jenis) {
    if (!cacheUrl.has(url)) {
      cacheUrl.set(url, fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`${r.status} ${r.statusText || ''} (${url})`.trim());
          return jenis === 'json' ? r.json() : r.text();
        })
        .catch((e) => {
          cacheUrl.delete(url);
          if (MODE_FILE && !/^https?:/i.test(url)) throw new Error(`${url} tidak bisa dibaca saat halaman dibuka langsung; simpan datanya di folder data/ sebagai file .js atau buka lewat Live Server`);
          throw e;
        }));
    }
    return cacheUrl.get(url);
  }

  function muatGeoJSON(d) {
    if (d.data) {
      const gj = DATA[d.data];
      return gj ? Promise.resolve(gj) : Promise.reject(new Error(`data "${d.data}" tidak ada di data/vektor.js`));
    }
    return ambilUrl(d.url, 'json').catch((e) => {
      // Saat halaman dibuka lewat file://, fetch berkas relatif diblokir.
      // Layer yang punya cadanganLokal tetap tampil dari salinan di data/vektor.js.
      if (MODE_FILE && d.cadanganLokal && DATA[d.cadanganLokal]) return DATA[d.cadanganLokal];
      throw e;
    });
  }

  function cekKoordinat(gj, nama) {
    if (!gj || !Array.isArray(gj.features)) throw new Error(`${nama} bukan FeatureCollection GeoJSON`);
    const f = gj.features.find((x) => x.geometry && x.geometry.coordinates);
    if (!f) return;
    let c = f.geometry.coordinates;
    while (Array.isArray(c[0])) c = c[0];
    if (Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) {
      throw new Error(`koordinat ${nama} bukan derajat (EPSG:4326); ekspor ulang dari QGIS dengan CRS EPSG:4326`);
    }
  }

  /* Waktu "2026-11-24 07:00", "2026-11-24T07:00" atau "24/11/2026 07:00", dibaca sebagai WIB */
  function bacaWaktu(s) {
    const t = String(s).trim();
    let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2})[:.](\d{2}))?/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
    return null;
  }

  /* CSV pemisah koma atau titik koma (format Excel Indonesia), desimal titik atau koma */
  function bacaCSV(teks, kol) {
    const baris = teks.replace(/^﻿/, '').split(/\r?\n/).map((b) => b.trim()).filter((b) => b && !b.startsWith('#'));
    if (!baris.length) return new Map();
    // pemisah dikenali per baris: tab (tempelan Excel), titik koma, atau koma
    const pecah = (b) => (b.includes('\t') ? b.split('\t') : b.split(';').length > b.split(',').length ? b.split(';') : b.split(','));
    const bersih = (v) => String(v ?? '').trim().replace(/^"|"$/g, '');
    const kepala = pecah(baris[0]).map((h) => bersih(h).toLowerCase());
    const [iId, iW, iN] = [kol.id, kol.waktu, kol.nilai].map((k) => kepala.indexOf(k.toLowerCase()));
    if (iId < 0 || iW < 0 || iN < 0) throw new Error(`CSV harus punya kolom ${kol.id}, ${kol.waktu}, ${kol.nilai}`);
    const per = new Map();
    for (let i = 1; i < baris.length; i++) {
      const sel = pecah(baris[i]).map(bersih);
      const w = bacaWaktu(sel[iW]);
      const n = parseFloat(String(sel[iN]).replace(',', '.'));
      if (!w || !Number.isFinite(n)) continue;
      const id = sel[iId];
      if (!per.has(id)) per.set(id, []);
      per.get(id).push({ w, n });
    }
    per.forEach((a) => a.sort((x, y) => x.w - y.w));
    return per;
  }

  /* ---------------- Data langsung dari API (Open-Meteo) ----------------
     Hasil disimpan di peramban selama dataLangsung.simpanMenit. Bila internet putus,
     salinan terakhir tetap dipakai dan diberi keterangan. */
  const L_API = K.dataLangsung || {};
  const KUNCI_API = 'webgis-api-';
  const kunciUrl = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return KUNCI_API + (h >>> 0).toString(36); };
  const janjiApi = new Map();
  const infoApi = { waktu: null, dariSimpanan: false, galat: null };

  /* menit = lama simpan; opsi = opsi fetch (mis. POST); batasMs = batas tunggu; cuaca = ikut dicatat di "Data cuaca diambil" */
  function ambilAPI(url, { menit = L_API.simpanMenit ?? 30, opsi, batasMs = 60000, cuaca = true } = {}) {
    const id = url + (opsi && opsi.body ? `#${opsi.body}` : '');
    if (janjiApi.has(id)) return janjiApi.get(id);
    const kunci = kunciUrl(id);
    let lama = null;
    try { lama = JSON.parse(localStorage.getItem(kunci)); } catch (e) { lama = null; }
    if (lama && lama.url !== id) lama = null;
    const segar = lama && Date.now() - lama.t < menit * 60000;
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const janji = segar
      ? Promise.resolve({ data: lama.data, waktu: new Date(lama.t), dariSimpanan: false })
      : new Promise((ok, gagal) => {
        const jam = setTimeout(() => { if (ac) ac.abort(); gagal(new Error(`server tidak menjawab dalam ${Math.round(batasMs / 1000)} detik`)); }, batasMs);
        fetch(url, { ...(opsi || {}), ...(ac ? { signal: ac.signal } : {}) })
          .then(async (r) => {
            const teks = await r.text();
            let j = null;
            try { j = JSON.parse(teks); } catch (e) { j = null; }
            if (!r.ok) {
              const alasan = `${r.status}${j && j.reason ? ` ${j.reason}` : ''}`;
              throw new Error([429, 502, 503, 504].includes(r.status) ? `server sedang sibuk (kode ${r.status}), coba lagi beberapa saat lagi` : `server menolak permintaan (${alasan})`);
            }
            if (j === null) {
              throw new Error(/timeout|time-out/i.test(teks) ? 'server sedang sibuk (waktu tunggu habis), coba lagi beberapa saat lagi' : 'server mengirim halaman galat, bukan data');
            }
            return j;
          })
          .then((data) => {
            // layanan ArcGIS mengirim galat sebagai JSON berstatus 200
            if (data && data.error && typeof data.error === 'object') {
              const kode = data.error.code;
              throw new Error([503, 504].includes(kode) ? `server sedang sibuk (kode ${kode}), coba nyalakan lagi beberapa saat lagi`
                : `server menjawab galat (kode ${kode || '?'}${data.error.message ? `: ${data.error.message}` : ''})`);
            }
            try { localStorage.setItem(kunci, JSON.stringify({ url: id, t: Date.now(), data })); } catch (e) { /* penyimpanan penuh */ }
            return { data, waktu: new Date(), dariSimpanan: false };
          })
          .then(ok, gagal)
          .finally(() => clearTimeout(jam));
      }).catch((e) => {
        janjiApi.delete(id);
        let host = '';
        try { host = new URL(url).host; } catch (er) { host = ''; }
        const pesan = e instanceof TypeError ? `tidak bisa menghubungi ${host || 'server data'} (internet putus atau server sedang tidak bisa diakses)` : e.message;
        if (lama) return { data: lama.data, waktu: new Date(lama.t), dariSimpanan: true, galat: pesan };
        throw new Error(pesan);
      });
    if (!cuaca) { janjiApi.set(id, janji); return janji; }
    janji.then((h) => {
      if (!infoApi.waktu || h.waktu > infoApi.waktu) infoApi.waktu = h.waktu;
      if (h.dariSimpanan) { infoApi.dariSimpanan = true; infoApi.galat = h.galat; }
      tambahAtribusi();
    }).catch((e) => {
      if (infoApi.waktu) return;
      $('#waktuData').innerHTML = `Data cuaca &amp; debit belum bisa diambil: ${esc(e.message)} · <button type="button" class="tautan-tombol" id="tblMuatUlang">Coba lagi</button>`;
    });
    janjiApi.set(id, janji);
    return janji;
  }
  const daftarLokasi = (hasil) => (Array.isArray(hasil) ? hasil : [hasil]);
  const koordinatParam = (titik) => ({
    lat: titik.map((c) => c[1].toFixed(4)).join(','),
    lon: titik.map((c) => c[0].toFixed(4)).join(',')
  });

  /* Sumber nilai untuk layer 'pengukuran'. Hasil: Map id -> { seri, kini, ... } */
  const SUMBER = {
    async csv(d) {
      const teks = d.csvVar && typeof window[d.csvVar] === 'string' ? window[d.csvVar]
        : d.csvBlok && $(`#${d.csvBlok}`) ? $(`#${d.csvBlok}`).textContent
        : d.url ? await ambilUrl(d.url, 'text') : '';
      const per = bacaCSV(teks, d.kolomCSV || { id: 'id_pos', waktu: 'waktu', nilai: 'nilai' });
      const hasil = new Map();
      per.forEach((seri, id) => hasil.set(id, { seri, kini: seri[seri.length - 1] }));
      return hasil;
    },

    async 'openmeteo-hujan'(d, titik, id) {
      const { lat, lon } = koordinatParam(titik);
      const url = `${L_API.apiCuaca}?latitude=${lat}&longitude=${lon}&hourly=precipitation&past_days=14&forecast_days=4&timezone=Asia%2FJakarta`;
      const { data } = await ambilAPI(url);
      const lokasi = daftarLokasi(data);
      const kini = jamKini(), batas24 = kini.getTime() - 24 * JAM, kunciHariIni = isoTgl(kini);
      const hasil = new Map();
      titik.forEach((_, i) => {
        const r = lokasi[i];
        if (!r || !r.hourly) return;
        const t = r.hourly.time, v = r.hourly.precipitation;
        const lalu = new Map(), depan = new Map();
        const tglAwal = String(t[0]).slice(0, 10);
        let jml24 = 0;
        for (let k = 0; k < t.length; k++) {
          if (v[k] == null) continue;
          const w = bacaWaktu(t[k]);
          const tgl = isoTgl(new Date(w.getTime() - JAM)); // nilai jam HH = hujan dari HH-1 sampai HH
          if (tgl < tglAwal) continue; // jam 00.00 hari pertama milik hari sebelumnya yang tidak lengkap
          const wadah = w <= kini ? lalu : depan;
          wadah.set(tgl, (wadah.get(tgl) || 0) + v[k]);
          if (w <= kini && w.getTime() > batas24) jml24 += v[k];
        }
        const seri = [...lalu].map(([tgl, n]) => ({ w: bacaWaktu(tgl), n: Math.round(n * 10) / 10 }));
        const prakiraan = [...depan].filter(([tgl]) => tgl > kunciHariIni).slice(0, 2)
          .map(([tgl, n]) => ({ w: bacaWaktu(tgl), n: Math.round(n * 10) / 10 }));
        hasil.set(id[i], { seri, kini: { w: kini, n: Math.round(jml24 * 10) / 10 }, prakiraan });
      });
      return hasil;
    },

    async glofas(d, titik, id) {
      const { lat, lon } = koordinatParam(titik);
      const url = `${L_API.apiBanjir}?latitude=${lat}&longitude=${lon}&daily=river_discharge&past_days=92&forecast_days=${d.grafik.hariDepan || 14}`;
      const { data } = await ambilAPI(url);
      const lokasi = daftarLokasi(data);
      const hari = hariIni();
      const hasil = new Map();
      titik.forEach((_, i) => {
        const r = lokasi[i];
        if (!r || !r.daily) return;
        const seri = r.daily.time.map((tgl, k) => ({ w: bacaWaktu(tgl), n: r.daily.river_discharge[k] }))
          .filter((s) => s.w && Number.isFinite(s.n));
        const lalu = seri.filter((s) => s.w < hari);
        const kini = seri.filter((s) => s.w <= hari).pop();
        const acuan = lalu.length ? lalu.reduce((a, s) => a + s.n, 0) / lalu.length : null;
        hasil.set(id[i], { seri, kini, acuan, sel: [r.latitude, r.longitude] });
      });
      return hasil;
    }
  };

  /* ---------------- Vektor langsung dari layanan ---------------- */
  // OpenStreetMap (Overpass) -> GeoJSON garis
  function osmKeGeoJSON(data) {
    const fitur = (data.elements || []).filter((el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length > 1)
      .map((el) => ({
        type: 'Feature',
        properties: { osm_id: el.id, name: (el.tags && el.tags.name) || '', waterway: (el.tags && el.tags.waterway) || '' },
        geometry: { type: 'LineString', coordinates: el.geometry.map((g) => [Math.round(g.lon * 1e5) / 1e5, Math.round(g.lat * 1e5) / 1e5]) }
      }));
    return { type: 'FeatureCollection', features: fitur };
  }

  /* JSON ArcGIS (f=json) -> GeoJSON, untuk server ArcGIS lama yang belum mendukung f=geojson */
  function esriKeGeoJSON(data) {
    const alias = {};
    (data.fields || []).forEach((f) => { if (f.alias && f.alias !== f.name) alias[f.name] = f.alias; });
    const luasBertanda = (r) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
    const geom = (g) => {
      if (!g) return null;
      if (Number.isFinite(g.x)) return { type: 'Point', coordinates: [g.x, g.y] };
      if (g.paths) return { type: 'MultiLineString', coordinates: g.paths };
      if (g.rings) {
        const poli = [];
        g.rings.forEach((r) => {
          if (luasBertanda(r) <= 0 || !poli.length) poli.push([r]); // searah jarum jam = cincin luar
          else (poli.find((pl) => dalamCincin(r[0][0], r[0][1], pl[0])) || poli[poli.length - 1]).push(r);
        });
        return poli.length === 1 ? { type: 'Polygon', coordinates: poli[0] } : { type: 'MultiPolygon', coordinates: poli };
      }
      return null;
    };
    const fitur = (data.features || []).map((f) => ({
      type: 'Feature',
      properties: Object.fromEntries(Object.entries(f.attributes || {}).filter(([k]) => !/^(shape|objectid$|fid$)/i.test(k))),
      geometry: geom(f.geometry)
    }));
    return { type: 'FeatureCollection', features: fitur, alias };
  }

  /* Titik di dalam (multi)poligon GeoJSON, lubang diperhitungkan */
  function dalamGeom(x, y, g) {
    const poli = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return poli.some((pl) => dalamCincin(x, y, pl[0]) && !pl.slice(1).some((h) => dalamCincin(x, y, h)));
  }
  function semuaTitik(g) {
    const hasil = [];
    const jalan = (c) => { if (typeof c[0] === 'number') hasil.push(c); else c.forEach(jalan); };
    if (g && g.coordinates) jalan(g.coordinates);
    return hasil;
  }

  /* Hanya fitur yang menyentuh kabupaten (perkiraan cepat lewat titik-titik sudutnya) */
  async function saringKab(gj) {
    const o = LAPIS.get(K.peta.saringKe || K.peta.paskanKe);
    await siapkan(o);
    const kab = o.gj.features.map((f) => f.geometry).filter(Boolean);
    const dalamKab = (c) => kab.some((g) => dalamGeom(c[0], c[1], g));
    const sampelKab = kab.flatMap((g) => semuaTitik(g).filter((_, i) => i % 15 === 0));
    gj.features = gj.features.filter((f) => {
      const g = f.geometry;
      if (!g) return false;
      const titik = semuaTitik(g);
      if (titik.some(dalamKab)) return true;
      return /Polygon/.test(g.type) && sampelKab.some((c) => dalamGeom(c[0], c[1], g));
    });
    return gj;
  }

  async function muatLayanan(d) {
    const l = d.layanan;
    const [b, s, t, u] = l.bbox || K.peta.bbox;   // layanan.bbox [barat, selatan, timur, utara] bila wilayahnya lebih luas
    const menit = (l.simpanHari ?? 30) * 1440;
    let gj;
    if (l.tipe === 'arcgis') {
      // url boleh satu layer atau daftar beberapa layer (digabung)
      const daftar = Array.isArray(l.url) ? l.url : [l.url];
      const hasil = await Promise.allSettled(daftar.map(async (lapisan) => {
        const url = `${lapisan}/query?where=${encodeURIComponent(l.where || '1=1')}&geometry=${b},${s},${t},${u}&geometryType=esriGeometryEnvelope&inSR=4326`
          + `&spatialRel=esriSpatialRelIntersects&outFields=${encodeURIComponent(l.kolom || '*')}&returnGeometry=true&outSR=4326&geometryPrecision=5`
          + `${l.sederhana ? `&maxAllowableOffset=${l.sederhana}` : ''}&f=${l.format === 'esri' ? 'json' : 'geojson'}`;
        const { data } = await ambilAPI(url, { menit, batasMs: 70000, cuaca: false });
        if (!data || !Array.isArray(data.features)) throw new Error('jawaban layanan bukan data peta');
        return l.format === 'esri' ? esriKeGeoJSON(data) : data;
      }));
      const berhasil = hasil.filter((h) => h.status === 'fulfilled').map((h) => h.value);
      if (!berhasil.length) throw hasil[0].reason;
      gj = { type: 'FeatureCollection', features: berhasil.flatMap((x) => x.features.map((f) => ({ type: 'Feature', properties: f.properties || {}, geometry: f.geometry }))) };
      const alias = Object.assign({}, ...berhasil.map((x) => x.alias || {}));
      if (Object.keys(alias).length) d.aliasLayanan = alias;
    } else if (l.tipe === 'overpass') {
      const kueri = `[out:json][timeout:90];(${l.kueri.map((q) => `${q}(${s},${b},${u},${t});`).join('')});out geom;`;
      const opsi = { method: 'POST', body: `data=${encodeURIComponent(kueri)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } };
      // server Overpass umum sering penuh; coba server cadangan satu per satu
      let data = null, galat = null;
      for (const server of Array.isArray(l.url) ? l.url : [l.url]) {
        try { ({ data } = await ambilAPI(server, { menit, batasMs: 100000, cuaca: false, opsi })); break; } catch (e) { galat = e; }
      }
      if (!data) throw galat;
      gj = osmKeGeoJSON(data);
    } else {
      throw new Error(`jenis layanan "${l.tipe}" tidak dikenal`);
    }
    if (d.aliasLayanan) gj.alias = d.aliasLayanan;
    if (d.ubahAtribut) gj.features.forEach((f) => { f.properties = d.ubahAtribut(f.properties || {}); });
    if (l.potongKab) await saringKab(gj);
    if (!gj.features.length) throw new Error('layanan tidak mengembalikan fitur di wilayah ini');
    return gj;
  }

  /* Data milik sendiri (data/data-sendiri.js) dipakai lebih dulu bila diisi.
     Bila kolom nama yang dipakai config tidak ada, kolom yang mirip "nama" disalin ke sana. */
  function pakaiSendiri(d, o) {
    const gj = SENDIRI[d.id];
    o.dariSendiri = false;
    if (!gj) return null;
    if (!Array.isArray(gj.features)) throw new Error(`data/data-sendiri.js kunci "${d.id}" bukan FeatureCollection GeoJSON`);
    if (d.kolomNama) {
      gj.features.forEach((f) => {
        const p = f.properties || (f.properties = {});
        if (p[d.kolomNama] != null && p[d.kolomNama] !== '') return;
        const k = Object.keys(p).find((x) => /^(nama|name|namobj|nm_?\w*|nama_\w+)$/i.test(x) && typeof p[x] === 'string');
        if (k) p[d.kolomNama] = p[k];
      });
    }
    o.dariSendiri = true;
    return gj;
  }

  /* Coba layanan utama, lalu layanan cadangan bila ada */
  async function muatDenganCadangan(d, o) {
    const daftar = [d.layanan, ...(d.layanan.cadangan || [])];
    const galat = [];
    for (const l of daftar) {
      try {
        const salinan = { ...d, layanan: l };
        const gj = await muatLayanan(salinan);
        o.layananAktif = l;
        if (gj.alias) d.alias = { ...gj.alias, ...(d.alias || {}) };
        return gj;
      } catch (e) { galat.push(daftar.length > 1 ? `${l.nama}: ${e.message}` : e.message); }
    }
    // cadanganData: bila semua layanan gagal, pakai data yang tersimpan di data/vektor.js
    const c = d.cadanganData;
    if (c && DATA[c.kunci] && Array.isArray(DATA[c.kunci].features)) {
      const gj = { type: 'FeatureCollection', features: DATA[c.kunci].features.map((f) => {
        const p = { ...(f.properties || {}), ...(c.ubah ? c.ubah(f.properties || {}) : {}) };
        return { type: 'Feature', properties: d.ubahAtribut ? d.ubahAtribut(p) : p, geometry: f.geometry };
      }) };
      o.layananAktif = { nama: `${c.nama || 'data tersimpan'} di data/vektor.js (cadangan, karena layanan tidak terjangkau: ${galat.join(' | ')})`, url: '', cadangan: true };
      return gj;
    }
    throw new Error(galat.join(' | '));
  }

  /* Titik di bagian dalam poligon yang paling jauh dari tepinya (untuk label), dicari dengan kisi bertingkat */
  function titikDalam(geom) {
    const bagian = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    const luas = (r) => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
    const poli = bagian.slice().sort((a, b) => luas(b[0]) - luas(a[0]))[0];
    const kx = Math.cos((poli[0][0][1] * Math.PI) / 180);
    const dalam = (x, y) => poli.reduce((isi, ring) => {
      let c = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return isi !== c;
    }, false);
    const jarak = (x, y) => {
      let m = Infinity;
      for (const ring of poli) for (let i = 1; i < ring.length; i++) {
        const ax = ring[i - 1][0] * kx, ay = ring[i - 1][1], bx = ring[i][0] * kx, by = ring[i][1], px = x * kx;
        const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        m = Math.min(m, (px - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
      }
      return m;
    };
    let [x0, y0, x1, y1] = poli[0].reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [Infinity, Infinity, -Infinity, -Infinity]);
    let terbaik = null;
    for (let tahap = 0; tahap < 3; tahap++) {
      const n = 24, sx = (x1 - x0) / n, sy = (y1 - y0) / n;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
        const x = x0 + i * sx, y = y0 + j * sy;
        if (!dalam(x, y)) continue;
        const dd = jarak(x, y);
        if (!terbaik || dd > terbaik[2]) terbaik = [x, y, dd];
      }
      if (!terbaik) break;
      [x0, x1, y0, y1] = [terbaik[0] - 2 * sx, terbaik[0] + 2 * sx, terbaik[1] - 2 * sy, terbaik[1] + 2 * sy];
    }
    return terbaik ? [terbaik[0], terbaik[1]] : null;
  }

  /* ---------------- Status layer ---------------- */
  const LAPIS = new Map(); // id -> { def, grup, el, input, lf, janji, status, fitur, ... }
  const semuaDef = [];
  K.grup.forEach((g) => g.layer.forEach((d) => {
    semuaDef.push(d);
    LAPIS.set(d.id, { def: d, grup: g, status: 'belum', nyala: false });
  }));
  const adaData = (d) => !d.belumAda;
  const judulFitur = (d, p) => (d.judulFitur ? d.judulFitur(p) : (p[d.kolomNama] ?? d.nama));

  /* ---------------- Peta ---------------- */
  const peta = L.map('map', { zoomControl: false, minZoom: K.peta.zoomMin, maxZoom: K.peta.zoomMaks })
    .setView(K.peta.pusat, K.peta.zoom);
  peta.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  let atribusiDipasang = false;
  const atribusiLayer = new Set();
  function tambahAtribusi() {
    if (atribusiDipasang || !L_API.atribusi) return;
    atribusiDipasang = true;
    peta.attributionControl.addAttribution(L_API.atribusi);
  }
  // cetak (365): peta cetak hasil georeferensi, di atas topeng supaya area di luar kabupaten tetap terlihat
  // garisHalo (415): pinggiran putih garis sungai, SELALU di bawah pane garis (420).
  // Jangan mengandalkan urutan di L.featureGroup: Leaflet menggambar anggota grup menurut nomor
  // _leaflet_id, bukan urutan daftar, sehingga halo bisa tergambar di atas garis birunya.
  [['raster', 350], ['topeng', 360], ['cetak', 365], ['batas', 370], ['poligon', 380], ['garisHalo', 415], ['garis', 420]].forEach(([nama, z]) => {
    peta.createPane(nama).style.zIndex = z;
  });
  peta.getPane('garisHalo').style.pointerEvents = 'none';
  peta.getPane('raster').style.pointerEvents = 'none';
  peta.getPane('topeng').style.pointerEvents = 'none';
  peta.getPane('cetak').style.pointerEvents = 'none';

  L.control.zoom({ position: 'topright', zoomInTitle: 'Perbesar', zoomOutTitle: 'Perkecil' }).addTo(peta);
  const IKON = {
    rumah: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7M5 10v10h14V10"/></svg>',
    penuh: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    panel: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>'
  };
  const panelTertutup = () => $('#gisLayout').classList.contains('panel-tutup');
  function perbaruiLabelPanel() {
    const t = $('[data-alat="panel"]');
    if (!t) return;
    const label = panelTertutup() ? 'Tampilkan panel' : 'Sembunyikan panel';
    t.setAttribute('aria-expanded', String(!panelTertutup()));
    t.setAttribute('aria-label', label);
    t.title = label;
  }
  function aturPanel(tutup) {
    const g = $('#gisLayout');
    const tertutup = typeof tutup === 'boolean' ? tutup : !panelTertutup();
    g.classList.toggle('panel-tutup', tertutup);
    perbaruiLabelPanel();
    peta.invalidateSize();
  }
  const KontrolAlat = L.Control.extend({
    options: { position: 'topright' },
    onAdd() {
      const div = L.DomUtil.create('div', 'leaflet-bar');
      div.innerHTML = [
        ['rumah', 'Kembali ke tampilan awal'], ['penuh', 'Layar penuh'], ['panel', 'Sembunyikan/tampilkan panel']
      ].map(([k, t]) => `<a href="#" role="button" data-alat="${k}" title="${t}" aria-label="${t}">${IKON[k]}</a>`).join('');
      L.DomEvent.disableClickPropagation(div);
      div.addEventListener('click', (e) => {
        const a = e.target.closest('[data-alat]');
        if (!a) return;
        e.preventDefault();
        if (a.dataset.alat === 'rumah') keAwal();
        if (a.dataset.alat === 'penuh') layarPenuh();
        if (a.dataset.alat === 'panel') aturPanel();
      });
      return div;
    }
  });
  new KontrolAlat().addTo(peta);
  perbaruiLabelPanel();
  L.control.scale({ position: 'bottomright', imperial: false }).addTo(peta);

  // KONFIG.peta.tampilanAwal [[selatan, barat], [utara, timur]] bila diisi; bila tidak, mengikuti layer paskanKe
  let batasAwal = K.peta.tampilanAwal || null;
  function keAwal() {
    if (batasAwal) peta.fitBounds(batasAwal, { padding: [30, 30] });
    else peta.setView(K.peta.pusat, K.peta.zoom);
  }
  if (batasAwal) keAwal();

  function layarPenuh() {
    const el = $('#mapWrap');
    const aktif = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (aktif) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    } catch (e) { /* peramban menolak layar penuh */ }
  }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => setTimeout(() => peta.invalidateSize(), 150)));

  peta.on('mousemove', (e) => {
    $('#koordinat-kursor').textContent = `Lat ${e.latlng.lat.toFixed(5)}  |  Lon ${e.latlng.lng.toFixed(5)}`;
  });
  const aturLabel = () => peta.getContainer().classList.toggle('label-sembunyi', peta.getZoom() < (K.peta.zoomLabel ?? 11));
  peta.on('zoomend', aturLabel);
  aturLabel();

  const pesanGalat = new Map();
  function status(teks, galat = false) {
    const el = $('#status-peta');
    el.hidden = !teks;
    el.classList.toggle('error', galat);
    el.innerHTML = teks || '';
  }
  function laporGalat(o, pesan) {
    pesanGalat.set(o.def.nama, pesan);
    status(`<b>Sebagian data belum termuat</b> <button type="button" class="tutup-status" aria-label="Tutup">&times;</button><br>${[...pesanGalat].map(([n, p]) => `${esc(n)}: ${esc(p)}`).join('<br>')}`, true);
  }
  $('#status-peta').addEventListener('click', (e) => { if (e.target.closest('.tutup-status')) status(null); });

  /* ---------------- Simbol ---------------- */
  function svgIkon(ikon, warna, ukuran = 26) {
    const isi = ikon === 'situ'
      ? '<path d="M6 11.5c1.8-1.2 3.2-1.2 5 0s3.2 1.2 5 0 3.2-1.2 4.5-.4M6 15.5c1.8-1.2 3.2-1.2 5 0s3.2 1.2 5 0 3.2-1.2 4.5-.4" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
      : ikon === 'duga'
      ? `<rect x="10.5" y="5.5" width="5" height="12.5" rx="1" fill="#fff"/><path d="M10.5 8h3M10.5 11h2M10.5 14h3" stroke="${warna}" stroke-width="1.4"/><path d="M6.5 19.6c1.9-1.3 3.2-1.3 4.8 0s2.9 1.3 4.8 0 2.9-1.2 3.6-.5" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
      : '<path d="M13 5.8c2.6 3.3 4.5 5.9 4.5 8.2a4.5 4.5 0 0 1-9 0c0-2.3 1.9-4.9 4.5-8.2z" fill="#fff"/>';
    return `<svg viewBox="0 0 26 26" width="${ukuran}" height="${ukuran}" aria-hidden="true"><circle cx="13" cy="13" r="11.5" fill="${warna}" stroke="#fff" stroke-width="2"/>${isi}</svg>`;
  }

  function svgSimbol(d) {
    const s = d.simbol || {};
    const buka = '<svg viewBox="0 0 26 26" aria-hidden="true">';
    if (d.jenis === 'ubin') {
      const w = (d.legendaKotak || []).map((k) => k.warna);
      return `${buka}${[0, 1, 2, 3].map((i) => `<rect x="${3 + (i % 2) * 10}" y="${3 + Math.floor(i / 2) * 10}" width="10" height="10" fill="${w[i % w.length] || '#ccc'}" stroke="#8a7aa8" stroke-width=".6"/>`).join('')}</svg>`;
    }
    if (d.belumAda) return `${buka}<rect x="4" y="4" width="18" height="18" rx="4" fill="none" stroke="#a9bac4" stroke-width="1.6" stroke-dasharray="3 2.5"/></svg>`;
    if (d.jenis === 'titik') return svgIkon(s.ikon, s.warna);
    if (d.jenis === 'garis') {
      return `${buka}<path d="M3 19c5-9 10 3 20-9" fill="none" stroke="${s.warna}" stroke-width="${Math.max(s.tebal || 2, 2)}" stroke-linecap="round"${s.putus ? ` stroke-dasharray="${s.putus}"` : ''}/></svg>`;
    }
    if (d.jenis === 'poligon') {
      const isi = s.isi === false || !s.opasitasIsi ? 'none' : s.isi || s.warna;
      return `${buka}<path d="M4 7l9-3 9 5-2 11-12 2z" fill="${isi}" fill-opacity="${Math.max(s.opasitasIsi ?? 0.2, 0.3)}" stroke="${s.warna}" stroke-width="${Math.min(Math.max(s.tebal || 1.5, 1.5), 2.6)}" stroke-linejoin="round"${s.putus ? ' stroke-dasharray="4 3"' : ''}/></svg>`;
    }
    if (d.jenis === 'pengukuran') {
      const w = K.kategori[d.klasifikasi].slice(-4).map((k) => k.warna);
      return `${buka}${w.map((c, i) => `<rect x="${3 + i * 5.5}" y="${18 - i * 4}" width="4.5" height="${5 + i * 4}" rx="1.2" fill="${c}"/>`).join('')}</svg>`;
    }
    if (d.jenis === 'raster') {
      const w = d.legenda ? (K.kategori[d.legenda] || []).map((k) => k.warna) : ['#d7f0c0', '#7fd07a', '#f6d34a', '#e0452a'];
      const pola = d.legenda ? [1, 0, 0, 2, 1, 0, 3, 2, 1] : [0, 1, 0, 1, 2, 1, 2, 3, 2];
      return `${buka}${pola.map((p, i) => `<rect x="${3 + (i % 3) * 7}" y="${3 + Math.floor(i / 3) * 7}" width="7" height="7" fill="${w[p] || '#ccc'}"/>`).join('')}</svg>`;
    }
    return `${buka}<rect x="4" y="4" width="18" height="18" rx="3" fill="#c9d3dc"/></svg>`;
  }

  /* Layer dengan skalaZoom: true menebal saat peta diperbesar dan menipis saat diperkecil.
     Faktor 1 pada zoom awal (KONFIG.peta.zoom), bertambah 0,25 tiap tingkat zoom, dibatasi 0,75–2. */
  function faktorZoom(d) {
    if (!d.skalaZoom) return 1;
    const z = peta.getZoom(), acuan = K.peta.zoom || 10;
    return Math.min(2, Math.max(0.75, 1 + 0.25 * (z - acuan)));
  }

  function gaya(d, p) {
    const s = d.simbol || {};
    const dasar = d.jenis === 'garis'
      ? { color: s.warna, weight: s.tebal || 2, opacity: 0.95, dashArray: s.putus || null, lineCap: 'round', lineJoin: 'round' }
      : { color: s.warna, weight: s.tebal || 1.5, opacity: 0.95, dashArray: s.putus || null, fill: s.isi !== false, fillColor: s.isi || s.warna, fillOpacity: s.opasitasIsi ?? 0.2 };
    const hasil = d.gayaFitur && p ? Object.assign(dasar, d.gayaFitur(p)) : dasar;
    hasil.weight = Math.round(hasil.weight * faktorZoom(d) * 100) / 100;
    return hasil;
  }

  /* ---------------- Klasifikasi nilai ---------------- */
  const kelas = (kat, v) => kat.find((k) => v >= k.min && (k.maks == null || v < k.maks)) || kat[kat.length - 1];
  function statusNilai(d, n, p, acuan) {
    const kat = K.kategori[d.klasifikasi];
    if (d.klasifikasi === 'tma') {
      const [s3, s2, s1] = (d.kolomSiaga || []).map((k) => Number(p[k]));
      let i = 0;
      if (Number.isFinite(s1) && n >= s1) i = 3;
      else if (Number.isFinite(s2) && n >= s2) i = 2;
      else if (Number.isFinite(s3) && n >= s3) i = 1;
      return kat[i];
    }
    if (d.klasifikasi === 'debit') return kelas(kat, acuan > 0 ? n / acuan : 0);
    return kelas(kat, n);
  }
  const desimal = (d) => (d.satuan === 'cm' ? 0 : 1);
  const fWaktuData = (d, w) => (d.harian ? fTanggal(w) : fWaktu(w));

  function ringkasTren(d, it) {
    const seri = it.seri, t = it.kini;
    if (d.klasifikasi === 'hujan') {
      const batas = seri[seri.length - 1].w.getTime() - 7 * HARI_MS;
      const jml = seri.filter((s) => s.w.getTime() > batas).reduce((a, s) => a + s.n, 0);
      return `Akumulasi 7 hari: ${angka(jml)} ${d.satuan}`;
    }
    if (d.klasifikasi === 'debit') {
      return it.acuan ? `Rata-rata 92 hari: ${angka(it.acuan)} ${d.satuan} · hari ini ${angka(t.n / it.acuan)}× rata-rata` : '';
    }
    const i = seri.indexOf(t), s = seri[i - 1];
    if (!s) return 'Baru satu data';
    const beda = t.n - s.n;
    const jam = Math.round((t.w - s.w) / JAM);
    if (Math.abs(beda) < 0.5) return `Tetap dalam ${jam} jam terakhir`;
    return `${beda > 0 ? '▲ Naik' : '▼ Turun'} ${angka(Math.abs(beda), desimal(d))} ${d.satuan} dalam ${jam} jam terakhir`;
  }

  /* ---------------- Grafik (SVG) ---------------- */
  function maksRapi(v) {
    if (v <= 0) return 10;
    const p = 10 ** Math.floor(Math.log10(v));
    return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((x) => x >= v);
  }
  const labelTgl = (w, jam) => `${w.getDate()}/${w.getMonth() + 1}${jam ? ' ' + fJam(w) : ''}`;

  /* Grafik batang curah hujan harian, batang terakhir = hari ini (sampai jam sekarang) */
  function grafikBatang(d, seri, p) {
    const W = 290, H = 136, ml = 32, mr = 8, mt = 12, mb = 24;
    const data = seri.slice(-(d.grafik.hari || 14));
    const iw = W - ml - mr, ih = H - mt - mb;
    const maks = maksRapi(Math.max(...data.map((s) => s.n), 5) * 1.05);
    const y = (v) => mt + ih - (v / maks) * ih;
    let s = `<svg class="grafik" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(d.grafik.judul)}">`;
    [0, maks / 2, maks].forEach((v) => {
      s += `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e9ef"/><text x="${ml - 5}" y="${y(v) + 3.5}" text-anchor="end">${angka(v, 0)}</text>`;
    });
    const n = data.length, bw = iw / Math.max(n, 1);
    data.forEach((v, i) => {
      const st = statusNilai(d, v.n, p);
      const bx = ml + i * bw + bw * 0.15;
      s += `<rect x="${bx.toFixed(1)}" y="${y(v.n).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${(y(0) - y(v.n)).toFixed(1)}" rx="1.5" fill="${st.warna}"${i === n - 1 ? ' fill-opacity=".6"' : ''}><title>${labelTgl(v.w)}: ${angka(v.n)} mm</title></rect>`;
    });
    [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i && n).forEach((i, k, a) => {
      const anchor = a.length === 1 ? 'middle' : ['start', 'middle', 'end'][k];
      const cx = anchor === 'start' ? ml + i * bw : anchor === 'end' ? ml + (i + 1) * bw : ml + (i + 0.5) * bw;
      s += `<text x="${cx}" y="${H - 6}" text-anchor="${anchor}">${i === n - 1 ? 'hari ini' : labelTgl(data[i].w)}</text>`;
    });
    return `${s}<line x1="${ml}" x2="${W - mr}" y1="${y(0)}" y2="${y(0)}" stroke="#9aa8b5"/></svg>`;
  }

  /* Grafik garis: bagian sesudah "kini" (prakiraan) digambar putus-putus.
     acuan = garis mendatar (batas siaga atau rata-rata). */
  function grafikGaris({ data, awal, akhir, kini, acuan = [], judul, jamDiLabel }) {
    const W = 290, H = 136, ml = 32, mt = 12, mb = 24, mr = acuan.length ? 46 : 10;
    const iw = W - ml - mr, ih = H - mt - mb;
    let maks = Math.max(...data.map((s) => s.n), 1);
    const acuanTampil = acuan.filter((g) => Number.isFinite(g.v) && g.v <= Math.max(maks * 1.35, acuan[0]?.v || 0));
    maks = maksRapi(Math.max(maks, ...acuanTampil.map((g) => g.v)) * 1.05);
    const y = (v) => mt + ih - (v / maks) * ih;
    const x = (t) => ml + ((t - awal) / (akhir - awal)) * iw;
    let s = `<svg class="grafik" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(judul)}">`;
    [0, maks / 2, maks].forEach((v) => {
      s += `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e9ef"/><text x="${ml - 5}" y="${y(v) + 3.5}" text-anchor="end">${angka(v, v < 10 ? 1 : 0)}</text>`;
    });
    acuanTampil.forEach((g) => {
      s += `<line x1="${ml}" x2="${W - mr}" y1="${y(g.v)}" y2="${y(g.v)}" stroke="${g.warna}" stroke-width="1.5" stroke-dasharray="5 3"/>`;
      s += `<text x="${W - mr + 4}" y="${y(g.v) + 3.5}" style="fill:${g.warna};font-weight:700">${esc(g.label)}</text>`;
    });
    const pt = (v) => `${x(v.w.getTime()).toFixed(1)},${y(v.n).toFixed(1)}`;
    const lalu = kini ? data.filter((v) => v.w <= kini) : data;
    const depan = kini ? data.filter((v) => v.w >= kini) : [];
    if (lalu.length) {
      s += `<polygon points="${x(lalu[0].w.getTime()).toFixed(1)},${y(0)} ${lalu.map(pt).join(' ')} ${x(lalu[lalu.length - 1].w.getTime()).toFixed(1)},${y(0)}" fill="#0e9aa7" fill-opacity=".14"/>`;
      s += `<polyline points="${lalu.map(pt).join(' ')}" fill="none" stroke="#0e7490" stroke-width="2" stroke-linejoin="round"/>`;
    }
    if (depan.length > 1) s += `<polyline points="${depan.map(pt).join(' ')}" fill="none" stroke="#0e7490" stroke-width="2" stroke-dasharray="4 3"/>`;
    if (kini) {
      const xk = x(kini.getTime());
      s += `<line x1="${xk}" x2="${xk}" y1="${mt}" y2="${y(0)}" stroke="#9aa8b5" stroke-dasharray="2 2"/><text x="${xk + 3}" y="${mt + 8}">hari ini</text>`;
    }
    const titik = lalu[lalu.length - 1];
    if (titik) s += `<circle cx="${x(titik.w.getTime())}" cy="${y(titik.n)}" r="3.5" fill="#0e7490" stroke="#fff" stroke-width="1.5"/>`;
    [awal, (awal + akhir) / 2, akhir].forEach((t, i) => {
      s += `<text x="${x(t)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${labelTgl(new Date(t), jamDiLabel)}</text>`;
    });
    return `${s}<line x1="${ml}" x2="${W - mr}" y1="${y(0)}" y2="${y(0)}" stroke="#9aa8b5"/></svg>`;
  }

  function grafikUkur(d, it, p) {
    if (d.grafik.jenis === 'batang') return grafikBatang(d, it.seri, p);
    if (d.klasifikasi === 'debit') {
      const kini = hariIni().getTime();
      const awal = kini - d.grafik.hariLalu * HARI_MS, akhir = kini + d.grafik.hariDepan * HARI_MS;
      return grafikGaris({
        data: it.seri.filter((s) => s.w >= awal && s.w <= akhir), awal, akhir: Math.min(akhir, it.seri[it.seri.length - 1].w.getTime()),
        kini: hariIni(), judul: d.grafik.judul, acuan: it.acuan ? [{ v: it.acuan, label: 'rerata', warna: '#7b5cd6' }] : []
      });
    }
    const akhir = it.kini.w.getTime(), awal = akhir - (d.grafik.jam || 48) * JAM;
    const warna = K.kategori.tma;
    const acuan = (d.kolomSiaga || []).map((k, i) => ({ v: Number(p[k]), label: `S${3 - i} ${angka(Number(p[k]), 0)}`, warna: warna[i + 1].warna }));
    return grafikGaris({ data: it.seri.filter((s) => s.w >= awal), awal, akhir, judul: d.grafik.judul, acuan, jamDiLabel: true });
  }

  /* ---------------- Popup ---------------- */
  // Kolom kode/ID ditampilkan apa adanya (tanpa pemisah ribuan)
  const KOLOM_KODE = /(^|_)(id|fid|kode)$|^id_|objectid|hyriv|next_down|main_riv|hybas/i;
  const fmtNilai = (v, k) => (v === null || v === undefined || v === '' ? '—'
    : typeof v === 'number' ? (k && KOLOM_KODE.test(k) ? String(v) : angka(v, 2)) : v);
  function tabelAtribut(d, p, kecuali = []) {
    const kunci = (d.kolomPopup || Object.keys(p)).filter((k) => k !== d.kolomNama && !kecuali.includes(k) && k in p);
    if (!kunci.length) return '';
    return `<table>${kunci.map((k) => `<tr><td>${esc(d.alias?.[k] || k)}</td><td>${esc(fmtNilai(p[k], k))}</td></tr>`).join('')}</table>`;
  }
  const tautan = (d) => (d.tautan ? `<p class="tautan"><a href="${esc(d.tautan.url)}" target="_blank" rel="noopener">${esc(d.tautan.teks)} ↗</a></p>` : '');

  /* Profil stasiun (F-B): tampilkan field yang diketahui, sebutkan yang belum
     tersedia tanpa mengarang nilai. */
  function profilStasiun(d, p, geom) {
    const dasar = PROFIL_STASIUN[d.id];
    if (!dasar) return '';
    const id = p.id_pos ?? p.id_titik ?? p.NAMOBJ ?? p.OBJECTID ?? p.objectid ?? '';
    const k = (STASIUN[d.id] || {})[id] || {};
    const titik = geom && geom.type === 'Point' && Array.isArray(geom.coordinates);
    const lat = titik ? geom.coordinates[1] : null;
    const lng = titik ? geom.coordinates[0] : null;
    const nilai = {
      'Kode stasiun': k.kode ?? id,
      'Tipe': k.tipe ?? dasar.tipe,
      'Mode data': k.mode ?? dasar.mode,
      'Aktif': (k.aktif ?? dasar.aktif) === true ? 'Ya' : (k.aktif ?? dasar.aktif) === false ? 'Tidak' : null,
      'Elevasi': k.elevasi_m != null ? `${angka(k.elevasi_m, 0)} m` : null,
      'DAS': k.das ?? p.sungai ?? p.DAS ?? null,
      'Kode kabupaten': k.kode_kabupaten ?? null,
      'Kode kecamatan': k.kode_kecamatan ?? null,
      'Terpasang': k.terpasang ?? null,
      'Koordinat': lat != null && lng != null ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : null
    };
    const ada = Object.entries(nilai).filter(([, v]) => v !== null && v !== undefined && v !== '');
    const kosong = Object.entries(nilai).filter(([, v]) => v === null || v === undefined || v === '').map(([kunci]) => kunci);
    return `<details class="profil-stasiun"><summary>Profil stasiun</summary><table>${ada.map(([kunci, v]) => `<tr><td>${esc(kunci)}</td><td>${esc(v)}</td></tr>`).join('')}</table>${kosong.length ? `<p class="sumber-kecil">Belum tersedia: ${esc(kosong.join(', '))}. Tidak diisi agar tidak menimbulkan data palsu.</p>` : ''}${k.catatan || dasar.catatan ? `<p class="sumber-kecil">${esc(k.catatan || dasar.catatan)}</p>` : ''}</details>`;
  }

  /* Provenansi (F-C): sumber, kualitas, waktu observasi, dan waktu pengambilan. */
  function provenanceLine(d, waktu) {
    const p = metaLayer(d).provenansi;
    if (!p) return '';
    const bagian = [];
    if (p.sumber) bagian.push(`Sumber: ${p.sumber}`);
    if (p.kualitas) bagian.push(`Kualitas: ${labelKualitas(p.kualitas)}`);
    if (waktu) bagian.push(`Observasi: ${waktu}`);
    else if (p.observasi) bagian.push(`Observasi: ${p.observasi}`);
    if (p.diambil) bagian.push(`Diambil: ${p.diambil}`);
    return bagian.length ? `<p class="sumber-kecil prov">${esc(bagian.join(' · '))}</p>` : '';
  }

  /* ---------------- Nilai stasiun (Phase 2) ----------------
     Layer titik dengan `nilaiStasiun` memakai ID yang sama dengan layer
     pengukuran (titik_hujan -> ch_kec). Klik penanda memuat nilai terbaru
     lewat jalur sumber yang sudah ada; bila sumber tidak menjawab, popup
     menyebutkannya dan tidak mengarang angka. */
  function defUkurLokasi(idLokasi) {
    return K.grup.flatMap((g) => g.layer || [])
      .find((x) => x.jenis === 'pengukuran' && x.lokasi === idLokasi && x.klasifikasi === 'hujan') || null;
  }

  async function nilaiStasiunTerkini(d, f) {
    const ukur = defUkurLokasi(d.id);
    if (!ukur) return { ukur: null, it: null };
    const o = LAPIS.get(ukur.id);
    if (!o) return { ukur, it: null };
    await siapkan(o);
    const kolom = d.kolomId || 'id_titik';
    const id = String(f.properties?.[kolom] ?? '');
    const it = (o.fitur || []).find((x) => String(x.f.properties?.[kolom] ?? '') === id) || null;
    return { ukur, it };
  }

  function wadahNilaiStasiun(d) {
    return d.nilaiStasiun ? '<div class="nilai-stasiun"><p class="sumber-kecil">Memuat nilai hujan terbaru…</p></div>' : '';
  }

  async function isiNilaiStasiun(el, d, f) {
    const wadah = el && el.querySelector('.nilai-stasiun');
    if (!wadah) return;
    wadah.innerHTML = '<p class="sumber-kecil">Memuat nilai hujan terbaru…</p>';
    try {
      const { ukur, it } = await nilaiStasiunTerkini(d, f);
      if (!ukur) {
        wadah.innerHTML = '<p class="ket-kosong">Layer nilai hujan belum dikonfigurasi.</p>';
        return;
      }
      if (!it || !it.kini) {
        wadah.innerHTML = `<p class="ket-kosong">Belum tersedia: sumber tidak mengembalikan nilai hujan untuk titik ini.</p>${provenanceLine(ukur)}`;
        return;
      }
      const jam = fWaktuData(ukur, it.kini.w);
      wadah.innerHTML = `<div class="nilai-utama"><b>${angka(it.kini.n, desimal(ukur))}</b><span>${esc(ukur.satuan)}</span>${it.st ? `<span class="badge" style="${gayaWarna(it.st.warna)}">${esc(it.st.label)}</span>` : ''}</div>
        <p class="tren">24 jam sampai ${jam}</p>
        ${provenanceLine(ukur, jam)}`;
    } catch (e) {
      wadah.innerHTML = `<p class="ket-kosong">Nilai hujan belum bisa dimuat: ${esc(e.message)}</p><button type="button" class="btn-kecil btn-abu" data-ulang-nilai>Coba lagi</button>`;
      const ulang = wadah.querySelector('[data-ulang-nilai]');
      if (ulang) ulang.addEventListener('click', () => isiNilaiStasiun(el, d, f), { once: true });
    }
  }

  function popupFitur(o, f) {
    const d = o.def, p = f.properties || {};
    return `<div class="pop"><strong>${esc(judulFitur(d, p))}</strong><p class="sub">${esc(d.nama)}</p>${tabelAtribut(d, p)}${wadahNilaiStasiun(d)}${profilStasiun(d, p, f.geometry)}${tautan(d)}</div>`;
  }

  function popupUkur(o, lokDef, it) {
    const d = o.def, p = it.f.properties || {};
    let h = `<div class="pop"><strong>${esc(judulFitur(lokDef, p))}</strong><p class="sub">${esc(d.besaran)}</p>`;
    if (!it.kini) {
      const ket = d.sumber === 'csv'
        ? `Belum ada data ${esc(d.besaran.toLowerCase())} untuk pos ini. Isi file <code>${esc(d.berkasIsi || 'data/tma.js')}</code>.`
        : 'Data untuk titik ini tidak tersedia dari sumbernya.';
      return `${h}<p class="ket-kosong">${ket}</p>${provenanceLine(d)}${tabelAtribut(lokDef, p)}${tautan(lokDef)}</div>`;
    }
    const t = it.kini, st = it.st;
    h += `<div class="nilai-utama"><b>${angka(t.n, desimal(d))}</b><span>${esc(d.satuan)}</span><span class="badge" style="${gayaWarna(st.warna)}">${esc(st.label)}</span></div>`;
    const awalan = d.klasifikasi === 'hujan' ? '24 jam sampai' : d.harian ? 'Tanggal' : 'Data terakhir';
    h += `<p class="tren">${esc(ringkasTren(d, it))}<br>${awalan} ${fWaktuData(d, t.w)}</p>`;
    h += provenanceLine(d, fWaktuData(d, t.w));
    if (it.prakiraan && it.prakiraan.length) {
      h += `<p class="prakiraan">${it.prakiraan.map((x, i) => {
        const k = statusNilai(d, x.n, p);
        return `<span>${i === 0 ? 'Besok' : 'Lusa'} <b>${angka(x.n)} mm</b> <i style="background:${k.warna}"></i>${esc(k.label)}</span>`;
      }).join('')}</p>`;
    }
    h += `<p class="grafik-judul">${esc(d.grafik.judul)}</p>${grafikUkur(d, it, p)}`;
    if (it.sel) h += `<p class="sumber-kecil">Sel grid GloFAS terpilih: ${it.sel[0].toFixed(3)}, ${it.sel[1].toFixed(3)}</p>`;
    return `${h}${profilStasiun(lokDef, p, it.f.geometry)}${tabelAtribut(lokDef, p, ['id_titik', 'kecamatan', 'MAIN_RIV', 'ruas_HYRIV_ID'])}${tautan(lokDef)}</div>`;
  }

  /* ---------------- Membuat layer Leaflet ---------------- */
  function buatTopeng(gj) {
    const keLL = (ring) => ring.map((c) => [c[1], c[0]]);
    const lubang = [], enklave = [];
    gj.features.forEach((f) => {
      const g = f.geometry;
      if (!g) return;
      const poli = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      poli.forEach((cincin) => {
        lubang.push(keLL(cincin[0]));
        cincin.slice(1).forEach((dalam) => enklave.push([keLL(dalam)]));
      });
    });
    const dunia = [[-85, -180], [85, -180], [85, 180], [-85, 180]];
    return L.polygon([[dunia, ...lubang], ...enklave], {
      pane: 'topeng', interactive: false, stroke: false, fillColor: '#ffffff', fillOpacity: 0.72
    });
  }

  async function buatVektor(o) {
    const d = o.def, s = d.simbol || {};
    const gj = pakaiSendiri(d, o) || (d.layanan ? await muatDenganCadangan(d, o) : await muatGeoJSON(d));
    cekKoordinat(gj, d.data || d.url || d.nama);
    o.fitur = [];
    const lf = L.geoJSON(gj, {
      pane: d.pane || (d.jenis === 'poligon' ? 'poligon' : 'garis'),
      style: (f) => gaya(d, f && f.properties),
      // labelSaja: titik ditampilkan sebagai tulisan (miring mengikuti kolom 'sudut'), tidak bisa diklik
      // simbol.ukuran (px) mengatur besar ikon titik; bawaan 28
      pointToLayer: (f, ll) => d.labelSaja ? L.marker(ll, {
        icon: L.divIcon({ className: 'label-sungai', html: `<span style="transform:translate(-50%,-50%) rotate(${-(Number(f.properties?.sudut) || 0)}deg)">${esc(f.properties?.[d.kolomNama] ?? '')}</span>`, iconSize: [0, 0] }),
        interactive: false, keyboard: false
      }) : L.marker(ll, {
        // Area sentuh minimal 24 px (pedoman target size) walau titiknya digambar lebih kecil.
        icon: L.divIcon({
          className: 'mk-pos',
          html: svgIkon(s.ikon, s.warna, s.ukuran || 28),
          iconSize: [Math.max(24, s.ukuran || 28), Math.max(24, s.ukuran || 28)],
          iconAnchor: [Math.max(24, s.ukuran || 28) / 2, Math.max(24, s.ukuran || 28) / 2],
          popupAnchor: [0, -Math.max(24, s.ukuran || 28) / 2 + 2]
        }),
        title: String(judulFitur(d, f.properties || {})), riseOnHover: true
      }),
      onEachFeature: (f, l) => {
        o.fitur.push({ f, l });
        l.bindPopup(() => popupFitur(o, f), { maxWidth: 320, minWidth: 230 });
        if (d.nilaiStasiun) {
          l.on('popupopen', (e) => {
            const el = e.popup.getElement();
            if (el) isiNilaiStasiun(el, d, f);
          });
        }
        if (d.jenis === 'titik') return;
        const nama = d.kolomNama ? f.properties?.[d.kolomNama] : null;
        if (d.label && nama) {
          // labelDalam: label di titik terdalam poligon (bukan titik tengah geometris yang bisa jatuh di luar/di wilayah lain)
          if (d.labelDalam && f.geometry) {
            const t = titikDalam(f.geometry);
            if (t) { const ll = L.latLng ? L.latLng(t[1], t[0]) : { lat: t[1], lng: t[0] }; l.getCenter = () => ll; }
          }
          l.bindTooltip(esc(nama), { permanent: true, direction: 'center', className: d.labelKelas || 'label-kec', interactive: false });
        } else if (!d.latar) {
          l.bindTooltip(esc(judulFitur(d, f.properties || {})), { sticky: true, direction: 'top', opacity: 0.95 });
        }
        // layer latar (latar: true) tetap bisa diklik, tetapi tidak menebal/bertooltip saat dilewati kursor,
        // supaya perhatian tidak teralih dari layer utama (sungai)
        if (d.latar) return;
        // tebal dihitung saat kursor masuk, supaya mengikuti tingkat zoom saat itu
        l.on('mouseover', () => l.setStyle({ weight: gaya(d, f.properties).weight + 2, ...(d.jenis === 'poligon' && s.isi !== false ? { fillOpacity: Math.max(s.opasitasIsi ?? 0, 0.12) } : {}) }));
        l.on('mouseout', () => lf.resetStyle(l));
      }
    });

    // halo: garis tepi (biasanya putih) di bawah garis utama, supaya garis terbaca
    // di atas peta dasar apa pun dan "memotong" garis batas yang dilaluinya.
    // Halo ditaruh di pane sendiri (garisHalo, z 415) yang pasti di bawah pane garis (z 420).
    let halo = null;
    if (d.halo && d.jenis === 'garis') {
      const h = d.halo;
      halo = L.geoJSON(gj, {
        pane: d.paneHalo || 'garisHalo', interactive: false,
        style: (f) => ({ color: h.warna || '#fff', weight: gaya(d, f && f.properties).weight + (h.tebal ?? 3), opacity: h.opasitas ?? 0.9, lineCap: 'round', lineJoin: 'round' })
      });
    }
    if (d.skalaZoom) peta.on('zoomend', () => { lf.resetStyle(); if (halo) halo.resetStyle(); });

    if (d.jenis === 'garis') o.panjang = gj.features.reduce((a, f) => a + (f.geometry ? panjangKm(f.geometry) : 0), 0);
    o.batas = lf.getBounds();
    o.gj = gj;
    // urutan tumpukan diatur oleh pane masing-masing (topeng 360 < garisHalo 415 < garis 420), bukan urutan daftar ini
    const bagian = [d.topeng ? buatTopeng(gj) : null, halo, lf].filter(Boolean);
    return bagian.length === 1 ? lf : L.featureGroup(bagian);
  }

  async function buatUkur(o) {
    const d = o.def;
    const lok = LAPIS.get(d.lokasi);
    if (!lok) throw new Error(`layer lokasi "${d.lokasi}" tidak ada di konfigurasi`);
    await siapkan(lok); // layer lokasi ikut disiapkan supaya jumlah titiknya tampil di panel
    const gj = lok.gj;
    const titikF = gj.features.filter((f) => f.geometry && f.geometry.type === 'Point');
    const ambilNilai = SUMBER[d.sumber || 'csv'];
    if (!ambilNilai) throw new Error(`sumber "${d.sumber}" tidak dikenal`);
    const nilai = await ambilNilai(d, titikF.map((f) => f.geometry.coordinates), titikF.map((f) => String(f.properties?.[d.kolomId])));
    o.fitur = [];
    o.akhir = null;
    const grup = L.featureGroup();
    titikF.forEach((f) => {
      const p = f.properties || {};
      const v = nilai.get(String(p[d.kolomId])) || { seri: [] };
      const it = { f, ...v, seri: v.seri || [] };
      it.st = it.kini ? statusNilai(d, it.kini.n, p, it.acuan) : null;
      if (it.kini && (!o.akhir || it.kini.w > o.akhir)) o.akhir = it.kini.w;
      const warna = it.st ? it.st.warna : '#8795a1';
      const html = `<span class="titik-pos" style="--c:${warna}"></span><span class="pil" style="${gayaWarna(warna)}">${it.kini ? angka(it.kini.n, desimal(d)) : '—'}<small>${esc(d.satuan)}</small></span>`;
      const [bujur, lintang] = f.geometry.coordinates;
      it.l = L.marker([lintang, bujur], {
        icon: L.divIcon({ className: 'mk-pil', html, iconSize: null, popupAnchor: [0, -30] }),
        title: String(judulFitur(lok.def, p)), riseOnHover: true
      });
      it.l.bindPopup(() => popupUkur(o, lok.def, it), { maxWidth: 340, minWidth: 300 });
      it.l.addTo(grup);
      o.fitur.push(it);
    });
    perbaruiWaktuGrup(o.grup);
    return grup;
  }

  /* ---------- Raster curah hujan dari kisi titik Open-Meteo ---------- */
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const latDariMerc = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * (180 / Math.PI);
  let janjiKisi = null;

  function muatKisi() {
    if (!janjiKisi) {
      janjiKisi = (async () => {
        const k = L_API.kisi;
        const nx = Math.round((k.timur - k.barat) / k.langkah) + 1, ny = Math.round((k.utara - k.selatan) / k.langkah) + 1;
        const titik = [];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) titik.push([k.barat + i * k.langkah, k.utara - j * k.langkah]);
        const { lat, lon } = koordinatParam(titik);
        const url = `${L_API.apiCuaca}?latitude=${lat}&longitude=${lon}&daily=precipitation_sum&past_days=7&forecast_days=8&timezone=Asia%2FJakarta`;
        const { data } = await ambilAPI(url);
        const lokasi = daftarLokasi(data);
        if (lokasi.length !== titik.length || !lokasi[0].daily) throw new Error('jumlah titik kisi dari API tidak sesuai');
        const tanggal = lokasi[0].daily.time;
        // nilai[t][j][i]
        const nilai = tanggal.map((_, t) => Array.from({ length: ny }, (__, j) => Array.from({ length: nx }, (___, i) => lokasi[j * nx + i].daily.precipitation_sum[t] ?? 0)));
        // titik kisi di dalam kabupaten, untuk rata-rata wilayah
        const kab = await siapkan(LAPIS.get(K.peta.paskanKe)).then(() => LAPIS.get(K.peta.paskanKe).gj).catch(() => null);
        const cincin = kab ? cincinLuar(kab) : [];
        const dalam = titik.map((c) => !cincin.length || cincin.some((r) => dalamCincin(c[0], c[1], r)));
        return { k, nx, ny, tanggal, nilai, cincin, dalam };
      })().catch((e) => { janjiKisi = null; throw e; });
    }
    return janjiKisi;
  }

  function cincinLuar(gj) {
    const hasil = [];
    gj.features.forEach((f) => {
      const g = f.geometry;
      if (!g) return;
      (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []).forEach((pl) => hasil.push(pl[0]));
    });
    return hasil;
  }
  function dalamCincin(x, y, r) {
    let ins = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }

  /* Interpolasi bilinear di antara titik kisi, diwarnai per kelas, dipotong batas kabupaten */
  function gambarKisi(K2, t, kat) {
    const { k, nx, ny, nilai, cincin } = K2;
    const lebar = 360;
    const yU = merc(k.utara), yS = merc(k.selatan);
    const tinggi = Math.round((lebar * (yU - yS)) / (((k.timur - k.barat) * Math.PI) / 180));
    const kanvas = document.createElement('canvas');
    kanvas.width = lebar; kanvas.height = tinggi;
    const ctx = kanvas.getContext('2d');
    const img = ctx.createImageData(lebar, tinggi);
    const rgb = kat.map((c) => [1, 3, 5].map((i) => parseInt(c.warna.slice(i, i + 2), 16)));
    const v = nilai[t];
    for (let py = 0; py < tinggi; py++) {
      const lat = latDariMerc(yU - ((py + 0.5) / tinggi) * (yU - yS));
      const gy = Math.min(Math.max((k.utara - lat) / k.langkah, 0), ny - 1.0001);
      const j = Math.floor(gy), fy = gy - j;
      for (let px = 0; px < lebar; px++) {
        const gx = Math.min(Math.max((((px + 0.5) / lebar) * (k.timur - k.barat)) / k.langkah, 0), nx - 1.0001);
        const i = Math.floor(gx), fx = gx - i;
        const n = (v[j][i] * (1 - fx) + v[j][i + 1] * fx) * (1 - fy) + (v[j + 1][i] * (1 - fx) + v[j + 1][i + 1] * fx) * fy;
        const c = kat.findIndex((x) => n >= x.min && (x.maks == null || n < x.maks));
        if (c < 0) continue;
        const o = (py * lebar + px) * 4;
        img.data[o] = rgb[c][0]; img.data[o + 1] = rgb[c][1]; img.data[o + 2] = rgb[c][2]; img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    if (cincin.length) {
      ctx.globalCompositeOperation = 'destination-in';
      ctx.beginPath();
      cincin.forEach((r) => r.forEach(([x, y], n) => {
        const px = ((x - k.barat) / (k.timur - k.barat)) * lebar, py = ((yU - merc(y)) / (yU - yS)) * tinggi;
        if (n) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }));
      ctx.fill();
    }
    return kanvas.toDataURL('image/png');
  }

  /* label = isi pilihan tanggal, pendek = teks ringkas di panel */
  function labelHari(w) {
    const beda = Math.round((w - hariIni()) / HARI_MS);
    const tgl = `${w.getDate()} ${BULAN[w.getMonth()]}`;
    const relatif = { 0: 'Hari ini', 1: 'Besok', '-1': 'Kemarin' }[beda];
    return relatif ? { label: `${relatif}, ${tgl}`, pendek: relatif } : { label: `${HARI[w.getDay()]}, ${tgl}`, pendek: tgl };
  }

  async function siapkanKisi(o) {
    const d = o.def;
    const K2 = await muatKisi();
    const hari = isoTgl(hariIni());
    o.waktu = K2.tanggal.map((tgl, t) => {
      const v = K2.nilai[t].flat().filter((_, n) => K2.dalam[n]);
      return { t, tgl, ...labelHari(bacaWaktu(tgl)), rerata: v.reduce((a, b) => a + b, 0) / Math.max(v.length, 1), maks: Math.max(...v) };
    }).filter((w) => (d.bagian === 'lalu' ? w.tgl < hari : w.tgl >= hari));
    if (!o.waktu.length) throw new Error('tanggal dari API tidak cocok dengan tanggal hari ini');
    o.waktu.forEach((w) => { w.ringkas = `rerata ${angka(w.rerata, 0)} mm, maks ${angka(w.maks, 0)} mm`; });
    o.gambarWaktu = (w) => { if (!w.url) w.url = gambarKisi(K2, w.t, K.kategori[d.legenda]); return w.url; };
    isiPilihanWaktu(o);
  }

  async function buatRaster(o) {
    const d = o.def;
    if (d.sumber === 'openmeteo-kisi') await siapkanKisi(o);
    else { o.waktu = d.waktu; isiPilihanWaktu(o); }
    if (o.idx === undefined || o.idx >= o.waktu.length) o.idx = d.waktuAwal === 'awal' ? 0 : o.waktu.length - 1;
    if (o.opasitas === undefined) o.opasitas = d.opasitas ?? 0.7;
    const w = o.waktu[o.idx];
    let lf;
    if (d.sumber === 'wms') {
      lf = L.tileLayer.wms(d.url, { layers: w.layers || d.layers, format: 'image/png', transparent: true, opacity: o.opasitas, pane: 'raster', ...(w.time ? { time: w.time } : {}) });
      lf.on('tileerror', () => tandai(o, 'galat', 'GeoServer tidak menjawab'));
    } else {
      const b = d.batas || [[L_API.kisi.selatan, L_API.kisi.barat], [L_API.kisi.utara, L_API.kisi.timur]];
      let url = w.url;
      if (d.sumber === 'openmeteo-kisi') url = o.gambarWaktu(w);
      if (d.sumber === 'arcgis') {
        const yb = merc(b[0][0]), yu = merc(b[1][0]);
        const tinggi = Math.round((600 * (yu - yb)) / (((b[1][1] - b[0][1]) * Math.PI) / 180));
        url = `${d.url}/exportImage?bbox=${b[0][1]},${b[0][0]},${b[1][1]},${b[1][0]}&bboxSR=4326&imageSR=3857&size=600,${tinggi}&format=png32&transparent=true&f=image`;
      }
      lf = L.imageOverlay(url, b, { opacity: o.opasitas, pane: d.pane || 'raster', interactive: false });
      lf.on('error', () => {
        if (d.sumber === 'gambar' && peta.hasLayer(lf)) peta.removeLayer(lf); // jangan tampilkan ikon gambar rusak
        tandai(o, 'galat', d.eksternal ? 'layanan sumber tidak menjawab' : `gambar tidak ditemukan (${(lf._url || '').split('?')[0]})`);
      });
      lf.on('load', () => { if (o.status === 'galat') tandai(o, 'siap'); });
    }
    return lf;
  }

  function buatLayer(o) {
    const d = o.def;
    if (d.belumAda) return Promise.reject(new Error('belum ada data'));
    if (d.jenis === 'pengukuran') return buatUkur(o);
    if (d.jenis === 'raster') return buatRaster(o);
    if (d.jenis === 'ubin') {
      const lf = L.tileLayer(d.url, { pane: d.pane || 'raster', opacity: d.opasitas ?? 0.85, maxZoom: K.peta.zoomMaks, attribution: d.atribusi || '' });
      let galat = 0;
      lf.on('tileerror', () => { galat += 1; if (galat === 6) tandai(o, 'galat', 'layanan ubin tidak menjawab'); });
      lf.on('tileload', () => { if (o.status === 'galat') { galat = 0; tandai(o, 'siap'); } });
      return Promise.resolve(lf);
    }
    if (d.jenis === 'wms') {
      return Promise.resolve(L.tileLayer.wms(d.url, { layers: d.layers, styles: d.styles || '', format: 'image/png', transparent: true, opacity: d.opasitas ?? 1, pane: d.pane || 'garis' }));
    }
    return buatVektor(o);
  }

  /* Dipanggil siapa pun yang butuh layer: dimuat sekali saja */
  function siapkan(o) {
    if (!o.janji) {
      tandai(o, 'memuat');
      o.janji = buatLayer(o)
        .then((lf) => {
          o.lf = lf;
          tandai(o, 'siap');
          if (o.def.atribusi && o.def.jenis !== 'ubin' && !atribusiLayer.has(o.def.atribusi)) {
            atribusiLayer.add(o.def.atribusi);
            peta.attributionControl.addAttribution(o.def.atribusi);
          }
          if (o.def.id === K.peta.paskanKe && !batasAwal && o.batas && o.batas.isValid()) {
            batasAwal = o.batas;
            keAwal();
          }
          perbaruiRingkasan();
          return lf;
        })
        .catch((e) => {
          o.janji = null;
          tandai(o, 'galat', e.message);
          if (!o.def.belumAda) { laporGalat(o, e.message); tampilGalatTab(o); }
          throw e;
        });
    }
    return o.janji;
  }

  async function aturAktif(id, nyala) {
    const o = LAPIS.get(id);
    if (o.def.belumAda) return;
    o.nyala = nyala;
    o.input.checked = nyala;
    if (!nyala) {
      if (o.lf) peta.removeLayer(o.lf);
      perbaruiLegenda();
      return;
    }
    try {
      await siapkan(o);
      if (o.nyala && !peta.hasLayer(o.lf)) o.lf.addTo(peta);
      // panel atur waktu/opasitas dibuka otomatis hanya untuk raster berseri (hujan), bukan gambar latar
      if (o.def.jenis === 'raster' && o.def.sumber !== 'gambar' && !o.sudahDiatur) { o.sudahDiatur = true; bukaAtur(o, true); }
    } catch (e) {
      console.error(e);
      o.nyala = false;
      o.input.checked = false;
    }
    perbaruiLegenda();
  }

  /* ---------------- Panel layer ---------------- */
  function ringkas(o) {
    const d = o.def, n = o.fitur ? o.fitur.length : 0;
    if (d.belumAda) return 'Belum ada data asli · lihat ⓘ';
    if (d.jenis === 'pengukuran') {
      const ada = o.fitur ? o.fitur.filter((it) => it.kini).length : 0;
      return ada ? `${ada} titik · ${fWaktuData(d, o.akhir)}` : `${n} titik · belum ada nilai`;
    }
    if (d.jenis === 'titik') return `${n} titik`;
    if (d.jenis === 'ubin') return 'Gambar peta dari layanan';
    if (d.jenis === 'garis') return `${n} ruas${o.panjang ? ` · ${angka(o.panjang, 0)} km` : ''}`;
    if (d.jenis === 'poligon') return `${n} fitur`;
    if (d.jenis === 'raster') {
      const w = o.waktu && o.waktu[o.idx ?? 0];
      return w ? (w.ringkas ? `${w.pendek} · ${w.ringkas}` : w.label) : '';
    }
    return '';
  }

  function tandai(o, st, pesan) {
    o.status = st;
    o.pesan = pesan || '';
    if (!o.el) return;
    o.el.classList.toggle('memuat', st === 'memuat');
    const kecil = $('.nama small', o.el);
    kecil.classList.toggle('galat', st === 'galat' && !o.def.belumAda);
    kecil.textContent = st === 'memuat' ? 'Memuat…' : st === 'galat' && !o.def.belumAda ? `Gagal: ${pesan}` : ringkas(o);
  }

  function panelAtur(d) {
    const op = Math.round((d.opasitas ?? 0.7) * 100);
    const satu = d.waktu && d.waktu.length === 1;
    return `<div class="atur" id="atur-${d.id}" hidden>
      <div class="atur-waktu"${satu ? ' hidden' : ''}>
        <button type="button" data-geser="-1" aria-label="Tanggal sebelumnya">‹</button>
        <select id="waktu-${d.id}" aria-label="Tanggal ${esc(d.nama)}"><option>Memuat tanggal…</option></select>
        <button type="button" data-geser="1" aria-label="Tanggal berikutnya">›</button>
      </div>
      <label>Kepekatan <input id="opasitas-${d.id}" type="range" min="10" max="100" step="5" value="${op}"><output>${op}%</output></label>
    </div>`;
  }

  function isiPilihanWaktu(o) {
    const pilih = $(`#waktu-${o.def.id}`);
    if (!pilih || !o.waktu) return;
    pilih.innerHTML = o.waktu.map((w, i) => `<option value="${i}">${esc(w.label)}</option>`).join('');
    segarkanAtur(o);
  }

  function bukaAtur(o, buka) {
    const panel = $(`#atur-${o.def.id}`);
    if (!panel) return;
    panel.hidden = !buka;
    $(`[data-atur="${o.def.id}"]`).setAttribute('aria-expanded', String(buka));
    segarkanAtur(o);
  }

  function segarkanAtur(o) {
    const d = o.def, panel = $(`#atur-${d.id}`);
    if (!panel || !o.waktu) return;
    $(`#waktu-${d.id}`).value = String(o.idx ?? 0);
    $('[data-geser="-1"]', panel).disabled = (o.idx ?? 0) <= 0;
    $('[data-geser="1"]', panel).disabled = (o.idx ?? 0) >= o.waktu.length - 1;
  }

  function gantiWaktu(o, i) {
    const d = o.def;
    if (!o.waktu) return;
    o.idx = Math.max(0, Math.min(o.waktu.length - 1, i));
    const w = o.waktu[o.idx];
    if (o.lf) {
      if (d.sumber === 'wms') o.lf.setParams(w.time ? { time: w.time } : { layers: w.layers });
      else if (d.sumber === 'openmeteo-kisi') o.lf.setUrl(o.gambarWaktu(w));
      else if (w.url) o.lf.setUrl(w.url);
    }
    segarkanAtur(o);
    if (o.status === 'siap') $('.nama small', o.el).textContent = ringkas(o);
    perbaruiLegenda();
  }

  const IKON_INFO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.4"/></svg>';
  const IKON_ATUR = '<svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h3M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/></svg>';

    /* Menahan posisi gulir halaman dan panel selama layer dimuat. Kunci dilepas begitu pengguna
     menggulir sendiri (roda mouse, sentuh, tombol keyboard, atau klik) atau setelah beberapa detik. */
  function kunciGulir(ms = 4000) {
    const panel = $('#panel');
    const y = window.scrollY, py = panel ? panel.scrollTop : 0;
    const akhir = performance.now() + ms;
    const acara = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    let selesai = false;
    const lepas = () => {
      selesai = true;
      acara.forEach((ev) => window.removeEventListener(ev, lepas, true));
    };
    acara.forEach((ev) => window.addEventListener(ev, lepas, { capture: true, passive: true }));
    const jaga = () => {
      if (selesai) return;
      if (performance.now() > akhir) { lepas(); return; }
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' });
      if (panel && Math.abs(panel.scrollTop - py) > 1) panel.scrollTop = py;
      requestAnimationFrame(jaga);
    };
    requestAnimationFrame(jaga);
  }
  
  function buatPanel() {
    const wadah = $('#daftarGrup');
    K.grup.forEach((g) => {
      const blok = document.createElement('details');
      blok.className = 'blok';
      blok.open = g.buka !== false;
      blok.style.setProperty('--w', g.warna || '#0e9aa7');
      blok.innerHTML = `<summary><svg class="i"><use href="#${esc(g.ikon || 'i-lapis')}"/></svg><span>${esc(g.nama)}${g.catatan ? `<small>${esc(g.catatan)}</small>` : ''}</span></summary>
        <div class="blok-isi"></div>`;
      const isi = $('.blok-isi', blok);
      let subAktif = null;
      g.layer.forEach((d) => {
        // sub-judul (Pos Pantau / Semi-Dinamis / Dinamis) di dalam satu grup
        if (d.sub && d.sub !== subAktif) {
          subAktif = d.sub;
          const adaUkur = g.layer.some((x) => x.sub === d.sub && x.jenis === 'pengukuran');
          isi.insertAdjacentHTML('beforeend', `<h4 class="sub-judul">${esc(d.sub)}</h4>${adaUkur ? `<p class="waktu-grup" id="waktu-grup-${g.id}" hidden></p>` : ''}`);
        }
        const o = LAPIS.get(d.id);
        const el = document.createElement('div');
        el.className = 'lapis' + (d.belumAda ? ' tanpa-data' : '');
        const lencana = d.eksternal ? '<em class="luar">eksternal</em>' : '';
        el.innerHTML = `<label class="sakelar">
            <input type="checkbox" id="sk-${d.id}"${d.belumAda ? ' disabled' : ''}>
            <span class="geser"></span>
            <span class="simbol">${svgSimbol(d)}</span>
            <span class="nama">${esc(d.nama)}${lencana}<small>${d.belumAda ? 'Belum ada data asli · lihat ⓘ' : ''}</small></span>
          </label>
          ${d.jenis === 'raster' ? `<button class="tbl-mini" type="button" data-atur="${d.id}" aria-expanded="false" aria-controls="atur-${d.id}" title="Atur tanggal dan kepekatan" aria-label="Atur tanggal dan kepekatan ${esc(d.nama)}">${IKON_ATUR}</button>` : ''}
          <button class="tbl-mini" type="button" data-info="${d.id}" title="Keterangan" aria-label="Keterangan ${esc(d.nama)}">${IKON_INFO}</button>`;
        o.el = el;
        o.input = $('input', el);
              o.input.addEventListener('change', () => { kunciGulir(); aturAktif(d.id, o.input.checked); });
        // klik sakelar tidak memindahkan fokus ke checkbox tersembunyi
        $('.sakelar', el).addEventListener('mousedown', (e) => e.preventDefault());
        $('[data-info]', el).addEventListener('click', () => bukaInfo(d.id));
        isi.appendChild(el);
        if (d.jenis === 'raster') {
          isi.insertAdjacentHTML('beforeend', panelAtur(d));
          const panel = $(`#atur-${d.id}`, isi);
          $('[data-atur]', el).addEventListener('click', () => bukaAtur(o, panel.hidden));
          $(`#waktu-${d.id}`, panel).addEventListener('change', (e) => gantiWaktu(o, Number(e.target.value)));
          $$('[data-geser]', panel).forEach((b) => b.addEventListener('click', () => gantiWaktu(o, (o.idx ?? 0) + Number(b.dataset.geser))));
          const rentang = $(`#opasitas-${d.id}`, panel);
          rentang.addEventListener('input', () => {
            o.opasitas = Number(rentang.value) / 100;
            rentang.nextElementSibling.textContent = `${rentang.value}%`;
            if (o.lf) o.lf.setOpacity(o.opasitas);
          });
        }
      });
      wadah.appendChild(blok);
    });
  }

  function perbaruiWaktuGrup(g) {
    const el = $(`#waktu-grup-${g.id}`);
    if (!el) return;
    const ada = g.layer.map((d) => LAPIS.get(d.id)).filter((o) => o.akhir && !o.def.harian).map((o) => o.akhir);
    if (!ada.length) return;
    el.hidden = false;
    el.textContent = `Data sampai ${fWaktu(new Date(Math.max(...ada)))}`;
  }

  /* ---------------- Peta dasar ---------------- */
  const dasarLf = {};
  let dasarAktif = null;
  function buatDasar(b) {
    if (b.jenis === 'kosong') return null;
    if (b.jenis === 'gambar') return L.imageOverlay(b.url, b.batas, { pane: 'tilePane', attribution: b.atribusi || '' });
    if (b.jenis === 'wms') return L.tileLayer.wms(b.url, { layers: b.layers, format: 'image/jpeg', attribution: b.atribusi || '', maxZoom: K.peta.zoomMaks });
    return L.tileLayer(b.url, { attribution: b.atribusi || '', subdomains: b.subdomains || 'abc', maxNativeZoom: b.zoomMaks || 19, maxZoom: K.peta.zoomMaks });
  }
  function pilihDasar(id) {
    const b = K.petaDasar.find((x) => x.id === id) || K.petaDasar[0];
    if (dasarAktif && dasarLf[dasarAktif]) peta.removeLayer(dasarLf[dasarAktif]);
    if (!(b.id in dasarLf)) dasarLf[b.id] = buatDasar(b);
    const lf = dasarLf[b.id];
    if (lf) {
      lf.addTo(peta);
      if (lf.bringToBack) lf.bringToBack();
    }
    dasarAktif = b.id;
    $$('#pilihDasar button').forEach((t) => t.setAttribute('aria-checked', String(t.dataset.id === b.id)));
    simpan('dasar', b.id);
  }
  function buatPilihDasar() {
    const wadah = $('#pilihDasar');
    wadah.innerHTML = K.petaDasar.map((b) => `<button type="button" role="radio" aria-checked="false" data-id="${esc(b.id)}">${esc(b.nama)}</button>`).join('');
    $$('button', wadah).forEach((t) => t.addEventListener('click', () => pilihDasar(t.dataset.id)));
  }

  /* ---------------- Legenda ---------------- */
  /* padat = versi di blok Legenda; tidak padat = versi lengkap di dialog keterangan */
  function daftarKelas(kat, padat, akhiran = '') {
    const isi = kat.map((k) => {
      const rentang = !padat && k.min !== undefined ? ` <small>(${k.maks == null ? '≥ ' + angka(k.min) : angka(k.min) + '–' + angka(k.maks)}${akhiran})</small>` : '';
      return `<div class="leg-baris"><span class="leg-kotak" style="background:${k.warna}"></span>${esc(k.label)}${rentang}</div>`;
    }).join('');
    return padat ? `<div class="leg-grid">${isi}</div>` : isi;
  }

  function legendaLayer(o, padat = true) {
    const d = o.def;
    if (d.jenis === 'pengukuran') {
      const sat = { tma: 'status siaga', debit: 'dibanding rata-rata 92 hari', hujan: `${d.satuan} per 24 jam` }[d.klasifikasi] || d.satuan;
      const akhiran = d.klasifikasi === 'debit' ? '× rata-rata' : d.klasifikasi === 'hujan' ? ' mm' : '';
      return `${padat ? `<div class="leg-judul">${esc(d.nama)} <small>· ${esc(sat)}</small></div>` : ''}${daftarKelas(K.kategori[d.klasifikasi], padat, akhiran)}`;
    }
    if (d.jenis === 'raster') {
      const w = o.waktu && o.waktu[o.idx ?? 0];
      const judul = padat ? `<div class="leg-judul">${esc(d.nama)}${w ? ` <small>· ${esc(w.label)}</small>` : ''}</div>` : '';
      if (!d.legenda) return `${judul}<p class="kosong">${esc(d.keteranganLegenda || 'Warna mengikuti layanan sumber (hijau → merah = makin lebat).')}</p>`;
      return `${judul}${daftarKelas(K.kategori[d.legenda] || [], padat, ' mm')}`;
    }
    if (d.labelSaja) return `<div class="leg-baris"><span class="leg-label-sungai">Aa</span>${esc(d.nama)}</div>`;
    if (d.legendaKotak) {
      return `${padat ? `<div class="leg-judul">${esc(d.nama)}</div>` : ''}${daftarKelas(d.legendaKotak, padat)}`;
    }
    if (d.legendaGaris) {
      return d.legendaGaris.map((g) => `<div class="leg-baris"><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M2 13h22" stroke="${g.warna}" stroke-width="${g.tebal}" stroke-linecap="${g.putus ? 'butt' : 'round'}"${g.putus ? ` stroke-dasharray="${g.putus}"` : ''}/></svg>${esc(g.label)}</div>`).join('');
    }
    return `<div class="leg-baris">${svgSimbol(d)}${esc(d.nama)}</div>`;
  }

  function perbaruiLegenda() {
    const aktif = semuaDef.map((d) => LAPIS.get(d.id)).filter((o) => o.nyala && o.lf);
    const rinci = aktif.filter((o) => ['pengukuran', 'raster', 'ubin'].includes(o.def.jenis));
    const sederhana = aktif.filter((o) => !['pengukuran', 'raster', 'ubin'].includes(o.def.jenis));
    $('#legenda').innerHTML = aktif.length
      ? rinci.map((o) => legendaLayer(o)).join('') + (sederhana.length ? `<div class="leg-judul">Layer peta</div>${sederhana.map((o) => legendaLayer(o)).join('')}` : '')
      : '<p class="kosong">Belum ada layer yang menyala.</p>';
  }

  /* ---------------- Dialog keterangan ---------------- */
  const NAMA_JENIS = {
    titik: 'Vektor titik (GeoJSON)', garis: 'Vektor garis (GeoJSON)', poligon: 'Vektor poligon (GeoJSON)',
    pengukuran: 'Nilai per titik yang ditempel ke lokasi', raster: 'Raster', wms: 'Layanan WMS GeoServer',
    ubin: 'Ubin peta (gambar) dari layanan'
  };
  const NAMA_SUMBER = {
    'openmeteo-hujan': 'Open-Meteo Forecast API, curah hujan per jam (diakses langsung)',
    glofas: 'Open-Meteo Flood API, model GloFAS v4 (diakses langsung)',
    'openmeteo-kisi': 'Open-Meteo Forecast API, curah hujan harian di 70 titik kisi (diakses langsung)',
    arcgis: 'ImageServer NASA Disasters (diakses langsung)'
  };

  function isiInfo(o) {
    const d = o.def;
    if (d.belumAda) {
      return `<p class="catatan-contoh">Layer ini <b>belum punya data asli</b>, jadi dibiarkan kosong (tidak diisi data karangan).</p>
        <h3>Cara mendapatkan datanya</h3><p>${d.caraData || ''}</p>
        <h3>Cara memasang</h3><p>Buka file GeoJSON-nya (EPSG:4326), salin seluruh isinya, lalu tempel ke <code>data/data-sendiri.js</code> pada kunci <code>${esc(d.id)}</code>. Setelah itu, di <code>js/config.js</code> hapus <code>belumAda: true</code> pada layer ini dan tambahkan <code>simbol</code> serta <code>kolomNama</code> seperti layer lain.</p>`;
    }
    const lay = o.layananAktif || d.layanan;
    let sumber = o.dariSendiri ? `Data milikmu di data/data-sendiri.js (${d.id})` : d.data ? `data/vektor.js (${d.data})` : lay ? (lay.cadangan ? lay.nama : `${lay.nama} (diambil langsung, disimpan di peramban ${lay.simpanHari ?? 30} hari)`) : d.url || '';
    if (d.jenis === 'pengukuran') {
      const lok = LAPIS.get(d.lokasi)?.def;
      sumber = d.sumber === 'csv' ? `File ${d.berkasIsi || d.url || 'data/tma.js'}` : NAMA_SUMBER[d.sumber];
      sumber += ` · lokasi dari layer "${lok?.nama || d.lokasi}"`;
    }
    if (d.jenis === 'raster') sumber = NAMA_SUMBER[d.sumber] || (d.sumber === 'wms' ? `${d.url} (WMS)` : 'gambar per tanggal');
    let h = `<p>${esc(d.info || '')}</p><dl>
      <dt>Kelompok</dt><dd>${esc(o.grup.nama)}</dd>
      <dt>Jenis data</dt><dd>${esc(NAMA_JENIS[d.jenis] || d.jenis)}</dd>
      <dt>Sumber</dt><dd>${esc(sumber)}</dd>`;
    if (o.fitur) h += `<dt>Jumlah</dt><dd>${esc(ringkas(o))}</dd>`;
    if (d.satuan) h += `<dt>Satuan</dt><dd>${esc(d.satuan)}</dd>`;
    if (d.jenis === 'raster' && o.waktu) h += `<dt>Tanggal tersedia</dt><dd>${esc(o.waktu.map((w) => w.label).join(', '))}</dd>`;
    if (['pengukuran', 'raster'].includes(d.jenis) && d.sumber !== 'csv' && infoApi.waktu) {
      h += `<dt>Diambil</dt><dd>${esc(fWaktu(new Date(infoApi.waktu.getTime() + (infoApi.waktu.getTimezoneOffset() + 420) * 60000)))}${infoApi.dariSimpanan ? ' (salinan tersimpan)' : ''}</dd>`;
    }
    if (lay && !o.dariSendiri) h += `<dt>Alamat layanan</dt><dd>${[].concat(lay.url).map((x) => `<a href="${esc(x)}" target="_blank" rel="noopener">${esc(x)}</a>`).join('<br>')}</dd>`;
    if (d.jenis === 'ubin') h += `<dt>Alamat layanan</dt><dd>${esc(d.url)}</dd>`;
    h += '</dl>';
    const m = metaLayer(d);
    if (m) {
      h += `<h3>Metadata dataset</h3><dl>
        <dt>Slug</dt><dd>${esc(m.slug || d.id)}</dd>
        <dt>Instansi</dt><dd>${esc(m.instansi || 'Tidak tersedia')}</dd>
        <dt>Frekuensi pembaruan</dt><dd>${esc(m.frekuensi || 'Tidak tersedia')}</dd>
        <dt>Terakhir diperbarui</dt><dd>${esc(m.diperbarui || 'Tidak tersedia')}</dd>
        <dt>Lisensi</dt><dd>${esc(m.lisensi || 'Tidak dinyatakan')}</dd>
        <dt>Akses</dt><dd>${m.publik === false ? 'Tidak publik' : 'Publik'}</dd>
        <dt>Geometri</dt><dd>${esc(m.geometri || 'Tidak tersedia')}</dd>
        <dt>Status katalog</dt><dd>${esc(m.status || 'Tidak tersedia')}</dd>
        <dt>Ekspor</dt><dd>${m.ekspor && m.ekspor.length ? esc(m.ekspor.join(', ').toUpperCase()) : 'Tidak tersedia'}</dd>
      </dl>`;
      if (m.provenansi) h += `<h3>Provenansi</h3>${provenanceLine(d)}`;
      if (m.catatan) h += `<p class="sumber-kecil">${esc(m.catatan)}</p>`;
    }
    if (o.gj && !o.dariSendiri) {
      h += `<p><button type="button" class="btn-kecil" data-unduh-gj="${esc(d.id)}">Unduh GeoJSON (${o.gj.features.length} fitur)</button></p>`;
      if (d.layanan) h += `<p class="kosong">Supaya datanya tetap ada tanpa internet: buka file unduhan ini di VS Code, salin seluruh isinya, lalu tempel ke <code>data/data-sendiri.js</code> pada kunci <code>${esc(d.id)}</code> (menggantikan <code>null</code>).</p>`;
    }
    h += `<h3>Legenda</h3>${legendaLayer(o, false)}`;
    if (d.klasifikasi === 'tma') h += '<p style="margin-top:10px">Status dihitung dari batas siaga tiap pos: Siaga 3 bila TMA mencapai batas Siaga 3, dan seterusnya.</p>';
    if (d.klasifikasi === 'debit') h += '<p style="margin-top:10px">Kelas warna adalah debit hari ini dibagi rata-rata 92 hari terakhir di titik yang sama. Ini penanda relatif, bukan status siaga resmi.</p>';
    const contohP = o.fitur && o.fitur[0] && o.fitur[0].f.properties;
    if (contohP) {
      const lok = d.jenis === 'pengukuran' ? LAPIS.get(d.lokasi).def : d;
      h += `<h3>Kolom atribut</h3>${Object.keys(contohP).map((k) => `<span class="chip">${esc(lok.alias?.[k] && lok.alias[k] !== k ? `${lok.alias[k]} (${k})` : k)}</span>`).join('')}`;
    } else if (['titik', 'garis', 'poligon', 'pengukuran'].includes(d.jenis) && o.status !== 'galat') {
      h += '<h3>Kolom atribut</h3><p class="kosong">Memuat…</p>';
    }
    return h;
  }

  function bukaInfo(id) {
    const o = LAPIS.get(id), dlg = $('#dialogInfo');
    $('#infoJudul').textContent = o.def.nama;
    $('#infoIsi').innerHTML = isiInfo(o);
    if (!dlg.open) dlg.showModal();
    if (!o.fitur && !o.def.belumAda && ['titik', 'garis', 'poligon', 'pengukuran'].includes(o.def.jenis)) {
      siapkan(o).then(() => { if (dlg.open && $('#infoJudul').textContent === o.def.nama) $('#infoIsi').innerHTML = isiInfo(o); }).catch(() => {});
    }
  }
  $('#dialogInfo').addEventListener('click', (e) => {
    const unduh = e.target.closest('[data-unduh-gj]');
    if (unduh) {
      const o = LAPIS.get(unduh.dataset.unduhGj);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(o.gj)], { type: 'application/geo+json' }));
      a.download = `${o.def.id}.geojson`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      return;
    }
    if (e.target.closest('[data-tutup]') || e.target === e.currentTarget) e.currentTarget.close();
  });

  /* ---------------- Zoom ke fitur ---------------- */
  async function fokus(id, it, gulir = false) {
    const o = LAPIS.get(id);
    if (gulir) $('#peta').scrollIntoView({ behavior: 'smooth' });
    if (!o.nyala) await aturAktif(id, true);
    const l = it.l;
    if (l.getLatLng) {
      peta.setView(l.getLatLng(), Math.max(peta.getZoom(), 13));
      l.openPopup();
    } else if (l.getBounds) {
      const batas = l.getBounds();
      peta.fitBounds(batas, { maxZoom: 15, padding: [30, 30] });
      l.openPopup(batas.getCenter());
    }
  }

  /* ---------------- Pencarian ---------------- */
  const bisaDicari = (d) => adaData(d) && ['titik', 'garis', 'poligon'].includes(d.jenis) && d.kolomNama;
  let hasilCari = [];
  async function cari(kata) {
    const q = kata.trim().toLowerCase();
    const daftar = $('#hasil-cari');
    if (!q) { daftar.innerHTML = ''; hasilCari = []; return; }
    const lapis = semuaDef.filter(bisaDicari).map((d) => LAPIS.get(d.id)).filter((o) => !o.def.layanan || o.fitur);
    await Promise.all(lapis.map((o) => siapkan(o).catch(() => null)));
    if (q !== $('#input-cari').value.trim().toLowerCase()) return;
    hasilCari = [];
    lapis.forEach((o) => (o.fitur || []).forEach((it) => {
      const p = it.f.properties || {};
      const nama = String(p[o.def.kolomNama] ?? '');
      if (nama.toLowerCase().includes(q)) hasilCari.push({ id: o.def.id, it, teks: judulFitur(o.def, p), jenis: o.def.nama });
    }));
    hasilCari = hasilCari.slice(0, 8);
    daftar.innerHTML = hasilCari.length
      ? hasilCari.map((h, i) => `<li><button type="button" data-i="${i}">${esc(h.teks)}<small>${esc(h.jenis)}</small></button></li>`).join('')
      : '<li class="tidak-ada">Lokasi tidak ditemukan.</li>';
  }
  function pilihHasil(i) {
    const h = hasilCari[i];
    if (!h) return;
    $('#hasil-cari').innerHTML = '';
    $('#input-cari').value = h.teks;
    fokus(h.id, h.it);
  }
  $('#input-cari').addEventListener('input', (e) => cari(e.target.value));
  $('#form-cari').addEventListener('submit', async (e) => {
    e.preventDefault();
    await cari($('#input-cari').value);
    if (hasilCari.length) pilihHasil(0);
  });
  $('#hasil-cari').addEventListener('click', (e) => {
    const t = e.target.closest('[data-i]');
    if (t) pilihHasil(Number(t.dataset.i));
  });

  /* ---------------- Tabel atribut ---------------- */
  const T = { id: null, kolom: [], baris: [], urut: -1, arah: 1, terpilih: null, kunci: [] };
  const bisaDitabel = (d) => adaData(d) && ['titik', 'garis', 'poligon', 'pengukuran'].includes(d.jenis);

  function isiPilihTabel() {
    $('#pilihTabel').innerHTML = semuaDef.filter(bisaDitabel).map((d) => `<option value="${esc(d.id)}">${esc(d.nama)}</option>`).join('');
  }

  async function tampilTabel(id) {
    const o = LAPIS.get(id), tabel = $('#tabelAtribut');
    T.id = id; T.urut = -1; T.arah = 1; T.terpilih = null; T.kunci = [];
    $('#pilihTabel').value = id;
    tabel.innerHTML = '<tbody><tr><td class="kosong">Memuat…</td></tr></tbody>';
    try { await siapkan(o); } catch (e) {
      tabel.innerHTML = `<tbody><tr><td class="kosong">Gagal memuat: ${esc(e.message)}</td></tr></tbody>`;
      $('#infoTabel').textContent = '';
      return;
    }
    if (T.id !== id) return;
    const d = o.def;
    if (d.jenis === 'pengukuran') {
      const lok = LAPIS.get(d.lokasi).def;
      const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
      T.kolom = [lok.alias?.[d.kolomId] || d.kolomId, lok.alias?.[lok.kolomNama] || 'Nama', d.harian ? 'Tanggal' : 'Waktu', `${d.besaran} (${d.satuan})`, 'Status'];
      if (d.klasifikasi === 'hujan') T.kolom.push('Akumulasi 7 hari (mm)', 'Prakiraan besok (mm)', 'Prakiraan lusa (mm)');
      if (d.klasifikasi === 'debit') T.kolom.push('Rata-rata 92 hari (m³/s)', 'Rasio thd rata-rata');
      T.kunci = [d.kolomId];
      T.baris = o.fitur.map((it) => {
        const p = it.f.properties || {}, t = it.kini;
        const sel = [p[d.kolomId], judulFitur(lok, p), t ? fWaktuData(d, t.w) : '—', t ? r1(t.n) : null, it.st ? it.st.label : '—'];
        if (d.klasifikasi === 'hujan') {
          const batas = it.seri.length ? it.seri[it.seri.length - 1].w.getTime() - 7 * HARI_MS : 0;
          sel.push(r1(it.seri.filter((s) => s.w.getTime() > batas).reduce((a, s) => a + s.n, 0)), r1(it.prakiraan?.[0]?.n), r1(it.prakiraan?.[1]?.n));
        }
        if (d.klasifikasi === 'debit') sel.push(r1(it.acuan), t && it.acuan ? Math.round((t.n / it.acuan) * 100) / 100 : null);
        return { it, sel };
      });
    } else {
      const kunci = [];
      o.fitur.forEach((it) => Object.keys(it.f.properties || {}).forEach((k) => { if (!kunci.includes(k)) kunci.push(k); }));
      T.kolom = kunci.map((k) => d.alias?.[k] || k);
      T.kunci = kunci;
      T.baris = o.fitur.map((it) => ({ it, sel: kunci.map((k) => (it.f.properties || {})[k]) }));
    }
    gambarTabel();
  }

  function barisTersaring() {
    const q = $('#cariTabel').value.trim().toLowerCase();
    const b = q ? T.baris.filter((r) => r.sel.some((v) => String(v ?? '').toLowerCase().includes(q))) : T.baris.slice();
    if (T.urut >= 0) {
      const i = T.urut;
      b.sort((x, y) => {
        const a = x.sel[i], c = y.sel[i];
        if (typeof a === 'number' && typeof c === 'number') return (a - c) * T.arah;
        return String(a ?? '').localeCompare(String(c ?? ''), 'id', { numeric: true }) * T.arah;
      });
    }
    return b;
  }

  function gambarTabel() {
    const b = barisTersaring();
    $('#infoTabel').textContent = `${b.length} dari ${T.baris.length} baris`;
    const angkaKol = T.kolom.map((_, i) => T.baris.some((r) => typeof r.sel[i] === 'number') && T.baris.every((r) => r.sel[i] == null || typeof r.sel[i] === 'number'));
    const kls = (i) => (angkaKol[i] ? ' class="angka"' : '');
    const kepala = `<thead><tr>${T.kolom.map((k, i) => `<th scope="col" data-i="${i}"${kls(i)}${T.urut === i ? ` aria-sort="${T.arah > 0 ? 'ascending' : 'descending'}"` : ''}>${esc(k)}</th>`).join('')}</tr></thead>`;
    const isi = b.length
      ? b.map((r) => `<tr data-n="${T.baris.indexOf(r)}"${r === T.terpilih ? ' class="pilih"' : ''}>${r.sel.map((v, i) => `<td${kls(i)}>${esc(fmtNilai(v, T.kunci[i]))}</td>`).join('')}</tr>`).join('')
      : `<tr><td class="kosong" colspan="${T.kolom.length}">Tidak ada baris yang cocok.</td></tr>`;
    $('#tabelAtribut').innerHTML = `${kepala}<tbody>${isi}</tbody>`;
  }

  function unduhCSV() {
    const b = barisTersaring();
    const sel = (v) => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const teks = [T.kolom, ...b.map((r) => r.sel)].map((baris) => baris.map(sel).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + teks], { type: 'text/csv;charset=utf-8' }));
    a.download = `${T.id || 'tabel'}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  $('#pilihTabel').addEventListener('change', (e) => { $('#cariTabel').value = ''; tampilTabel(e.target.value); });
  $('#cariTabel').addEventListener('input', gambarTabel);
  $('#tblUnduh').addEventListener('click', unduhCSV);
  $('#tabelAtribut').addEventListener('click', (e) => {
    const th = e.target.closest('th');
    if (th) {
      const i = Number(th.dataset.i);
      T.arah = T.urut === i ? -T.arah : 1;
      T.urut = i;
      gambarTabel();
      return;
    }
    const tr = e.target.closest('tr[data-n]');
    if (!tr) return;
    T.terpilih = T.baris[Number(tr.dataset.n)];
    gambarTabel();
    fokus(T.id, T.terpilih.it, true);
  });

  /* Aksi dari dialog Katalog data: buka tabel atau keterangan layer. */
  document.addEventListener('click', (e) => {
    const tabel = e.target.closest('[data-buka-tabel]');
    if (tabel) {
      const id = tabel.dataset.bukaTabel;
      const o = LAPIS.get(id);
      const dlg = $('#dialogKatalog');
      if (dlg && dlg.open) dlg.close();
      if (!o || !bisaDitabel(o.def)) return;
      $('#pilihTabel').value = id;
      $('#cariTabel').value = '';
      tampilTabel(id);
      $('#data').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const info = e.target.closest('[data-info-layer]');
    if (info) {
      const dlg = $('#dialogKatalog');
      if (dlg && dlg.open) dlg.close();
      if (LAPIS.has(info.dataset.infoLayer)) bukaInfo(info.dataset.infoLayer);
    }
  });

  /* ---------------- Tab, kartu, dan ringkasan angka ---------------- */
  $$('.tab-btn').forEach((btn) => btn.addEventListener('click', () => {
    $$('.tab-btn').forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
    $$('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.tab));
  }));

  const lapisUkur = (k) => semuaDef.map((d) => LAPIS.get(d.id)).find((o) => o.def.jenis === 'pengukuran' && o.def.klasifikasi === k && o.fitur);
  const kartuGalat = (nama, pesan) => `<div class="peringatan"><b>Data ${esc(nama)} belum bisa dimuat.</b> ${esc(pesan || 'Layanan sumber tidak menjawab.')} Periksa koneksi internet, lalu <button type="button" class="tautan-tombol" data-muat-ulang>Coba lagi</button>.</div>`;
  function tampilGalatTab(o) {
    const k = o.def.klasifikasi;
    if (!k) return;
    const tab = $(`#tab-${k}`);
    if (!tab || !/Memuat/.test(tab.textContent)) return;
    tab.innerHTML = kartuGalat(o.def.besaran || o.def.nama, o.pesan);
  }
  const tombolFokus = (o, it) => `<button type="button" class="btn-kecil" data-fokus="${o.def.id}" data-n="${o.fitur.indexOf(it)}">Lihat di peta</button>`;
  const JML_AWAL = 12;
  let semuaHujan = false;

  function kartuHujan(o) {
    const lok = LAPIS.get(o.def.lokasi).def;
    const urut = o.fitur.filter((it) => it.kini).sort((a, b) => b.kini.n - a.kini.n);
    const tampil = semuaHujan ? urut : urut.slice(0, JML_AWAL);
    return `<div class="kartu-grid">${tampil.map((it) => {
      const p = it.f.properties || {};
      return `<div class="kartu" style="--w:${it.st.warna}">
        <h3>${esc(judulFitur(lok, p).replace('Titik hujan ', ''))} <span class="badge" style="${gayaWarna(it.st.warna)}">${esc(it.st.label)}</span></h3>
        <div class="nilai-utama"><b>${angka(it.kini.n, 1)}</b><span>mm dalam 24 jam</span></div>
        <p><span class="label">${esc(ringkasTren(o.def, it))}</span>${it.prakiraan?.[0] ? `<br><span class="label">Prakiraan besok: ${angka(it.prakiraan[0].n)} mm</span>` : ''}</p>
        ${grafikBatang(o.def, it.seri, p)}
        ${tombolFokus(o, it)}
      </div>`;
    }).join('')}</div>
    ${urut.length > JML_AWAL ? `<button type="button" class="btn-kecil btn-abu lebih" id="tblSemuaHujan">${semuaHujan ? 'Tampilkan 12 teratas saja' : `Tampilkan semua ${urut.length} kecamatan`}</button>` : ''}
    <p class="keterangan-tabel">Diurutkan dari curah hujan 24 jam tertinggi. Estimasi model Open-Meteo sampai ${o.akhir ? fWaktu(o.akhir) : '—'}.</p>`;
  }

  function kartuDebit(o) {
    const lok = LAPIS.get(o.def.lokasi).def, kat = K.kategori.debit;
    const urut = o.fitur.filter((it) => it.kini).sort((a, b) => kat.indexOf(b.st) - kat.indexOf(a.st) || b.kini.n / (b.acuan || 1) - a.kini.n / (a.acuan || 1));
    return `<div class="kartu-grid">${urut.map((it) => {
      const p = it.f.properties || {};
      return `<div class="kartu" style="--w:${it.st.warna}">
        <h3>${esc(judulFitur(lok, p))} <span class="badge" style="${gayaWarna(it.st.warna)}">${esc(it.st.label)}</span></h3>
        <div class="nilai-utama"><b>${angka(it.kini.n, 1)}</b><span>m³/s hari ini</span></div>
        <p><span class="label">${esc(ringkasTren(o.def, it))}</span><br><span class="label">Luas DAS hulu ${angka(p.das_hulu_km2, 0)} km² · rata-rata jangka panjang HydroRIVERS ${angka(p.debit_rerata_hydrorivers)} m³/s</span></p>
        ${grafikUkur(o.def, it, p)}
        ${tombolFokus(o, it)}
      </div>`;
    }).join('')}</div>
    <p class="keterangan-tabel">Simulasi GloFAS (Copernicus) lewat Open-Meteo, tanggal ${o.akhir ? fTanggal(o.akhir) : '—'}. Garis putus-putus = prakiraan.</p>`;
  }

  function kartuTMA(o) {
    const lok = LAPIS.get(o.def.lokasi).def, kat = K.kategori.tma;
    const ada = o.fitur.filter((it) => it.kini);
    const pos = o.fitur.map((it) => it.f.properties || {});
    const batas = `<div class="kartu-grid">${pos.map((p) => `<div class="kartu">
        <h3>${esc(p.nama_pos)}</h3>
        <p><span class="label">Sungai:</span> ${esc(p.sungai)} · ${esc(p.wilayah)}</p>
        <div class="leg-baris"><span class="leg-kotak" style="background:${kat[1].warna}"></span>Siaga 3 mulai ${angka(p.siaga3_cm, 0)} cm</div>
        <div class="leg-baris"><span class="leg-kotak" style="background:${kat[2].warna}"></span>Siaga 2 mulai ${angka(p.siaga2_cm, 0)} cm</div>
        <div class="leg-baris"><span class="leg-kotak" style="background:${kat[3].warna}"></span>Siaga 1 mulai ${angka(p.siaga1_cm, 0)} cm</div>
      </div>`).join('')}</div>`;
    if (!ada.length) {
      return `<div class="peringatan"><b>Belum ada data TMA.</b> Data telemetri TMA resmi (BBWS Ciliwung-Cisadane, BPBD DKI) tidak tersedia lewat API terbuka.
        Isi file <code>data/tma.js</code> dengan baris <code>id_pos,waktu,nilai</code>, misalnya <code>PDA-KTL,2026-11-25 07:00,60</code>, lalu simpan dan muat ulang halaman.
        Bacaan TMA terkini bisa dilihat di <a href="${esc(lok.tautan?.url || '#')}" target="_blank" rel="noopener">Posko Banjir DSDA DKI</a>.</div>
        <h3 class="sub-judul">Batas siaga pos</h3>${batas}`;
    }
    const urut = ada.sort((a, b) => kat.indexOf(b.st) - kat.indexOf(a.st) || b.kini.n - a.kini.n);
    return `<div class="kartu-grid">${urut.map((it) => {
      const p = it.f.properties || {}, t = it.kini;
      const s1 = Number(p[o.def.kolomSiaga?.[2]]);
      const persen = Number.isFinite(s1) && s1 > 0 ? Math.min(100, Math.round((t.n / s1) * 100)) : null;
      return `<div class="kartu" style="--w:${it.st.warna}">
        <h3>${esc(judulFitur(lok, p))} <span class="badge" style="${gayaWarna(it.st.warna)}">${esc(it.st.label)}</span></h3>
        <p><span class="label">Sungai:</span> ${esc(p.sungai ?? '—')}</p>
        <div class="nilai-utama"><b>${angka(t.n, 0)}</b><span>cm</span></div>
        ${persen !== null ? `<div class="bar-bg"><div class="bar-isi" style="width:${persen}%;--c:${it.st.warna}"></div></div>
        <p><small>${persen}% dari batas Siaga 1 (${angka(s1, 0)} cm)</small></p>` : ''}
        <p><span class="label">${esc(ringkasTren(o.def, it))}</span></p>
        ${grafikUkur(o.def, it, p)}
        ${tombolFokus(o, it)}
      </div>`;
    }).join('')}</div>
    <p class="keterangan-tabel">Dari file data/tma.js. Data terakhir ${o.akhir ? fWaktu(o.akhir) : '—'}.</p>`;
  }

  document.addEventListener('click', (e) => {
    if (e.target.id === 'tblSemuaHujan') {
      semuaHujan = !semuaHujan;
      const o = lapisUkur('hujan');
      if (o) $('#tab-hujan').innerHTML = kartuHujan(o);
      return;
    }
    if (e.target.closest('#btnTutupPanel')) {
      aturPanel(true);
      return;
    }
    const t = e.target.closest('[data-fokus]');
    if (!t) return;
    const o = LAPIS.get(t.dataset.fokus);
    const it = o.fitur && o.fitur[Number(t.dataset.n)];
    if (it) fokus(o.def.id, it, true);
  });

  // Di layar kecil panel menutupi peta, jadi Esc juga menutupnya (kecuali ada dialog terbuka).
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || panelTertutup()) return;
    if (document.querySelector('dialog[open]')) return;
    if (!window.matchMedia('(max-width: 980px)').matches) return;
    aturPanel(true);
  });

  function perbaruiRingkasan() {
    const hujan = lapisUkur('hujan'), debit = lapisUkur('debit'), tma = lapisUkur('tma');
    const sungai = semuaDef.map((d) => LAPIS.get(d.id)).find((o) => o.def.jenis === 'garis' && o.panjang);
    const kec = LAPIS.get('kecamatan'), kab = LAPIS.get('batas_kab');
    const katH = K.kategori.hujan;
    const lebat = hujan ? hujan.fitur.filter((it) => it.st && katH.indexOf(it.st) >= 3).length : null;
    const debitTinggi = debit ? debit.fitur.filter((it) => it.st && K.kategori.debit.indexOf(it.st) >= 1).length : null;

    const isi = (id, v) => { if (v !== null && v !== undefined) $(id).textContent = v; };
    isi('#hero-pch', hujan ? hujan.fitur.filter((it) => it.kini).length : null);
    isi('#hero-pda', debit ? debit.fitur.filter((it) => it.kini).length : null);
    isi('#hero-siaga', lebat);
    isi('#hero-km', sungai ? angka(sungai.panjang, 0) : null);

    const kartu = [];
    if (hujan) {
      const maks = hujan.fitur.filter((it) => it.kini).sort((a, b) => b.kini.n - a.kini.n)[0];
      if (maks) kartu.push(`<div class="stat s1"><b>${angka(maks.kini.n)} mm</b><span>Hujan 24 jam tertinggi · Kec. ${esc(maks.f.properties.kecamatan)}</span></div>`);
      $('#tab-hujan').innerHTML = kartuHujan(hujan);
    }
    if (debit) {
      kartu.push(`<div class="stat s4"><b>${debitTinggi} dari ${debit.fitur.length}</b><span>Sungai utama dengan debit di atas rata-rata 92 hari</span></div>`);
      $('#tab-debit').innerHTML = kartuDebit(debit);
    }
    if (sungai) kartu.push(`<div class="stat s2"><b>${angka(sungai.panjang, 0)} km</b><span>Jaringan sungai (${sungai.fitur.length} ruas)</span></div>`);
    if (kec && kec.fitur) kartu.push(`<div class="stat s3"><b>${kec.fitur.length}</b><span>Kecamatan${kab && kab.gj ? ` · ±${angka(kab.gj.features[0].properties.luas_km2, 0)} km²` : ''}</span></div>`);
    $('#statistik').innerHTML = kartu.join('');
    if (tma) $('#tab-tma').innerHTML = kartuTMA(tma);

    if (infoApi.waktu) {
      const w = new Date(infoApi.waktu.getTime() + (infoApi.waktu.getTimezoneOffset() + 420) * 60000);
      $('#waktuData').innerHTML = `Data cuaca & debit diambil ${esc(fWaktu(w))}${infoApi.dariSimpanan ? ` <b class="galat-teks">(salinan tersimpan: ${esc(infoApi.galat || 'internet terputus')})</b>` : ''}
        · <button type="button" class="tautan-tombol" id="tblMuatUlang">Ambil ulang sekarang</button>`;
    }

    const chip = [];
    if (kec && kec.fitur) chip.push(`${kec.fitur.length} Kecamatan`);
    if (kab && kab.gj) chip.push(`±${angka(kab.gj.features[0].properties.luas_km2, 0)} km²`);
    if (sungai) chip.push(`${sungai.fitur.length} ruas sungai`);
    if (debit) chip.push(`${debit.fitur.length} sungai utama dipantau`);
    const pda = LAPIS.get('pda');
    if (pda && pda.fitur) chip.push(`${pda.fitur.length} pos TMA Ciliwung`);
    const situ = LAPIS.get('situ');
    if (situ && situ.fitur) chip.push(`${situ.fitur.length} situ`);
    ['ws', 'das'].forEach((id) => {
      const o = LAPIS.get(id);
      if (o && o.fitur) o.fitur.forEach((it) => chip.push(judulFitur(o.def, it.f.properties || {})));
    });
    if (chip.length) $('#chipWilayah').innerHTML = chip.map((c) => `<span class="chip">${esc(c)}</span>`).join('');
  }

  // Hapus salinan API tersimpan lalu muat ulang halaman
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#tblMuatUlang, [data-muat-ulang]')) return;
    try { Object.keys(localStorage).filter((k) => k.startsWith(KUNCI_API)).forEach((k) => localStorage.removeItem(k)); } catch (er) { /* abaikan */ }
    location.reload();
  });

  /* ---------------- Mulai ---------------- */
  $('#judulApp').textContent = K.aplikasi.judul;
  $('#subjudulApp').textContent = K.aplikasi.subjudul || '';
  $('#btn-reset').addEventListener('click', () => { peta.closePopup(); keAwal(); });

  buatPanel();
  buatPilihDasar();
  isiPilihTabel();
  pilihDasar(baca('dasar') || K.petaDasarAwal);
  if (!window.DATA_ASLI) status('<b>File data/vektor.js tidak terbaca.</b><br>Pastikan folder <code>data/</code> ada di samping <code>index.html</code> dan isinya utuh.', true);
  if (window.DATA_TMA === undefined || window.DATA_SENDIRI === undefined) console.warn('data/tma.js atau data/data-sendiri.js tidak terbaca; cek kesalahan ketik (tanda kutip ` atau koma).');

  status('Memuat data peta…');
  const awal = semuaDef.filter((d) => d.aktif && adaData(d)).map((d) => aturAktif(d.id, true));
  // Data untuk angka ringkasan & tab Data dimuat juga walau layernya tidak menyala
  const latar = ['pda', ...semuaDef.filter((d) => d.jenis === 'pengukuran').map((d) => d.id)]
    .filter((id) => LAPIS.has(id)).map((id) => siapkan(LAPIS.get(id)).catch(() => null));
  Promise.all([...awal, ...latar]).then(() => {
    if (!$('#status-peta').classList.contains('error')) status(null);
    tampilTabel(LAPIS.has(K.tabelAwal) ? K.tabelAwal : semuaDef.find(bisaDitabel).id);
  });

  // Dipakai dialog Katalog data untuk membuka keterangan layer.
  window.bukaInfoLayer = bukaInfo;
});
