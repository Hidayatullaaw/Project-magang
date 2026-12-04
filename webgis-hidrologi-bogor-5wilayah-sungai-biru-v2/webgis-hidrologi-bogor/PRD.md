# Product Requirements Document (As-Is)
## WebGIS Hidrologi Bogor · Depok · Bekasi

| Field | Value |
|---|---|
| Document status | As-is documentation of the current local codebase |
| Version | 1.1 |
| Date | 2026-12-03 |
| Product name | WebGIS Hidrologi Bogor · Depok · Bekasi (Bodebek) |
| Repository root | `C:\InternSDA\webgis-hidrologi-bogor-5wilayah-sungai-biru-v2\webgis-hidrologi-bogor` |
| Source of truth | Code and committed data files in this repository |
| Primary language | Indonesian UI and code comments |
| Runtime model | Static single-page web application, browser-only |
| Backend / database | None |
| Owner | Not stated in the repository |

> This PRD describes what the application does **today**. It is not a roadmap and does not propose fixes. Statements are based on reading the current files; runtime-dependent behavior is marked **Unverified**.

---

## 1. Product purpose and scope

### 1.1 Purpose

The application is an interactive hydrological WebGIS for the Bogor–Depok–Bekasi (Bodebek) area, focused on the Ciliwung–Cisadane river region. It consolidates:

- Administrative boundaries (Bodebek kabupaten/kota and kecamatan, plus a local Kabupaten Bogor boundary and 40 local kecamatan).
- River network geometry and DAS labels.
- Water-level stations (Pos Duga Air), rain stations, and discharge stations.
- Situ (small lake/pond) inventory.
- Near-real-time modelled rainfall per kecamatan, river discharge, rainfall rasters, and satellite rainfall.
- Manually supplied water-level (TMA) readings for Katulampa and Depok.
- Attribute tables, search, legends, exports, and an optional presentation-only login.

The stated product framing in `README.md` is an inventory and monitoring map for “situ, jaringan sungai, DAS, wilayah sungai, curah hujan, debit, tinggi muka air, dan irigasi” for Bodebek.

### 1.2 In scope (as implemented)

- Static map exploration in a browser.
- Layer toggling, basemap switching, map tools, search, popups, legends.
- Data retrieval from public web services, with browser caching and fallback.
- Local data files that can be edited by a maintainer.
- Tabular inspection and export (CSV), GeoJSON export, PDF map export.
- Optional local login/session UI.

### 1.3 Out of scope / not present

- Server-side API, database, ORM, schema migrations, or multi-user data storage.
- Real authentication, authorization, user administration, or audit logging.
- Editing features or measurements inside the application.
- Automated data ingestion, scheduled jobs, or alert notifications.
- Native mobile app, offline-first PWA, service worker, or install manifest.
- Build pipeline, package manifest, test suite, linting, or CI.

### 1.4 Product success definition (as-is)

The product is successful when a user can open `index.html`, see the Bodebek map with the six default layers, inspect hydrology layers and station values, search for a location, read the data tabs, and export the current table/map, provided the required internet services are reachable.

---

## 2. Users and roles

### 2.1 Role model

| Role | How obtained | Actual permissions in code | Status |
|---|---|---|---|
| Anonymous visitor | Default; `WAJIB_LOGIN = false` in `js/login.js:28` | Full access to every map, data, and export feature | Implemented |
| Logged-in user (`admin`) | Local credential check in `js/login.js` | Same capabilities as anonymous; login only changes the header button and exposes `window.AUTH` | Partially implemented |
| `petugas` (field officer) | Account entry is commented out in `js/login.js:26` | None; role does not exist at runtime | Not implemented |
| Content maintainer / developer | Filesystem access to the project | Can edit `js/config.js` and `data/*.js`; no in-app admin UI | Implemented outside the app |

### 2.2 Permissions rules

- **There are no feature-level permissions.** No map layer, table, export, or data view checks `AUTH.adalah(...)` or the current role.
- `window.AUTH` exposes `pengguna()`, `adalah(peran)`, `keluar()`, and `hash()` (`js/login.js:240-245`), but the rest of the application does not use them for gating.
- Login is explicitly documented as a **display barrier, not real security** (`js/login.js:4-9`). Anyone can bypass it with browser developer tools, and all map data is delivered to the browser regardless.
- Session data lives in browser storage and can be edited by the user.

### 2.3 Role-related assumptions

- The intended audience is internal staff or interns viewing a published map, not the general public submitting data.
- “Admin” is a label, not an authorization boundary.

---

## 3. System context and architecture

### 3.1 Runtime architecture

```
Browser
  index.html
    ├─ Leaflet 1.9.4 (unpkg CDN)
    ├─ css/style.css, css/tampilan.css, css/login.css
    ├─ js/login.js                 (window.AUTH, optional session)
    ├─ js/unduh-peta.js            (PDF export Leaflet control)
    ├─ js/kecamatan-lengket.js     (sticky subdistrict highlight)
    ├─ data/vektor.js              (window.DATA_ASLI)
    ├─ data/tma.js                 (window.DATA_TMA)
    ├─ data/data-sendiri.js        (window.DATA_SENDIRI overrides)
    ├─ js/tampilan.js              (label collision, dialogs, mobile panel)
    ├─ js/config.js                (window.KONFIG)
    └─ js/app.js                   (map engine, loaders, tables, charts)
          ├─ localStorage / sessionStorage
          └─ External HTTPS services (Open-Meteo, ArcGIS, Overpass, NASA, tiles)
```

### 3.2 Entry points and bootstrap

| Concern | File and location |
|---|---|
| HTML shell and script order | `index.html:228-238` |
| Main application bootstrap | `js/app.js:6`, boot sequence `js/app.js:1741-1762` |
| Layer and data configuration | `js/config.js:15-441` |
| Static geospatial data | `data/vektor.js:7`, `data/vektor.js:659`, `data/vektor.js:662` |
| Manual TMA data | `data/tma.js:21-26` |
| Optional local GeoJSON overrides | `data/data-sendiri.js:29-38` |
| Login/session | `js/login.js:18-251` |
| PDF export control | `js/unduh-peta.js:5-173` |
| Subdistrict sticky selection | `js/kecamatan-lengket.js:4-122` |

### 3.3 Startup sequence (verified)

1. `login.js` runs in `<head>` and registers a `DOMContentLoaded` handler that installs the Login/Logout nav button and, if `WAJIB_LOGIN` is true, the lock screen.
2. `data/vektor.js`, `data/tma.js`, and `data/data-sendiri.js` set globals.
3. `config.js` defines `window.KONFIG`.
4. `app.js` runs on `DOMContentLoaded`:
   - Builds the layer registry `LAPIS` from `KONFIG.grup` (`app.js:463-468`).
   - Creates the Leaflet map and custom panes (`app.js:473-493`).
   - Builds the layer panel, basemap selector, and table selector (`app.js:1746-1748`).
   - Restores the saved basemap or uses `polos` (`app.js:1749`).
   - Activates layers marked `aktif: true` and preloads `pda` plus all measurement layers (`app.js:1754-1757`).
   - Loads the default attribute table (`tabelAwal: 'situ'`) after preload (`app.js:1760`).

### 3.4 Navigation and routes

There is **no client-side router and no server route**. Navigation is single-page anchor scrolling.

| Anchor | Section | Source |
|---|---|---|
| `#peta` | Map workspace | `index.html:76` |
| `#ringkasan` | Summary statistics | `index.html:124` |
| `#fitur` | Feature cards | `index.html:140` |
| `#data` | Data tabs and attribute table | `index.html:163` |
| `#` | Login/logout button appended to nav | `js/login.js:212-232` |

No deep links encode layer state, selected feature, date, or map position.

---

## 4. Data model (logical, not a database)

There is no database. The following are **in-memory GeoJSON collections and browser storage**, joined by IDs in JavaScript.

### 4.1 Core entities in `data/vektor.js`

| Entity | Key | Count | Geometry | Important fields |
|---|---|---|---|---|
| Kabupaten Bogor boundary | `batas_kab` | 1 | MultiPolygon | `KAB_KOTA`, `luas_km2` |
| Local kecamatan | `kecamatan` | 40 | MultiPolygon | `WADMKC`, `luas_km2` |
| River segments | `sungai` | 541 | MultiLineString | `DAS`, `ORD_STRA`, `LENGTH_KM`, `DIS_AV_CMS`, `UPLAND_SKM`, `HYRIV_ID`, `NEXT_DOWN`, `MAIN_RIV`, `kecamatan_ruas`, `wilayah_ruas` |
| Water-level stations | `pda` | 2 | Point | `id_pos`, `nama_pos`, `sungai`, `wilayah`, `siaga3_cm`, `siaga2_cm`, `siaga1_cm`, `das_hulu_km2` |
| Rain stations | `titik_hujan` | 40 | Point | `id_titik`, `kecamatan` |
| Discharge stations | `titik_debit` | 6 | Point | `id_titik`, `nama_titik`, `sungai`, `das_hulu_km2`, `debit_rerata_hydrorivers`, `orde` |
| Situ | `situ` | 136 | Point | `ref_id`, `name`, `kabupaten`, `kecamatan`, `kelurahan`, `das_name`, `ws_name`, `pengelola_name` |
| DAS labels | `label_sungai` | 8 | Point | `nama`, `sudut`, `dukungan`, `wilayah_das` |

