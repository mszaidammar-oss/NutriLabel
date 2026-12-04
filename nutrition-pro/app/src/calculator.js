'use strict';

const NUTRIENTS = ['energyKcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'];

function finiteNonNegative(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw new TypeError(label + ' must be a finite non-negative number');
  }
  return n;
}

function calculateIngredient(food, weightG) {
  if (!food || typeof food !== 'object') throw new TypeError('food is required');
  const weight = finiteNonNegative(weightG, 'weightG');
  const factor = weight / 100;
  const result = { foodId: food.id, weightG: weight };
  for (const key of NUTRIENTS) {
    const raw = food[key];
    result[key] = raw === null || raw === undefined ? null : finiteNonNegative(raw, key) * factor;
  }
  return result;
}

function sumNullable(values) {
  const present = values.filter(v => v !== null && v !== undefined);
  return present.length ? present.reduce((sum, v) => sum + v, 0) : null;
}

function calculateRecipe(items, finishedYieldG = null, servings = null) {
  if (!Array.isArray(items)) throw new TypeError('items must be an array');
  const ingredientResults = items.map(item => calculateIngredient(item.food, item.weightG));
  const totals = {};
  for (const key of NUTRIENTS) {
    totals[key] = sumNullable(ingredientResults.map(row => row[key]));
  }
  const yieldG = finishedYieldG === null || finishedYieldG === '' ? null : finiteNonNegative(finishedYieldG, 'finishedYieldG');
  const servingCount = servings === null || servings === '' ? null : finiteNonNegative(servings, 'servings');
  const per100g = {};
  const perServing = {};
  for (const key of NUTRIENTS) {
    per100g[key] = yieldG > 0 && totals[key] !== null ? totals[key] * 100 / yieldG : null;
    perServing[key] = servingCount > 0 && totals[key] !== null ? totals[key] / servingCount : null;
  }
  return {
    ingredients: ingredientResults,
    totals,
    finishedYieldG: yieldG,
    servings: servingCount,
    per100g,
    perServing
  };
}

module.exports = { NUTRIENTS, calculateIngredient, calculateRecipe };
