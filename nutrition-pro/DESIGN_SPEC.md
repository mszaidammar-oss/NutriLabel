# NUTRITION PRO — UI / UX Design Specification

## Visual direction
- Calm, premium, modern nutrition-tool aesthetic.
- Light warm-neutral canvas, deep emerald primary color, dark readable text, restrained accent colors.
- Clear cards, consistent spacing, rounded corners, simple line icons.
- Avoid decorative emoji as navigation icons, clutter, dense dashboards, and tiny controls.
- Large tap targets suitable for phone use.
- Arabic is the default language and is designed natively in RTL, not mirrored as an afterthought.

## Navigation
A persistent bottom navigation with four destinations:
- الرئيسية
- قاعدة الأغذية
- وصفاتي
- الإعدادات

The primary action on Home is "احسب وجبة". Adding a custom food is available from the food database and settings.

## Screen 1 — Home
- Header: NUTRITION PRO and language/settings shortcut.
- Main title: "احسب وجبتك بدقة".
- Primary card: "إنشاء حساب وجبة".
- Search field: "ابحث عن مادة غذائية".
- Quick links: قاعدة الأغذية، وصفاتي، إضافة صنف.
- Recent recipes list, if any.
- No personal calorie goal or diet-tracking dashboard in the first release.

## Screen 2 — Food database
- Search supports Arabic names, English names, and saved synonyms.
- Category chips and filters for raw/cooked/preparation state.
- Each result shows name, preparation state, kcal, protein, carbs, fat, and fiber per 100 g.
- Food detail shows source, source record ID, edible portion notes, and all available nutrients.
- Distinguish generic foods from branded products and user-created foods.

## Screen 3 — Meal calculator
- Meal name field.
- Ingredient search and add action.
- Ingredient rows show exact food/preparation label, editable grams, and remove action.
- Clearly show whether weight is raw, cooked, drained, edible portion, or as purchased.
- Live totals for kcal, protein, carbs, fat, and fiber.
- Show "الوزن النهائي بعد الطبخ" as an explicit input when calculating finished-recipe values per 100 g.
- Actions: حفظ الوصفة، مسح المكونات.

## Screen 4 — Recipe result
- Total recipe nutrition.
- Per-serving nutrition (only when serving count is entered).
- Per-100-g nutrition (only when measured finished yield is entered).
- Ingredient-level breakdown and data-source links/labels.
- Display rounding without hiding source precision or missing fields.

## Screen 5 — Saved recipes
- Search and sort saved recipes.
- Open, duplicate, edit, and delete.
- Show saved date and last edited date.

## Screen 6 — Settings
- Language: العربية / English.
- Database version and last update.
- Offline database status.
- Export/import user recipes in a future-compatible format.
- About, sources, and data limitations.

## Arabic and accessibility requirements
- RTL layout across every screen, modal, list, input adornment, and navigation item.
- Correct Arabic shaping and font fallback.
- Numeric values remain legible and consistently formatted.
- Nutrient names use clear Arabic labels: السعرات، البروتين، الكربوهيدرات، الدهون، الألياف.
- English mode switches the entire layout to LTR.
- Do not rely on color alone to communicate states.