### 4.2 Relationships

| Relationship | Mechanism |
|---|---|
| Rain station → rain value | `titik_hujan.id_titik` joined to Open-Meteo result key via `ch_kec.kolomId` (`js/config.js:182`) |
| Water-level station → TMA value | `pda.id_pos` joined to CSV `id_pos` (`js/config.js:198`) |
| Discharge station → discharge value | `titik_debit.id_titik` joined to GloFAS result key (`js/config.js:190`) |
| River segment → DAS label | Textual `sungai.DAS` / `label_sungai.nama` / `situ.das_name`; no foreign key |
| River segment → administrative area | Precomputed comma-separated `kecamatan_ruas` / `wilayah_ruas`; no join at runtime |
| Remote boundary → filtering | `potongKab` uses `KONFIG.peta.saringKe = 'batas_bodebek'` (`js/config.js:27`, `js/app.js:321-335`) |

### 4.3 Browser storage

| Key | Storage | Contents | Lifetime |
|---|---|---|---|
| `webgis-sesi` | `localStorage` or `sessionStorage` | `{ user, nama, peran, exp }` | 8 hours (`SESI_JAM`) |
| `webgis-dasar` | `localStorage` | Selected basemap id | Until cleared |
| `webgis-api-<hash>` | `localStorage` | `{ url, t, data }` API response cache | 30 minutes for weather/discharge; 30 days for service layers |

No user-generated content is persisted beyond these keys and downloaded files.

### 4.4 External data sources and endpoints

| Purpose | Endpoint / pattern | Where configured |
|---|---|---|
| Weather and 24-hour rain | `https://api.open-meteo.com/v1/forecast` with `hourly=precipitation`, `past_days=14`, `forecast_days=4` | `js/config.js:41`, `js/app.js:217-246` |
| River discharge | `https://flood-api.open-meteo.com/v1/flood` with `daily=river_discharge`, `past_days=92`, forecast days | `js/config.js:42`, `js/app.js:248-266` |
| Rain raster grid | Same forecast API, `daily=precipitation_sum`, `past_days=7`, `forecast_days=8`, 10×7 grid | `js/config.js:44`, `js/app.js:904-927` |
| Bodebek kabupaten/kota | `https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/Administrasi_AR_KabKota_50K/MapServer/0` | `js/config.js:279-287` |
| Bodebek kecamatan | `https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/BATAS_KECAMATAN_AR/MapServer/0` | `js/config.js:315-323` |
| Dinas SDA Jabar rain/water posts | `https://arcgis.jabarprov.go.id/arcgis/rest/services/perangkat_daerah/DSDA/MapServer/{4,8,6}` and `{9,13,11}` | `js/config.js:134-157` |
| Wilayah Sungai | `https://sigi.pu.go.id/serverpu/rest/services/Hosted/ws3/FeatureServer/0` | `js/config.js:356-360` |
| DAS (primary) | `https://satupeta.jabarprov.go.id/arcgis/rest/services/tematik/Sebaran_Bangunan_di_Atas_Sungai/MapServer/1` | `js/config.js:373-375` |
| DAS (fallback) | `https://gis.bnpb.go.id/server/rest/services/inarisk/Klasifikasi_DAS_KLHK/MapServer/0` | `js/config.js:376-380` |
| Irrigation areas (tiles) | `https://sigi.pu.go.id/serverpu/rest/services/Hosted/Daerah_Irigasi_Indonesia/MapServer/tile/{z}/{y}/{x}` | `js/config.js:413-415` |
| Irrigation canals (OSM) | Overpass: `overpass-api.de`, `overpass.kumi.systems`, `maps.mail.ru` | `js/config.js:424-430` |
| Satellite rain | `https://maps.disasters.nasa.gov/ags03/rest/services/GPM_NRT/GPM_NRT_1day/ImageServer` | `js/config.js:217-222` |
| Basemaps | Esri ArcGIS tiles and OpenStreetMap tiles | `js/config.js:50-59` |
| PDF libraries | `html2canvas` and `jsPDF` from cdnjs | `js/unduh-peta.js:13-14` |

ArcGIS requests use a `/query` call with `where`, `geometry` envelope, `geometryType=esriGeometryEnvelope`, `inSR=4326`, `spatialRel=esriSpatialRelIntersects`, `outFields`, `returnGeometry=true`, `outSR=4326`, `geometryPrecision=5`, optional `maxAllowableOffset`, and `f=geojson` or `f=json` (`js/app.js:345-351`).

---

## 5. Feature catalog and status

| ID | Feature | Status | Verification |
|---|---|---|---|
| F1 | Application shell, map canvas, initial view | Implemented | Code-verified |
| F2 | Layer catalog, toggles, basemaps, map tools | Implemented | Code-verified |
| F3 | Static vector layers and map labels | Implemented | Code-verified; some DAS values are null in data |
| F4 | Remote boundary and service layers | Unverified | Code-verified; live services not exercised |
| F5 | Rainfall 24 hours per kecamatan | Implemented | Code-verified |
| F6 | River discharge (GloFAS) | Implemented | Code-verified |
| F7 | Water level (TMA) for Ciliwung stations | Partially implemented | Code-verified; data file ships empty and is manual |
| F8 | Rainfall rasters and satellite overlay | Implemented | Code-verified; NASA overlay runtime unverified |
| F9 | Location search | Implemented | Code-verified |
| F10 | Attribute table and CSV export | Implemented | Code-verified |
| F11 | Summary dashboard and data tabs | Implemented | Code-verified |
| F12 | Legend, info dialog, source dialog | Implemented | Code-verified |
| F13 | GeoJSON download for service layers | Implemented | Code-verified |
| F14 | PDF map export | Implemented | Code-verified; runtime/CORS unverified |
| F15 | Login, session, and logout | Partially implemented | Code-verified; presentation-only, not enforced |
| F16 | Local GeoJSON overrides | Implemented | Code-verified |
| F17 | API caching and stale-data fallback | Implemented | Code-verified |
| F18 | Sticky subdistrict highlight | Implemented | Code-verified |

Status definitions used here:

- **Implemented** — the code path exists and the behavior is determinable from source.
- **Partially implemented** — the code path exists but a key part is manual, empty by default, or not enforced.
- **Unverified** — implementation exists, but correct behavior depends on external services or runtime conditions that were not exercised during this review.

---

## 6. Feature specifications

### F1. Application shell, map canvas, and initial view

**Status:** Implemented — code-verified.

**Files:** `index.html:74-194`, `js/app.js:473-549`, `js/app.js:1741-1762`, `css/style.css`.

**What users can do**

- Open the page and see a header with product title, nav links, and Login/Logout.
- See a two-column GIS layout: layer panel on the left, map on the right.
- See the initial map view fitted to the Bodebek extent when `KONFIG.peta.tampilanAwal` is set.
- Use the reset button to close popups and return to the initial view.
- See cursor coordinates, scale bar, zoom controls, and attribution.

**Business rules**

- Initial view uses `KONFIG.peta.tampilanAwal` (`[[-6.80, 106.40], [-6.15, 107.25]]`) via `keAwal()` (`app.js:527-532`). If removed, it falls back to `pusat`/`zoom` (`[-6.40, 106.86]`, zoom 10).
- Minimum zoom is 8; maximum zoom is 18 (`config.js:23-25`).
- Default basemap is `polos` (`config.js:49`).
- The map is created with custom panes for raster, mask, scanned map, boundaries, polygons, river halo, and rivers (`app.js:487-493`).

**Error and empty states**

- If `window.DATA_ASLI` is missing, a persistent error banner says `File data/vektor.js tidak terbaca` and instructs the user to check the `data/` folder (`app.js:1750`).
- If `data/tma.js` or `data/data-sendiri.js` failed to parse, only a console warning is emitted (`app.js:1751`).

**Acceptance criteria**

- **AC-F1-1:** On load with `tampilanAwal` present, the map viewport contains the Bodebek bounding box.
- **AC-F1-2:** Clicking “Reset tampilan” closes any open popup and restores the initial view.
- **AC-F1-3:** With `data/vektor.js` absent or unreadable, the map status banner displays the missing-data message and remains visible until dismissed.
- **AC-F1-4:** The map exposes zoom controls, a scale bar, and Leaflet attribution.
- **AC-F1-5:** Cursor movement updates the coordinate readout with five decimal places for latitude and longitude.

---

### F2. Layer catalog, toggles, basemaps, and map tools

**Status:** Implemented — code-verified.

**Files:** `js/config.js:97-441`, `js/app.js:1085-1106`, `js/app.js:1213-1303`, `js/app.js:501-542`.

**What users can do**

