import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import { env } from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMPORTED_SEED_PATH = path.resolve(__dirname, '../../../database/imported_medicines_seed.json');
import {
  Address,
  AppointmentRequest,
  AuditLog,
  BloodBankRecord,
  BloodRequest,
  Doctor,
  Hospital,
  InventoryItem,
  Medicine,
  MedicineCategory,
  MedicineImportLog,
  MedicineRequest,
  Order,
  OrderItem,
  Payment,
  Profile,
  Quotation,
  RequestNotification,
  StorageFile,
  TransactionRecord,
  Vendor,
  VendorDocument
} from '../types/index.js';

export const supabaseAdmin: SupabaseClient | null = env.hasSupabase
  ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false }
  })
  : null;

const now = () => new Date().toISOString();
const defaultPassHash = bcrypt.hashSync('Demo@123', 8);

// ponytail: unified relational store with Supabase sync when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are provided, and deterministic seeded PostgreSQL-equivalent tables in development/test when credentials are blank.
export class DatabaseAdapter {
  profiles: Profile[] = [];
  addresses: Address[] = [];
  vendors: Vendor[] = [];
  vendor_documents: VendorDocument[] = [];
  medicines: Medicine[] = [];
  medicine_categories: MedicineCategory[] = [];
  medicine_import_logs: MedicineImportLog[] = [];
  inventory: InventoryItem[] = [];
  medicine_requests: MedicineRequest[] = [];
  request_notifications: RequestNotification[] = [];
  quotations: Quotation[] = [];
  orders: Order[] = [];
  order_items: OrderItem[] = [];
  payments: Payment[] = [];
  transactions: TransactionRecord[] = [];
  storage_files: StorageFile[] = [];
  hospitals: Hospital[] = [];
  doctors: Doctor[] = [];
  appointment_requests: AppointmentRequest[] = [];
  blood_banks: BloodBankRecord[] = [];
  blood_requests: BloodRequest[] = [];
  audit_logs: AuditLog[] = [];

  constructor() {
    this.seed();
  }

