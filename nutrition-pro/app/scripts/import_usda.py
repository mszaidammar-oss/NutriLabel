#!/usr/bin/env python3
"""Normalize USDA FoodData Central Foundation/FNDDS JSON archives for the app."""
import json
import sys
import zipfile
from pathlib import Path

# USDA nutrient identifiers: legacy Foundation/SR numbers and newer FDC IDs.
ALIASES = {
    "energyKcal": {"208", "1008"},
    "proteinG": {"203", "1003"},
    "fatG": {"204", "1004"},
    "carbsG": {"205", "1005"},
    "fiberG": {"291", "1079"},
}

def iter_foods(payload):
    if isinstance(payload, list):
        yield from payload
    elif isinstance(payload, dict):
        for key in ("FoundationFoods", "SurveyFoods", "BrandedFoods", "foods"):
            value = payload.get(key)
            if isinstance(value, list):
                yield from value
                return
        if "fdcId" in payload:
            yield payload

def extract(path, data_type, release):
    results = []
    with zipfile.ZipFile(path) as archive:
        json_files = [n for n in archive.namelist() if n.lower().endswith(".json") and not n.endswith("/")]
        for name in json_files:
            with archive.open(name) as stream:
                payload = json.load(stream)
            for food in iter_foods(payload):
                fdc_id = food.get("fdcId") or food.get("fdc_id")
                description = food.get("description") or food.get("lowercaseDescription") or food.get("name")
                if not fdc_id or not description:
                    continue
                values = {key: None for key in ALIASES}
                for item in food.get("foodNutrients", []) or []:
                    nutrient = item.get("nutrient") or {}
                    number = str(nutrient.get("number") or nutrient.get("id") or item.get("nutrientId") or "")
                    amount = item.get("amount")
                    if amount is None:
                        amount = item.get("value")
                    if amount is None:
                        continue
                    for key, ids in ALIASES.items():
                        if number in ids:
                            try:
                                values[key] = float(amount)
                            except (TypeError, ValueError):
                                pass
                # Do not emit foods with no useful macro/energy data.
                if all(values[k] is None for k in values):
                    continue
                results.append({
                    "id": f"usda-{data_type.lower()}-{fdc_id}",
                    "fdcId": str(fdc_id),
                    "name": str(description).strip(),
                    "nameAr": None,
                    "dataType": data_type,
                    "preparation": None,
                    **values,
                    "source": "USDA FoodData Central",
                    "release": release,
                    "verified": True
                })
    return results

def main():
    output = Path(sys.argv[1] if len(sys.argv) > 1 else "assets/foods.json")
    sources = [
        (Path("data/foundation.zip"), "Foundation", "2026-10"),
        (Path("data/fndds.zip"), "FNDDS", "2024-10 (2021-2023 survey)"),
    ]
    foods = []
    for path, data_type, release in sources:
        if path.exists():
            foods.extend(extract(path, data_type, release))
    # Keep records distinct by data type and FDC ID; never merge unlike records.
    seen = set()
    unique = []
    for food in foods:
        key = food["id"]
        if key not in seen:
            seen.add(key)
            unique.append(food)
    if not unique:
        raise SystemExit("No USDA foods were imported. Check the downloaded archives and JSON structure.")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({
        "source": "USDA FoodData Central",
        "release": "Foundation 2026-10 + FNDDS 2024-10",
        "foodCount": len(unique),
        "foods": unique
    }, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Imported {len(unique)} USDA food records into {output}")

if __name__ == "__main__":
    main()
