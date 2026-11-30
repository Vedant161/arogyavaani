import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  full_name: z.string().min(2).max(120),
  phone: z.string().min(8).max(20).optional().default('+919800000000'),
  role: z.enum(['PATIENT', 'VENDOR', 'CHW']).optional().default('PATIENT'),
  preferred_language: z.enum(['en', 'hi', 'mr']).optional().default('en')
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export const profileUpdateSchema = z.object({
  full_name: z.string().min(2).max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
  preferred_language: z.enum(['en', 'hi', 'mr']).optional()
});

export const addressSchema = z.object({
  label: z.string().min(1).max(50).default('Home'),
  address_line: z.string().min(3).max(250),
  area: z.string().min(2).max(100),
  city: z.string().min(2).max(100).default('Pune'),
  pincode: z.string().min(4).max(12),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  is_default: z.boolean().optional().default(false)
});

export const voiceParseSchema = z.object({
  transcript: z.string().min(2).max(1000),
  language: z.string().min(2).max(12).optional().default('auto'),
  inputSource: z.enum(['WISPR_FLOW', 'KEYBOARD', 'BROWSER_SPEECH']).optional().default('WISPR_FLOW')
});

export const AIExtractedIntentSchema = z.object({
  intent: z.enum([
    'MEDICINE_SEARCH',
    'MEDICINE_REQUEST',
    'PHARMACY_DISCOVERY',
    'HOSPITAL_DISCOVERY',
    'DOCTOR_DISCOVERY',
    'APPOINTMENT_REQUEST',
    'BLOOD_ASSISTANCE',
    'CONSULTATION_REQUEST',
    'ORDER_TRACKING',
    'DELIVERY_REQUEST',
    'EMERGENCY_NAVIGATION'
  ]),
  medicine: z.string().nullable().optional(),
  matchedMedicineId: z.string().nullable().optional(),
  activeIngredient: z.string().nullable().optional(),
  strength: z.string().nullable().optional(),
  dosageForm: z.string().nullable().optional(),
  requiresPrescription: z.boolean().optional().default(false),
  matchConfidence: z.number().min(0).max(100).optional(),
  matchStatus: z
    .enum(['MATCHED_HIGH_CONFIDENCE', 'AMBIGUOUS_CANDIDATES', 'STRENGTH_OR_FORM_MISMATCH', 'UNMATCHED'])
    .optional(),
  candidates: z.array(z.any()).optional().default([]),
  sameIngredientAlternatives: z.array(z.any()).optional().default([]),
  pharmacyStock: z.array(z.any()).optional().default([]),
  quantity: z.number().int().positive().nullable().optional(),
  unit: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  deliveryPreference: z.enum(['DELIVERY', 'PICKUP', 'EITHER']).default('EITHER'),
  specialty: z.string().nullable().optional(),
  bloodGroup: z.string().nullable().optional(),
  bloodComponent: z.enum(['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'PLASMA']).nullable().optional(),
  urgency: z.enum(['ROUTINE', 'URGENT', 'CRITICAL_EMERGENCY']).nullable().optional(),
  language: z.string(),
  detectedLanguageName: z.string().optional(),
  missingFields: z.array(z.string()),
  clarificationPrompt: z.string().nullable(),
  assistantResponse: z.string(),
  emergencyRedFlag: z.boolean().default(false),
  emergencyGuidance: z.string().nullable().optional(),
  requiresConfirmation: z.literal(true)
});

export const createMedicineRequestSchema = z.object({
  medicine_id: z.string().uuid().optional(),
  medicine_name: z.string().min(2).max(150),
  quantity: z.number().int().min(1).max(500),
  unit: z.string().min(1).max(40).default('strips'),
  delivery_preference: z.enum(['DELIVERY', 'PICKUP', 'EITHER']).default('EITHER'),
  address_id: z.string().uuid().optional(),
  location_text: z.string().min(2).max(250),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  prescription_file_id: z.string().uuid().optional(),
  notes: z.string().max(500).optional(),
  source_transcript: z.string().max(1000).optional(),
  language: z.string().min(2).max(12).optional().default('en'),
  assisted_patient_name: z.string().optional(),
  patient_consent: z.boolean().optional().default(true)
});

export const vendorRegisterSchema = z.object({
  pharmacy_name: z.string().min(2).max(150),
  license_number: z.string().min(3).max(80),
  gst_number: z.string().max(40).optional(),
  phone: z.string().min(8).max(20),
  address_line: z.string().min(3).max(250),
  area: z.string().min(2).max(100),
  city: z.string().min(2).max(100).default('Pune'),
  pincode: z.string().min(4).max(12),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  service_radius_km: z.number().min(1).max(50).default(10),
  supports_delivery: z.boolean().default(true),
  supports_pickup: z.boolean().default(true)
});

export const inventoryUpsertSchema = z.object({
  medicine_id: z.string().uuid(),
  stock_quantity: z.number().int().min(0),
  unit_price: z.number().min(0.5),
  is_available: z.boolean().optional().default(true)
});

export const createQuotationSchema = z.object({
  request_id: z.string().uuid(),
  unit_price: z.number().positive(),
  delivery_fee: z.number().min(0).default(0),
  estimated_minutes: z.number().int().min(5).max(1440).default(30),
  stock_confirmed: z.boolean().default(true),
  supports_delivery: z.boolean().default(true),
  supports_pickup: z.boolean().default(true),
  notes: z.string().max(400).optional()
});

export const createOrderSchema = z.object({
  quotation_id: z.string().uuid(),
  fulfilment_type: z.enum(['DELIVERY', 'PICKUP']),
  delivery_address: z.string().min(3).max(300).optional(),
  idempotency_key: z.string().min(4).max(120).optional()
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'PROCESSING',
    'READY_FOR_PICKUP',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED'
  ])
});

