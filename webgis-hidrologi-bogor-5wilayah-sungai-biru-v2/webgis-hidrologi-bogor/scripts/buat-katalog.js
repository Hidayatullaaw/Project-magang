/* ==========================================================================
   Membuat catalog.json dari KONFIG.katalog di js/config.js.
   Jalankan: node scripts/buat-katalog.js
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const kode = fs.readFileSync(path.join(root, 'js', 'config.js'), 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(kode, sandbox, { filename: 'js/config.js' });

const K = sandbox.window.KONFIG;
if (!K || !Array.isArray(K.grup)) throw new Error('KONFIG.grup tidak ditemukan di js/config.js');

const META = K.katalog || {};
const INFO = K.katalogInfo || {};
const datasets = [];
const tanpaMeta = [];

K.grup.forEach((g) => (g.layer || []).forEach((d) => {
  const m = META[d.id];
  if (!m) {
    tanpaMeta.push(d.id);
    return;
  }
  const perbarui = m.diperbarui || '';
  const tanggal = /^\d{4}-\d{2}-\d{2}/.test(perbarui) ? perbarui.slice(0, 10) : null;
  datasets.push({
    id: d.id,
    slug: m.slug || d.id,
    name: d.nama,
    description: m.deskripsi || '',
    unit: m.satuan ?? d.satuan ?? null,
    source_agency: m.instansi || '',
    update_frequency: m.frekuensi || '',
    last_updated_at: tanggal,
    last_updated_note: tanggal ? '' : perbarui,
    licence: m.lisensi || '',
    is_public: m.publik !== false,
    geometry_type: m.geometri || '',
    status: m.status || '',
    group: g.nama,
    exports: m.ekspor || [],
    provenance: m.provenansi || null,
    notes: m.catatan || '',
    data_key: d.data || null,
    service_url: d.layanan ? [].concat(d.layanan.url) : d.url || null
  });
}));

const out = {
  version: INFO.versi || '1.0.0',
  generated_at: INFO.dibuat || new Date().toISOString().slice(0, 10),
  title: INFO.judul || 'Katalog data',
  note: INFO.catatan || '',
  datasets,
  not_available: K.katalogBelum || []
};

fs.writeFileSync(path.join(root, 'catalog.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`catalog.json: ${datasets.length} dataset, ${out.not_available.length} belum tersedia`);
if (tanpaMeta.length) console.warn(`Layer tanpa metadata: ${tanpaMeta.join(', ')}`);