- Browse layers grouped under “Hidrologi” and “Peta Dasar”, with sub-headings for static stations, semi-dynamic data, and dynamic raster data.
- Toggle a layer on or off with a switch.
- Open a layer’s info dialog via the ⓘ button.
- For raster layers, open a settings panel to change the date and opacity.
- Switch among six basemaps: Polos, Topografi, Jalan, Abu-abu, Satelit, OSM.
- Use map tools: return home, fullscreen, show/hide panel.
- Keep the selected basemap after reload.

**Business rules**

- The panel is generated entirely from `KONFIG.grup`; there is no hard-coded per-layer UI.
- A layer loads once and is memoized (`siapkan`, `app.js:1057-1083`).
- Toggling off removes the Leaflet layer; toggling on reuses the loaded layer.
- A layer with `belumAda: true` is disabled and shows “Belum ada data asli”; no such layer is present in the current config.
- Basemap choice is stored in `localStorage` as `webgis-dasar` (`app.js:1297`).
- A raster settings panel opens automatically the first time a non-image raster layer is enabled (`app.js:1099`).
- Opacity range is 10–100% in 5% steps; default is the layer’s `opasitas` or 70% (`app.js:1136-1147`).

**Error and empty states**

- A failed load marks the layer `Gagal: <message>`, adds it to the map status banner, and resets the toggle to off (`app.js:1075-1079`, `app.js:1100-1104`).
- The status banner lists all failed layers and can be dismissed (`app.js:558-562`).
- Tile failures for tile layers are counted; six errors trigger a failure status (`app.js:1043-1048`).

**Acceptance criteria**

- **AC-F2-1:** The panel lists every layer defined in `KONFIG.grup`, grouped and ordered as configured.
- **AC-F2-2:** Enabling a layer adds it to the map; disabling it removes it, and re-enabling does not refetch already loaded data.
- **AC-F2-3:** Selecting a basemap removes the previous basemap and persists the selection; reloading restores it.
- **AC-F2-4:** A layer that fails to load shows `Gagal: ...` in the panel, appears in the map status banner, and leaves its switch off.
- **AC-F2-5:** Changing a raster’s opacity updates the overlay immediately and displays the percentage.
- **AC-F2-6:** The fullscreen and panel controls change the map layout without reloading the page.

---

### F3. Static vector layers and map labels

**Status:** Implemented — code-verified.

**Files:** `js/config.js:231-411`, `js/app.js:803-863`, `data/vektor.js`.

**What users can do**

- View rivers styled by Strahler order with a white halo and zoom-dependent thickness.
- See DAS labels written along river systems; labels are DAS names, not individual river names.
- View the local Kabupaten Bogor boundary and 40 local kecamatan polygons.
- View 136 situ points with popups.
- View two Ciliwung water-level stations and six discharge stations as static point layers.
- Click features to open popups with configured attributes.

**Business rules**

- River width/color depends on `ORD_STRA`: order ≥5 thickest/darkest, order 4, order 3, orders 1–2 thinner/lighter (`config.js:237-242`).
- River lines use a halo pane below the line pane (`app.js:844-855`).
- River line thickness scales with zoom (`faktorZoom`, `app.js:602-608`).
- `label_sungai` is label-only (`labelSaja: true`), not interactive, and rotates by the `sudut` property.
- Kecamatan labels appear only at zoom ≥ `KONFIG.peta.zoomLabel` (11) (`app.js:547-549`).
- Boundaries marked `latar: true` remain clickable but do not thicken or show tooltips on hover.
- Popup columns are limited by `kolomPopup` when configured; otherwise all properties are shown.
- Feature titles use `judulFitur` or `kolomNama`.

**Error and empty states**

- Invalid coordinates trigger an EPSG:4326 error with a QGIS re-export instruction (`app.js:85-94`).
- A missing `data` key throws `data "<key>" tidak ada di data/vektor.js`.
- A non-FeatureCollection payload throws `<name> bukan FeatureCollection GeoJSON`.

**Acceptance criteria**

- **AC-F3-1:** The river layer displays 541 segments; thickness and color vary by `ORD_STRA`.
- **AC-F3-2:** DAS labels are visible at the configured river systems and do not intercept pointer events.
- **AC-F3-3:** Kecamatan labels are hidden below zoom 11 and visible at zoom 11 or higher.
- **AC-F3-4:** Clicking a situ point opens a popup containing its name and configured attributes.
- **AC-F3-5:** A feature with coordinates outside longitude ±180 or latitude ±90 produces a visible error instead of rendering.

---

### F4. Remote boundary and service layers

**Status:** Unverified — code implemented; live services were not exercised.

**Files:** `js/config.js:133-158`, `js/config.js:263-437`, `js/app.js:337-421`, `js/app.js:398-420`.

**What users can do**

- Load Bodebek kabupaten/kota and kecamatan boundaries from BIG.
- Load Dinas SDA Jabar rain and water-level posts.
- Load Wilayah Sungai, DAS, irrigation areas, and OSM irrigation canals.
- Use a layer’s ⓘ dialog to see the active service URL and download its features as GeoJSON.
- Fall back to local boundary files when BIG is unreachable.

**Business rules**

- BIG kabupaten/kota query is restricted to `WADMKK IN ('Bogor','Kota Bogor','Kota Depok','Kota Bekasi','Bekasi') AND WADMPR = 'Jawa Barat'` (`config.js:284`).
- BIG kecamatan query uses the same five kabupaten/kota filter (`config.js:320`).
- BIG geometries are simplified by ±11 m for kabupaten/kota and ±22 m for kecamatan (`config.js:285`, `config.js:321`).
- Layers with `potongKab: true` keep only features that touch `batas_bodebek`; the filter is an approximate point-in-polygon test using sampled vertices (`app.js:321-335`).
- DAS tries Satu Peta Jabar first, then InaRISK BNPB (`config.js:372-381`).
- BIG boundaries fall back to local `batas_kab` / `kecamatan` data if all remote attempts fail (`config.js:288-289`, `config.js:324`).
- Service responses are cached for 30 days by default (`simpanHari ?? 30`).
- Overpass queries request `waterway=canal` plus named `waterway=ditch`, and try three servers sequentially (`config.js:427-429`, `app.js:358-367`).
- ArcGIS error JSON is detected even when HTTP status is 200 (`app.js:168-173`).

**Error and empty states**

- If every service and fallback fails, the layer shows a failure status and the error appears in the map banner.
- If a service returns no features inside the area, the error is `layanan tidak mengembalikan fitur di wilayah ini`.
- Overpass timeouts are reported as server-busy or unreachable messages.
- The info dialog reports which fallback source was used.

**Acceptance criteria**

- **AC-F4-1:** Enabling “Batas Kabupaten/Kota Bodebek (BIG)” displays five features whose `WADMKK` values match the configured list.
- **AC-F4-2:** Enabling “Batas & Nama Kecamatan Bodebek (BIG)” displays kecamatan features and labels them at zoom ≥ 11.
- **AC-F4-3:** When the BIG service is unreachable and no browser cache exists, the kabupaten/kota layer renders the local Kabupaten Bogor boundary as a fallback.
- **AC-F4-4:** A `potongKab` layer contains only features that intersect the Bodebek boundary layer.
- **AC-F4-5:** The info dialog for a loaded service layer shows its source URL and a “Unduh GeoJSON” button.
- **AC-F4-6:** An ArcGIS response containing `error.code` is treated as a failure, not as valid map data.

---

### F5. Rainfall 24 hours per kecamatan

**Status:** Implemented — code-verified.

**Files:** `js/config.js:180-186`, `js/app.js:217-246`, `js/app.js:865-897`, `js/app.js:1599-1615`, `data/vektor.js:605-646`.

**What users can do**

- Enable “Curah hujan 24 jam per kecamatan” to see 40 station markers with colored value pills.
- Click a marker to see the latest 24-hour rainfall, trend text, tomorrow/day-after forecast, and a 14-day bar chart.
- Open the “Curah hujan” tab to see ranked cards, initially the 12 wettest kecamatan, with a button to show all.
- See the highest rainfall and the count of kecamatan with heavy rain in the summary section.

**Business rules**

- One station per local kecamatan (40 points).
- Values come from Open-Meteo hourly precipitation for each station, using a single batched request.
- “24 hours” means the sum of hourly values with timestamp ≤ current WIB hour and > current time minus 24 hours (`app.js:222-238`).
- Daily totals are computed from hour-ending values; the first partial day is skipped (`app.js:229-238`).
- Forecast includes only days after today, limited to two days (`app.js:241-242`).
- Classification thresholds (`config.js:64-71`): 0–0.5 tidak hujan; 0.5–20 ringan; 20–50 sedang; 50–100 lebat; 100–150 sangat lebat; ≥150 ekstrem.
- The summary “Kecamatan hujan lebat (24 jam)” counts status index ≥ 3, i.e. lebat and above (`app.js:1688`).
- Cards are sorted by descending 24-hour rainfall.
- Values are explicitly described as model estimates, not gauge measurements.

**Error and empty states**

