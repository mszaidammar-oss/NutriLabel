# NUTRITION PRO — Data Source Strategy

## Primary source: USDA FoodData Central
Official source: https://fdc.nal.usda.gov/
Download catalog: https://fdc.nal.usda.gov/download-datasets/
Data documentation: https://fdc.nal.usda.gov/data-documentation/

USDA states that FoodData Central data are public domain and released under CC0 1.0 Universal. The USDA source should be attributed in the app's About / Data Sources screen.

## Data families and use
- Foundation Foods: primary source for analytically derived data on minimally processed foods; updated twice yearly (April and October).
- SR Legacy: broad historical reference dataset; final release is April 2018 and is not updated. Use as a supplementary record set, not as if current.
- FNDDS: survey foods and portion information, useful for prepared/common foods; the current listed release is 2021–2023 and it updates on a two-year cycle.
- Branded Foods: label-derived commercial product data; updated monthly through the application/API, while downloadable snapshots are large. Treat as an optional searchable/updateable collection rather than bundling the entire branded archive into the first APK.

## Packaging strategy
The full October 2026 download is listed by USDA as about 463 MB zipped and 3.1 GB unzipped. It is not appropriate to bundle the full archive inside an Android APK.
Instead:
1. Build a normalized import pipeline for official USDA files.
2. Generate a compact SQLite database containing the selected generic foods and nutrient records required for offline calculation.
3. Keep branded foods as an optional later data pack or online lookup with explicit offline caching.
4. Include a database version, source release, FDC ID, and provenance for each imported record.
5. Update the offline database through versioned downloads, without overwriting user-created foods or recipes.

## Accuracy and limitations
Food composition varies by cultivar, brand, cooking method, water loss, and edible portion. A database value is a sourced estimate/average for that exact record, not a laboratory measurement of the user's individual serving. The UI must show preparation state and source details and must not claim universal exactness.

## Official references
- USDA FoodData Central home and licensing: https://fdc.nal.usda.gov/
- Downloadable datasets and release sizes: https://fdc.nal.usda.gov/download-datasets/
- Data type definitions and update frequency: https://fdc.nal.usda.gov/data-documentation/
- API guide: https://fdc.nal.usda.gov/api-guide/
