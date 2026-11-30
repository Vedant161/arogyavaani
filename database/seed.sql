-- ArogyaVaani Idempotent Seed Data (Clearly labelled Demonstration Accounts & Records)

INSERT INTO profiles (id, email, full_name, phone, role, preferred_language)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'patient.demo@arogyavaani.in', 'Aarav Deshmukh (Demo Patient)', '+919822000101', 'PATIENT', 'mr'),
  ('11111111-1111-4111-8111-111111111102', 'vendor1.demo@arogyavaani.in', 'JanAushadhi Kendra Thergaon (Demo)', '+919822000201', 'VENDOR', 'mr'),
  ('11111111-1111-4111-8111-111111111103', 'vendor2.demo@arogyavaani.in', 'Sahyadri Chemists Wakad (Demo)', '+919822000202', 'VENDOR', 'hi'),
  ('11111111-1111-4111-8111-111111111104', 'vendor3.demo@arogyavaani.in', 'Arogya Plus Pharmacy Pimple Saudagar (Demo)', '+919822000203', 'VENDOR', 'en'),
  ('11111111-1111-4111-8111-111111111105', 'vendor4.demo@arogyavaani.in', 'Lifeline Medico Kalewadi (Demo)', '+919822000204', 'VENDOR', 'mr'),
  ('11111111-1111-4111-8111-111111111106', 'vendor5.demo@arogyavaani.in', 'Unverified Chemist Hinjewadi (Demo)', '+919822000205', 'VENDOR', 'en'),
  ('11111111-1111-4111-8111-111111111107', 'admin.demo@arogyavaani.in', 'ArogyaVaani Platform Admin (Demo)', '+919822000900', 'ADMIN', 'en'),
  ('11111111-1111-4111-8111-111111111108', 'chw.demo@arogyavaani.in', 'Sunita Tai ASHA Worker (Demo CHW)', '+919822000800', 'CHW', 'mr')
ON CONFLICT (id) DO NOTHING;

INSERT INTO addresses (id, user_id, label, address_line, area, city, pincode, latitude, longitude, is_default)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Home', 'Flat 302, Sai Plaza, Dange Chowk Road', 'Thergaon', 'Pune', '411033', 18.6011000, 73.7641000, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO vendors (id, user_id, pharmacy_name, license_number, gst_number, phone, address_line, area, city, pincode, latitude, longitude, service_radius_km, verification_status, supports_delivery, supports_pickup, reliability_score, is_demo)
VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111102', 'JanAushadhi Kendra Thergaon (DEMO)', 'MH-PUN-DEMO-001', '27DEMO0001A1Z5', '+919822000201', 'Shop 4, Aditya Birla Hospital Marg', 'Thergaon', 'Pune', '411033', 18.6032000, 73.7658000, 12.0, 'VERIFIED', TRUE, TRUE, 96.0, TRUE),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111103', 'Sahyadri Chemists Wakad (DEMO)', 'MH-PUN-DEMO-002', '27DEMO0002A1Z5', '+919822000202', 'Shop 11, Datta Mandir Road', 'Wakad', 'Pune', '411057', 18.5987000, 73.7582000, 10.0, 'VERIFIED', TRUE, TRUE, 92.0, TRUE),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111104', 'Arogya Plus Pharmacy Pimple Saudagar (DEMO)', 'MH-PUN-DEMO-003', '27DEMO0003A1Z5', '+919822000203', 'Kunal Icon Road, Kokane Chowk', 'Pimple Saudagar', 'Pune', '411027', 18.5955000, 73.7924000, 15.0, 'VERIFIED', TRUE, TRUE, 94.0, TRUE),
  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111105', 'Lifeline Medico Kalewadi (DEMO)', 'MH-PUN-DEMO-004', '27DEMO0004A1Z5', '+919822000204', 'Main Bazar Road, Kalewadi Phata', 'Kalewadi', 'Pune', '411017', 18.6095000, 73.7810000, 8.0, 'VERIFIED', FALSE, TRUE, 88.0, TRUE),
  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111106', 'Pending Verification Chemist Hinjewadi (DEMO)', 'MH-PUN-DEMO-005', '27DEMO0005A1Z5', '+919822000205', 'Phase 1 Rajiv Gandhi Infotech Park', 'Hinjewadi', 'Pune', '411057', 18.5913000, 73.7389000, 10.0, 'PENDING', TRUE, TRUE, 80.0, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO medicines (id, name, generic_name, category, dosage_form, strength, unit, requires_prescription, reference_price)