- If the API fails and no cache exists, the data status line shows a “Coba lagi” button and no values are shown.
- If a stale cache exists, the old values are used and the UI labels them as a saved copy with the error reason (`app.js:179-186`, `app.js:1712-1716`).
- A station without a usable value shows `—` in its marker and “Data untuk titik ini tidak tersedia dari sumbernya” in the popup.
- The rain tab remains a loading message until the layer resolves.

**Acceptance criteria**

- **AC-F5-1:** With a successful API response, the layer renders 40 markers, each associated with a kecamatan.
- **AC-F5-2:** Each marker’s value equals the sum of hourly precipitation in the trailing 24-hour WIB window, rounded to one decimal.
- **AC-F5-3:** The popup shows tomorrow and day-after forecasts when available and a 14-day bar chart.
- **AC-F5-4:** The rain tab initially shows at most 12 cards and a button to show all stations when more exist.
- **AC-F5-5:** With no network and no cache, the data status line offers a retry action and no fabricated values appear.
- **AC-F5-6:** With a stale cache and a failed refresh, values remain visible and are marked as a saved copy.

---

### F6. River discharge (GloFAS)

**Status:** Implemented — code-verified.

**Files:** `js/config.js:187-194`, `js/app.js:248-266`, `js/app.js:1617-1631`, `data/vektor.js:648-655`.

**What users can do**

- Enable “Debit sungai utama (GloFAS)” to see six discharge points.
- Click a point to see today’s simulated discharge, the 92-day mean, the ratio to the mean, and a 30-day history plus 14-day forecast chart.
- Open the “Debit sungai” tab to see ranked cards.
- See the count of main rivers above their 92-day average in the summary.

**Business rules**

- Six station points are defined locally, representing the most downstream reach of six main rivers with upstream area >150 km².
- Data is daily GloFAS simulation via Open-Meteo Flood API.
- The reference mean is the average of the previous 92 days, excluding today (`app.js:260-263`).
- Classification by ratio (`config.js:89-94`): <1 below average; 1–2 above average; 2–4 high; ≥4 very high.
- The 92-day comparison is a relative indicator, not an official alert status.
- Forecast values are drawn as a dashed line.

**Error and empty states**

- A station with no value shows `—` and no status badge.
- API failure follows the same cache/retry behavior as F5.
- The info dialog explains the 5 km GloFAS grid limitation.

**Acceptance criteria**

- **AC-F6-1:** The layer renders six discharge points.
- **AC-F6-2:** For each point, the displayed ratio equals today’s discharge divided by the mean of the prior 92 days.
- **AC-F6-3:** The chart shows 30 days of history and up to 14 days of forecast, with forecast drawn dashed.
- **AC-F6-4:** A point with no data displays `—` and does not show a false class badge.
- **AC-F6-5:** The summary card reports the number of rivers above their 92-day average out of six.

---

### F7. Water level (TMA) for Ciliwung stations

**Status:** Partially implemented — code-verified; the data file ships with all readings commented out and updates are manual.

**Files:** `js/config.js:195-203`, `js/app.js:207-215`, `js/app.js:107-128`, `js/app.js:1633-1667`, `data/tma.js:21-26`, `data/vektor.js:600-603`.

**What users can do**

- Enable “Tinggi muka air (TMA) Ciliwung” to see the two Ciliwung stations with values and alert colors when data exists.
- Click a station to see the latest value, trend, 48-hour line chart, and Siaga 3/2/1 threshold lines.
- Open the “Tinggi muka air” tab to see station cards and threshold bars.
- Read a warning explaining how to fill `data/tma.js` when no data exists.

**Business rules**

- Stations: `PDA-KTL` (Bendung Katulampa) and `PDA-DPK` (Pos Pantau Depok / Jembatan Panus).
- CSV columns are `id_pos,waktu,nilai`; separators may be comma, semicolon, or tab; lines beginning with `#` are ignored (`app.js:107-128`).
- Time accepts `YYYY-MM-DD HH:MM`, `YYYY-MM-DDTHH:MM`, or `DD/MM/YYYY HH:MM`, interpreted as WIB.
- Values are in centimetres.
- The latest reading per station is used.
- Thresholds (`data/vektor.js:601-602`):
  - Katulampa: Siaga 3 at 80 cm, Siaga 2 at 150 cm, Siaga 1 at 200 cm.
  - Depok: Siaga 3 at 200 cm, Siaga 2 at 270 cm, Siaga 1 at 350 cm.
- Status is determined by the highest threshold reached (`app.js:624-631`).
- A 48-hour chart is shown, with threshold reference lines.
- Data is not fetched from an official telemetry API; the README and info dialog direct the maintainer to Posko Banjir DSDA DKI.

**Error and empty states**

- With no readings, the tab shows a prominent “Belum ada data TMA” warning and station threshold cards, but no value cards.
- A CSV missing required columns throws `CSV harus punya kolom id_pos, waktu, nilai`.
- Rows with unparseable time or non-numeric values are skipped.
- Unknown `id_pos` values are ignored because they do not match a station.
- If `data/tma.js` is missing or malformed, only a console warning appears at startup.

**Acceptance criteria**

- **AC-F7-1:** With `data/tma.js` containing valid rows for both stations, each station displays its latest value and status color.
- **AC-F7-2:** A Katulampa value of 150 cm is classified as Siaga 2; 200 cm is classified as Siaga 1.
- **AC-F7-3:** A Depok value of 200 cm is classified as Siaga 3.
- **AC-F7-4:** With the shipped empty file, the TMA tab displays the “Belum ada data TMA” warning and no fabricated readings.
- **AC-F7-5:** Comments, blank lines, and all three separator styles are accepted without error.
- **AC-F7-6:** A malformed CSV header produces a visible error instead of a partial table.

---

### F8. Rainfall rasters and satellite overlay

**Status:** Implemented — code-verified; the NASA satellite overlay is runtime-unverified.

**Files:** `js/config.js:204-223`, `js/app.js:900-1036`, `js/app.js:986-1006`.

**What users can do**

- Enable “Curah hujan 7 hari terakhir” to see a daily rainfall raster clipped to the local Kabupaten Bogor boundary.
- Enable “Prediksi curah hujan 7 hari” to see forecast rasters starting today.
- Change the date with the previous/next buttons or dropdown.
- Adjust opacity.
- Enable the NASA GPM IMERG one-day satellite rainfall overlay.

**Business rules**

- The raster grid is 10×7 = 70 points from 106.35°E to 107.25°E and −6.85°S to −6.25°S at 0.1° spacing (`config.js:44`).
- Open-Meteo daily precipitation is fetched for all grid points in one request.
- Values are interpolated bilinearly, colored by `K.kategori.hujanRaster`, and clipped to the **local Kabupaten Bogor boundary** (`KONFIG.peta.paskanKe = 'batas_kab'`) (`app.js:920-923`, `app.js:974-982`).
- Past rasters include days before today; forecast rasters include today and later days.
- Default opacity is 75% for Open-Meteo rasters and 70% for the NASA overlay.
- The NASA layer is a single-date ImageServer export for the configured Bodebek bounding box.
- Broken local images are removed from the map rather than showing a broken-image icon.

**Error and empty states**

- If the API returns a grid with the wrong number of points or no daily data, the layer fails with an error.
- If generated dates do not include today, the layer fails with `tanggal dari API tidak cocok dengan tanggal hari ini`.
- A NASA/ImageServer failure shows `layanan sumber tidak menjawab`.
- A local image failure shows `gambar tidak ditemukan (...)` and removes the overlay.

**Acceptance criteria**

- **AC-F8-1:** The past-rain layer offers seven prior days, and the forecast layer offers today plus up to seven future days.
- **AC-F8-2:** The date dropdown and previous/next buttons stay within the available date range; previous is disabled at the first date and next at the last.
- **AC-F8-3:** Changing the date updates the raster image without reloading the page.
- **AC-F8-4:** The raster is clipped to the Kabupaten Bogor boundary, not to the full rectangular grid.
- **AC-F8-5:** Opacity changes from 10% to 100% are reflected immediately.
- **AC-F8-6:** If the NASA service is unavailable, the layer reports a service error and does not leave a broken image on the map.

---

### F9. Location search

**Status:** Implemented — code-verified.

**Files:** `index.html:81-91`, `js/app.js:1445-1482`.

**What users can do**

- Type a place name into “Cari lokasi”.
- See up to eight matching features with their layer names.
- Press Enter to select the first result, or click a result to zoom to it and open its popup.
- Have the target layer enabled automatically if it was off.

**Business rules**

- Searchable layers are those with data and type `titik`, `garis`, or `poligon`, and a `kolomNama` (`app.js:1446`).
- Local layers are always searched; service layers are searched only if already loaded (`!o.def.layanan || o.fitur`).
- Matching is case-insensitive substring matching on the configured name column.
- Results are capped at eight.
- Selecting a result zooms to point at zoom ≥13, or fits polygon/line bounds with max zoom 15, then opens the popup.
- An empty query clears results.

**Error and empty states**

- No match shows “Lokasi tidak ditemukan.”
- A layer that fails to load is silently skipped during search.
- If the query changes while loading, stale results are discarded (`app.js:1454`).

**Acceptance criteria**

