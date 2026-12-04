# Phase 0 — Reference-to-Code Gap Checklist

**Reference:** `sisda_feature_map.md` (SISDA Jabar verified feature inventory and integration spec)
**Current product:** WebGIS Hidrologi Bogor · Depok · Bekasi
**Date:** 2026-12-03 (final verification: 2026-12-04)
**Purpose:** Turn the reference requirements into an implementation checklist, set the order, and record what is applicable, already present, blocked, or not applicable.

> The reference is an inventory/spec, not a conventional PRD. It contains no user roles, permissions, end-to-end workflows, or acceptance criteria. Requirements below use the reference’s own IDs (S-xx / F-x) plus the current product PRD sections (`PRD.md`).

---

## 1. Status legend

| Status | Meaning |
|---|---|
| **Implemented** | The current site already satisfies the applicable requirement. |
| **Partially implemented** | A related capability exists, but one or more required fields, rules, or outputs are missing. |
| **Missing** | No corresponding capability exists in the current site. |
| **Blocked** | Cannot be implemented correctly without an external decision, data source, or backend. |
| **Not applicable** | The requirement describes a SISDA-specific condition that does not exist in this product. |

---

## 2. Applicable requirement checklist

| Ref | PRD section | Requirement | Target page / module | Current status | Dependencies | Order |
|---|---|---|---|---|---|---|
| S-01 | §1 | Interactive WebGIS dashboard as primary interface | `index.html` map section; `js/app.js` map bootstrap | **Implemented** | Leaflet, basemaps | — |
| S-02 | §1 | Basemap switcher (street / satellite / plain) | Layer panel → Basemap; `js/config.js` `petaDasar` | **Implemented** | Esri/OSM tiles | — |
| S-03 | §1, F-D | Flood hazard map (“Peta Kerawanan Banjir”) | Map layer registry | **Blocked** | Published hazard methodology and class definitions; not supplied in reference | 8 |
| S-04 | §1 | Hydrology layer group | Layer panel group `hidrologi` | **Implemented** | — | — |
| S-05 | §1 | Automatic rainfall stations (PCH) | `pch_dsda` remote layer; rain tab | **Partially implemented** | Official station values/API not available; current values are Open-Meteo model estimates | 7 |
| S-06 | §1 | Manual rainfall stations | New layer/data source | **Blocked** | No manual PCH dataset or ingestion workflow | 9 |
| S-07 | §1 | River water level (TMA) | `tma_pos` layer; TMA tab; `data/tma.js` | **Partially implemented** | Manual CSV only; two Ciliwung stations only | 6 |
| S-08 | §1 | Manual water gauge stations | `pda_dsda` remote layer; `pda` local layer | **Partially implemented** | No manual/automatic distinction in source data | 7 |
| S-09 | §1 | Weather satellite layer | Raster layers | **Partially implemented** | Current NASA GPM IMERG layer is rainfall, not general weather satellite imagery | 9 |
| S-10 | §1 | Regional basemap layer | BIG/local boundary layers; scanned map | **Implemented** | BIG service or local fallback | — |
| S-11 | §1 | Realtime IoT data ingestion | Data ingestion/backend | **Blocked** | No backend, database, or IoT API in this product | 10 |
| S-12 | §1 | Public rainfall information service | Rain tab and per-kecamatan layer | **Partially implemented** | Values are model estimates, not official station measurements | 7 |
| S-13 | §1 | Multi-agency data integration | Source registry; info/source dialogs | **Implemented** | External services | — |
| S-14 | §1, F-E | Catalog ecosystem linkage | Footer/source dialog; new data catalog | **Implemented** | Catalog dialog and `catalog.json`; ecosystem links in source dialog | 5 |
| S-15 | §1, F-F | Access-restriction page with escalation | — | **Not applicable** | No traffic blocking or access policy in this product | — |
| S-16 | §1 | Ecosystem dataset counts | — | **Not applicable** | SISDA-wide metrics, not application features | — |
| F-A | §2 | Layer registry with metadata (`slug`, `name`, `description`, `unit`, `source_agency`, `update_frequency`, `last_updated_at`, `licence`, `is_public`, `geometry_type`) | `KONFIG.katalog`; info dialog; catalog dialog | **Implemented** | Metadata now present for all 23 layers; values that are unknown are stated as such | 1 |
| F-B | §2 | Station model with stable identifiers (`id`, `code`, `name`, `type`, `lat`, `lng`, `elevation_m`, `river_basin`, `regency_code`, `district_code`, `is_active`, `installed_at`) | `data/stasiun.js`; station popups; `KONFIG.profilStasiun` | **Partially implemented** | Profile schema and UI present; elevation, district code, and installation date are unavailable and shown as “Belum tersedia” | 2 |
| F-C | §2 | Time-series readings with provenance (`observed_at`, `source`, `quality_flag`, `ingested_at`) | Measurement popups; info dialog; TMA/rain/discharge | **Partially implemented** | Source, observation time, quality flag, and ingestion note now shown; readings are not stored with per-record `ingested_at` because the app has no database | 3 |
| F-D | §2 | Flood hazard classification with documented methodology (`low`…`very_high`, `methodology_ref`) | Hazard layer | **Blocked** | No published methodology; reference explicitly gates shipment without one | 8 |
| F-E | §2 | Public catalog + export (CSV readings, GeoJSON geometry, machine-readable index, `last_updated`) | Catalog dialog; `catalog.json`; CSV/GeoJSON/PDF exports | **Implemented** | Catalog index, per-dataset metadata, download button, and export links added; licensing is recorded per dataset | 4 |
| F-F | §2 | Access-restriction page done right | — | **Not applicable** | No access restriction exists | — |