  seed() {
    const upsertById = <T extends { id: string }>(arr: T[], items: T[]) => {
      for (const item of items) {
        const idx = arr.findIndex((x) => x.id === item.id);
        if (idx === -1) arr.push(item);
      }
    };

    upsertById(this.profiles, [
      {
        id: '11111111-1111-4111-8111-111111111101',
        email: 'patient.demo@arogyavaani.in',
        full_name: 'Aarav Deshmukh (Demo Patient)',
        phone: '+919822000101',
        role: 'PATIENT',
        preferred_language: 'mr',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        email: 'vendor1.demo@arogyavaani.in',
        full_name: 'JanAushadhi Kendra Thergaon (Demo)',
        phone: '+919822000201',
        role: 'VENDOR',
        preferred_language: 'mr',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '11111111-1111-4111-8111-111111111103',
        email: 'vendor2.demo@arogyavaani.in',
        full_name: 'Sahyadri Chemists Wakad (Demo)',
        phone: '+919822000202',
        role: 'VENDOR',
        preferred_language: 'hi',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '11111111-1111-4111-8111-111111111104',
        email: 'vendor3.demo@arogyavaani.in',
        full_name: 'Arogya Plus Pharmacy Pimple Saudagar (Demo)',
        phone: '+919822000203',
        role: 'VENDOR',
        preferred_language: 'en',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '11111111-1111-4111-8111-111111111105',
        email: 'vendor4.demo@arogyavaani.in',
        full_name: 'Lifeline Medico Kalewadi (Demo)',
        phone: '+919822000204',
        role: 'VENDOR',
        preferred_language: 'mr',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '11111111-1111-4111-8111-111111111106',
        email: 'vendor5.demo@arogyavaani.in',
        full_name: 'Unverified Chemist Hinjewadi (Demo)',
        phone: '+919822000205',
        role: 'VENDOR',
        preferred_language: 'en',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '11111111-1111-4111-8111-111111111107',
        email: 'admin.demo@arogyavaani.in',
        full_name: 'ArogyaVaani Platform Admin (Demo)',
        phone: '+919822000900',
        role: 'ADMIN',
        preferred_language: 'en',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '11111111-1111-4111-8111-111111111108',
        email: 'chw.demo@arogyavaani.in',
        full_name: 'Sunita Tai ASHA Worker (Demo CHW)',
        phone: '+919822000800',
        role: 'CHW',
        preferred_language: 'mr',
        is_suspended: false,
        password_hash: defaultPassHash,
        created_at: now(),
        updated_at: now()
      }
    ]);

    upsertById(this.addresses, [
      {
        id: '22222222-2222-4222-8222-222222222201',
        user_id: '11111111-1111-4111-8111-111111111101',
        label: 'Home',
        address_line: 'Flat 302, Sai Plaza, Dange Chowk Road',
        area: 'Thergaon',
        city: 'Pune',
        pincode: '411033',
        latitude: 18.6011,
        longitude: 73.7641,
        is_default: true,
        created_at: now(),
        updated_at: now()
      }
    ]);

    upsertById(this.vendors, [
      {
        id: '33333333-3333-4333-8333-333333333301',
        user_id: '11111111-1111-4111-8111-111111111102',
        pharmacy_name: 'JanAushadhi Kendra Thergaon (DEMO)',
        license_number: 'MH-PUN-DEMO-001',
        gst_number: '27DEMO0001A1Z5',
        phone: '+919822000201',
        address_line: 'Shop 4, Aditya Birla Hospital Marg',
        area: 'Thergaon',
        city: 'Pune',
        pincode: '411033',
        latitude: 18.6032,
        longitude: 73.7658,
        service_radius_km: 12,
        verification_status: 'VERIFIED',
        supports_delivery: true,
        supports_pickup: true,
        reliability_score: 96,
        is_demo: true,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '33333333-3333-4333-8333-333333333302',
        user_id: '11111111-1111-4111-8111-111111111103',
        pharmacy_name: 'Sahyadri Chemists Wakad (DEMO)',
        license_number: 'MH-PUN-DEMO-002',
        gst_number: '27DEMO0002A1Z5',
        phone: '+919822000202',
        address_line: 'Shop 11, Datta Mandir Road',
        area: 'Wakad',
        city: 'Pune',
        pincode: '411057',
        latitude: 18.5987,
        longitude: 73.7582,
        service_radius_km: 10,
        verification_status: 'VERIFIED',
        supports_delivery: true,
        supports_pickup: true,
        reliability_score: 92,
        is_demo: true,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '33333333-3333-4333-8333-333333333303',
        user_id: '11111111-1111-4111-8111-111111111104',
        pharmacy_name: 'Arogya Plus Pharmacy Pimple Saudagar (DEMO)',
        license_number: 'MH-PUN-DEMO-003',
        gst_number: '27DEMO0003A1Z5',
        phone: '+919822000203',
        address_line: 'Kunal Icon Road, Kokane Chowk',
        area: 'Pimple Saudagar',
        city: 'Pune',
        pincode: '411027',
        latitude: 18.5955,
        longitude: 73.7924,
        service_radius_km: 15,
        verification_status: 'VERIFIED',
        supports_delivery: true,
        supports_pickup: true,
        reliability_score: 94,
        is_demo: true,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '33333333-3333-4333-8333-333333333304',
        user_id: '11111111-1111-4111-8111-111111111105',
        pharmacy_name: 'Lifeline Medico Kalewadi (DEMO)',
        license_number: 'MH-PUN-DEMO-004',
        gst_number: '27DEMO0004A1Z5',
        phone: '+919822000204',
        address_line: 'Main Bazar Road, Kalewadi Phata',
        area: 'Kalewadi',
        city: 'Pune',
        pincode: '411017',
        latitude: 18.6095,
        longitude: 73.7810,
        service_radius_km: 8,
        verification_status: 'VERIFIED',
        supports_delivery: false,
        supports_pickup: true,
        reliability_score: 88,
        is_demo: true,
        created_at: now(),
        updated_at: now()
      },
      {
        id: '33333333-3333-4333-8333-333333333305',
        user_id: '11111111-1111-4111-8111-111111111106',
        pharmacy_name: 'Pending Verification Chemist Hinjewadi (DEMO)',
        license_number: 'MH-PUN-DEMO-005',
        gst_number: '27DEMO0005A1Z5',
        phone: '+919822000205',
        address_line: 'Phase 1 Rajiv Gandhi Infotech Park',
        area: 'Hinjewadi',
        city: 'Pune',
        pincode: '411057',
        latitude: 18.5913,
        longitude: 73.7389,
        service_radius_km: 10,
        verification_status: 'PENDING',
        supports_delivery: true,
        supports_pickup: true,
        reliability_score: 80,
        is_demo: true,
        created_at: now(),
        updated_at: now()
      }
    ]);

    upsertById(this.medicine_categories, [
      { id: 'cat-01', slug: 'pain-relief-fever', name: 'Pain Relief and Fever', description: 'Analgesics, antipyretics, and NSAIDs' },
      { id: 'cat-02', slug: 'antibiotics', name: 'Antibiotics', description: 'Antibacterial and antimicrobial formulations' },
      { id: 'cat-03', slug: 'cold-cough-allergy', name: 'Cold, Cough and Allergy', description: 'Antihistamines, antitussives, and expectorants' },
      { id: 'cat-04', slug: 'diabetes', name: 'Diabetes', description: 'Oral hypoglycemics and insulin therapies' },
      { id: 'cat-05', slug: 'cardiovascular', name: 'Blood Pressure and Cardiovascular', description: 'Antihypertensives, statins, and antiplatelets' },
      { id: 'cat-06', slug: 'gastrointestinal', name: 'Gastrointestinal', description: 'PPIs, antacids, antiemetics, and ORS' },
      { id: 'cat-07', slug: 'vitamins-supplements', name: 'Vitamins and Supplements', description: 'Micronutrients, calcium, iron, and multivitamins' },
      { id: 'cat-08', slug: 'dermatology', name: 'Dermatology', description: 'Topical antifungals, antibacterials, and emollients' },
      { id: 'cat-09', slug: 'eye-ear-care', name: 'Eye and Ear Care', description: 'Ophthalmic and otic sterile drops' },
      { id: 'cat-10', slug: 'respiratory', name: 'Respiratory', description: 'Bronchodilator inhalers and leukotriene modifiers' },
      { id: 'cat-11', slug: 'neurology', name: 'Neurology', description: 'Neuropathic pain, migraine, and anticonvulsants' },
      { id: 'cat-12', slug: 'other-general', name: 'Other Prescription and OTC Medicines', description: 'Thyroid, hormonal, and general care' }
    ]);

    upsertById(this.medicines, [
      {
        id: '44444444-4444-4444-8444-444444444401',
        name: 'Paracetamol 650',
        normalized_name: 'paracetamol 650',
        brand_name: 'JanAushadhi Paracetamol 650',
        generic_name: 'Paracetamol',
        active_ingredients: ['Paracetamol 650mg'],
        category: 'Pain Relief and Fever',
        dosage_form: 'Tablet',
        strength: '650mg',
        unit: 'strips',
        manufacturer: 'PMBJP JanAushadhi / Micro Labs',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-PCM-650-TAB',
        barcode: '8901111000011',
        requires_prescription: false,
        reference_price: 30,
        data_source: 'NPPA_PMBJP_REFERENCE',
        is_verified_catalogue: true,
        synonyms: [
          'paracetamol', 'acetaminophen', 'pcm', 'pcm 650', 'para 650', 'paracetmol', 'paracitamol', 'calpol 650', 'p650',
          'पॅरासिटामॉल', 'पैरासिटामोल', 'પેરાસિટામોલ', 'பாராசிட்டமால்', 'పారాసిటమాల్', 'প্যারাসিটামল', 'ಪ್ಯಾರಾಸಿಟಮಾಲ್', 'പാരസെറ്റമോൾ', 'ਪੈਰਾਸੀਟਾਮੋਲ', 'پیراسیٹامول', 'ପାରାସିଟାମଲ୍', 'পেৰাচিটামল'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444411',
        name: 'Dolo 650',
        normalized_name: 'dolo 650',
        brand_name: 'Dolo 650',
        generic_name: 'Paracetamol',
        active_ingredients: ['Paracetamol 650mg'],
        category: 'Pain Relief and Fever',
        dosage_form: 'Tablet',
        strength: '650mg',
        unit: 'strips',
        manufacturer: 'Micro Labs Ltd',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-DOLO-650-TAB',
        barcode: '8901111000110',
        requires_prescription: false,
        reference_price: 33,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: [
          'dolo', 'dolo650', 'dolo 650mg', 'dolo tablet', 'डोलो', 'डोलो ६५०', 'डोलो 650', 'ડોલો 650', 'டோலோ 650', 'డోలో 650', 'ডोलो 650', 'ಡೋಲೋ 650', 'ഡോളോ 650', 'ਡੋਲੋ 650'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444412',
        name: 'Crocin Advance 500',
        normalized_name: 'crocin advance 500',
        brand_name: 'Crocin Advance',
        generic_name: 'Paracetamol',
        active_ingredients: ['Paracetamol 500mg'],
        category: 'Pain Relief and Fever',
        dosage_form: 'Tablet',
        strength: '500mg',
        unit: 'strips',
        manufacturer: 'GSK Consumer Healthcare',
        pack_size: '20 Tablets per Strip',
        sku: 'SKU-CROCIN-500-TAB',
        barcode: '8901111000127',
        requires_prescription: false,
        reference_price: 20,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: [
          'crocin', 'crocin 500', 'paracetamol 500', 'pcm 500', 'calpol 500', 'क्रोसिन', 'क्रोसिन ५००', 'ક્રોસિન', 'குரோசின்', 'క్రోసిన్'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444413',
        name: 'Ibuprofen 400 (Brufen)',
        normalized_name: 'ibuprofen 400',
        brand_name: 'Brufen 400',
        generic_name: 'Ibuprofen',
        active_ingredients: ['Ibuprofen 400mg'],
        category: 'Pain Relief and Fever',
        dosage_form: 'Tablet',
        strength: '400mg',
        unit: 'strips',
        manufacturer: 'Abbott India Ltd',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-IBU-400-TAB',
        barcode: '8901111000134',
        requires_prescription: false,
        reference_price: 25,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'ibuprofen', 'brufen', 'brufen 400', 'ibugesic', 'ibu 400', 'आयबुप्रोफेन', 'इबुप्रोफेन', 'ब्रुफेन', 'આઇબુપ્રોફેન', 'இबुபுரோபென்', 'ఇబుప్రోఫెన్'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444414',
        name: 'Combiflam Tablet',
        normalized_name: 'combiflam tablet',
        brand_name: 'Combiflam',
        generic_name: 'Ibuprofen + Paracetamol',
        active_ingredients: ['Ibuprofen 400mg', 'Paracetamol 325mg'],
        category: 'Pain Relief and Fever',
        dosage_form: 'Tablet',
        strength: '400mg+325mg',
        unit: 'strips',
        manufacturer: 'Sanofi India Ltd',
        pack_size: '20 Tablets per Strip',
        sku: 'SKU-COMBIFLAM-TAB',
        barcode: '8901111000141',
        requires_prescription: false,
        reference_price: 42,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: ['combiflam', 'कॉम्बिफ्लॅम', 'कॉम्बीफ्लेम', 'કોમ્બિફ્લામ', 'காம்பிஃப்ளாம்', 'కాంబిఫ్లామ్'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444402',
        name: 'Amoxicillin 500',
        normalized_name: 'amoxicillin 500',
        brand_name: 'Mox 500 / Novamox 500',
        generic_name: 'Amoxicillin Trihydrate',
        active_ingredients: ['Amoxicillin 500mg'],
        category: 'Antibiotics',
        dosage_form: 'Capsule',
        strength: '500mg',
        unit: 'strips',
        manufacturer: 'Sun Pharmaceutical Industries',
        pack_size: '10 Capsules per Strip',
        sku: 'SKU-AMOX-500-CAP',
        barcode: '8901111000028',
        requires_prescription: true,
        reference_price: 110,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'amoxicillin', 'amoxycillin', 'mox 500', 'novamox', 'amox 500', 'amoxil', 'अमॉक्सिसिलिन', 'एमोक्सिसिलिन', 'મોक्स 500', 'અમોક્સિસિલિન', 'அமோக்சிசிலின்', 'అమోక్సిసిలిన్', 'অ্যামোক্সিসিলিন'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444415',
        name: 'Augmentin 625 Duo',
        normalized_name: 'augmentin 625 duo',
        brand_name: 'Augmentin 625 Duo',
        generic_name: 'Amoxicillin + Clavulanic Acid',
        active_ingredients: ['Amoxicillin 500mg', 'Clavulanic Acid 125mg'],
        category: 'Antibiotics',
        dosage_form: 'Tablet',
        strength: '625mg',
        unit: 'strips',
        manufacturer: 'GlaxoSmithKline Pharmaceuticals',
        pack_size: '10 Tablets per Strip',
        sku: 'SKU-AUG-625-TAB',
        barcode: '8901111000158',
        requires_prescription: true,
        reference_price: 201,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'augmentin', 'augmentin 625', 'amoxyclav 625', 'moxikind cv 625', 'clavam 625', 'ऑगमेंटिन', 'ऑगमेंटिन 625', 'ઓગમેન્ટિન 625', 'ஆக்மென்டின் 625', 'ఆగ్మెంటిన్ 625'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444407',
        name: 'Azithromycin 500',
        normalized_name: 'azithromycin 500',
        brand_name: 'Azee 500 / Azithral 500',
        generic_name: 'Azithromycin',
        active_ingredients: ['Azithromycin 500mg'],
        category: 'Antibiotics',
        dosage_form: 'Tablet',
        strength: '500mg',
        unit: 'strips',
        manufacturer: 'Cipla Ltd / Alembic Pharma',
        pack_size: '5 Tablets per Strip',
        sku: 'SKU-AZI-500-TAB',
        barcode: '8901111000073',
        requires_prescription: true,
        reference_price: 125,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'azithromycin', 'azee 500', 'azithral 500', 'azee', 'azithral', 'azithro 500', 'अझिथ्रोमायसिन', 'एज़िथ्रोमाइसिन', 'अझी 500', 'એઝિથ્રોમાઇસિન', 'அசித்ரோமைசின்', 'అజిత్రోమైసిన్', 'অ্যাজিথ্রোমাইসিন'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444416',
        name: 'Ciprofloxacin 500 (Ciplox)',
        normalized_name: 'ciprofloxacin 500',
        brand_name: 'Ciplox 500',
        generic_name: 'Ciprofloxacin Hydrochloride',
        active_ingredients: ['Ciprofloxacin 500mg'],
        category: 'Antibiotics',
        dosage_form: 'Tablet',
        strength: '500mg',
        unit: 'strips',
        manufacturer: 'Cipla Ltd',
        pack_size: '10 Tablets per Strip',
        sku: 'SKU-CIPRO-500-TAB',
        barcode: '8901111000165',
        requires_prescription: true,
        reference_price: 48,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: ['ciprofloxacin', 'ciplox', 'ciplox 500', 'cipro 500', 'सिप्रोफ्लोक्सासिन', 'सिप्लॉक्स'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444405',
        name: 'Cetirizine 10',
        normalized_name: 'cetirizine 10',
        brand_name: 'Cetzine 10 / Okacet',
        generic_name: 'Cetirizine Hydrochloride',
        active_ingredients: ['Cetirizine 10mg'],
        category: 'Cold, Cough and Allergy',
        dosage_form: 'Tablet',
        strength: '10mg',
        unit: 'strips',
        manufacturer: 'Cipla Ltd / Dr. Reddy’s',
        pack_size: '10 Tablets per Strip',
        sku: 'SKU-CET-10-TAB',
        barcode: '8901111000059',
        requires_prescription: false,
        reference_price: 22,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'cetirizine', 'cetrizine', 'cetzine', 'okacet', 'alerid', 'cetirizine 10mg', 'सेटिरीझिन', 'सेट्रिज़िन', 'ओकासेट', 'સેટિરીઝિન', 'செட்டிரிசின்', 'సెటిరిజిన్', 'সেটিরিজিন'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444417',
        name: 'Allegra 120 (Fexofenadine)',
        normalized_name: 'allegra 120',
        brand_name: 'Allegra 120',
        generic_name: 'Fexofenadine Hydrochloride',
        active_ingredients: ['Fexofenadine 120mg'],
        category: 'Cold, Cough and Allergy',
        dosage_form: 'Tablet',
        strength: '120mg',
        unit: 'strips',
        manufacturer: 'Sanofi India Ltd',
        pack_size: '10 Tablets per Strip',
        sku: 'SKU-ALLEGRA-120-TAB',
        barcode: '8901111000172',
        requires_prescription: false,
        reference_price: 218,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: ['allegra', 'allegra 120', 'fexofenadine', 'fexo 120', 'अलेग्रा', 'फेक्सोफेनाडाइन', 'એલેગ્રા'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444410',
        name: 'Cough Relief Syrup',
        normalized_name: 'cough relief syrup',
        brand_name: 'Ascoril / Benadryl DR',
        generic_name: 'Dextromethorphan + Chlorpheniramine',
        active_ingredients: ['Dextromethorphan 10mg', 'Chlorpheniramine 2mg'],
        category: 'Cold, Cough and Allergy',
        dosage_form: 'Syrup',
        strength: '100ml',
        unit: 'bottles',
        manufacturer: 'Glenmark / JNTL Consumer Health',
        pack_size: '100ml Bottle',
        sku: 'SKU-COUGH-100-SYR',
        barcode: '8901111000103',
        requires_prescription: false,
        reference_price: 90,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: [
          'cough syrup', 'benadryl', 'ascoril', 'grilinctus', 'corex dx', 'खोकला सिरप', 'खांसी का सिरप', 'कफ सिरप', 'ઉધરસ સિરપ', 'இருமல் மருந்து', 'దగ్గు మందు'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444403',
        name: 'Metformin 500',
        normalized_name: 'metformin 500',
        brand_name: 'Glycomet 500 / Glucophage',
        generic_name: 'Metformin Hydrochloride',
        active_ingredients: ['Metformin 500mg'],
        category: 'Diabetes',
        dosage_form: 'Tablet',
        strength: '500mg',
        unit: 'strips',
        manufacturer: 'USV Pvt Ltd',
        pack_size: '20 Tablets per Strip',
        sku: 'SKU-MET-500-TAB',
        barcode: '8901111000035',
        requires_prescription: true,
        reference_price: 45,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'metformin', 'glycomet', 'glycomet 500', 'metsmall 500', 'glucophage', 'मेटफॉर्मिन', 'ग्लायकोमेट', 'ग्लाइकोमेट', 'મેટફોર્મિન', 'மெட்ஃபார்மின்', 'మెట్‌ఫార్మిన్', 'মেটফরমিন'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444418',
        name: 'Glimepiride 2mg (Amaryl)',
        normalized_name: 'glimepiride 2mg',
        brand_name: 'Amaryl 2mg / Azulix 2',
        generic_name: 'Glimepiride',
        active_ingredients: ['Glimepiride 2mg'],
        category: 'Diabetes',
        dosage_form: 'Tablet',
        strength: '2mg',
        unit: 'strips',
        manufacturer: 'Sanofi India / Torrent Pharma',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-GLIM-2-TAB',
        barcode: '8901111000189',
        requires_prescription: true,
        reference_price: 68,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: ['glimepiride', 'amaryl', 'amaryl 2', 'gp 2', 'ग्लिमेपिराइड', 'अमॅरिल'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444404',
        name: 'Amlodipine 5',
        normalized_name: 'amlodipine 5',
        brand_name: 'Amlokind 5 / Stamlo 5',
        generic_name: 'Amlodipine Besylate',
        active_ingredients: ['Amlodipine 5mg'],
        category: 'Blood Pressure and Cardiovascular',
        dosage_form: 'Tablet',
        strength: '5mg',
        unit: 'strips',
        manufacturer: 'Mankind Pharma / Dr. Reddy’s',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-AMLO-5-TAB',
        barcode: '8901111000042',
        requires_prescription: true,
        reference_price: 55,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'amlodipine', 'amlokind 5', 'stamlo 5', 'amlopres 5', 'amlong 5', 'अम्लोडिपिन', 'एम्लोडिपिन', 'अम्लोकाइंड', 'એમ્લોડિપિન', 'அம்லோடிபின்', 'అమ్లోడిపైన్'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444419',
        name: 'Telmisartan 40 (Telma 40)',
        normalized_name: 'telmisartan 40',
        brand_name: 'Telma 40 / Telmikind 40',
        generic_name: 'Telmisartan',
        active_ingredients: ['Telmisartan 40mg'],
        category: 'Blood Pressure and Cardiovascular',
        dosage_form: 'Tablet',
        strength: '40mg',
        unit: 'strips',
        manufacturer: 'Glenmark Pharmaceuticals',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-TELMA-40-TAB',
        barcode: '8901111000196',
        requires_prescription: true,
        reference_price: 112,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'telmisartan', 'telma 40', 'telma', 'telmikind 40', 'telvas 40', 'टेल्मिसार्टन', 'टेल्मा 40', 'टेल्मा ४०', 'ટેલ્મા 40', 'டெல்மா 40', 'టెల్మా 40'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444409',
        name: 'Atorvastatin 10',
        normalized_name: 'atorvastatin 10',
        brand_name: 'Atorva 10 / Lipitor 10',
        generic_name: 'Atorvastatin Calcium',
        active_ingredients: ['Atorvastatin 10mg'],
        category: 'Blood Pressure and Cardiovascular',
        dosage_form: 'Tablet',
        strength: '10mg',
        unit: 'strips',
        manufacturer: 'Zydus Cadila',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-ATOR-10-TAB',
        barcode: '8901111000097',
        requires_prescription: true,
        reference_price: 95,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'atorvastatin', 'atorva 10', 'atorva', 'lipvas 10', 'storvas 10', 'अटोरव्हास्टॅटिन', 'एटोरवास्टेटिन', 'अटोरवा 10'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444420',
        name: 'Ecosprin 75 (Aspirin)',
        normalized_name: 'ecosprin 75',
        brand_name: 'Ecosprin 75',
        generic_name: 'Aspirin (Acetylsalicylic Acid)',
        active_ingredients: ['Aspirin 75mg'],
        category: 'Blood Pressure and Cardiovascular',
        dosage_form: 'Tablet',
        strength: '75mg',
        unit: 'strips',
        manufacturer: 'USV Pvt Ltd',
        pack_size: '14 Tablets per Strip',
        sku: 'SKU-ECOSPRIN-75-TAB',
        barcode: '8901111000202',
        requires_prescription: true,
        reference_price: 12,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: ['ecosprin', 'ecosprin 75', 'aspirin 75', 'इकोस्प्रिन', 'एस्पिरिन'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444406',
        name: 'Pantoprazole 40',
        normalized_name: 'pantoprazole 40',
        brand_name: 'Pan 40 / Pantocid 40',
        generic_name: 'Pantoprazole Sodium',
        active_ingredients: ['Pantoprazole 40mg'],
        category: 'Gastrointestinal',
        dosage_form: 'Tablet',
        strength: '40mg',
        unit: 'strips',
        manufacturer: 'Alkem Laboratories / Sun Pharma',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-PAN-40-TAB',
        barcode: '8901111000066',
        requires_prescription: false,
        reference_price: 85,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'pantoprazole', 'pan 40', 'pan40', 'pantocid 40', 'pantop 40', 'पँटोप्राझोल', 'पैंटोप्राजोल', 'पॅन ४०', 'पैन 40', 'પેન્ટોપ્રાઝોલ', 'பான் 40', 'పాన్ 40', 'প্যান 40'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444421',
        name: 'Omeprazole 20 (Omez)',
        normalized_name: 'omeprazole 20',
        brand_name: 'Omez 20',
        generic_name: 'Omeprazole',
        active_ingredients: ['Omeprazole 20mg'],
        category: 'Gastrointestinal',
        dosage_form: 'Capsule',
        strength: '20mg',
        unit: 'strips',
        manufacturer: 'Dr. Reddy’s Laboratories',
        pack_size: '15 Capsules per Strip',
        sku: 'SKU-OMEZ-20-CAP',
        barcode: '8901111000219',
        requires_prescription: false,
        reference_price: 62,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: ['omeprazole', 'omez', 'omez 20', 'ओमेप्राझोल', 'ओमेज', 'ओमेज़ 20'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444408',
        name: 'ORS Electrolyte Sachet',
        normalized_name: 'ors electrolyte sachet',
        brand_name: 'Electral / WHO ORS',
        generic_name: 'Oral Rehydration Salts',
        active_ingredients: ['Sodium Chloride', 'Potassium Chloride', 'Sodium Citrate', 'Dextrose'],
        category: 'Gastrointestinal',
        dosage_form: 'Powder',
        strength: '21g',
        unit: 'packs',
        manufacturer: 'FDC Ltd / PMBJP',
        pack_size: '21.8g Sachet',
        sku: 'SKU-ORS-21-PK',
        barcode: '8901111000080',
        requires_prescription: false,
        reference_price: 20,
        data_source: 'WHO_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'ors', 'electral', 'electral powder', 'oral rehydration salts', 'ओआरएस', 'इलेक्ट्रल', 'ઓઆરએસ', 'ஓஆர்எஸ்', 'ఓఆర్ఎస్', 'ওআরএস'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444422',
        name: 'Shelcal 500 (Calcium + Vitamin D3)',
        normalized_name: 'shelcal 500',
        brand_name: 'Shelcal 500',
        generic_name: 'Calcium + Vitamin D3',
        active_ingredients: ['Elemental Calcium 500mg', 'Vitamin D3 250 IU'],
        category: 'Vitamins and Supplements',
        dosage_form: 'Tablet',
        strength: '500mg+250IU',
        unit: 'strips',
        manufacturer: 'Torrent Pharmaceuticals',
        pack_size: '15 Tablets per Strip',
        sku: 'SKU-SHELCAL-500-TAB',
        barcode: '8901111000226',
        requires_prescription: false,
        reference_price: 132,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: [
          'shelcal', 'shelcal 500', 'calcium tablet', 'calcium d3', 'cipcal 500', 'शेलकॅल', 'कैल्शियम', 'कॅल्शियम', 'શેલκαλ 500', 'கால்சியம்', 'కాల్షియం'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444423',
        name: 'Becosules Capsule (Vitamin B-Complex + C)',
        normalized_name: 'becosules capsule',
        brand_name: 'Becosules',
        generic_name: 'Vitamin B-Complex with Vitamin C',
        active_ingredients: ['Vitamin B1', 'B2', 'B3', 'B6', 'B12', 'Folic Acid', 'Vitamin C 150mg'],
        category: 'Vitamins and Supplements',
        dosage_form: 'Capsule',
        strength: 'Standard Multivitamin',
        unit: 'strips',
        manufacturer: 'Pfizer Ltd',
        pack_size: '20 Capsules per Strip',
        sku: 'SKU-BECOSULES-CAP',
        barcode: '8901111000233',
        requires_prescription: false,
        reference_price: 55,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: ['becosules', 'b complex', 'vitamin b complex', 'बिकोसुल्स', 'बी कॉम्प्लेक्स'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444424',
        name: 'Limcee 500 (Vitamin C Chewable)',
        normalized_name: 'limcee 500',
        brand_name: 'Limcee 500',
        generic_name: 'Ascorbic Acid (Vitamin C)',
        active_ingredients: ['Ascorbic Acid 500mg'],
        category: 'Vitamins and Supplements',
        dosage_form: 'Tablet',
        strength: '500mg',
        unit: 'strips',
        manufacturer: 'Abbott Healthcare',
        pack_size: '15 Chewable Tablets per Strip',
        sku: 'SKU-LIMCEE-500-TAB',
        barcode: '8901111000240',
        requires_prescription: false,
        reference_price: 25,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: ['limcee', 'limcee 500', 'vitamin c', 'celin 500', 'लिम्सी', 'व्हिटॅमिन सी', 'विटामिन सी'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444425',
        name: 'Clotrimazole 1% Cream (Candid)',
        normalized_name: 'clotrimazole 1 cream',
        brand_name: 'Candid Cream',
        generic_name: 'Clotrimazole',
        active_ingredients: ['Clotrimazole 1% w/w'],
        category: 'Dermatology',
        dosage_form: 'Cream',
        strength: '1% w/w (20g)',
        unit: 'tubes',
        manufacturer: 'Glenmark Pharmaceuticals',
        pack_size: '20g Tube',
        sku: 'SKU-CANDID-20-CRM',
        barcode: '8901111000257',
        requires_prescription: false,
        reference_price: 105,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: ['clotrimazole', 'candid cream', 'candid', 'antifungal cream', 'कँडिड क्रीम', 'क्लोट्रिमाझोल'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444426',
        name: 'Betadine 5% Ointment (Povidone Iodine)',
        normalized_name: 'betadine 5 ointment',
        brand_name: 'Betadine Ointment',
        generic_name: 'Povidone Iodine',
        active_ingredients: ['Povidone Iodine 5% w/w'],
        category: 'Dermatology',
        dosage_form: 'Ointment',
        strength: '5% w/w (20g)',
        unit: 'tubes',
        manufacturer: 'Win-Medicare Pvt Ltd',
        pack_size: '20g Tube',
        sku: 'SKU-BETADINE-20-OINT',
        barcode: '8901111000264',
        requires_prescription: false,
        reference_price: 128,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: ['betadine', 'povidone iodine', 'cioladine', 'बेटाडीन', 'बेटाडाइन मलहम'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444427',
        name: 'Moxifloxacin 0.5% Eye Drops (Milflox)',
        normalized_name: 'moxifloxacin 0.5 eye drops',
        brand_name: 'Milflox / Vigamox Eye Drops',
        generic_name: 'Moxifloxacin Ophthalmic Solution',
        active_ingredients: ['Moxifloxacin 0.5% w/v'],
        category: 'Eye and Ear Care',
        dosage_form: 'Drops',
        strength: '0.5% w/v (5ml)',
        unit: 'bottles',
        manufacturer: 'Sunways / Novartis',
        pack_size: '5ml Sterile Vial',
        sku: 'SKU-MILFLOX-5-DRP',
        barcode: '8901111000271',
        requires_prescription: true,
        reference_price: 145,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: ['moxifloxacin eye drops', 'milflox', 'vigamox', 'mahaflox', 'मॉक्सिफ्लोक्सासिन आय ड्रॉप्स', 'मिलफ्लॉक्स'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444428',
        name: 'Refresh Tears Lubricant Eye Drops',
        normalized_name: 'refresh tears eye drops',
        brand_name: 'Refresh Tears',
        generic_name: 'Carboxymethylcellulose Sodium',
        active_ingredients: ['Carboxymethylcellulose 0.5% w/v'],
        category: 'Eye and Ear Care',
        dosage_form: 'Drops',
        strength: '0.5% w/v (10ml)',
        unit: 'bottles',
        manufacturer: 'Allergan India',
        pack_size: '10ml Dropper Bottle',
        sku: 'SKU-REFRESH-10-DRP',
        barcode: '8901111000288',
        requires_prescription: false,
        reference_price: 152,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: ['refresh tears', 'cmc eye drops', 'carboxymethylcellulose', 'रिफ्रेश टियर्स', 'डोळ्यांचे ड्रॉप्स'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444429',
        name: 'Asthalin 100mcg Inhaler (Salbutamol)',
        normalized_name: 'asthalin 100mcg inhaler',
        brand_name: 'Asthalin Inhaler',
        generic_name: 'Salbutamol (Albuterol)',
        active_ingredients: ['Salbutamol 100mcg per actuation'],
        category: 'Respiratory',
        dosage_form: 'Inhaler',
        strength: '100mcg (200 MD)',
        unit: 'inhalers',
        manufacturer: 'Cipla Ltd',
        pack_size: '200 Metered Doses',
        sku: 'SKU-ASTHALIN-INH',
        barcode: '8901111000295',
        requires_prescription: true,
        reference_price: 148,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'asthalin', 'asthalin inhaler', 'salbutamol', 'salbutamol inhaler', 'ventolin', 'अस्थालिन', 'अस्थालिन इनहेलर', 'साल्बुटामोल', 'અસ્થાલિન', 'அஸ்தலின்', 'ఆస్థలిన్'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444430',
        name: 'Montair LC (Montelukast + Levocetirizine)',
        normalized_name: 'montair lc',
        brand_name: 'Montair LC / Montek LC',
        generic_name: 'Montelukast + Levocetirizine',
        active_ingredients: ['Montelukast 10mg', 'Levocetirizine 5mg'],
        category: 'Respiratory',
        dosage_form: 'Tablet',
        strength: '10mg+5mg',
        unit: 'strips',
        manufacturer: 'Cipla Ltd / Sun Pharma',
        pack_size: '10 Tablets per Strip',
        sku: 'SKU-MONTAIR-LC-TAB',
        barcode: '8901111000301',
        requires_prescription: true,
        reference_price: 195,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: [
          'montair lc', 'montek lc', 'montelukast', 'levocetirizine', 'मॉन्टेर एलसी', 'मोंटेयर एलसी', 'मॉन्टेक एलसी'
        ],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444431',
        name: 'Pregabalin 75 + Methylcobalamin (Pregabalin NT)',
        normalized_name: 'pregabalin 75',
        brand_name: 'Pregabid M 75 / Lyrica 75',
        generic_name: 'Pregabalin + Methylcobalamin',
        active_ingredients: ['Pregabalin 75mg', 'Methylcobalamin 750mcg'],
        category: 'Neurology',
        dosage_form: 'Capsule',
        strength: '75mg',
        unit: 'strips',
        manufacturer: 'Intas Pharmaceuticals',
        pack_size: '10 Capsules per Strip',
        sku: 'SKU-PREGA-75-CAP',
        barcode: '8901111000318',
        requires_prescription: true,
        reference_price: 165,
        data_source: 'CDSCO_LICENSED_BRAND',
        is_verified_catalogue: true,
        synonyms: ['pregabalin', 'pregabid 75', 'lyrica 75', 'प्रिगाबालिन'],
        created_at: now(),
        updated_at: now()
      },
      {
        id: '44444444-4444-4444-8444-444444444432',
        name: 'Thyronorm 50mcg (Levothyroxine)',
        normalized_name: 'thyronorm 50mcg',
        brand_name: 'Thyronorm 50 / Eltroxin 50',
        generic_name: 'Levothyroxine Sodium',
        active_ingredients: ['Levothyroxine Sodium 50mcg'],
        category: 'Other Prescription and OTC Medicines',
        dosage_form: 'Tablet',
        strength: '50mcg',
        unit: 'bottles',
        manufacturer: 'Abbott India Ltd',
        pack_size: '120 Tablets Bottle',
        sku: 'SKU-THYRO-50-BTL',
        barcode: '8901111000325',
        requires_prescription: true,
        reference_price: 158,
        data_source: 'NPPA_NLEM_CATALOGUE',
        is_verified_catalogue: true,
        synonyms: [
          'thyronorm', 'thyronorm 50', 'eltroxin', 'levothyroxine', 'थायरोनॉर्म', 'थायरॉनॉर्म ५०', 'થાયરોનોર્મ'
        ],
        created_at: now(),
        updated_at: now()
      }
    ]);

    // Merge imported records from database/indian_medicine_data.csv (generated by server/scripts/importMedicines.ts)
    if (fs.existsSync(IMPORTED_SEED_PATH)) {
      try {
        const importedList = JSON.parse(fs.readFileSync(IMPORTED_SEED_PATH, 'utf8')) as Array<Record<string, unknown>>;
        const existingIds = new Set(this.medicines.map((m) => m.id));
        const existingNames = new Set(this.medicines.map((m) => (m.normalized_name || m.name).toLowerCase()));
        for (const item of importedList) {
          const itemId = String(item.id || '');
          const normName = String(item.normalized_name || item.name || '').toLowerCase();
          if (!itemId || existingIds.has(itemId) || existingNames.has(normName)) continue;
          existingIds.add(itemId);
          existingNames.add(normName);
          this.medicines.push({
            id: itemId,
            medicine_name: String(item.medicine_name || item.name),
            name: String(item.name || item.medicine_name),
            normalized_name: normName,
            brand_name: item.brand_name ? String(item.brand_name) : undefined,
            generic_name: String(item.generic_name || item.name),
            composition: item.composition ? String(item.composition) : undefined,
            active_ingredients: item.composition ? [String(item.composition)] : [],
            category: String(item.category || 'allopathy'),
            dosage_form: String(item.dosage_form || 'Tablet'),
            strength: String(item.strength || 'Standard'),
            packaging: item.packaging ? String(item.packaging) : undefined,
            pack_size: item.packaging ? String(item.packaging) : 'Standard Pack',
            unit: String(item.unit || 'strips'),
            manufacturer: item.manufacturer ? String(item.manufacturer) : undefined,
            description: item.description ? String(item.description) : undefined,
            source: String(item.source || 'indian_medicine_data.csv'),
            source_row_id: item.source_row_id ? String(item.source_row_id) : undefined,
            requires_prescription: Boolean(item.requires_prescription),
            reference_price: Number(item.reference_price ?? 0),
            data_source: 'indian_medicine_data.csv',
            is_verified_catalogue: true,
            synonyms: [
              normName,
              String(item.brand_name || '').toLowerCase(),
              String(item.generic_name || '').toLowerCase()
            ].filter(Boolean),
            created_at: now(),
            updated_at: now()
          });
        }
      } catch {
        // Ignore if file is still being written
      }
    }

    upsertById(this.inventory, [
      { id: '55555555-5555-4555-8555-555555555501', vendor_id: '33333333-3333-4333-8333-333333333301', medicine_id: '44444444-4444-4444-8444-444444444401', stock_quantity: 120, unit_price: 26, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555502', vendor_id: '33333333-3333-4333-8333-333333333302', medicine_id: '44444444-4444-4444-8444-444444444401', stock_quantity: 80, unit_price: 29, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555503', vendor_id: '33333333-3333-4333-8333-333333333303', medicine_id: '44444444-4444-4444-8444-444444444401', stock_quantity: 60, unit_price: 30, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555504', vendor_id: '33333333-3333-4333-8333-333333333301', medicine_id: '44444444-4444-4444-8444-444444444402', stock_quantity: 45, unit_price: 98, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555505', vendor_id: '33333333-3333-4333-8333-333333333302', medicine_id: '44444444-4444-4444-8444-444444444403', stock_quantity: 90, unit_price: 42, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555506', vendor_id: '33333333-3333-4333-8333-333333333303', medicine_id: '44444444-4444-4444-8444-444444444405', stock_quantity: 150, unit_price: 20, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555507', vendor_id: '33333333-3333-4333-8333-333333333304', medicine_id: '44444444-4444-4444-8444-444444444408', stock_quantity: 200, unit_price: 18, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555508', vendor_id: '33333333-3333-4333-8333-333333333301', medicine_id: '44444444-4444-4444-8444-444444444411', stock_quantity: 110, unit_price: 31, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555509', vendor_id: '33333333-3333-4333-8333-333333333302', medicine_id: '44444444-4444-4444-8444-444444444411', stock_quantity: 75, unit_price: 32, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555510', vendor_id: '33333333-3333-4333-8333-333333333301', medicine_id: '44444444-4444-4444-8444-444444444406', stock_quantity: 85, unit_price: 78, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555511', vendor_id: '33333333-3333-4333-8333-333333333302', medicine_id: '44444444-4444-4444-8444-444444444407', stock_quantity: 40, unit_price: 118, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555512', vendor_id: '33333333-3333-4333-8333-333333333303', medicine_id: '44444444-4444-4444-8444-444444444415', stock_quantity: 35, unit_price: 192, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555513', vendor_id: '33333333-3333-4333-8333-333333333301', medicine_id: '44444444-4444-4444-8444-444444444419', stock_quantity: 65, unit_price: 105, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555514', vendor_id: '33333333-3333-4333-8333-333333333303', medicine_id: '44444444-4444-4444-8444-444444444422', stock_quantity: 95, unit_price: 125, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() },
      { id: '55555555-5555-4555-8555-555555555515', vendor_id: '33333333-3333-4333-8333-333333333302', medicine_id: '44444444-4444-4444-8444-444444444429', stock_quantity: 30, unit_price: 142, is_available: true, last_confirmed_at: now(), created_at: now(), updated_at: now() }
    ]);

    upsertById(this.hospitals, [
      {
        id: '66666666-6666-4666-8666-666666666601',
        name: 'Aditya Care Multispecialty Hospital (DEMO)',
        area: 'Thergaon',
        city: 'Pune',
        address: 'Aditya Birla Marg, Thergaon, Pune 411033',
        phone: '+912066001100',
        latitude: 18.6251,
        longitude: 73.7745,
        specialties: ['General Medicine', 'Cardiology', 'Pediatrics', 'Emergency'],
        facilities: ['24x7 Emergency', 'ICU', 'Blood Bank', 'Pharmacy', 'Diagnostics'],
        is_verified: true,
        is_demo: true,
        created_at: now()
      },
      {
        id: '66666666-6666-4666-8666-666666666602',
        name: 'Lifepoint Super Specialty Clinic & Hospital (DEMO)',
        area: 'Wakad',
        city: 'Pune',
        address: 'Sayaji Hotel Chowk, Wakad, Pune 411057',
        phone: '+912066002200',
        latitude: 18.5993,
        longitude: 73.7510,
        specialties: ['Orthopedics', 'Gynecology', 'General Medicine', 'Dermatology'],
        facilities: ['24x7 Emergency', 'X-Ray', 'Pathology', 'Ambulance'],
        is_verified: true,
        is_demo: true,
        created_at: now()
      },
      {
        id: '66666666-6666-4666-8666-666666666603',
        name: 'Lotus Civic Hospital Pimple Saudagar (DEMO)',
        area: 'Pimple Saudagar',
        city: 'Pune',
        address: 'Near Kokane Chowk, Pimple Saudagar, Pune 411027',
        phone: '+912066003300',
        latitude: 18.5961,
        longitude: 73.7942,
        specialties: ['Pediatrics', 'General Medicine', 'ENT'],
        facilities: ['OPD', 'Vaccination Center', 'Pharmacy'],
        is_verified: true,
        is_demo: true,
        created_at: now()
      }
    ]);

    upsertById(this.doctors, [
      {
        id: '77777777-7777-4777-8777-777777777701',
        hospital_id: '66666666-6666-4666-8666-666666666601',
        full_name: 'Dr. Priya Kulkarni (DEMO)',
        specialty: 'General Medicine',
        qualifications: 'MBBS, MD (Internal Medicine)',
        registration_number: 'MMC-DEMO-2014-8821',
        is_registration_verified: true,
        languages: ['mr', 'hi', 'en'],
        consultation_fee: 400,
        available_slots: ['10:00 AM', '11:30 AM', '05:00 PM'],
        supports_teleconsultation: true,
        is_demo: true,
        created_at: now()
      },
      {
        id: '77777777-7777-4777-8777-777777777702',
        hospital_id: '66666666-6666-4666-8666-666666666601',
        full_name: 'Dr. Rajeshwar Patil (DEMO)',
        specialty: 'Cardiology',
        qualifications: 'MBBS, MD, DM (Cardiology)',
        registration_number: 'MMC-DEMO-2010-4410',
        is_registration_verified: true,
        languages: ['mr', 'hi', 'en'],
        consultation_fee: 800,
        available_slots: ['09:30 AM', '04:00 PM'],
        supports_teleconsultation: true,
        is_demo: true,
        created_at: now()
      },
      {
        id: '77777777-7777-4777-8777-777777777703',
        hospital_id: '66666666-6666-4666-8666-666666666602',
        full_name: 'Dr. Sneha Joshi (DEMO)',
        specialty: 'Pediatrics',
        qualifications: 'MBBS, DCH, DNB (Pediatrics)',
        registration_number: 'MMC-DEMO-2016-9912',
        is_registration_verified: true,
        languages: ['mr', 'en'],
        consultation_fee: 500,
        available_slots: ['10:30 AM', '06:00 PM'],
        supports_teleconsultation: true,
        is_demo: true,
        created_at: now()
      },
      {
        id: '77777777-7777-4777-8777-777777777704',
        hospital_id: '66666666-6666-4666-8666-666666666602',
        full_name: 'Dr. Vikramaditya Sharma (DEMO)',
        specialty: 'Orthopedics',
        qualifications: 'MBBS, MS (Orthopedics)',
        registration_number: 'MMC-DEMO-2012-3109',
        is_registration_verified: true,
        languages: ['hi', 'en'],
        consultation_fee: 600,
        available_slots: ['11:00 AM', '07:00 PM'],
        supports_teleconsultation: false,
        is_demo: true,
        created_at: now()
      },
      {
        id: '77777777-7777-4777-8777-777777777705',
        hospital_id: '66666666-6666-4666-8666-666666666603',
        full_name: 'Dr. Anjali Gavhane (DEMO)',
        specialty: 'Gynecology',
        qualifications: 'MBBS, MS (OBGY)',
        registration_number: 'MMC-DEMO-2015-7741',
        is_registration_verified: true,
        languages: ['mr', 'hi', 'en'],
        consultation_fee: 550,
        available_slots: ['12:00 PM', '05:30 PM'],
        supports_teleconsultation: true,
        is_demo: true,
        created_at: now()
      }
    ]);

    upsertById(this.blood_banks, [
      {
        id: '88888888-8888-4888-8888-888888888801',
        name: 'Aditya Care Authorized Regional Blood Center (SIMULATED DEMO)',
        hospital_name: 'Aditya Care Multispecialty Hospital (DEMO)',
        area: 'Thergaon',
        city: 'Pune',
        phone: '+912066001199',
        latitude: 18.6251,
        longitude: 73.7745,
        is_verified: true,
        is_demo: true,
        last_updated_at: now(),
        inventory: {
          'A+': { WHOLE_BLOOD: 8, PRBC: 12, PLATELETS: 6, PLASMA: 10 },
          'B+': { WHOLE_BLOOD: 10, PRBC: 14, PLATELETS: 5, PLASMA: 9 },
          'O+': { WHOLE_BLOOD: 15, PRBC: 18, PLATELETS: 8, PLASMA: 12 },
          'AB+': { WHOLE_BLOOD: 4, PRBC: 6, PLATELETS: 3, PLASMA: 5 },
          'O-': { WHOLE_BLOOD: 2, PRBC: 3, PLATELETS: 1, PLASMA: 2 }
        }
      },
      {
        id: '88888888-8888-4888-8888-888888888802',
        name: 'Pimpri-Chinchwad Red Cross Blood Bank (SIMULATED DEMO)',
        hospital_name: 'PCMC Civic Medical Trust (DEMO)',
        area: 'Wakad',
        city: 'Pune',
        phone: '+912066002299',
        latitude: 18.5998,
        longitude: 73.7540,
        is_verified: true,
        is_demo: true,
        last_updated_at: now(),
        inventory: {
          'A+': { WHOLE_BLOOD: 5, PRBC: 9, PLATELETS: 4, PLASMA: 6 },
          'B+': { WHOLE_BLOOD: 7, PRBC: 11, PLATELETS: 4, PLASMA: 8 },
          'O+': { WHOLE_BLOOD: 11, PRBC: 15, PLATELETS: 7, PLASMA: 11 },
          'A-': { WHOLE_BLOOD: 2, PRBC: 2, PLATELETS: 1, PLASMA: 3 }
        }
      }
    ]);
  }

  async searchMedicines(params: {
    q?: string;
    category?: string;
    dosage_form?: string;
    strength?: string;
    limit?: number;
  }): Promise<Medicine[]> {
    const q = (params.q || '').toLowerCase().trim();
    const category = (params.category || '').toLowerCase().trim();
    const dosageForm = (params.dosage_form || '').toLowerCase().trim();
    const strength = (params.strength || '').toLowerCase().trim();
    const limit = params.limit || 100;

    // 1. Query Supabase PostgreSQL medicines table when provisioned
    if (supabaseAdmin && env.NODE_ENV !== 'test') {
      try {
        let queryBuilder = supabaseAdmin.from('medicines').select('*').limit(limit);
        if (q) {
          queryBuilder = queryBuilder.or(
            `name.ilike.%${q}%,generic_name.ilike.%${q}%,brand_name.ilike.%${q}%,composition.ilike.%${q}%`
          );
        }
        const { data, error } = await Promise.race([
          queryBuilder,
          new Promise<{ data: null; error: Error }>((resolve) =>
            setTimeout(() => resolve({ data: null, error: new Error('Supabase search timeout') }), 1500)
          )
        ]);
        if (!error && Array.isArray(data) && data.length > 0) {
          for (const row of data) {
            const idx = this.medicines.findIndex((m) => m.id === row.id);
            if (idx === -1) {
              this.medicines.push({
                ...row,
                reference_price: Number(row.reference_price ?? 0)
              });
            }
          }
        }
      } catch {
        // Fall back to loaded CSV + seeded catalogue
      }
    }

    return this.medicines
      .filter((m) => {
        if (category && !m.category.toLowerCase().includes(category)) return false;
        if (dosageForm && !m.dosage_form.toLowerCase().includes(dosageForm)) return false;
        if (strength && !m.strength.toLowerCase().includes(strength)) return false;
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          (m.medicine_name || '').toLowerCase().includes(q) ||
          (m.brand_name || '').toLowerCase().includes(q) ||
          m.generic_name.toLowerCase().includes(q) ||
          (m.composition || '').toLowerCase().includes(q) ||
          (m.manufacturer || '').toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.strength.toLowerCase().includes(q) ||
          (m.synonyms || []).some((s) => s.toLowerCase().includes(q))
        );
      })
      .slice(0, limit);
  }

  async getVendors(): Promise<Vendor[]> {
    if (supabaseAdmin && env.NODE_ENV !== 'test') {
      try {
        const { data, error } = await Promise.race([
          supabaseAdmin.from('vendors').select('*'),
          new Promise<{ data: null; error: Error }>((resolve) =>
            setTimeout(() => resolve({ data: null, error: new Error('Supabase timeout') }), 1500)
          )
        ]);
        if (!error && Array.isArray(data) && data.length > 0) {
          for (const row of data) {
            const normalized: Vendor = {
              ...row,
              latitude: Number(row.latitude),
              longitude: Number(row.longitude),
              service_radius_km: Number(row.service_radius_km ?? 10),
              reliability_score: Number(row.reliability_score ?? 90)
            };
            const idx = this.vendors.findIndex((v) => v.id === normalized.id);
            if (idx >= 0) this.vendors[idx] = normalized;
            else this.vendors.push(normalized);
          }
        }
      } catch {
        // Fallback to seeded vendors
      }
    }
    return this.vendors;
  }

  async getHospitals(): Promise<Hospital[]> {
    if (supabaseAdmin && env.NODE_ENV !== 'test') {
      try {
        const { data, error } = await Promise.race([
          supabaseAdmin.from('hospitals').select('*'),
          new Promise<{ data: null; error: Error }>((resolve) =>
            setTimeout(() => resolve({ data: null, error: new Error('Supabase timeout') }), 1500)
          )
        ]);
        if (!error && Array.isArray(data) && data.length > 0) {
          for (const row of data) {
            const normalized: Hospital = {
              ...row,
              latitude: Number(row.latitude),
              longitude: Number(row.longitude)
            };
            const idx = this.hospitals.findIndex((h) => h.id === normalized.id);
            if (idx >= 0) this.hospitals[idx] = normalized;
            else this.hospitals.push(normalized);
          }
        }
      } catch {
        // Fallback to seeded hospitals
      }
    }
    return this.hospitals;
  }

  async syncProfileLanguage(userId: string, preferred_language: 'en' | 'hi' | 'mr', full_name?: string, phone?: string) {
    if (supabaseAdmin && env.NODE_ENV !== 'test') {
      try {
        await Promise.race([
          supabaseAdmin
            .from('profiles')
            .update({
              preferred_language,
              ...(full_name ? { full_name } : {}),
              ...(phone ? { phone } : {}),
              updated_at: now()
            })
            .eq('id', userId),
          new Promise((resolve) => setTimeout(resolve, 1200))
        ]);
      } catch {
        // Fallback to in-memory update
      }
    }
  }

  syncRow(table: string, row: unknown) {
    if (supabaseAdmin && env.NODE_ENV !== 'test') {
      supabaseAdmin
        .from(table)
        .upsert(row as Record<string, unknown>, { onConflict: 'id' })
        .then(() => undefined, () => undefined);
    }
  }

  logAudit(actor_id: string | undefined, actor_role: string | undefined, action: string, entity_type: string, entity_id?: string, metadata: Record<string, unknown> = {}) {
    const entry: AuditLog = {
      id: crypto.randomUUID(),
      actor_id,
      actor_role,
      action,
      entity_type,
      entity_id,
      metadata,
      created_at: now()
    };
    this.audit_logs.unshift(entry);
    if (supabaseAdmin) {
      supabaseAdmin.from('audit_logs').insert(entry).then(() => undefined, () => undefined);
    }
    return entry;
  }
}

export const db = new DatabaseAdapter();