- **AC-F9-1:** Searching a known kecamatan name returns that kecamatan and selecting it zooms to it.
- **AC-F9-2:** Search is case-insensitive and matches partial names.
- **AC-F9-3:** At most eight results are displayed.
- **AC-F9-4:** Pressing Enter selects the first result when one exists.
- **AC-F9-5:** Selecting a result enables its layer if it was off and opens its popup.
- **AC-F9-6:** A query with no matches displays the no-result message.

---

### F10. Attribute table and CSV export

**Status:** Implemented — code-verified.

**Files:** `index.html:178-189`, `js/app.js:1484-1586`.

**What users can do**

- Choose a layer from the table selector.
- View all features of that layer in a table.
- Filter rows with a text search.
- Sort by clicking a column header; click again to reverse.
- See “x dari y baris”.
- Click a row to zoom to the feature and open its popup.
- Download the current filtered/sorted rows as CSV.

**Business rules**

- Table-capable layers are vector layers and measurement layers (`app.js:1486`).
- Default table layer is `situ` (`config.js:33`); if unavailable, the first table-capable layer is used.
- Column set is the union of all feature property keys, in first-seen order.
- Measurement tables use dedicated columns: station id, name, time/date, value, status; rain adds 7-day accumulation and two forecast columns; discharge adds 92-day mean and ratio.
- Numeric columns sort numerically; other columns use `localeCompare` with `id` locale and numeric option.
- CSV includes a UTF-8 BOM, quotes fields containing comma, quote, semicolon, or newline, and doubles embedded quotes.
- CSV filename is `<layer id>.csv`.
- Row click uses the same focus behavior as search.

**Error and empty states**

- While loading, the table shows “Memuat…”.
- A load failure shows `Gagal memuat: <message>` and clears the row count.
- A filter with no matches shows “Tidak ada baris yang cocok.”
- An empty layer shows a table with headers and no rows.

**Acceptance criteria**

- **AC-F10-1:** The default table on first load is the situ layer.
- **AC-F10-2:** The table displays one row per feature and the configured alias labels where available.
- **AC-F10-3:** Clicking a column header sorts ascending; clicking again sorts descending.
- **AC-F10-4:** The row count updates to reflect the active filter.
- **AC-F10-5:** CSV export contains exactly the currently filtered and sorted rows and opens correctly in a spreadsheet application.
- **AC-F10-6:** Clicking a row zooms to the feature and opens its popup.
- **AC-F10-7:** A layer load failure is shown inside the table area and does not leave stale rows.

---

### F11. Summary dashboard and data tabs

**Status:** Implemented — code-verified.

**Files:** `index.html:124-193`, `js/app.js:1588-1732`.

**What users can do**

- See four hero statistics: monitored rain kecamatan, monitored discharge rivers, kecamatan with heavy rain in 24 hours, and river network length.
- See statistic cards for highest rainfall, rivers above average, river length, and kecamatan count/area.
- Switch between tabs: Tabel atribut, Curah hujan, Debit sungai, Tinggi muka air.
- See rain, discharge, and TMA cards with charts and “Lihat di peta” buttons.

**Business rules**

- Measurement layers are preloaded even when their map layer is off, so summary numbers and tabs populate (`app.js:1756-1757`).
- `hero-pch` counts rain stations with a current value.
- `hero-pda` counts discharge stations with a current value.
- `hero-siaga` counts rain stations classified lebat or above.
- `hero-km` uses the first line layer with a computed length.
- Rain tab is sorted by descending 24-hour rainfall.
- Discharge tab is sorted by class severity and then ratio.
- TMA tab is sorted by class severity and then value.
- “Lihat di peta” enables the layer if needed and focuses the feature.

**Error and empty states**

- Missing measurement data leaves the relevant hero number as `–`.
- The TMA tab shows its dedicated empty warning when no readings exist.
- A failed measurement load does not crash the other tabs; it is caught during preload.

**Acceptance criteria**

- **AC-F11-1:** On a successful load, the rain hero count equals the number of rain stations with a current value.
- **AC-F11-2:** The heavy-rain hero count includes only stations at “Lebat” or above.
- **AC-F11-3:** The river-length hero is the rounded total length of the loaded river layer in kilometres.
- **AC-F11-4:** The rain tab lists stations in descending 24-hour rainfall order.
- **AC-F11-5:** Clicking “Lihat di peta” on a card focuses the corresponding feature and opens its popup.
- **AC-F11-6:** The summary and tabs populate even when the corresponding map layer was never enabled.

---

### F12. Legend, info dialog, and source dialog

**Status:** Implemented — code-verified.

**Files:** `index.html:115-118`, `index.html:202-226`, `js/app.js:1305-1427`, `js/tampilan.js:52-61`.

**What users can do**

- Open a floating legend showing only currently active layers.
- Open a layer’s ⓘ dialog to read its description, group, data type, source, count, unit, available dates, service URL, legend, and attribute columns.
- Open the footer “Sumber data” dialog listing all data sources and attributions.
- Close dialogs by clicking the close button or the backdrop.

**Business rules**

- Legend only includes layers that are both enabled and loaded (`o.nyala && o.lf`).
- Measurement, raster, and tile layers get a detailed legend; other vector layers get a simpler legend.
- Raster legend includes the active date label.
- The info dialog reports whether data came from local overrides, `data/vektor.js`, or a remote service.
- For loaded service layers, the info dialog offers GeoJSON download.
- The source dialog text is static HTML in `index.html`.

**Error and empty states**

- With no active layers, the legend says “Belum ada layer yang menyala.”
- If a layer is still loading, the info dialog shows “Memuat…” for attribute columns and refreshes when loading completes.
- A failed layer may show its error status but still display configuration information.

**Acceptance criteria**

- **AC-F12-1:** The legend lists only enabled, loaded layers.
- **AC-F12-2:** Disabling the last active layer restores the “Belum ada layer yang menyala” message.
- **AC-F12-3:** The info dialog shows the correct source category for local, override, and remote data.
- **AC-F12-4:** The source dialog opens from the footer and closes via its close control.
- **AC-F12-5:** The info dialog refreshes its attribute list after a layer finishes loading.

---

### F13. GeoJSON download for service layers

**Status:** Implemented — code-verified.

**Files:** `js/app.js:1388-1390`, `js/app.js:1414-1427`.

**What users can do**

- Open the ⓘ dialog for a loaded remote service layer.
- Click “Unduh GeoJSON (N fitur)”.
- Receive a file named `<layer id>.geojson` containing the currently loaded features.

**Business rules**

- The download button appears only when the layer has a `layanan` definition, loaded GeoJSON, and is not using a local override.
- The exported object is the in-memory GeoJSON after filtering, attribute transformation, and fallback processing.
- The download uses a temporary Blob URL and revokes it after one second.

**Error and empty states**

- No button is shown for local-only layers or layers without loaded features.
- A failed layer cannot offer the download because it has no `o.gj`.

**Acceptance criteria**

- **AC-F13-1:** A loaded BIG boundary layer shows the GeoJSON download button with the correct feature count.
- **AC-F13-2:** The downloaded file is valid GeoJSON and contains the same number of features reported in the button.
- **AC-F13-3:** A local `data/vektor.js` layer does not show the download button.
- **AC-F13-4:** A layer loaded from `data/data-sendiri.js` does not show the download button.

---

### F14. PDF map export

**Status:** Implemented — code-verified; runtime behavior with cross-origin tiles is unverified.

**Files:** `js/unduh-peta.js:5-173`, `index.html:229`.

**What users can do**

- Click the PDF control in the map’s top-right corner.
- Wait while the app loads `html2canvas` and `jsPDF`, captures the current map view, and creates an A4 PDF.
- Receive a PDF named `peta-hidrologi-bogor-YYYY-MM-DD.pdf`.

**Business rules**

- The PDF title is “Peta Hidrologi Kabupaten Bogor”.
- The PDF includes the print date/time, current map center, zoom, and source line.
- The captured area is the current map container, not the whole page.
- Top map controls are excluded from the capture; scale and attribution remain.
- Orientation is landscape when the capture is wider than tall, otherwise portrait.
- The button is disabled while processing.

**Error and empty states**

- If the CDN libraries fail to load or capture fails, an alert says the PDF could not be created and advises checking the internet connection.
- The button returns to its normal state after success or failure.

**Acceptance criteria**

- **AC-F14-1:** Clicking the PDF control produces a downloadable PDF with a title, date, map image, center, and zoom.
- **AC-F14-2:** The PDF filename follows `peta-hidrologi-bogor-YYYY-MM-DD.pdf`.
- **AC-F14-3:** The PDF orientation matches the captured map aspect ratio.
- **AC-F14-4:** While generating, the control cannot be triggered again.
- **AC-F14-5:** A failed capture shows an alert and does not leave the control stuck in a busy state.

---

### F15. Login, session, and logout

**Status:** Partially implemented — code-verified; presentation-only and not enforced by default.

**Files:** `js/login.js:18-251`, `css/login.css`, `index.html:31`.

**What users can do**

