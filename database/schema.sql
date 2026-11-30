-- ArogyaVaani PostgreSQL Schema (Supabase Compatible with RLS)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. profiles
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('PATIENT', 'VENDOR', 'ADMIN', 'CHW')) DEFAULT 'PATIENT',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_file_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. addresses
CREATE TABLE IF NOT EXISTS addresses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  address_line TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Pune',
  pincode TEXT NOT NULL,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON addresses(user_id);

-- 3. vendors
CREATE TABLE IF NOT EXISTS vendors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  pharmacy_name TEXT NOT NULL,
  license_number TEXT UNIQUE NOT NULL,
  gst_number TEXT,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Pune',
  pincode TEXT NOT NULL,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  service_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 10.0,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED')) DEFAULT 'PENDING',
  supports_delivery BOOLEAN NOT NULL DEFAULT TRUE,
  supports_pickup BOOLEAN NOT NULL DEFAULT TRUE,
  reliability_score NUMERIC(5, 2) NOT NULL DEFAULT 90.0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vendors_verification_status ON vendors(verification_status);

-- 4. storage_files
CREATE TABLE IF NOT EXISTS storage_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('PRESCRIPTION', 'VENDOR_DOCUMENT', 'PROFILE_IMAGE')),
  s3_key TEXT UNIQUE NOT NULL,
  bucket TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_storage_files_owner_id ON storage_files(owner_id);

-- 5. vendor_documents
CREATE TABLE IF NOT EXISTS vendor_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES storage_files(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED')) DEFAULT 'PENDING',
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. medicines & catalogue tables
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

CREATE TABLE IF NOT EXISTS medicine_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medicines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  normalized_name TEXT,
  brand_name TEXT,
  generic_name TEXT NOT NULL,
  active_ingredients TEXT[] NOT NULL DEFAULT '{}',
  category TEXT NOT NULL,
  dosage_form TEXT NOT NULL,
  strength TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'strips',
  manufacturer TEXT NOT NULL DEFAULT 'JanAushadhi / Licensed Indian Pharma',
  pack_size TEXT NOT NULL DEFAULT '10 Tablets per Strip',
  sku TEXT UNIQUE,
  barcode TEXT,
  requires_prescription BOOLEAN NOT NULL DEFAULT FALSE,
  reference_price NUMERIC(10, 2) NOT NULL,
  data_source TEXT NOT NULL DEFAULT 'NPPA_CDSCO_REFERENCE_CATALOGUE',
  is_verified_catalogue BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicines_name ON medicines(name);
CREATE INDEX IF NOT EXISTS idx_medicines_normalized_name ON medicines(normalized_name);
CREATE INDEX IF NOT EXISTS idx_medicines_generic_name ON medicines(generic_name);
CREATE INDEX IF NOT EXISTS idx_medicines_strength_form ON medicines(strength, dosage_form);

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

CREATE TABLE IF NOT EXISTS medicine_ingredients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  ingredient_name TEXT NOT NULL,
  normalized_ingredient TEXT NOT NULL,
  strength TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_ingredients_normalized ON medicine_ingredients(normalized_ingredient);

CREATE TABLE IF NOT EXISTS medicine_translations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL,
  script_name TEXT NOT NULL,
  transliteration TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_translations_script ON medicine_translations(script_name);

CREATE TABLE IF NOT EXISTS medicine_synonyms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  synonym TEXT NOT NULL,
  normalized_synonym TEXT NOT NULL,
  synonym_type TEXT NOT NULL CHECK (synonym_type IN ('BRAND', 'ABBREVIATION', 'MISSPELLING', 'TRANSLITERATION', 'GENERIC')) DEFAULT 'TRANSLITERATION',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_synonyms_normalized ON medicine_synonyms(normalized_synonym);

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

-- 7. inventory
CREATE TABLE IF NOT EXISTS inventory (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  medicine_id UUID NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
  stock_quantity INTEGER NOT NULL CHECK (stock_quantity >= 0),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  last_confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(vendor_id, medicine_id)
);
CREATE INDEX IF NOT EXISTS idx_inventory_vendor_medicine ON inventory(vendor_id, medicine_id);

-- 8. medicine_requests
CREATE TABLE IF NOT EXISTS medicine_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  assisted_by_chw_id UUID REFERENCES profiles(id),
  patient_consent BOOLEAN NOT NULL DEFAULT TRUE,
  medicine_id UUID REFERENCES medicines(id),
  medicine_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'strips',
  delivery_preference TEXT NOT NULL CHECK (delivery_preference IN ('DELIVERY', 'PICKUP', 'EITHER')) DEFAULT 'EITHER',
  address_id UUID REFERENCES addresses(id),
  location_text TEXT NOT NULL,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  prescription_file_id UUID REFERENCES storage_files(id),
  notes TEXT,
  source_transcript TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL CHECK (status IN (
    'PENDING_CONFIRMATION', 'OPEN', 'VENDOR_RESPONDED', 'QUOTATION_SELECTED',
    'ORDER_CREATED', 'PAYMENT_PENDING', 'PAID', 'PROCESSING',
    'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'EXPIRED'
  )) DEFAULT 'OPEN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_medicine_requests_patient ON medicine_requests(patient_id);
CREATE INDEX IF NOT EXISTS idx_medicine_requests_status ON medicine_requests(status);

-- 9. request_notifications
CREATE TABLE IF NOT EXISTS request_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID NOT NULL REFERENCES medicine_requests(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  distance_km NUMERIC(6, 2) NOT NULL,
  match_score NUMERIC(5, 2) NOT NULL,
  score_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('NOTIFIED', 'VIEWED', 'ACCEPTED', 'REJECTED')) DEFAULT 'NOTIFIED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(request_id, vendor_id)
);
CREATE INDEX IF NOT EXISTS idx_req_notifications_vendor ON request_notifications(vendor_id);

