export type UserRole = 'PATIENT' | 'VENDOR' | 'ADMIN' | 'CHW';

export type RequestStatus =
  | 'PENDING_CONFIRMATION'
  | 'OPEN'
  | 'VENDOR_RESPONDED'
  | 'QUOTATION_SELECTED'
  | 'ORDER_CREATED'
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'PROCESSING'
  | 'READY_FOR_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'EXPIRED';

export const VALID_REQUEST_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  PENDING_CONFIRMATION: ['OPEN', 'CANCELLED'],
  OPEN: ['VENDOR_RESPONDED', 'QUOTATION_SELECTED', 'CANCELLED', 'EXPIRED'],
  VENDOR_RESPONDED: ['QUOTATION_SELECTED', 'CANCELLED', 'EXPIRED'],
  QUOTATION_SELECTED: ['ORDER_CREATED', 'PAYMENT_PENDING', 'CANCELLED'],
  ORDER_CREATED: ['PAYMENT_PENDING', 'PAID', 'CANCELLED'],
  PAYMENT_PENDING: ['PAID', 'CANCELLED'],
  PAID: ['PROCESSING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  PROCESSING: ['READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED'],
  READY_FOR_PICKUP: ['DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  EXPIRED: []
};

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  preferred_language: 'en' | 'hi' | 'mr';
  is_suspended: boolean;
  password_hash?: string;
  created_at: string;
  updated_at: string;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  address_line: string;
  area: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface Vendor {
  id: string;
  user_id: string;
  pharmacy_name: string;
  license_number: string;
  gst_number?: string;
  phone: string;
  address_line: string;
  area: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  service_radius_km: number;
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
  supports_delivery: boolean;
  supports_pickup: boolean;
  reliability_score: number;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface StorageFile {
  id: string;
  owner_id: string;
  category: 'PRESCRIPTION' | 'VENDOR_DOCUMENT' | 'PROFILE_IMAGE';
  s3_key: string;
  bucket: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface VendorDocument {
  id: string;
  vendor_id: string;
  file_id: string;
  document_type: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  reviewer_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Medicine {
  id: string;
  medicine_name?: string;
  name: string;
  normalized_name?: string;
  brand_name?: string;
  generic_name: string;
  composition?: string;
  active_ingredients?: string[];
  category: string;
  dosage_form: string;
  strength: string;
  packaging?: string;
  unit: string;
  manufacturer?: string;
  pack_size?: string;
  sku?: string;
  barcode?: string;
  description?: string;
  source?: string;
  source_row_id?: string;
  requires_prescription: boolean;
  reference_price: number;
  data_source?: string;
  is_verified_catalogue?: boolean;
  synonyms?: string[];
  translations?: Record<string, string[]>;
  created_at: string;
  updated_at: string;
}

export interface MedicineCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface MedicineImportLog {
  id: string;
  source_name: string;
  format: 'JSON' | 'CSV' | 'OPENFDA_API' | 'SEED';
  records_processed: number;
  records_inserted: number;
  records_updated: number;
  duplicates_skipped: number;
  imported_by?: string;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  vendor_id: string;
  medicine_id: string;
  stock_quantity: number;
  unit_price: number;
  is_available: boolean;
  last_confirmed_at: string;
  created_at: string;
  updated_at: string;
}

export interface MedicineRequest {
  id: string;
  patient_id: string;
  assisted_by_chw_id?: string;
  patient_consent: boolean;
  medicine_id?: string;
  medicine_name: string;
  quantity: number;
  unit: string;
  delivery_preference: 'DELIVERY' | 'PICKUP' | 'EITHER';
  address_id?: string;
  location_text: string;
  latitude: number;
  longitude: number;
  prescription_file_id?: string;
  notes?: string;
  source_transcript?: string;
  language: string;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
}

export interface RequestNotification {
  id: string;
  request_id: string;
  vendor_id: string;
  distance_km: number;
  match_score: number;
  score_breakdown: {
    availabilityScore: number;
    distanceScore: number;
    reliabilityScore: number;
    priceScore: number;
  };
  status: 'NOTIFIED' | 'VIEWED' | 'ACCEPTED' | 'REJECTED';
  created_at: string;
  updated_at: string;
}

export interface Quotation {
  id: string;
  request_id: string;
  vendor_id: string;
  unit_price: number;
  total_medicine_price: number;
  delivery_fee: number;
  estimated_minutes: number;
  stock_confirmed: boolean;
  supports_delivery: boolean;
  supports_pickup: boolean;
  notes?: string;
  status: 'SUBMITTED' | 'SELECTED' | 'REJECTED' | 'EXPIRED';
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  idempotency_key?: string;
  request_id: string;
  quotation_id: string;
  patient_id: string;
  vendor_id: string;
  fulfilment_type: 'DELIVERY' | 'PICKUP';
  delivery_address: string;
  pickup_lat: number;
  pickup_lng: number;
  dest_lat: number;
  dest_lng: number;
  medicine_amount: number;
  delivery_fee: number;
  platform_fee: number;
  total_amount: number;
  vendor_payable_amount: number;
  status: RequestStatus;
  payment_status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  logistics_partner?: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  medicine_id?: string;
  medicine_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  subtotal: number;
  created_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  patient_id: string;
  vendor_id: string;
  gateway: string;
  gateway_order_id: string;
  gateway_payment_id?: string;
  gateway_signature?: string;
  is_simulated: boolean;
  medicine_amount: number;
  delivery_fee: number;
  platform_fee: number;
  total_amount: number;
  vendor_amount: number;
  currency: string;
  status: 'CREATED' | 'PAID' | 'FAILED' | 'REFUNDED';
  settlement_status: 'UNSETTLED' | 'PENDING_SETTLEMENT' | 'SETTLED_LEDGER_ONLY';
  created_at: string;
  updated_at: string;
}

export interface TransactionRecord {
  id: string;
  payment_id: string;
  order_id: string;
  patient_id: string;
  vendor_id: string;
  gross_amount: number;
  delivery_fee: number;
  platform_fee: number;
  vendor_payable_amount: number;
  currency: string;
  gateway_reference: string;
  is_simulated: boolean;
  payment_status: string;
  settlement_status: string;
  created_at: string;
}

export interface Hospital {
  id: string;
  name: string;
  area: string;
  city: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  specialties: string[];
  facilities: string[];
  is_verified: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface Doctor {
  id: string;
  hospital_id: string;
  full_name: string;
  specialty: string;
  qualifications: string;
  registration_number: string;
  is_registration_verified: boolean;
  languages: string[];
  consultation_fee: number;
  available_slots: string[];
  supports_teleconsultation: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface AppointmentRequest {
  id: string;
  patient_id: string;
  assisted_by_chw_id?: string;
  doctor_id: string;
  hospital_id?: string;
  consultation_type: 'IN_PERSON' | 'TELECONSULTATION';
  preferred_slot: string;
  preferred_language: string;
  symptoms_note?: string;
  patient_consent: boolean;
  video_room_url?: string;
  status: 'REQUESTED' | 'CONFIRMED' | 'COMPLETED_DEMO' | 'CANCELLED';
  created_at: string;
  updated_at: string;
}

export interface BloodBankRecord {
  id: string;
  name: string;
  hospital_name: string;
  area: string;
  city: string;
  phone: string;
  latitude: number;
  longitude: number;
  is_verified: boolean;
  is_demo: boolean;
  last_updated_at: string;
  inventory: Record<string, { WHOLE_BLOOD: number; PRBC: number; PLATELETS: number; PLASMA: number }>;
}

export interface BloodRequest {
  id: string;
  patient_id: string;
  blood_group: string;
  component: 'WHOLE_BLOOD' | 'PRBC' | 'PLATELETS' | 'PLASMA';
  units: number;
  urgency: 'ROUTINE' | 'URGENT' | 'CRITICAL_EMERGENCY';
  treating_hospital: string;
  location_text: string;
  latitude: number;
  longitude: number;
  contact_phone: string;
  consent_given: boolean;
  matched_blood_bank_id?: string;
  logistics_status: 'AWAITING_BANK_CONFIRMATION' | 'BANK_CONFIRMED' | 'TRANSPORT_PARTNER_VERIFIED' | 'COLLECTED_CHAIN_OF_CUSTODY' | 'DELIVERED_TO_FACILITY';
  chain_of_custody_log: Array<{ step: string; timestamp: string; actor: string }>;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id?: string;
  actor_role?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  metadata: Record<string, unknown>;
  created_at: string;
}