- Click “Login” in the header to open a login card.
- Show/hide the password.
- Choose “Tetap masuk di perangkat ini”.
- Submit credentials and receive an error message for invalid credentials.
- Log out via “Keluar (name)”, which clears the session and reloads the page.
- If `WAJIB_LOGIN` is true, the page is locked until login.

**Business rules**

- Default `WAJIB_LOGIN` is `false`; the site is open and the login card can be dismissed.
- Passwords are never stored in plaintext; the app stores a SHA-256 hash of `GARAM + password` (`GARAM = 'webgis-bogor:'`) (`js/login.js:22`, `js/login.js:61-67`).
- The default account is `admin` with the password documented in the source comments; this is a demo credential.
- Sessions last 8 hours (`SESI_JAM = 8`).
- “Remember me” stores the session in `localStorage`; otherwise it uses `sessionStorage`.
- Five consecutive failures lock submission for 30 seconds with a countdown (`js/login.js:155-170`).
- Credential comparison is constant-time for equal-length strings (`samaTeks`, `js/login.js:69-74`).
- Login success dispatches an `auth:masuk` event and removes the lock class.
- `window.AUTH.adalah(peran)` exists but no feature uses it.

**Error and empty states**

- Empty username or password shows “Isi nama pengguna dan kata sandi.”
- Invalid credentials show “Nama pengguna atau kata sandi salah. (n/5)”.
- Five failures show “Terlalu banyak percobaan. Coba lagi dalam N detik.”
- If `crypto.subtle` is unavailable (e.g., insecure context), login fails with a browser-support message.
- A stale or expired session is removed automatically (`js/login.js:40-47`).

**Acceptance criteria**

- **AC-F15-1:** With default configuration, the site is usable without logging in and the login card can be closed.
- **AC-F15-2:** Valid admin credentials create a session and replace the Login button with “Keluar (name)”.
- **AC-F15-3:** Invalid credentials show an attempt counter and do not create a session.
- **AC-F15-4:** The fifth consecutive failure disables submission for 30 seconds with a visible countdown.
- **AC-F15-5:** “Remember me” persists the session across browser restarts; without it, the session ends when the tab session ends.
- **AC-F15-6:** Logout clears the session and reloads the page to the anonymous state.
- **AC-F15-7:** No map, table, or export feature changes behavior based on the logged-in role.

---

### F16. Local GeoJSON overrides

**Status:** Implemented — code-verified.

**Files:** `data/data-sendiri.js:29-38`, `js/app.js:378-395`.

**What users can do**

- A maintainer can paste a GeoJSON FeatureCollection into `data/data-sendiri.js` under a matching layer key.
- The app uses that local data instead of the remote service or `data/vektor.js` for that layer.

**Business rules**

- Override keys are layer ids: `das`, `ws`, `situ`, `saluran`, `pch_dsda`, `pda_dsda`, `batas_bodebek`, `kecamatan_bodebek`.
- A truthy override wins over remote and local data.
- If the configured name column is missing or empty, the app copies a value from a property matching `nama`, `name`, `namobj`, `nm_*`, or `nama_*`.
- The override must be a FeatureCollection with a `features` array.
- Overridden layers are marked `dariSendiri` and do not offer the service GeoJSON download.

**Error and empty states**

- A non-FeatureCollection override throws `data/data-sendiri.js kunci "<id>" bukan FeatureCollection GeoJSON`.
- A `null` key is ignored and normal loading continues.

**Acceptance criteria**

- **AC-F16-1:** With a valid `situ` override, the situ layer displays the override features instead of `data/vektor.js` features.
- **AC-F16-2:** The info dialog identifies the source as “Data milikmu di data/data-sendiri.js”.
- **AC-F16-3:** A malformed override produces a visible layer error.
- **AC-F16-4:** A null override does not change normal layer loading.

---

### F17. API caching and stale-data fallback

**Status:** Implemented — code-verified.

**Files:** `js/app.js:130-198`, `js/app.js:337-421`.

**What users can do**

- Reopen the app and see recent weather/discharge data without waiting for the API.
- Keep seeing the last successful data when the network or service is temporarily unavailable.
- Force a refresh with “Ambil ulang sekarang”, which clears API cache entries and reloads the page.

**Business rules**

- Weather and discharge responses are cached for 30 minutes (`dataLangsung.simpanMenit = 30`).
- Service-layer responses are cached for 30 days (`simpanHari ?? 30`).
- In-flight requests are deduplicated by URL plus request body (`janjiApi`).
- Requests time out after 60 seconds by default; ArcGIS uses 70 seconds and Overpass 100 seconds.
- If a request fails and a cached copy exists, the cached copy is returned with `dariSimpanan: true` and the error message.
- If no cache exists, the error is surfaced to the user.
- “Ambil ulang sekarang” removes all `webgis-api-*` keys and reloads.

**Error and empty states**

- The data timestamp line shows when data was fetched and whether it is a saved copy.
- A failed first request shows “Data cuaca & debit belum bisa diambil: ... · Coba lagi”.
- A failed layer load is reported in the map banner.
- HTTP 429/502/503/504 are translated to a “server busy” message.
- A non-JSON response is translated to “server mengirim halaman galat, bukan data”.

**Acceptance criteria**

- **AC-F17-1:** A second request for the same URL within 30 minutes uses cached data and does not hit the network.
- **AC-F17-2:** A service-layer request within 30 days uses cached data.
- **AC-F17-3:** When a refresh fails but cache exists, the UI shows the cached values and marks them as a saved copy.
- **AC-F17-4:** When a refresh fails and no cache exists, the UI shows an error and a retry action.
- **AC-F17-5:** Clicking “Ambil ulang sekarang” clears API cache keys and reloads the page.

---

### F18. Sticky subdistrict highlight

**Status:** Implemented — code-verified.

**Files:** `js/kecamatan-lengket.js:4-122`, `index.html:230`.

**What users can do**

- Click a kecamatan polygon to apply a persistent blue highlight.
- Double-click the same polygon to release the highlight and restore its original style.
- Click another kecamatan to move the highlight.

**Business rules**

- Only polygons recognized as kecamatan are affected.
- Recognition checks property keys for `kec`/`kc`, property values against the 40 Kabupaten Bogor kecamatan names, or popup text containing “kecamatan”.
- While a polygon is “stuck”, style changes from other code are ignored via a patched `L.Path.prototype.setStyle`.
- Double-click stops map zoom propagation.
- The plugin logs a console message when a clicked polygon is not recognized as a kecamatan.

**Error and empty states**

- Non-kecamatan polygons are unaffected and log diagnostic information.
- If the original parent GeoJSON layer is unavailable, the plugin restores saved style options instead.

**Acceptance criteria**

- **AC-F18-1:** Clicking a recognized kecamatan polygon applies the blue selected style and keeps it after the pointer leaves.
- **AC-F18-2:** Double-clicking the selected polygon restores its original style.
- **AC-F18-3:** Clicking a second kecamatan moves the selection and restores the first.
- **AC-F18-4:** Clicking a river or situ feature does not trigger the sticky behavior.
- **AC-F18-5:** Double-clicking a selected kecamatan does not zoom the map.

---

## 7. Cross-cutting behavior

### 7.1 Error handling

| Situation | User-visible behavior | Source |
|---|---|---|
| Local vector data missing | Persistent red map banner with folder instructions | `app.js:1750` |
| Layer load failure | `Gagal: <message>` in panel, entry in map banner, toggle off | `app.js:1075-1079`, `app.js:1100-1104` |
| API failure with cache | Stale values shown, labeled “salinan tersimpan” with reason | `app.js:179-186` |
| API failure without cache | Error line with “Coba lagi” | `app.js:192-195` |
| ArcGIS error JSON | Treated as failure with service code/message | `app.js:168-173` |
| Invalid GeoJSON coordinates | Error instructing EPSG:4326 re-export | `app.js:85-94` |
| CSV header invalid | Error naming required columns | `app.js:115` |
| Raster date mismatch | Layer error | `app.js:1002` |
| Image overlay failure | Overlay removed and error shown | `app.js:1029-1032` |
| Tile layer failures | Six tile errors trigger failure status | `app.js:1046` |
| Login crypto unavailable | Login error message | `js/login.js:62-64` |

### 7.2 Empty states

| Situation | Behavior |
|---|---|
| No active layers | Legend: “Belum ada layer yang menyala.” |
| No TMA readings | TMA tab warning with instructions and threshold cards |
| No measurement value at a station | `—` marker/pill and explanatory popup |
| No search matches | “Lokasi tidak ditemukan.” |
| No table matches | “Tidak ada baris yang cocok.” |
| Layer still loading | “Memuat…” in panel/table/info |
| Missing optional data files | Console warning only |

### 7.3 Validation rules

- GeoJSON must be a FeatureCollection with a `features` array.
- Coordinates must be in EPSG:4326 degrees.
- CSV must contain the configured id/time/value columns.
- Numeric CSV values must parse as finite numbers; invalid rows are skipped.
- ArcGIS responses must contain a `features` array.
- Open-Meteo grid response must contain the expected number of locations and a `daily` block.
- Login requires non-empty username and password.

