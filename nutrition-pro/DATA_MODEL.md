# NUTRITION PRO — Food Database Model

## Food record
Each food is a distinct preparation-specific record:
- id (stable internal ID)
- source_name
- source_record_id
- data_type (foundation, survey, branded, regional, user)
- name_en
- name_ar (nullable until reviewed)
- synonyms_en[]
- synonyms_ar[]
- category
- preparation_state (raw, boiled, steamed, baked, roasted, grilled, fried, dried, canned, drained, other)
- edible_basis (edible portion, as purchased, drained, etc.)
- nutrients_per_100g
- source_url / source citation
- source_release
- imported_at
- notes
- verification_status

## Nutrient fields
- energy_kcal
- protein_g
- carbohydrate_total_g
- fat_total_g
- fiber_total_g
- sugars_total_g (nullable)
- saturated_fat_g (nullable)
- sodium_mg (nullable)
- water_g (nullable)

A null means the source does not provide a value. It must never be silently converted to zero.

## Recipe
- id
- name
- ingredients[]: food_id, weight_g, weight_basis, optional preparation/yield note
- finished_yield_g (nullable until measured)
- servings (nullable)
- created_at / updated_at

## Formula
For nutrient N:
ingredient_N = food_N_per_100g × ingredient_weight_g ÷ 100
recipe_N_total = sum(ingredient_N)
per_serving_N = recipe_N_total ÷ servings
per_100g_finished_N = recipe_N_total × 100 ÷ finished_yield_g

## Important safeguards
- Never assume raw-to-cooked conversion without a specified yield factor or measured cooked weight.
- Never count fiber twice in total carbohydrate.
- Never infer absent nutrient values as zero.
- Distinguish oil added from oil retained in the finished food; ask for retained quantity or use a clearly labeled estimate.
- Keep source energy and macro-derived energy separately for validation.