---

## 3. Implementation order

The order follows dependency and risk: metadata first (everything else references it), then station identity, provenance, catalog/export, and finally blocked/data-dependent items.

1. **F-A — Layer metadata registry.** Add a single metadata registry for every layer and surface it in the info dialog. No external dependency.
2. **F-B — Station identity registry.** Add stable station profiles and merge them into station popups without rewriting the large GeoJSON file.
3. **F-C — Provenance labels.** Show source, observation time, quality flag, and update cadence for measurement layers.
4. **F-E — Data catalog and export index.** Add a catalog dialog, downloadable `catalog.json`, and links to existing CSV/GeoJSON exports.
5. **S-14 — Ecosystem/source linkage.** Add source-agency and catalogue links to the source dialog.
6. **S-07 / S-12 — TMA and rainfall caveats.** Keep manual/model disclaimers visible and consistent.
7. **S-05 / S-08 — Station coverage.** Document that official automatic/manual station values are not available; do not fabricate them.
8. **S-03 / F-D — Flood hazard.** Remain blocked until a methodology and class definitions are supplied.
9. **S-06 / S-09 — Manual PCH and weather satellite.** Remain blocked until data sources are supplied.
10. **S-11 — Realtime IoT ingestion.** Remain blocked until a backend/API exists.

---

## 4. What this phase implements

| Item | Implementation |
|---|---|
| F-A | `KONFIG.katalog` metadata for all 23 layers (`js/config.js`); “Metadata dataset” block in layer info dialog (`js/app.js`); catalog table (`js/katalog.js`). |
| F-B | `data/stasiun.js` station profile registry; `KONFIG.profilStasiun` defaults; “Profil stasiun” popup table for `pda`, `pch_dsda`, `pda_dsda`, `titik_hujan`, `titik_debit`. Unknown fields are labelled “Belum tersedia”. |
| F-C | `provenansi` metadata per layer; source, quality, observation time, and ingestion note in measurement popups and info dialogs. Quality labels: `raw`, `verified`, `estimated`. |
| F-E | “Katalog data” dialog (`index.html`, `js/katalog.js`); generated `catalog.json` (`scripts/buat-katalog.js`); download button; CSV/GeoJSON export links; per-dataset licence and `last_updated_at`. |
| S-14 | Ecosystem links (Open Data Jabar, Satu Data Jabar, Satu Peta Jabar, Dashboard Jabar) and catalog reference in the source dialog. |

**Verification:** `node --check` passes for all 12 JS files; `catalog.json` contains 23 datasets and 3 “not available” entries and regenerates without drift; desktop and mobile browser smoke tests confirm the catalog dialog, metadata block, provenance line, station profile, tables, search, login, and error states render without unexpected console errors. See §7 for the full final-verification log.

## 5. What remains blocked or out of scope

| Item | Reason |
|---|---|
| S-03 / F-D | No hazard methodology or class definitions; reference forbids shipping undefined hazard colours. |
| S-06 | No manual rainfall dataset or manual-entry workflow. |
| S-08 | Partially implemented: DSDA posts and local `pda` exist, but manual/automatic distinction is not available in the source data. |
| S-09 | No general weather-satellite endpoint; only GPM rainfall exists. |
| S-11 | No backend, database, or IoT ingestion service. |
| S-15 / F-F | No access-restriction policy or blocking layer. |
| S-16 | SISDA ecosystem metrics, not application data. |
| Real authentication/authorization | Current login is presentation-only; not part of the reference requirements. |

