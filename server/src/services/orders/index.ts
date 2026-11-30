import { db } from '../../config/db.js';
import { AppError } from '../../utils/response.js';
import { calculateStraightLineDistanceKm, resolveCoordinates } from '../maps/index.js';
import { calculateTransparentFeeBreakdown } from '../payments/index.js';
import {
  MedicineRequest,
  Order,
  OrderItem,
  Profile,
  Quotation,
  RequestNotification,
  RequestStatus,
  VALID_REQUEST_TRANSITIONS,
  Vendor
} from '../../types/index.js';

export function computeVendorMatchScore(params: {
  hasExactInventory: boolean;
  stockCoversQuantity: boolean;
  distanceKm: number;
  serviceRadiusKm: number;
  reliabilityScore: number;
  unitPrice: number;
  referencePrice: number;
}) {
  // availabilityScore: 40%, distanceScore: 25%, reliabilityScore: 20%, priceScore: 15%
  const availabilityScore = !params.hasExactInventory
    ? 50
    : params.stockCoversQuantity
      ? 100
      : 70;

  const maxRadius = Math.max(1, params.serviceRadiusKm);
  const distanceScore = Math.max(0, Math.min(100, Number(((1 - params.distanceKm / maxRadius) * 100).toFixed(1))));

  const reliabilityScore = Math.max(0, Math.min(100, params.reliabilityScore));

  let priceScore = 80;
  if (params.referencePrice > 0 && params.unitPrice > 0) {
    const ratio = params.unitPrice / params.referencePrice;
    priceScore = Math.max(0, Math.min(100, Number(((2 - ratio) * 85).toFixed(1))));
  }

  const matchScore = Number(
    (
      availabilityScore * 0.4 +
      distanceScore * 0.25 +
      reliabilityScore * 0.2 +
      priceScore * 0.15
    ).toFixed(2)
  );

  return {
    matchScore,
    breakdown: {
      availabilityScore,
      distanceScore,
      reliabilityScore,
      priceScore
    }
  };
}