export const createPaymentOrderSchema = z.object({
  order_id: z.string().uuid()
});

export const verifyPaymentSchema = z.object({
  order_id: z.string().uuid(),
  razorpay_order_id: z.string().min(3),
  razorpay_payment_id: z.string().min(3),
  razorpay_signature: z.string().min(3)
});

export const presignedUploadSchema = z.object({
  category: z.enum(['PRESCRIPTION', 'VENDOR_DOCUMENT', 'PROFILE_IMAGE']),
  original_name: z.string().min(1).max(200),
  mime_type: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  size_bytes: z.number().int().min(1).max(10 * 1024 * 1024),
  document_type: z.string().optional()
});

export const appointmentCreateSchema = z.object({
  doctor_id: z.string().uuid(),
  consultation_type: z.enum(['IN_PERSON', 'TELECONSULTATION']).default('IN_PERSON'),
  preferred_slot: z.string().min(2),
  preferred_language: z.enum(['en', 'hi', 'mr']).default('en'),
  symptoms_note: z.string().max(500).optional(),
  patient_consent: z.boolean().refine((v) => v === true, 'Patient consent is required')
});

export const bloodRequestCreateSchema = z.object({
  blood_group: z.enum(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']),
  component: z.enum(['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'PLASMA']).default('PRBC'),
  units: z.number().int().min(1).max(10),
  urgency: z.enum(['ROUTINE', 'URGENT', 'CRITICAL_EMERGENCY']).default('URGENT'),
  treating_hospital: z.string().min(2).max(200),
  location_text: z.string().min(2).max(200),
  latitude: z.number().optional().default(18.6011),
  longitude: z.number().optional().default(73.7641),
  contact_phone: z.string().min(8).max(20),
  consent_given: z.boolean().refine((v) => v === true, 'Explicit consent is required for blood assistance')
});

export const geocodeQuerySchema = z.object({
  q: z.string().trim().min(2, 'Address query must be at least 2 characters').max(250)
});

export const routeCalcSchema = z.object({
  pickupLat: z.coerce.number().min(-90).max(90),
  pickupLng: z.coerce.number().min(-180).max(180),
  destLat: z.coerce.number().min(-90).max(90),
  destLng: z.coerce.number().min(-180).max(180)
});

