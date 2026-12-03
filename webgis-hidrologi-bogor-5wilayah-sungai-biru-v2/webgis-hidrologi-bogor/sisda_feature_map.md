# SISDA Jabar — Verified Feature Inventory & Integration Spec

**Status:** Reference document. Implementation not started — no application codebase is present in this environment (see §0).
**Compiled:** 29 November 2026
**Companion document:** `prd_en.md` (accessibility review)

---

## 0. Blockers recorded before any work

Two hard blockers exist. Neither is solvable from this environment, and no implementation claim below is made without them.

**B-1 — No application codebase is present.**
Searched `/opt/data` to depth 4 for project markers (`package.json`, `composer.json`, `go.mod`, `pom.xml`, `build.gradle`, `requirements.txt`, `Gemfile`, `Cargo.toml`, `artisan`, `next.config.js`, `nuxt.config.js`, `docker-compose.yml`) and for `.git` directories. Results: zero application projects. The only repository is the Hermes plugin `/opt/data/plugins/api-indonesia/.git`, which is tooling, not the target application.

**Consequence:** steps 2–5 of the brief (compare with existing tables/APIs/components, complete partial features, add missing ones, verify workflows) **cannot be executed**. Any output claiming otherwise would be fabricated.

**B-2 — SISDA Jabar is unreachable from this network.**
`https://sisda.jabarprov.go.id/` returns **HTTP 403** on every path (`/`, `/home`, `/dataset`, `/api`, `/assets`, `/robots.txt`, `/sitemap.xml`, `/favicon.ico`), identical 22,864-byte block page. The block is IP/ASN-based (page names the detected ISP: "Amazon.com, Inc."). Third-party readers also 403. Wayback Machine: zero snapshots. `www.` variant: no response (000).

**Consequence:** feature discovery relies on indexed page titles, layer names, and official DSDA statements — not on the rendered UI. Items without a citable source are marked **UNVERIFIED** and must not be treated as requirements.

---

## 1. Verified feature inventory

Every row below has a reference URL. "Verified" means the claim is supported by that URL's content as indexed or as stated officially — not that the working UI was inspected.

| # | Feature | What it is | Reference URL | Evidence strength |
|---|---|---|---|---|
| S-01 | **WebGIS dashboard** | Interactive map as the primary interface; page title "WEBGIS SISDA" | `https://sisda.jabarprov.go.id/` | Title verified; UI not inspectable |
| S-02 | **Basemap switcher** | Three basemap modes: `street`, `satellite`, `plain` | `https://sisda.jabarprov.go.id/` | Labels verified from page text |
| S-03 | **Flood hazard map** | Layer "Peta Kerawanan Banjir" | `https://sisda.jabarprov.go.id/` (indexed layer list) | Layer name verified; symbology UNVERIFIED |
| S-04 | **Hydrology layer group** | "Hidrologi" containing station layers | `https://sisda.jabarprov.go.id/` | Group name verified |
| S-05 | **Rainfall stations (automatic)** | "Pos Curah Hujan (PCH)" | `https://sisda.jabarprov.go.id/` | Verified |
| S-06 | **Rainfall stations (manual)** | "Pos Curah Hujan Manual" | `https://sisda.jabarprov.go.id/` | Verified |
| S-07 | **River water level** | "Tinggi Muka Air (TMA) Sungai" | `https://sisda.jabarprov.go.id/` | Verified |
| S-08 | **Manual water gauge stations** | "Pos Duga Air Manual" | `https://sisda.jabarprov.go.id/` | Verified |
| S-09 | **Weather satellite layer** | "Satelit Cuaca" | `https://sisda.jabarprov.go.id/` | Verified |
| S-10 | **Regional basemap layer** | "Peta Dasar Wilayah" | `https://sisda.jabarprov.go.id/` | Verified |
| S-11 | **Realtime IoT data ingestion** | Data "terintegrasi dengan IoT device sebagai sumber data realtime" | `https://dsda.jabarprov.go.id/postingan/ppid-dsda-jabar-sampaikan-capaian-keterbukaan-informasi-publik-pada-monev-kip-2026-6ae2bb2730ada032112ccb2a` | Official statement verified |
| S-12 | **Rainfall information service for the public** | Portal purpose: public rainfall information for research and general data needs | same as S-11 | Official statement verified |
| S-13 | **Multi-agency data integration** | Data "dihimpun dari berbagai sumber" | same as S-11 | Official statement verified |
| S-14 | **Catalog ecosystem linkage** | Listed alongside Open Data Jabar, Satu Data Jabar, Satu Peta Jabar, Dashboard Jabar | `https://katalaps.jabarprov.go.id/` | Registry entry verified |
| S-15 | **Access-restriction page with report code + WhatsApp escalation** | Block page shows report code, network address, ISP, 4-step access-check flow, WhatsApp button | `https://sisda.jabarprov.go.id/` | Fully verified (observed directly) |
| S-16 | **Dataset counts (ecosystem-level)** | 42,689 datasets, 198 geospatial, 97 infographics, 72 visualisations, 34 articles; ~1.4M visits; 213,684 downloads (2024) | `https://jabarprov.go.id/berita/sekda-herman-suryatman-jawa-barat-genjot-transformasi-digital-layanan-publik-15323` | Official claim; not independently auditable |

