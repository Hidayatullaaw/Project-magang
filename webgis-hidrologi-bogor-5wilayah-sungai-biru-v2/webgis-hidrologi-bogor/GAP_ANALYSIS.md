# Phase 0 — Reference-to-Code Gap Checklist

**Reference:** `sisda_feature_map.md` (SISDA Jabar verified feature inventory and integration spec)
**Current product:** WebGIS Hidrologi Bogor · Depok · Bekasi
**Date:** 2026-12-03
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

**Verification:** `node --check` passes for `js/config.js`, `js/app.js`, `js/katalog.js`, and `data/stasiun.js`; `catalog.json` contains 23 datasets and 3 “not available” entries; browser smoke test confirms the catalog dialog, metadata block, provenance line, and station profile render without console errors (only the pre-existing missing `img/logo.png`).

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