VALUES
  ('44444444-4444-4444-8444-444444444401', 'Paracetamol 650', 'Paracetamol', 'Antipyretic / Analgesic', 'Tablet', '650mg', 'strips', FALSE, 30.00),
  ('44444444-4444-4444-8444-444444444402', 'Amoxicillin 500', 'Amoxicillin Trihydrate', 'Antibiotic', 'Capsule', '500mg', 'strips', TRUE, 110.00),
  ('44444444-4444-4444-8444-444444444403', 'Metformin 500', 'Metformin Hydrochloride', 'Antidiabetic', 'Tablet', '500mg', 'strips', TRUE, 45.00),
  ('44444444-4444-4444-8444-444444444404', 'Amlodipine 5', 'Amlodipine Besylate', 'Antihypertensive', 'Tablet', '5mg', 'strips', TRUE, 55.00),
  ('44444444-4444-4444-8444-444444444405', 'Cetirizine 10', 'Cetirizine Hydrochloride', 'Antihistamine', 'Tablet', '10mg', 'strips', FALSE, 22.00),
  ('44444444-4444-4444-8444-444444444406', 'Pantoprazole 40', 'Pantoprazole Sodium', 'Antacid / PPI', 'Tablet', '40mg', 'strips', FALSE, 85.00),
  ('44444444-4444-4444-8444-444444444407', 'Azithromycin 500', 'Azithromycin', 'Antibiotic', 'Tablet', '500mg', 'strips', TRUE, 125.00),
  ('44444444-4444-4444-8444-444444444408', 'ORS Electrolyte Sachet', 'Oral Rehydration Salts', 'Hydration', 'Powder', '21g', 'packs', FALSE, 20.00),
  ('44444444-4444-4444-8444-444444444409', 'Atorvastatin 10', 'Atorvastatin Calcium', 'Lipid Lowering', 'Tablet', '10mg', 'strips', TRUE, 95.00),
  ('44444444-4444-4444-8444-444444444410', 'Cough Relief Syrup', 'Dextromethorphan + Chlorpheniramine', 'Cough & Cold', 'Syrup', '100ml', 'bottles', FALSE, 90.00)
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventory (id, vendor_id, medicine_id, stock_quantity, unit_price, is_available)
VALUES
  ('55555555-5555-4555-8555-555555555501', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', 120, 26.00, TRUE),
  ('55555555-5555-4555-8555-555555555502', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444401', 80, 29.00, TRUE),
  ('55555555-5555-4555-8555-555555555503', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444401', 60, 30.00, TRUE),
  ('55555555-5555-4555-8555-555555555504', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444402', 45, 98.00, TRUE),
  ('55555555-5555-4555-8555-555555555505', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444403', 90, 42.00, TRUE),
  ('55555555-5555-4555-8555-555555555506', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444405', 150, 20.00, TRUE),
  ('55555555-5555-4555-8555-555555555507', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444408', 200, 18.00, TRUE)
ON CONFLICT (vendor_id, medicine_id) DO NOTHING;

INSERT INTO hospitals (id, name, area, city, address, phone, latitude, longitude, specialties, facilities, is_verified, is_demo)
VALUES
  ('66666666-6666-4666-8666-666666666601', 'Aditya Care Multispecialty Hospital (DEMO)', 'Thergaon', 'Pune', 'Aditya Birla Marg, Thergaon, Pune 411033', '+912066001100', 18.6251000, 73.7745000, ARRAY['General Medicine', 'Cardiology', 'Pediatrics', 'Emergency'], ARRAY['24x7 Emergency', 'ICU', 'Blood Bank', 'Pharmacy', 'Diagnostics'], TRUE, TRUE),
  ('66666666-6666-4666-8666-666666666602', 'Lifepoint Super Specialty Clinic & Hospital (DEMO)', 'Wakad', 'Pune', 'Sayaji Hotel Chowk, Wakad, Pune 411057', '+912066002200', 18.5993000, 73.7510000, ARRAY['Orthopedics', 'Gynecology', 'General Medicine', 'Dermatology'], ARRAY['24x7 Emergency', 'X-Ray', 'Pathology', 'Ambulance'], TRUE, TRUE),
  ('66666666-6666-4666-8666-666666666603', 'Lotus Civic Hospital Pimple Saudagar (DEMO)', 'Pimple Saudagar', 'Pune', 'Near Kokane Chowk, Pimple Saudagar, Pune 411027', '+912066003300', 18.5961000, 73.7942000, ARRAY['Pediatrics', 'General Medicine', 'ENT'], ARRAY['OPD', 'Vaccination Center', 'Pharmacy'], TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO doctors (id, hospital_id, full_name, specialty, qualifications, registration_number, is_registration_verified, languages, consultation_fee, available_slots, supports_teleconsultation, is_demo)
VALUES
  ('77777777-7777-4777-8777-777777777701', '66666666-6666-4666-8666-666666666601', 'Dr. Priya Kulkarni (DEMO)', 'General Medicine', 'MBBS, MD (Internal Medicine)', 'MMC-DEMO-2014-8821', TRUE, ARRAY['mr', 'hi', 'en'], 400.00, ARRAY['10:00 AM', '11:30 AM', '05:00 PM'], TRUE, TRUE),
  ('77777777-7777-4777-8777-777777777702', '66666666-6666-4666-8666-666666666601', 'Dr. Rajeshwar Patil (DEMO)', 'Cardiology', 'MBBS, MD, DM (Cardiology)', 'MMC-DEMO-2010-4410', TRUE, ARRAY['mr', 'hi', 'en'], 800.00, ARRAY['09:30 AM', '04:00 PM'], TRUE, TRUE),
  ('77777777-7777-4777-8777-777777777703', '66666666-6666-4666-8666-666666666602', 'Dr. Sneha Joshi (DEMO)', 'Pediatrics', 'MBBS, DCH, DNB (Pediatrics)', 'MMC-DEMO-2016-9912', TRUE, ARRAY['mr', 'en'], 500.00, ARRAY['10:30 AM', '06:00 PM'], TRUE, TRUE),
  ('77777777-7777-4777-8777-777777777704', '66666666-6666-4666-8666-666666666602', 'Dr. Vikramaditya Sharma (DEMO)', 'Orthopedics', 'MBBS, MS (Orthopedics)', 'MMC-DEMO-2012-3109', TRUE, ARRAY['hi', 'en'], 600.00, ARRAY['11:00 AM', '07:00 PM'], FALSE, TRUE),
  ('77777777-7777-4777-8777-777777777705', '66666666-6666-4666-8666-666666666603', 'Dr. Anjali Gavhane (DEMO)', 'Gynecology', 'MBBS, MS (OBGY)', 'MMC-DEMO-2015-7741', TRUE, ARRAY['mr', 'hi', 'en'], 550.00, ARRAY['12:00 PM', '05:30 PM'], TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;