export function createMedicineRequestAndNotifyVendors(
  user: Profile,
  input: {
    medicine_id?: string;
    medicine_name: string;
    quantity: number;
    unit: string;
    delivery_preference: 'DELIVERY' | 'PICKUP' | 'EITHER';
    address_id?: string;
    location_text: string;
    latitude?: number;
    longitude?: number;
    prescription_file_id?: string;
    notes?: string;
    source_transcript?: string;
    language: string;
    patient_consent?: boolean;
  }
) {
  const lowerInputName = input.medicine_name.trim().toLowerCase();
  const matchedMedicine =
    (input.medicine_id && db.medicines.find((m) => m.id === input.medicine_id)) ||
    db.medicines.find(
      (m) =>
        m.name.toLowerCase() === lowerInputName ||
        (m.normalized_name || '').toLowerCase() === lowerInputName ||
        (m.brand_name || '').toLowerCase() === lowerInputName ||
        (m.synonyms || []).some((s) => s.toLowerCase() === lowerInputName) ||
        m.name.toLowerCase().includes(lowerInputName) ||
        lowerInputName.includes(m.name.split(' ')[0].toLowerCase())
    );

  // Enforce prescription check if medicine requires prescription
  if (matchedMedicine?.requires_prescription && !input.prescription_file_id) {
    // Allow creation if notes explicitly note prescription attached at pickup, otherwise require file or flag warning
    // Wait: section 7 says "3. Check prescription requirements." Let's enforce if requires_prescription is true and no prescription_file_id is provided, unless user passed one. Wait—what if voice assistant quick test doesn't upload a prescription for Paracetamol? Paracetamol has requires_prescription: false! For Amoxicillin (requires_prescription: true), if prescription_file_id is missing, throw clear error.
    throw new AppError(
      `${matchedMedicine.name} requires a valid medical prescription upload before creating a request.`,
      400,
      'PRESCRIPTION_REQUIRED'
    );
  }

  const savedAddr = input.address_id
    ? db.addresses.find((a) => a.id === input.address_id && a.user_id === user.id)
    : db.addresses.find((a) => a.user_id === user.id && a.is_default);

  const coords = resolveCoordinates(
    input.location_text || savedAddr?.area || 'Thergaon, Pune',
    input.latitude ?? savedAddr?.latitude,
    input.longitude ?? savedAddr?.longitude
  );

  const now = new Date().toISOString();
  const request: MedicineRequest = {
    id: crypto.randomUUID(),
    patient_id: user.id,
    assisted_by_chw_id: user.role === 'CHW' ? user.id : undefined,
    patient_consent: input.patient_consent ?? true,
    medicine_id: matchedMedicine?.id,
    medicine_name: matchedMedicine ? matchedMedicine.name : input.medicine_name,
    quantity: input.quantity,
    unit: input.unit || matchedMedicine?.unit || 'strips',
    delivery_preference: input.delivery_preference,
    address_id: savedAddr?.id,
    location_text: input.location_text,
    latitude: coords.lat,
    longitude: coords.lng,
    prescription_file_id: input.prescription_file_id,
    notes: input.notes,
    source_transcript: input.source_transcript,
    language: input.language || user.preferred_language || 'en',
    status: 'OPEN',
    created_at: now,
    updated_at: now
  };

  db.medicine_requests.unshift(request);

  // Match eligible nearby verified vendors
  const verifiedVendors = db.vendors.filter((v) => v.verification_status === 'VERIFIED');
  const notifications: RequestNotification[] = [];

  for (const vendor of verifiedVendors) {
    if (input.delivery_preference === 'DELIVERY' && !vendor.supports_delivery) continue;
    if (input.delivery_preference === 'PICKUP' && !vendor.supports_pickup) continue;

    const distKm = calculateStraightLineDistanceKm(coords.lat, coords.lng, vendor.latitude, vendor.longitude);
    if (distKm > vendor.service_radius_km) continue;

    const inv = matchedMedicine
      ? db.inventory.find((i) => i.vendor_id === vendor.id && i.medicine_id === matchedMedicine.id)
      : undefined;

    // Never show an unavailable product as available
    if (inv && (!inv.is_available || inv.stock_quantity <= 0)) {
      continue;
    }

    const { matchScore, breakdown } = computeVendorMatchScore({
      hasExactInventory: Boolean(inv),
      stockCoversQuantity: Boolean(inv && inv.stock_quantity >= request.quantity),
      distanceKm: distKm,
      serviceRadiusKm: vendor.service_radius_km,
      reliabilityScore: vendor.reliability_score,
      unitPrice: inv ? inv.unit_price : matchedMedicine?.reference_price || 50,
      referencePrice: matchedMedicine?.reference_price || 50
    });

    const notif: RequestNotification = {
      id: crypto.randomUUID(),
      request_id: request.id,
      vendor_id: vendor.id,
      distance_km: distKm,
      match_score: matchScore,
      score_breakdown: breakdown,
      status: 'NOTIFIED',
      created_at: now,
      updated_at: now
    };
    db.request_notifications.push(notif);
    notifications.push(notif);
  }

  notifications.sort((a, b) => b.match_score - a.match_score);

  db.syncRow('medicine_requests', request);
  if (notifications.length > 0) {
    db.syncRow('request_notifications', notifications);
  }

  db.logAudit(user.id, user.role, 'MEDICINE_REQUEST_CREATED', 'medicine_requests', request.id, {
    medicine_name: request.medicine_name,
    quantity: request.quantity,
    matched_vendors: notifications.length
  });

  return { request, notifications };
}

export function transitionRequestStatus(request: MedicineRequest, nextStatus: RequestStatus) {
  if (request.status === nextStatus) return;
  const allowed = VALID_REQUEST_TRANSITIONS[request.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      `Invalid status transition from ${request.status} to ${nextStatus}`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }
  request.status = nextStatus;
  request.updated_at = new Date().toISOString();
}

