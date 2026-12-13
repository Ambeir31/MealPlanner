CREATE TABLE IF NOT EXISTS households (code TEXT PRIMARY KEY, created INTEGER, prefs TEXT DEFAULT '{}');
CREATE TABLE IF NOT EXISTS recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, household TEXT NOT NULL, title TEXT NOT NULL,
  source_url TEXT, servings INTEGER DEFAULT 2, ingredients TEXT DEFAULT '[]', steps TEXT DEFAULT '',
  main_ingredient TEXT DEFAULT '', image TEXT, minutes INTEGER, difficulty TEXT, labels TEXT DEFAULT '[]', kcal INTEGER, protein INTEGER, eaten_count INTEGER DEFAULT 0, last_eaten TEXT, created INTEGER
);
CREATE INDEX IF NOT EXISTS idx_recipes_h ON recipes(household);
CREATE TABLE IF NOT EXISTS ratings (recipe_id INTEGER, person TEXT, stars INTEGER, PRIMARY KEY(recipe_id, person));
CREATE TABLE IF NOT EXISTS plan (
  id INTEGER PRIMARY KEY AUTOINCREMENT, household TEXT NOT NULL, date TEXT NOT NULL, slot TEXT NOT NULL,
  recipe_id INTEGER, note TEXT DEFAULT '', eaten INTEGER DEFAULT 0, UNIQUE(household, date, slot)
);
CREATE TABLE IF NOT EXISTS checks (household TEXT, week TEXT, key TEXT, checked INTEGER, PRIMARY KEY(household, week, key));
CREATE TABLE IF NOT EXISTS attempts (ip TEXT, bucket INTEGER, n INTEGER, PRIMARY KEY(ip, bucket));
CREATE TABLE IF NOT EXISTS members (household TEXT, device TEXT, name TEXT, last_seen INTEGER, revoked INTEGER DEFAULT 0, PRIMARY KEY(household, device));
CREATE TABLE IF NOT EXISTS prices (household TEXT, store TEXT, key TEXT, name TEXT, price REAL, source TEXT, url TEXT, ts INTEGER, PRIMARY KEY(household, store, key));
CREATE TABLE IF NOT EXISTS templates (id INTEGER PRIMARY KEY AUTOINCREMENT, household TEXT, name TEXT, data TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS shares (token TEXT PRIMARY KEY, household TEXT, recipe_id INTEGER, created INTEGER);
CREATE TABLE IF NOT EXISTS cooked (id INTEGER PRIMARY KEY AUTOINCREMENT, household TEXT, recipe_id INTEGER, date TEXT, photo TEXT, note TEXT DEFAULT '', person TEXT DEFAULT '', created INTEGER);
CREATE INDEX IF NOT EXISTS idx_cooked_r ON cooked(household, recipe_id);