### 7.4 Security and privacy

- No server-side secrets; all configuration and data are public to the browser.
- Login is not a security control. The README and source comments state this explicitly.
- The default demo account and password are published in the source comments.
- `crypto.subtle` requires a secure context (`https:` or `localhost`/`127.0.0.1`); opening via `file://` may break login hashing.
- No analytics, telemetry, cookies, or personal data collection were found.
- External requests expose the user’s IP address to the respective service providers.

### 7.5 Accessibility

- Dialogs use `role="dialog"`, `aria-modal`, `aria-labelledby`, and close labels.
- Form controls have labels, some visually hidden via `.sr`.
- Table headers use `aria-sort`; tabs use `role="tab"` and `aria-selected`.
- Map controls have `aria-label` and titles.
- `prefers-reduced-motion` disables transitions and smooth scrolling.
- Color is not the only indicator for most values, but some map classes rely heavily on color.

### 7.6 Performance characteristics

- The largest local asset is `data/vektor.js` at roughly 963 KB, loaded synchronously.
- Rain and discharge values are batched into a single request each, rather than one request per station.
- Service layers are cached for 30 days to reduce repeated downloads.
- Raster generation uses a 360-pixel-wide canvas and bilinear interpolation.
- No lazy loading, code splitting, or compression pipeline is present.

### 7.7 Browser and hosting assumptions

- Requires a modern browser with ES2017+ features, `fetch`, `AbortController`, `crypto.subtle`, `dialog`, and CSS custom properties.
- Works from a static file server or Live Server. Direct `file://` opening may break `fetch` for GeoJSON and login hashing.
- Internet access is required for basemaps, remote boundaries, weather, discharge, satellite imagery, and PDF libraries.
- The README recommends VS Code Live Server on port 5500.

---

## 8. Non-functional requirements (as-is)

| Area | Current behavior |
|---|---|
| Availability | Depends entirely on static hosting and third-party services; no SLA |
| Data freshness | Weather/discharge up to 30 minutes old; service layers up to 30 days old; TMA only as fresh as the last manual edit |
| Accuracy | Rainfall and discharge are explicitly model estimates; TMA coordinates for Katulampa are approximate (±500 m); scanned map overlay has documented positional error |
| Privacy | No personal data collection; session stores only user, display name, role, and expiry |
| Security | No real authentication or authorization; static files are public |
| Maintainability | Configuration-driven layers; no tests, linting, or build tooling |
| Portability | Static files can be hosted anywhere; external endpoints are hard-coded |
| Localization | Indonesian UI and data labels; no language switcher |

---

## 9. Assumptions

1. The application is intended to be run from a static web server or Live Server, not a Node/Python backend.
2. “Bodebek” is the intended geographic scope, even though some labels, the PDF title, and the README still say “Kabupaten Bogor”.
3. The committed `data/vektor.js`, `data/tma.js`, and `data/data-sendiri.js` are the authoritative local datasets.
4. The default admin account is a demo credential, not a production secret.
5. External services (BIG, Open-Meteo, PUPR SIGI, Dinas SDA Jabar, NASA, Overpass) are expected to be publicly reachable without API keys.
6. The application is read-only from the user’s perspective; only maintainers change data by editing files.
7. The scanned map `data/peta-situ-bodebek.png` is an accepted reference layer, not a survey-grade basemap.
8. Browser storage is acceptable for session and cache because there is no server-side state.

---

## 10. Open questions

1. **Scope naming:** Should all “Kabupaten Bogor” labels, the PDF title, and footer text be changed to “Bodebek”, or is the narrower name intentional?
2. **Authentication:** Is the login expected to become real and enforced, or should it remain a presentation-only demo?
3. **TMA source:** Will TMA remain a manual CSV, or is an official telemetry/API integration expected?
4. **Rain raster extent:** The raster is clipped to the local Kabupaten Bogor boundary while the map frames all Bodebek. Is that intentional, or should it be clipped to the five Bodebek kabupaten/kota?
5. **River naming:** HydroRIVERS has no river names, so labels show DAS names. Is a named-river dataset available to replace or supplement this?
6. **Data governance:** Who is responsible for updating `data/tma.js`, `data/vektor.js`, and `data/data-sendiri.js`, and how are updates reviewed?
7. **Hosting:** Where will the app be deployed, and does the host support HTTPS (required for `crypto.subtle` login hashing)?
8. **Testing:** Should a test harness and linting be introduced, or is manual browser verification the accepted process?
9. **Browser support:** Which browsers and devices are officially supported, particularly for PDF export and large GeoJSON files?
10. **Offline use:** Is offline or low-connectivity use required? The current app depends heavily on external services.

---

## 11. Known gaps and inconsistencies observed

These are observations, not change requests.

1. **No backend, database, or real auth.** The application is fully static; login is cosmetic and can be bypassed.
2. **TMA ships empty.** The feature is implemented but has no readings by default, so the TMA tab shows only a warning until a maintainer edits `data/tma.js`.
3. **Scope inconsistency.** The map and many labels target Bodebek, but the PDF title, footer, and parts of the README still say “Kabupaten Bogor”. The rain raster is clipped to the Kabupaten Bogor boundary only.
4. **No automated tests or CI.** Acceptance criteria in this PRD must currently be checked manually.
5. **No package manifest or build pipeline.** Dependencies are loaded from CDNs at runtime.
6. **Data completeness.** Some river segments have `DAS: null`; river names are not available, only DAS labels.
7. **External dependency risk.** BIG, PUPR SIGI, Dinas SDA Jabar, NASA, Overpass, Esri, and Open-Meteo can be slow or unavailable; behavior then depends on cache or fallback.
8. **PDF export risk.** Cross-origin map tiles may taint the canvas or fail to capture depending on browser and server CORS headers.
9. **Role model unused.** `petugas` is commented out, and no feature checks the `admin` role.
10. **Minor asset issues (resolved in final verification).** The default HTML no longer requests the absent `img/logo.png`; the official-logo snippet is commented out and documented as opt-in. `login.css` still names the Poppins font while the page loads IBM Plex Sans; the card otherwise inherits the theme through `tampilan.css`.
11. **No deep linking.** Layer, date, selected feature, and map position are not encoded in the URL.
12. **Stale-data visibility.** Cached values can be up to 30 days old for service layers; the UI notes the source and date but does not block use of stale data.

---

## 12. Appendix

### 12.1 Key file map

| File | Responsibility |
|---|---|
| `index.html` | Page structure, script order, static dialogs, SVG icon sprite |
| `js/config.js` | Product title, map settings, categories, layer registry, service definitions, catalog metadata, station defaults |
| `js/app.js` | Layer lifecycle, data loaders, map rendering, popups, charts, search, table, summary, exports, metadata/provenance/station profile |
| `js/katalog.js` | Catalog dialog, filtering, `catalog.json` download |
| `js/login.js` | Local account list, SHA-256 hashing, session storage, login UI, nav button |
| `js/tampilan.js` | Label collision avoidance, source dialog, mobile panel default |
| `js/unduh-peta.js` | PDF capture and download control |
| `js/kecamatan-lengket.js` | Sticky kecamatan polygon selection |
| `css/style.css` | Main layout, theme, responsive rules |
| `css/tampilan.css` | Map labels, measurement pills, panel details |
| `css/login.css` | Login overlay and lock-screen styles |
| `data/vektor.js` | Static GeoJSON: boundaries, rivers, stations, situ, DAS labels |
| `data/tma.js` | Manual TMA CSV string |
| `data/stasiun.js` | Known station identity profiles (code, type, basin, region codes) |
| `data/data-sendiri.js` | Optional local GeoJSON overrides |
| `data/peta-situ-bodebek.png` | Georeferenced scanned situ map overlay |
| `catalog.json` | Machine-readable dataset index generated from `KONFIG.katalog` |
| `scripts/buat-katalog.js` | Node script that regenerates `catalog.json` |
| `README.md` | User/maintainer guide and data source notes |

### 12.2 Data counts (verified from `data/vektor.js`)

| Layer | Count |
|---|---|
| `batas_kab` | 1 |
| `kecamatan` | 40 |
| `sungai` | 541 |
| `pda` | 2 |
| `titik_hujan` | 40 |
| `titik_debit` | 6 |
| `situ` | 136 |
| `label_sungai` | 8 |

### 12.3 Default initial layers

Layers with `aktif: true` in `js/config.js`:

1. `sungai` — Jaringan Sungai
2. `label_sungai` — Label nama DAS
3. `peta_cetak` — Peta Lokasi Situ Bodebek (peta cetak)
4. `batas_bodebek` — Batas Kabupaten/Kota Bodebek (BIG)
5. `kecamatan_bodebek` — Batas & Nama Kecamatan Bodebek (BIG)
6. `situ` — Situ

### 12.4 Storage keys

| Key | Purpose |
|---|---|
| `webgis-sesi` | Login session |
| `webgis-dasar` | Selected basemap |
| `webgis-api-<hash>` | Cached API response |

### 12.5 Acceptance test prerequisites

To execute the acceptance criteria manually:

