# NUTRITION PRO — Project Plan

## Product goal
A native Android food-composition and recipe calculator. The app calculates energy, protein, carbohydrate, fat, and fiber from weighed ingredients using sourced food-composition records. It supports Arabic (default, RTL) and English (LTR), and works offline after its food database is installed.

## Platform and architecture
- Expo + React Native, TypeScript.
- Local SQLite database for food records, translations, synonyms, and user foods/recipes.
- Deterministic calculation engine; AI is not used to invent nutrient values.
- Food-data import/update pipeline kept separate from the app UI.
- Android APK build through EAS Build / GitHub Actions once project credentials are configured.

## Main screens
1. Home: start meal calculation, search foods, recent recipes.
2. Food database: Arabic/English search, categories, preparation state, source details.
3. Meal calculator: add ingredients, grams, cooked/raw state, live totals.
4. Recipe details: yield weight, servings, per-serving and per-100-g results.
5. Saved recipes and user-created foods.
6. Settings: language, units, database version and update status.

## Calculation rules
- Nutrient values are stored per 100 g of the exact food/preparation record.
- Ingredient nutrient contribution = nutrient_per_100g × ingredient_edible_weight_g / 100.
- Recipe totals are the sum of ingredient contributions.
- Per-serving values = recipe total / serving count.
- Per-100-g finished-recipe values = recipe total × 100 / measured finished yield in grams.
- Finished yield must be measured or explicitly entered; it must not be guessed from raw ingredient weights.
- Edible portion, drained weight, bones, cooking oil retained, and cooking yield are represented explicitly where relevant.
- Total carbohydrate and fiber are shown separately; fiber is already included in total carbohydrate in common USDA records and must not be added to carbohydrate a second time.
- Energy values retain the source's reported energy field where available; macro-derived energy is a validation check, not an automatic replacement.
- Values are rounded for display only; internal calculations retain source precision.

## Data integrity
- Every food record carries source, source ID, data type, preparation state, basis, and last import version.
- Never merge raw, cooked, roasted, fried, drained, or branded products into one ambiguous record.
- Show missing nutrients as unavailable, not zero.
- User-created foods are visibly marked as user-entered and are not presented as verified database records.
- Search synonyms may be Arabic or English but map to a specific food record.
- Initial source target: USDA FoodData Central downloadable datasets/API, subject to source terms and attribution requirements. Additional regional sources can be added only with documented provenance and compatible reuse terms.

## Quality gates
1. Design and navigation approved before app implementation.
2. Data schema and calculation rules reviewed before bulk import.
3. Unit tests for scaling, recipe totals, yield, servings, rounding, missing values, and carbohydrate/fiber handling.
4. Reference-meal regression tests before each release.
5. Android build, install, offline launch, Arabic RTL, English LTR, and persistence smoke tests.
6. No APK is described as ready until an actual build artifact has been produced and tested.

## Delivery boundary
The first release targets a reliable core calculator and a sourced starter database. A claim of complete global food coverage is not made; database coverage expands through versioned imports and documented regional additions.
