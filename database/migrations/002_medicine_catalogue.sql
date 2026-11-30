-- Migration 002: Complete Medicine Catalogue & Universal Multilingual Recognition Schema
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 1. medicine_categories
CREATE TABLE IF NOT EXISTS medicine_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Upgrade medicines table with full catalogue attributes
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS normalized_name TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS brand_name TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS active_ingredients TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS manufacturer TEXT NOT NULL DEFAULT 'JanAushadhi / Licensed Indian Pharma';
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS pack_size TEXT NOT NULL DEFAULT '10 Tablets per Strip';
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS sku TEXT UNIQUE;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS barcode TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS data_source TEXT NOT NULL DEFAULT 'NPPA_CDSCO_REFERENCE_CATALOGUE';
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS is_verified_catalogue BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_medicines_normalized_name ON medicines(normalized_name);
CREATE INDEX IF NOT EXISTS idx_medicines_generic_name ON medicines(generic_name);
CREATE INDEX IF NOT EXISTS idx_medicines_strength_form ON medicines(strength, dosage_form);
CREATE INDEX IF NOT EXISTS idx_medicines_trgm_name ON medicines USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_medicines_trgm_generic ON medicines USING gin (generic_name gin_trgm_ops);

-- 3. medicine_brands
CREATE TABLE IF NOT EXISTS medicine_brands (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  normalized_brand TEXT NOT NULL,
  manufacturer TEXT NOT NULL,
  sku TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_brands_normalized ON medicine_brands(normalized_brand);
CREATE INDEX IF NOT EXISTS idx_medicine_brands_trgm ON medicine_brands USING gin (brand_name gin_trgm_ops);

-- 4. medicine_ingredients
CREATE TABLE IF NOT EXISTS medicine_ingredients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  ingredient_name TEXT NOT NULL,
  normalized_ingredient TEXT NOT NULL,
  strength TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_ingredients_normalized ON medicine_ingredients(normalized_ingredient);

-- 5. medicine_translations (Multilingual script names across Indian & international languages)
CREATE TABLE IF NOT EXISTS medicine_translations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL,
  script_name TEXT NOT NULL,
  transliteration TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_translations_script ON medicine_translations(script_name);
CREATE INDEX IF NOT EXISTS idx_medicine_translations_lang ON medicine_translations(language_code);

-- 6. medicine_synonyms (Spelling variations, abbreviations, phonetic/Romanised tokens)
CREATE TABLE IF NOT EXISTS medicine_synonyms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  synonym TEXT NOT NULL,
  normalized_synonym TEXT NOT NULL,
  synonym_type TEXT NOT NULL CHECK (synonym_type IN ('BRAND', 'ABBREVIATION', 'MISSPELLING', 'TRANSLITERATION', 'GENERIC')) DEFAULT 'TRANSLITERATION',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_synonyms_normalized ON medicine_synonyms(normalized_synonym);
CREATE INDEX IF NOT EXISTS idx_medicine_synonyms_trgm ON medicine_synonyms USING gin (synonym gin_trgm_ops);

-- 7. medicine_import_logs
CREATE TABLE IF NOT EXISTS medicine_import_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_name TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('JSON', 'CSV', 'OPENFDA_API', 'SEED')),
  records_processed INTEGER NOT NULL DEFAULT 0,
  records_inserted INTEGER NOT NULL DEFAULT 0,
  records_updated INTEGER NOT NULL DEFAULT 0,
  duplicates_skipped INTEGER NOT NULL DEFAULT 0,
  imported_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. pharmacy_inventory view aliasing inventory for explicit separation of catalogue vs stock
CREATE OR REPLACE VIEW pharmacy_inventory AS
SELECT
  i.id,
  i.vendor_id,
  v.pharmacy_name,
  v.area,
  v.verification_status,
  i.medicine_id,
  m.name AS medicine_name,
  m.generic_name,
  m.strength,
  m.dosage_form,
  m.unit,
  i.stock_quantity,
  i.unit_price,
  i.is_available,
  i.last_confirmed_at
FROM inventory i
JOIN vendors v ON v.id = i.vendor_id
JOIN medicines m ON m.id = i.medicine_id;