---

## 6. Notes and assumptions

- The reference’s blockers (no codebase, SISDA HTTP 403) applied to its own environment and do not block this repository.
- “Verified” in the reference means “supported by an indexed page or official statement,” not “UI inspected.” The statuses above are based on this repository’s code.
- `catalog.json` is a static generated index. Regenerate it when layers or metadata change.
- No hazard classes, manual station values, or IoT readings will be invented to fill gaps.

---

## 7. Final verification (2026-12-04)

**Environment:** static server (`python -m http.server 8765`), Chromium via the OpenCode browser; viewports 1440×900 (desktop), 390×844 and 320×568 (mobile iframe harness).

### Checks run

- `node --check` on all 12 JS files: pass.
- `node scripts/buat-katalog.js`: 23 datasets, 3 not available; no diff in `catalog.json`.
- Desktop: map and 23 layer toggles; 6 default layers; 136 situ rows and 541 river rows; catalog open/filter/empty/actions/download; metadata and provenance dialogs; table select/sort/filter/CSV; search submit and empty state; measurement/station popups; login empty/wrong/lockout/logout.
- Mobile: no horizontal overflow at 390 and 320 px; panel opens and closes through the map control, the new **Tutup panel** button, and Esc; the sticky close button stays reachable while the panel scrolls; dialogs fit the viewport and scroll; catalog table scrolls inside its wrapper.
- Error/offline simulation (weather and flood APIs pointed at a closed port): the status banner lists both failures, the rain and debit tabs show per-layer error cards with retry, `waktuData` shows an error with retry, hero values fall back to “–”, and the console only logs the intentional connection failures.
- Lighthouse (desktop): Best Practices 100, SEO 100, Accessibility 97. The remaining item is `target-size` on dense map markers (24 px hit boxes overlap at the initial zoom); labels, contrast, link names, and button names pass.

### Fixes in this pass

- Mobile panel drawer could not be closed because the map toggle sat underneath the 340 px panel; added a sticky **Tutup panel** button, Esc handling, and `aria-expanded` state.
- Removed the unconditional `img/logo.png` request (it only produced a 404); the inline water-drop icon is now the default and the official-logo snippet is documented as opt-in.
- Raised marker hit area to at least 24×24 px while keeping the drawn dot size.
- Darkened primary buttons and selected basemap pills to meet 4.5:1 contrast; added a meta description.
- Table layer `<select>` can shrink on narrow screens; API failures now render an error card in the rain/debit tabs instead of leaving “Memuat…”.

**Known limitation:** `target-size` remains flagged for situ markers at the initial Bodebek zoom because 136 points are closer than 24 px; zooming in separates them. Marker clustering is out of scope for this static pass.

---

## 8. Phase 1-2 integration record (2026-12-04)

| Requirement | Implementation | Verification |
|---|---|---|
| Phase 1: one layer served end to end | `titik_hujan` loads `data/lapisan/titik-hujan.geojson` (40 points, EPSG:4326) through `url` in `KONFIG.grup`; the file is generated from `data/vektor.js` by `node scripts/ekspor-lapisan.js`. | GeoJSON request 200; 40 markers; `node --check`; export reproduces the file. |
| Phase 1: static vs database | Static file rendered by Leaflet; no backend, route, or PostGIS exists in the project, so none was added. | Search for server/DB frameworks: none. |
| Phase 2: station ID link | `id_titik` is the join key to `ch_kec`, the existing Open-Meteo observation layer. | Popup shows the `KEC-...` ID and the matching reading. |
| Phase 2: latest reading | Popup value block shows 24-hour accumulation, unit (`mm`), observation time (WIB), intensity class, source, and quality. | Desktop and mobile checks. |
| Phase 2: missing/error | "Belum tersedia" when the source omits the point; error message plus **Coba lagi** when the request fails. | Stubbed success-without-value and failed-source responses. |
| Phase 2: attributes/access | The GeoJSON carries only `id_titik` and `kecamatan`; data remains public, matching the existing presentation-only login. | File inspection and popup review. |

**Still blocked:** real manual rain-gauge readings (S-06), flood hazard (S-03/F-D), satellite weather (S-09), IoT ingestion (S-11), access-restriction page (S-15/F-F), and ecosystem counts (S-16). No values were invented.
