# JalSutra — Intelligent Irrigation Planning & Water Conservation (PS-AG02)

A zero-dependency, offline-ready AgriTech web application that helps farmers replace fixed-calendar irrigation with ``indicative, rule-based schedules tailored to crop growth stage, soil water-holding capacity, irrigation method efficiency, and rainfall patterns.

> **Disclaimer:** No sensors or IoT hardware are used. All schedules and conservation estimates are indicative planning aids derived from FAO-56 / USDA-NRCS reference rules and sample or forecast rainfall data—not definitive local agronomic advice.

## Features Implemented

### Core MVP
- **Crop, Farm & Soil Inputs**: 8 FAO-56 crop profiles (Wheat, Paddy Rice, Maize, Tomato, Cotton, Sugarcane, Potato, Groundnut), flexible area units (`ha`, `acre`, `bigha`, `m²`), 4 irrigation delivery efficiencies (Flood 60%, Furrow 70%, Sprinkler 78%, Drip 90%), 5 USDA/FAO soil texture classes, organic matter adjustment, and effective root-zone depth constraints.
- **Rainfall & Cultivation Stage**: Select by growth stage (`Initial`, `Development`, `Mid-Season`, `Late Season`) or exact Days After Sowing (DAS) with continuous linear `Kc` & rooting-depth interpolation. Supports 5 curated sample rainfall scenarios, total rainfall entry, and editable day-by-day rainfall grids.
- **Indicative Rule-Based Schedule**: Daily root-zone water balance comparing `ETc` and USDA-SCS effective rainfall against Readily Available Water (`RAW = TAW × p_adj`), plus Alternate Wetting & Drying (AWD) ponding logic for Paddy Rice.
- **Water Requirement Comparison**: Side-by-side comparison of **Conventional Fixed-Calendar Flooding** vs. **Rule-Based Planned Schedule** vs. **Drip Benchmark**, plus multi-method efficiency, multi-soil interval, and multi-crop water demand comparisons.

### Optional Innovations
- **Weather Integration**: Optional 14-day live forecast lookup via Open-Meteo (`precipitation_sum` & `et0_fao_evapotranspiration`) with regional agricultural presets and automatic offline fallback to sample datasets.
- **Irrigation Reminders**: Downloadable `.ics` calendar reminders (with 1-day-ahead `VALARM`), copyable SMS/WhatsApp farmer alert summary, and browser notification preview.
- **Water Conservation Summaries**: Tracks water saved (`mm`, `m³`, `%`), pump hours saved, kWh energy saved, estimated cost savings, tailored conservation recommendations, CSV export, and print/PDF advisory report.

## Running Locally

Open `index.html` directly in any modern browser (`Edge`, `Chrome`, `Firefox`), or run the automated engine tests by opening `tests/test_runner.html`.
## 🚀 Live Application

[Click here to Open JalSutra](https://6b2255ee057585248761e39b--idyllic-otter-3b1e1f.netlify.app/)
