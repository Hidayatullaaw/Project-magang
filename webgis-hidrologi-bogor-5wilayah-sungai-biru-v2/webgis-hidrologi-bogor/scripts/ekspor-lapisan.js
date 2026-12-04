/* ==========================================================================
   Ekspor layer peta dari data/vektor.js menjadi GeoJSON mandiri (EPSG:4326).
   Jalankan: node scripts/ekspor-lapisan.js

   Hasil: data/lapisan/titik-hujan.geojson
   Layer ini kemudian diambil aplikasi lewat fetch (KONFIG.grup -> url),
   sehingga hanya atribut yang dibutuhkan peta yang ikut terkirim.
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const kode = fs.readFileSync(path.join(root, 'data', 'vektor.js'), 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(kode, sandbox, { filename: 'data/vektor.js' });

const DATA = sandbox.window.DATA_ASLI || {};
const sumber = DATA.titik_hujan;
if (!sumber || !Array.isArray(sumber.features)) {
  throw new Error('DATA_ASLI.titik_hujan tidak ditemukan di data/vektor.js');
}

// Hanya kolom yang dipakai peta: ID stabil + nama kecamatan.
const fitur = sumber.features.map((f) => {
  const p = f.properties || {};
  if (!p.id_titik || p.id_titik === '') throw new Error('Ada fitur tanpa id_titik');
  if (!f.geometry || f.geometry.type !== 'Point' || !Array.isArray(f.geometry.coordinates)) {
    throw new Error(`Geometri ${p.id_titik} bukan Point`);
  }
  const [bujur, lintang] = f.geometry.coordinates;
  if (Math.abs(bujur) > 180 || Math.abs(lintang) > 90) {
    throw new Error(`Koordinat ${p.id_titik} bukan derajat (EPSG:4326)`);
  }
  return {
    type: 'Feature',
    properties: { id_titik: p.id_titik, kecamatan: p.kecamatan ?? null },
    geometry: { type: 'Point', coordinates: [bujur, lintang] }
  };
});

const bbox = fitur.reduce((b, f) => {
  const [x, y] = f.geometry.coordinates;
  return [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
}, [180, 90, -180, -90]);

// Satu fitur per baris agar diff mudah dibaca.
const teks = `{
  "type": "FeatureCollection",
  "bbox": ${JSON.stringify(bbox)},
  "features": [
${fitur.map((f) => `    ${JSON.stringify(f)}`).join(',\n')}
  ]
}
`;

const tujuan = path.join(root, 'data', 'lapisan', 'titik-hujan.geojson');
fs.mkdirSync(path.dirname(tujuan), { recursive: true });
fs.writeFileSync(tujuan, teks);
console.log(`data/lapisan/titik-hujan.geojson: ${fitur.length} titik, bbox ${bbox.map((n) => n.toFixed(4)).join(', ')}`);