-- 10. quotations
CREATE TABLE IF NOT EXISTS quotations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID NOT NULL REFERENCES medicine_requests(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0),
  total_medicine_price NUMERIC(10, 2) NOT NULL CHECK (total_medicine_price > 0),
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  estimated_minutes INTEGER NOT NULL DEFAULT 30,
  stock_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  supports_delivery BOOLEAN NOT NULL DEFAULT TRUE,
  supports_pickup BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  status TEXT NOT NULL CHECK (status IN ('SUBMITTED', 'SELECTED', 'REJECTED', 'EXPIRED')) DEFAULT 'SUBMITTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(request_id, vendor_id)
);
CREATE INDEX IF NOT EXISTS idx_quotations_request ON quotations(request_id);

-- 11. orders
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  idempotency_key TEXT UNIQUE,
  request_id UUID NOT NULL REFERENCES medicine_requests(id),
  quotation_id UUID UNIQUE NOT NULL REFERENCES quotations(id),
  patient_id UUID NOT NULL REFERENCES profiles(id),
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  fulfilment_type TEXT NOT NULL CHECK (fulfilment_type IN ('DELIVERY', 'PICKUP')),
  delivery_address TEXT NOT NULL,
  pickup_lat NUMERIC(10, 7) NOT NULL,
  pickup_lng NUMERIC(10, 7) NOT NULL,
  dest_lat NUMERIC(10, 7) NOT NULL,
  dest_lng NUMERIC(10, 7) NOT NULL,
  medicine_amount NUMERIC(10, 2) NOT NULL,
  delivery_fee NUMERIC(10, 2) NOT NULL,
  platform_fee NUMERIC(10, 2) NOT NULL,
  total_amount NUMERIC(10, 2) NOT NULL,
  vendor_payable_amount NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL CHECK (status IN (
    'ORDER_CREATED', 'PAYMENT_PENDING', 'PAID', 'PROCESSING',
    'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'
  )) DEFAULT 'PAYMENT_PENDING',
  payment_status TEXT NOT NULL CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')) DEFAULT 'PENDING',
  logistics_partner TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_patient ON orders(patient_id);
CREATE INDEX IF NOT EXISTS idx_orders_vendor ON orders(vendor_id);

-- 12. order_items
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  medicine_id UUID REFERENCES medicines(id),
  medicine_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  subtotal NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. payments
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES profiles(id),
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  gateway TEXT NOT NULL DEFAULT 'RAZORPAY',
  gateway_order_id TEXT UNIQUE NOT NULL,
  gateway_payment_id TEXT,
  gateway_signature TEXT,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  medicine_amount NUMERIC(10, 2) NOT NULL,
  delivery_fee NUMERIC(10, 2) NOT NULL,
  platform_fee NUMERIC(10, 2) NOT NULL,
  total_amount NUMERIC(10, 2) NOT NULL,
  vendor_amount NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('CREATED', 'PAID', 'FAILED', 'REFUNDED')) DEFAULT 'CREATED',
  settlement_status TEXT NOT NULL CHECK (settlement_status IN ('UNSETTLED', 'PENDING_SETTLEMENT', 'SETTLED_LEDGER_ONLY')) DEFAULT 'UNSETTLED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. transactions
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES profiles(id),
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  gross_amount NUMERIC(10, 2) NOT NULL,
  delivery_fee NUMERIC(10, 2) NOT NULL,
  platform_fee NUMERIC(10, 2) NOT NULL,
  vendor_payable_amount NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  gateway_reference TEXT NOT NULL,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  payment_status TEXT NOT NULL,
  settlement_status TEXT NOT NULL DEFAULT 'PENDING_SETTLEMENT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. hospitals
CREATE TABLE IF NOT EXISTS hospitals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Pune',
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  specialties TEXT[] NOT NULL DEFAULT '{}',
  facilities TEXT[] NOT NULL DEFAULT '{}',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. doctors
CREATE TABLE IF NOT EXISTS doctors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  qualifications TEXT NOT NULL,
  registration_number TEXT UNIQUE NOT NULL,
  is_registration_verified BOOLEAN NOT NULL DEFAULT TRUE,
  languages TEXT[] NOT NULL DEFAULT '{en,hi,mr}',
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 500.00,
  available_slots TEXT[] NOT NULL DEFAULT '{}',
  supports_teleconsultation BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. appointment_requests
CREATE TABLE IF NOT EXISTS appointment_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  assisted_by_chw_id UUID REFERENCES profiles(id),
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
  consultation_type TEXT NOT NULL CHECK (consultation_type IN ('IN_PERSON', 'TELECONSULTATION')) DEFAULT 'IN_PERSON',
  preferred_slot TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  symptoms_note TEXT,
  patient_consent BOOLEAN NOT NULL DEFAULT TRUE,
  video_room_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('REQUESTED', 'CONFIRMED', 'COMPLETED_DEMO', 'CANCELLED')) DEFAULT 'REQUESTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendor_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE medicine_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Basic RLS Policies for direct authenticated access (Service Role bypasses RLS on trusted server)
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users manage own addresses" ON addresses FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Patients view own requests" ON medicine_requests FOR SELECT USING (auth.uid() = patient_id);
CREATE POLICY "Patients view own orders" ON orders FOR SELECT USING (auth.uid() = patient_id);
CREATE POLICY "Owners view own files" ON storage_files FOR SELECT USING (auth.uid() = owner_id);