### Features explicitly NOT verified

Navigation labels and menu structure; search; filters (station, month, year, region); download flows and file formats; data tables; mobile layout; keyboard navigation; colour contrast; per-dataset source and last-updated dates; broken internal links. Reason: no page rendered, and no archive exists.

---

## 2. Reusable feature set (stack-agnostic)

These are the six capabilities worth adopting regardless of your stack. Each is expressed as a requirement, not as code — because the target codebase is absent.

### F-A — Layer registry with metadata

**Problem SISDA does not visibly solve:** a map layer with no description is unusable to a newcomer.

**Requirement:** every layer row carries: `slug`, `name`, `description` (plain language, 1–2 sentences), `unit`, `source_agency`, `update_frequency`, `last_updated_at`, `licence`, `is_public`, `geometry_type`.

**Minimum schema change:** one table (`layers`) if absent, or eight nullable columns added to the existing layer/map table.

### F-B — Station model with stable identifiers

**Requirement:** station entity with `id`, `code`, `name`, `type` (automatic rainfall / manual rainfall / water level / manual gauge), `lat`, `lng`, `elevation_m`, `river_basin`, `regency_code`, `district_code`, `is_active`, `installed_at`.

**Reuse:** if the app already stores administrative regions (province/regency/district/village codes), join on those codes — do not duplicate region names as free text.

### F-C — Time-series readings with provenance

**Requirement:** readings table: `station_id`, `observed_at` (UTC), `value`, `unit`, `quality_flag` (raw / verified / estimated), `source` (iot / manual / third_party), `ingested_at`.

**Non-negotiable:** never present a reading without `observed_at` and `source`. This is the single most common failure in Indonesian hydrological dashboards.

### F-D — Flood hazard classification

**Requirement:** hazard level as an enumerated class (`low`, `medium`, `high`, `very_high`) with a documented definition (return period, depth, or source methodology). Store `methodology_ref` so the map can state what "high" means.

**Gate:** do not ship hazard classes without the definition. A colour without a definition is a legal and communication risk.

### F-E — Public dataset catalog + export

**Requirement:** each layer/station group has a catalog entry with a downloadable export (CSV for readings, GeoJSON for geometry) and a machine-readable index (`/catalog.json` or `sitemap.xml`-linked pages). Include `last_updated` per dataset.

### F-F — Access-restriction page done right

**Requirement:** if the app blocks non-domestic traffic or restricted networks, the block page must state: cause, scope, duration, eligibility, and **three** contact channels (email, web form, WhatsApp). No ISP/network fingerprint in the public view.

**Counter-example to avoid:** SISDA's page says "Ini bukan kesalahan Anda" then requires the user to file a WhatsApp report containing their own device telemetry — while explaining nothing about the policy.

---

## 3. What was checked, and what was not

| Brief step | Status | Note |
|---|---|---|
| 1. Explore SISDA public pages, document features + reference URL | **Partial** | Feature/layer inventory compiled from indexed titles and official DSDA statements (§1). UI-level workflows UNVERIFIED due to B-2. |
| 2. Compare with application; map to existing tables/APIs/components | **Blocked** | B-1 — no codebase available to inspect. |
| 3. Complete partial features; add missing ones | **Not started** | Depends on step 2. |
| 4. Flag schema changes; ask approval; proceed with independent items | **Not started** | Depends on step 2. |
| 5. Verify through normal workflow; summarise files changed | **Not started** | Depends on step 3. |

No files were created or modified in any application. The only artifacts produced are this document and `prd_en.md`.

---

## 4. What is needed to proceed

Exactly three inputs unblock the remaining work:

1. **Repository access** — a path in this environment, a Git URL I can clone, or an uploaded archive. Include branch to target.
2. **Stack confirmation** — framework, database engine, and how migrations are run (e.g. Laravel + MySQL + `php artisan migrate`; Next.js + Postgres + Prisma).
3. **SISDA UI evidence** — either an Indonesian-network screenshot set of the public pages (homepage, a dataset page, the map with a layer open, a download flow), or confirmation that the inventory in §1 is sufficient as the requirement baseline.

With 1 and 2, the review becomes concrete: I can enumerate existing tables and endpoints, mark each SISDA feature as implemented / partial / missing, and implement the independent ones behind a feature flag — stopping before any schema change until you approve it.

---

## 5. Recommended sequencing once unblocked

1. **Audit only, no writes** — map existing schema and API surface; produce the implemented/partial/missing table.
2. **Implement F-A and F-F first** — layer metadata and the access page. Neither usually needs a migration (metadata can be nullable columns), and both are visible wins.
3. **Implement F-B and F-C behind a flag** — station model and readings; these are the ones most likely to need a migration, so they need your approval first.
4. **Defer F-D and F-E** — hazard classification needs a published methodology; export needs a decision on licensing.