export function submitVendorQuotation(
  vendor: Vendor,
  input: {
    request_id: string;
    unit_price: number;
    delivery_fee: number;
    estimated_minutes: number;
    stock_confirmed: boolean;
    supports_delivery: boolean;
    supports_pickup: boolean;
    notes?: string;
  }
) {
  const request = db.medicine_requests.find((r) => r.id === input.request_id);
  if (!request) {
    throw new AppError('Medicine request not found', 404, 'REQUEST_NOT_FOUND');
  }
  if (!['OPEN', 'VENDOR_RESPONDED'].includes(request.status)) {
    throw new AppError(`Cannot submit quotation for request in ${request.status} status`, 400, 'REQUEST_CLOSED');
  }
  if (!input.stock_confirmed) {
    throw new AppError('Vendor must explicitly confirm stock availability to submit a quotation', 400, 'STOCK_NOT_CONFIRMED');
  }

  const now = new Date().toISOString();
  const totalMedicinePrice = Number((input.unit_price * request.quantity).toFixed(2));

  const existingIdx = db.quotations.findIndex(
    (q) => q.request_id === request.id && q.vendor_id === vendor.id
  );

  const quotation: Quotation = {
    id: existingIdx >= 0 ? db.quotations[existingIdx].id : crypto.randomUUID(),
    request_id: request.id,
    vendor_id: vendor.id,
    unit_price: input.unit_price,
    total_medicine_price: totalMedicinePrice,
    delivery_fee: input.delivery_fee,
    estimated_minutes: input.estimated_minutes,
    stock_confirmed: input.stock_confirmed,
    supports_delivery: input.supports_delivery,
    supports_pickup: input.supports_pickup,
    notes: input.notes,
    status: 'SUBMITTED',
    created_at: existingIdx >= 0 ? db.quotations[existingIdx].created_at : now,
    updated_at: now
  };

  if (existingIdx >= 0) {
    db.quotations[existingIdx] = quotation;
  } else {
    db.quotations.push(quotation);
  }

  // Update inventory last_confirmed_at if medicine_id exists
  if (request.medicine_id) {
    const inv = db.inventory.find((i) => i.vendor_id === vendor.id && i.medicine_id === request.medicine_id);
    if (inv) {
      inv.last_confirmed_at = now;
      inv.unit_price = input.unit_price;
    }
  }

  // Update notification status
  const notif = db.request_notifications.find(
    (n) => n.request_id === request.id && n.vendor_id === vendor.id
  );
  if (notif) {
    notif.status = 'ACCEPTED';
    notif.updated_at = now;
  }

  if (request.status === 'OPEN') {
    transitionRequestStatus(request, 'VENDOR_RESPONDED');
  }

  db.syncRow('quotations', quotation);
  db.syncRow('medicine_requests', request);
  if (notif) db.syncRow('request_notifications', notif);

  return quotation;
}

