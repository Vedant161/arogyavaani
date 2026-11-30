-- Migration 003: Indian Medicine Dataset Integration Schema for Supabase PostgreSQL
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Create or extend master medicines table supporting indian_medicine_data.csv
CREATE TABLE IF NOT EXISTS medicines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_name TEXT,
  name TEXT NOT NULL,
  normalized_name TEXT,
  brand_name TEXT,
  generic_name TEXT,
  composition TEXT,
  manufacturer TEXT,
  strength TEXT,
  dosage_form TEXT,
  packaging TEXT,
  category TEXT,
  description TEXT,
  source TEXT NOT NULL DEFAULT 'indian_medicine_data.csv',
  source_row_id TEXT,
  unit TEXT NOT NULL DEFAULT 'strips',
  requires_prescription BOOLEAN NOT NULL DEFAULT FALSE,
  reference_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add columns safely if table already existed from 001/002
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS medicine_name TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS normalized_name TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS brand_name TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS generic_name TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS composition TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS manufacturer TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS strength TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS dosage_form TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS packaging TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'indian_medicine_data.csv';
ALTER TABLE medicines ADD COLUMN IF NOT EXISTS source_row_id TEXT;

-- Required Indexes for fast medicine discovery & matching
CREATE INDEX IF NOT EXISTS idx_medicines_medicine_name ON medicines(medicine_name);
CREATE INDEX IF NOT EXISTS idx_medicines_normalized_name ON medicines(normalized_name);
CREATE INDEX IF NOT EXISTS idx_medicines_brand_name ON medicines(brand_name);
CREATE INDEX IF NOT EXISTS idx_medicines_generic_name ON medicines(generic_name);
CREATE INDEX IF NOT EXISTS idx_medicines_manufacturer ON medicines(manufacturer);
CREATE INDEX IF NOT EXISTS idx_medicines_composition_trgm ON medicines USING gin (composition gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_medicines_name_trgm ON medicines USING gin (medicine_name gin_trgm_ops);

-- Composite deduplication index (Never unique on medicine_name alone because different strengths/forms/packs share a name)
CREATE UNIQUE INDEX IF NOT EXISTS idx_medicines_dedup_product
  ON medicines (COALESCE(normalized_name, ''), COALESCE(strength, ''), COALESCE(dosage_form, ''), COALESCE(manufacturer, ''), COALESCE(packaging, ''));

-- Enable Row Level Security (RLS)
ALTER TABLE medicines ENABLE ROW LEVEL SECURITY;

-- Public / authenticated users can search and read approved catalogue records
DROP POLICY IF EXISTS "Public users can view approved medicine catalogue" ON medicines;
CREATE POLICY "Public users can view approved medicine catalogue"
  ON medicines FOR SELECT
  USING (true);

-- Only authorised administrators (or trusted server service_role) can modify the master catalogue
DROP POLICY IF EXISTS "Admins can modify master medicine catalogue" ON medicines;
CREATE POLICY "Admins can modify master medicine catalogue"
  ON medicines FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'ADMIN'
    )
  );