1. Serve the project over HTTP (Live Server or any static server) rather than opening `file://`.
2. Ensure internet access for external services, or pre-populate `data/data-sendiri.js` with downloaded GeoJSON.
3. Use a modern Chromium/Firefox browser with developer tools available.
4. For TMA tests, prepare a temporary valid `data/tma.js` payload and restore the shipped empty file afterward.
5. For login tests, use the documented demo account in `js/login.js` and clear `webgis-sesi` between scenarios.

---

## 13. Phase 0 addendum — catalog, metadata, provenance, station profile

**Date:** 2026-12-03
**Reference:** `sisda_feature_map.md` (S-01–S-16, F-A–F-F)
**Gap checklist:** `GAP_ANALYSIS.md`

The application now includes four static-compatible additions derived from the reference’s reusable requirements. No backend, database, hazard layer, or IoT ingestion was added.

### 13.1 F-A — Layer metadata registry

- `KONFIG.katalog` in `js/config.js` holds one entry for each of the 23 layers.
- Fields: `slug`, `deskripsi`, `satuan`, `instansi`, `frekuensi`, `diperbarui`, `lisensi`, `publik`, `geometri`, `status`, `ekspor`, `provenansi`, `catatan`.
- The layer info dialog (`ⓘ`) renders a **Metadata dataset** block.
- Unknown values are stated as “Tidak tersedia”; they are not fabricated.

### 13.2 F-B — Station profile

- `data/stasiun.js` stores known station identity for `pda` (`PDA-KTL`, `PDA-DPK`).
- `KONFIG.profilStasiun` supplies layer-level defaults for `pda`, `pch_dsda`, `pda_dsda`, `titik_hujan`, and `titik_debit`.
- Station popups render a collapsible **Profil stasiun** table: code, type, data mode, active status, elevation, basin, regency/district codes, installation date, and coordinates.
- Missing fields are listed as “Belum tersedia” with an explicit note that they are not filled with guesses.

### 13.3 F-C — Provenance

- Each layer has `provenansi` metadata: source, quality flag, observation basis, and ingestion note.
- Quality labels: `raw` → “Mentah (belum diverifikasi)”, `verified` → “Terverifikasi”, `estimated` → “Estimasi model”.
- Measurement popups show source, quality, observation time, and ingestion note.
- The info dialog shows a **Provenansi** block.
- Per-record `ingested_at` is not stored because the app has no database; the ingestion note describes when the client fetched the data.

### 13.4 F-E — Catalog and export index

- Footer button **Katalog data** opens a searchable table of all 23 datasets.
- Columns: dataset, group, geometry, agency, update frequency, licence, status, actions.
- Actions open the attribute table or the layer info dialog.
- **Unduh catalog.json** generates the machine-readable index in the browser.
- `catalog.json` is also checked in and regenerated with `node scripts/buat-katalog.js`.
- Existing CSV, GeoJSON, and PDF exports remain unchanged.

### 13.5 S-14 — Ecosystem linkage

- The source dialog now links to Open Data Jabar, Satu Data Jabar, Satu Peta Jabar, and Dashboard Jabar, with a note that these are ecosystem references, not data sources for this application.
- The source dialog links to the catalog dialog.

### 13.6 Still blocked

| Item | Reason |
|---|---|
| S-03 / F-D flood hazard | No methodology or class definitions; no hazard layer shipped. |
| S-06 manual rainfall stations | No dataset or manual-entry workflow. |
| S-09 general weather satellite | Only NASA GPM IMERG rainfall is available. |
| S-11 realtime IoT ingestion | No backend, database, or IoT API. |
| S-15 / F-F access-restriction page | No access policy or blocking layer. |
| S-16 ecosystem dataset counts | SISDA-wide metrics, not application data. |

### 13.7 Acceptance checks

1. Open `index.html` over HTTP.
2. Footer → **Katalog data**: 23 rows, search works, **Unduh catalog.json** downloads a valid JSON file with `datasets` and `not_available`.
3. Open any layer `ⓘ`: **Metadata dataset** and **Provenansi** blocks are present.
4. Open a `pda` station popup: **Profil stasiun** shows `PDA-KTL`, type, mode, active status, basin, regency code, and coordinates; missing fields are labelled.
5. Open a rainfall or TMA measurement popup: source, quality, observation time, and ingestion note are visible.
6. `node --check` passes for all JS files, and `node scripts/buat-katalog.js` regenerates `catalog.json` without drift.

---

## 14. Final verification addendum (2026-12-04)

**Full log:** `GAP_ANALYSIS.md` §7.

### 14.1 Results

| Area | Result |
|---|---|
| Static checks | `node --check` passes for all 12 JS files; `catalog.json` = 23 datasets, 3 not available, no drift |
| Desktop workflows | Map, 23 layers, tables, catalog, metadata/provenance, station profiles, search, login/logout pass |
| Mobile (390×844, 320×568) | No horizontal overflow; panel drawer opens/closes; dialogs fit and scroll; catalog/table stay usable |
| Loading/empty/error | Empty catalog/table/search states render; simulated API failure shows status banner, per-tab error cards, and retry |
| Lighthouse (desktop) | Accessibility 97, Best Practices 100, SEO 100 |
| Console/network | No unexpected errors or failed requests on a normal load |

### 14.2 Issues found and fixed

1. **Mobile panel was a trap.** The 340 px drawer covered the map’s panel toggle and had no close control. Added a sticky **Tutup panel** button, Esc handling, and `aria-expanded`/label updates on the map toggle.
2. **Missing `img/logo.png` produced a 404 on every load.** The inline water-drop icon is now the default; the official-logo `<img>` remains as an opt-in snippet.
3. **Primary buttons and selected basemap pills had 4.15:1 contrast.** Darkened to `--teal-tua` (≥4.5:1).
4. **Map markers had 14 px hit areas.** Raised the container to at least 24×24 px while preserving the drawn dot size and popup anchor.
5. **SEO lacked a description.** Added an accurate Indonesian meta description.
6. **Narrow tables could overflow.** The layer `<select>` may now shrink; API failures render an error card in the rain/debit tabs instead of a permanent “Memuat…”.

### 14.3 Accepted limitation

Lighthouse still flags `target-size` on the 136 situ markers at the initial Bodebek zoom: their 24×24 px targets are closer than the audit’s spacing threshold. Zooming separates them. Clustering would change the map design and is out of scope for this static pass.

### 14.4 Still blocked

S-03/F-D flood hazard, S-06 manual rainfall stations, S-09 general weather satellite, S-11 realtime IoT ingestion, S-15/F-F access-restriction page, and S-16 ecosystem dataset counts remain blocked/not applicable for the reasons in §13.6 and `GAP_ANALYSIS.md` §5.

---

## 15. Phase 1-2 addendum - one served layer and station readings (2026-12-04)

**Scope:** Phase 1 (connect one real layer end to end) and Phase 2 (connect a rainfall station marker to its latest observation) from the SISDA integration brief.

### 15.1 Chosen layer

The **Titik pantau hujan** layer (40 model grid points, one per subdistrict) was chosen because it already carries a stable station ID (`id_titik`) and has an existing observation path (`ch_kec` -> Open-Meteo). It is not a manual rain gauge; the UI and metadata say so.

### 15.2 Phase 1 - served GeoJSON

- `data/lapisan/titik-hujan.geojson` is a standalone EPSG:4326 FeatureCollection with only `id_titik` and `kecamatan`.
- It is generated from `data/vektor.js` by `node scripts/ekspor-lapisan.js`, which rejects non-Point geometry, missing IDs, and non-degree coordinates.
- `KONFIG.grup` for `titik_hujan` uses `url`, so Leaflet fetches the file at runtime; `muatGeoJSON` and `cekKoordinat` handle validation. No backend or PostGIS was added because none exists in this project.

### 15.3 Phase 2 - station to latest reading

- Marker popup shows the station name (subdistrict), `id_titik`, and a **latest value** block.
- The value comes from the existing `ch_kec` layer (Open-Meteo 24-hour accumulation) joined by `id_titik`; it shows value, unit (`mm`), observation time (WIB), intensity class, source, and quality.
- If the source returns no value for that point, the popup says **Belum tersedia**; if the request fails, it shows the error and a **Coba lagi** button.
- Only public attributes are exposed; login remains presentation-only, matching the existing access model.
- The official Dinas SDA Jabar rainfall stations (`pch_dsda`) still expose locations only; no daily readings are published by their ArcGIS service, so none are fabricated.

### 15.4 Verification

- `node --check` passes; `node scripts/ekspor-lapisan.js` reproduces the 40-point file; `catalog.json` still has 23 datasets and 3 unavailable.
- Desktop: GeoJSON request 200, 40 markers, popup shows the value in mm with a WIB timestamp, intensity class, and provenance.
- `file://` mode still renders the layer from the embedded copy through `cadanganLokal`; HTTP mode uses the served GeoJSON.
- Mobile 390x844: no horizontal overflow, popup stays inside the viewport.
- Missing-value and failed-source branches tested with stubbed responses; both render explicit messages, with no console errors beyond the intentional failure.
