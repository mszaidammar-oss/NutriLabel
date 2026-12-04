'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateIngredient, calculateRecipe } = require('../src/calculator');

const chicken = { id: 'chicken', energyKcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, fiberG: 0 };
const rice = { id: 'rice', energyKcal: 130, proteinG: 2.69, carbsG: 28.17, fatG: 0.28, fiberG: 0.4 };

test('scales ingredient nutrients by grams / 100', () => {
  const result = calculateIngredient(chicken, 150);
  assert.equal(result.energyKcal, 247.5);
  assert.equal(result.proteinG, 46.5);
});

test('sums recipe nutrients and computes measured-yield values', () => {
  const result = calculateRecipe([
    { food: chicken, weightG: 150 },
    { food: rice, weightG: 150 }
  ], 300, 2);
  assert.equal(result.totals.energyKcal, 442.5);
  assert.equal(result.per100g.energyKcal, 147.5);
  assert.equal(result.perServing.proteinG, (46.5 + 4.035) / 2);
});

test('does not turn missing nutrients into zero', () => {
  const result = calculateIngredient({ id: 'unknown', energyKcal: 10, proteinG: null, carbsG: 2, fatG: 1, fiberG: null }, 100);
  assert.equal(result.proteinG, null);
  assert.equal(result.fiberG, null);
});

test('rejects negative or invalid weights', () => {
  assert.throws(() => calculateIngredient(chicken, -1), /non-negative/);
  assert.throws(() => calculateIngredient(chicken, 'abc'), /non-negative/);
});

test('does not calculate per-100g without measured finished yield', () => {
  const result = calculateRecipe([{ food: chicken, weightG: 100 }]);
  assert.equal(result.per100g.energyKcal, null);
});

test('does not report a complete recipe total when any ingredient nutrient is missing', () => {
  const incomplete = { id: 'incomplete', energyKcal: 20, proteinG: null, carbsG: 3, fatG: 1, fiberG: null };
  const result = calculateRecipe([{ food: chicken, weightG: 100 }, { food: incomplete, weightG: 50 }]);
  assert.equal(result.totals.proteinG, null);
  assert.equal(result.totals.fiberG, null);
  assert.equal(result.totals.energyKcal, 175);
});
