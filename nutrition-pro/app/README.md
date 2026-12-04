# Nutrition Pro Android App

Arabic-first, bilingual (Arabic RTL / English LTR) food nutrition and recipe calculator.

## Development
- Node.js 22.13+
- Expo SDK 58
- React Native 0.88
- expo-sqlite for persistent offline food and recipe storage

Run:
```sh
npm install
npm test
npx expo start
```

## Food database
The Android workflow downloads official USDA FoodData Central Foundation Foods (October 2026), FNDDS 2021–2023 (October 2024), and SR Legacy (April 2018, historical final release) JSON archives, then normalizes available energy/protein/carbohydrate/fat/fiber values into `assets/foods.json`. Each data type remains identified separately and SR Legacy is marked historical.

Each imported row preserves FDC ID, data type, release, and source. Foundation and FNDDS records remain separate; preparation-specific records are not merged. Missing nutrients remain null, never zero.

The database is a sourced reference, not a laboratory measurement of an individual meal. Raw/cooked states and measured finished recipe yield must be explicit. Branded Foods are not bundled in this first build because the current archive is about 3 GB uncompressed.

Official source: https://fdc.nal.usda.gov/
Dataset downloads: https://fdc.nal.usda.gov/download-datasets/

## Calculation policy
- Nutrient amount = value per 100 g × ingredient grams / 100.
- Recipe totals sum ingredient contributions.
- Per-100-g finished recipe values require measured cooked yield.
- Per-serving values require a serving count.
- Missing source values stay unavailable.
- Fiber is displayed separately and is not added again to total carbohydrate.

## Tests
Run `npm test` for deterministic calculator regression tests. The CI workflow validates the Android JavaScript bundle, installs the Android 17 preview SDK platform/build tools required by Expo SDK 58, and compiles the native APK using the stable Expo SDK 57 toolchain and Android 16 SDK.