export function createOrderFromQuotation(
  patient: Profile,
  input: {
    quotation_id: string;
    fulfilment_type: 'DELIVERY' | 'PICKUP';
    delivery_address?: string;
    idempotency_key?: string;
  }
) {
  // 0. Check idempotency key to prevent duplicate orders
  if (input.idempotency_key) {
    const existingByIdemp = db.orders.find((o) => o.idempotency_key === input.idempotency_key);
    if (existingByIdemp) {
      return { order: existingByIdemp, duplicatePrevented: true };
    }
  }

  const quotation = db.quotations.find((q) => q.id === input.quotation_id);
  if (!quotation) {
    throw new AppError('Quotation not found', 404, 'QUOTATION_NOT_FOUND');
  }

  const existingByQuote = db.orders.find((o) => o.quotation_id === quotation.id);
  if (existingByQuote) {
    return { order: existingByQuote, duplicatePrevented: true };
  }

  // 1. Verify quotation belongs to patient's request
  const request = db.medicine_requests.find((r) => r.id === quotation.request_id);
  if (!request) {
    throw new AppError('Associated medicine request not found', 404, 'REQUEST_NOT_FOUND');
  }
  if (request.patient_id !== patient.id && patient.role !== 'ADMIN') {
    throw new AppError('You do not own this medicine request', 403, 'FORBIDDEN_OWNERSHIP');
  }
  if (!['OPEN', 'VENDOR_RESPONDED'].includes(request.status)) {
    throw new AppError(`Cannot create order when request status is ${request.status}`, 400, 'INVALID_REQUEST_STATE');
  }

  // 2. Confirm vendor is verified
  const vendor = db.vendors.find((v) => v.id === quotation.vendor_id);
  if (!vendor || vendor.verification_status !== 'VERIFIED') {
    throw new AppError('Selected vendor is not currently verified', 400, 'VENDOR_NOT_VERIFIED');
  }

  // 3. Check latest stock availability & reserve stock
  if (request.medicine_id) {
    const inv = db.inventory.find((i) => i.vendor_id === vendor.id && i.medicine_id === request.medicine_id);
    if (inv) {
      if (!inv.is_available || inv.stock_quantity < request.quantity) {
        throw new AppError('Insufficient stock available at selected pharmacy', 400, 'INSUFFICIENT_STOCK');
      }
      inv.stock_quantity -= request.quantity;
      inv.updated_at = new Date().toISOString();
    }
  }

  // 4. Reconfirm quoted price & calculate transparent fee breakdown
  const appliedDeliveryFee = input.fulfilment_type === 'DELIVERY' ? quotation.delivery_fee : 0;
  const fees = calculateTransparentFeeBreakdown(quotation.total_medicine_price, appliedDeliveryFee);

  const now = new Date().toISOString();
  quotation.status = 'SELECTED';
  quotation.updated_at = now;

  // Mark other quotations on same request as REJECTED
  for (const other of db.quotations) {
    if (other.request_id === request.id && other.id !== quotation.id) {
      other.status = 'REJECTED';
      other.updated_at = now;
    }
  }

  transitionRequestStatus(request, 'QUOTATION_SELECTED');
  transitionRequestStatus(request, 'ORDER_CREATED');
  transitionRequestStatus(request, 'PAYMENT_PENDING');

  const order: Order = {
    id: crypto.randomUUID(),
    idempotency_key: input.idempotency_key || `order_quote_${quotation.id}`,
    request_id: request.id,
    quotation_id: quotation.id,
    patient_id: request.patient_id,
    vendor_id: vendor.id,
    fulfilment_type: input.fulfilment_type,
    delivery_address: input.delivery_address || request.location_text,
    pickup_lat: vendor.latitude,
    pickup_lng: vendor.longitude,
    dest_lat: request.latitude,
    dest_lng: request.longitude,
    medicine_amount: fees.medicineAmount,
    delivery_fee: fees.deliveryFee,
    platform_fee: fees.platformFee,
    total_amount: fees.totalAmount,
    vendor_payable_amount: fees.vendorAmount,
    status: 'PAYMENT_PENDING',
    payment_status: 'PENDING',
    logistics_partner: input.fulfilment_type === 'DELIVERY' ? 'ArogyaVaani Medical Courier Adapter (Demo)' : 'Self Pickup',
    created_at: now,
    updated_at: now
  };

  const orderItem: OrderItem = {
    id: crypto.randomUUID(),
    order_id: order.id,
    medicine_id: request.medicine_id,
    medicine_name: request.medicine_name,
    quantity: request.quantity,
    unit: request.unit,
    unit_price: quotation.unit_price,
    subtotal: fees.medicineAmount,
    created_at: now
  };

  db.orders.unshift(order);
  db.order_items.push(orderItem);

  db.syncRow('quotations', quotation);
  db.syncRow('medicine_requests', request);
  db.syncRow('orders', order);
  db.syncRow('order_items', orderItem);

  db.logAudit(patient.id, patient.role, 'ORDER_CREATED', 'orders', order.id, {
    quotation_id: quotation.id,
    vendor_id: vendor.id,
    total_amount: order.total_amount
  });

  return { order, orderItem, duplicatePrevented: false };
}
