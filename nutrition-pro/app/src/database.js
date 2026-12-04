import * as SQLite from 'expo-sqlite';
import bundledData from '../assets/foods.json';

let databasePromise;

export async function getDatabase() {
  if (!databasePromise) databasePromise = initializeDatabase();
  return databasePromise;
}

async function initializeDatabase() {
  const db = await SQLite.openDatabaseAsync('nutrition-pro.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS foods (
      id TEXT PRIMARY KEY NOT NULL,
      fdc_id TEXT,
      name TEXT NOT NULL,
      name_ar TEXT,
      data_type TEXT NOT NULL,
      preparation TEXT,
      energy_kcal REAL,
      protein_g REAL,
      carbs_g REAL,
      fat_g REAL,
      fiber_g REAL,
      source TEXT NOT NULL,
      source_release TEXT,
      verified INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS foods_name_idx ON foods(name);
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);

  const count = await db.getFirstAsync('SELECT COUNT(*) AS count FROM foods');
  if (!count || count.count === 0) {
    const foods = Array.isArray(bundledData.foods) ? bundledData.foods : [];
    await db.withTransactionAsync(async () => {
      for (const food of foods) {
        await db.runAsync(
          `INSERT OR IGNORE INTO foods
          (id, fdc_id, name, name_ar, data_type, preparation, energy_kcal, protein_g, carbs_g, fat_g, fiber_g, source, source_release, verified)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          String(food.id), food.fdcId == null ? null : String(food.fdcId),
          food.name || 'Unnamed food', food.nameAr || null, food.dataType || 'Foundation',
          food.preparation || null, food.energyKcal ?? null, food.proteinG ?? null,
          food.carbsG ?? null, food.fatG ?? null, food.fiberG ?? null,
          food.source || 'USDA FoodData Central', food.release || bundledData.release || null,
          food.verified ? 1 : 0
        );
      }
      await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', 'database_release', String(bundledData.release || 'not-installed'));
    });
  }
  return db;
}

export async function searchFoods(query = '', limit = 100) {
  const db = await getDatabase();
  const q = query.trim();
  if (!q) {
    return db.getAllAsync('SELECT * FROM foods ORDER BY name COLLATE NOCASE LIMIT ?', limit);
  }
  return db.getAllAsync(
    'SELECT * FROM foods WHERE name LIKE ? OR name_ar LIKE ? ORDER BY name COLLATE NOCASE LIMIT ?',
    `%${q}%`, `%${q}%`, limit
  );
}

export async function saveRecipe(name, payload, id = String(Date.now())) {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO recipes (id, name, payload, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name=excluded.name, payload=excluded.payload, updated_at=excluded.updated_at`,
    id, name, JSON.stringify(payload), now, now
  );
  return id;
}

export async function listRecipes() {
  const db = await getDatabase();
  return db.getAllAsync('SELECT * FROM recipes ORDER BY updated_at DESC');
}

export async function deleteRecipe(id) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM recipes WHERE id = ?', id);
}

export async function saveCustomFood(food) {
  const db = await getDatabase();
  const id = 'user-' + Date.now();
  await db.runAsync(
    `INSERT INTO foods
     (id, name, name_ar, data_type, energy_kcal, protein_g, carbs_g, fat_g, fiber_g, source, source_release, verified)
     VALUES (?, ?, ?, 'User', ?, ?, ?, ?, ?, 'User-created', 'Manual entry', 0)`,
    id, food.name.trim(), food.name.trim(), food.energyKcal, food.proteinG,
    food.carbsG, food.fatG, food.fiberG
  );
  return id;
}
