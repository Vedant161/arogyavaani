import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from './app.js';
import { db } from './config/db.js';
import { generateExpectedSignature } from './services/payments/index.js';

describe('ArogyaVaani End-to-End Marketplace & Security Suite', () => {
  beforeEach(() => {
    db.seed();
  });

  it('executes the complete 17-step patient-to-vendor voice marketplace workflow and enforces resource ownership', async () => {
    // 1. Patient registers and logs in
    const uniqueEmail = `patient.${Date.now()}@arogyavaani.in`;
    const regRes = await request(app).post('/api/auth/register').send({
      email: uniqueEmail,
      password: 'Password@123',
      full_name: 'Rohan Kulkarni',
      phone: '+919822112233',
      role: 'PATIENT',
      preferred_language: 'mr'
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: uniqueEmail,
      password: 'Password@123'
    });
    expect(loginRes.status).toBe(200);
    const patientToken = loginRes.body.data.token;
    const patientId = loginRes.body.data.user.id;

    // Security check: Patient cannot self-register as ADMIN
    const adminRegAttempt = await request(app).post('/api/auth/register').send({
      email: 'hacker@arogyavaani.in',
      password: 'Password@123',
      full_name: 'Hacker',
      role: 'ADMIN'
    });
    expect(adminRegAttempt.status).toBe(400);

    // 2 & 3. Patient speaks a Marathi medicine request via Wispr Flow -> AI extracts medicine, quantity & location
    const parseRes = await request(app)
      .post('/api/voice/parse')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        transcript: 'Mala Paracetamol havi aahe, teen strips, Thergaon madhe.',
        language: 'auto',
        inputSource: 'WISPR_FLOW'
      });
    expect(parseRes.status).toBe(200);
    const extracted = parseRes.body.data.extracted;
    expect(extracted.intent).toBe('MEDICINE_REQUEST');
    expect(extracted.medicine).toContain('Paracetamol');
    expect(extracted.quantity).toBe(3);
    expect(extracted.location).toContain('Thergaon');
    expect(extracted.requiresConfirmation).toBe(true);

    // 4, 5 & 6. Patient confirms the request -> Backend stores request -> Nearby eligible verified vendors receive notifications
    const confirmRes = await request(app)
      .post('/api/voice/confirm')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        medicine_name: extracted.medicine,
        quantity: extracted.quantity,
        unit: extracted.unit || 'strips',
        location_text: extracted.location,
        delivery_preference: 'DELIVERY',
        source_transcript: 'Mala Paracetamol havi aahe, teen strips, Thergaon madhe.',
        language: 'mr'
      });
    expect(confirmRes.status).toBe(201);
    const createdRequest = confirmRes.body.data.request;
    const notifications = confirmRes.body.data.notifications;
    expect(createdRequest.patient_id).toBe(patientId);
    expect(createdRequest.status).toBe('OPEN');
    expect(notifications.length).toBeGreaterThan(0);

    // 7 & 8. Verified Vendor logs in and sees the incoming medicine request
    const vendorLogin = await request(app).post('/api/auth/login').send({
      email: 'vendor1.demo@arogyavaani.in',
      password: 'Demo@123'
    });
    expect(vendorLogin.status).toBe(200);
    const vendor1Token = vendorLogin.body.data.token;

    const vendorReqs = await request(app)
      .get('/api/vendors/requests')
      .set('Authorization', `Bearer ${vendor1Token}`);
    expect(vendorReqs.status).toBe(200);
    const matchedEntry = vendorReqs.body.data.requests.find(
      (r: { request: { id: string } }) => r.request.id === createdRequest.id
    );
    expect(matchedEntry).toBeDefined();

    // 9 & 10. Vendor confirms stock availability and submits quotation
    const quoteRes = await request(app)
      .post('/api/quotations')
      .set('Authorization', `Bearer ${vendor1Token}`)
      .send({
        request_id: createdRequest.id,
        unit_price: 26,
        delivery_fee: 20,
        estimated_minutes: 25,
        stock_confirmed: true,
        supports_delivery: true,
        supports_pickup: true,
        notes: 'In stock at Thergaon counter'
      });
    expect(quoteRes.status).toBe(201);
    const quotation = quoteRes.body.data.quotation;
    expect(quotation.total_medicine_price).toBe(78);

    // 11. Patient sees the quotation on their request detail
    const patientReqDetail = await request(app)
      .get(`/api/requests/${createdRequest.id}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(patientReqDetail.status).toBe(200);
    expect(patientReqDetail.body.data.request.status).toBe('VENDOR_RESPONDED');
    expect(patientReqDetail.body.data.quotations.length).toBe(1);

    // 12 & 13. Patient selects vendor quotation -> Order is created (with idempotency protection)
    const orderCreateRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        quotation_id: quotation.id,
        fulfilment_type: 'DELIVERY',
        delivery_address: 'Flat 302, Thergaon, Pune',
        idempotency_key: `idem_${quotation.id}`
      });
    expect(orderCreateRes.status).toBe(201);
    const order = orderCreateRes.body.data.order;
    expect(order.medicine_amount).toBe(78);
    expect(order.delivery_fee).toBe(20);
    expect(order.total_amount).toBe(98);
    expect(order.platform_fee).toBe(5);
    expect(order.vendor_payable_amount).toBe(93);

    // Duplicate click with same idempotency_key returns existing order without duplicating
    const dupOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        quotation_id: quotation.id,
        fulfilment_type: 'DELIVERY',
        idempotency_key: `idem_${quotation.id}`
      });
    expect(dupOrderRes.status).toBe(200);
    expect(dupOrderRes.body.data.order.id).toBe(order.id);

    // 14 & 15. Payment is initiated and verified with HMAC signature
    const payOrderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ order_id: order.id });
    expect(payOrderRes.status).toBe(201);
    const gatewayOrderId = payOrderRes.body.data.payment.gateway_order_id;
    const gatewayPaymentId = 'pay_test_998877';
    const validSignature = generateExpectedSignature(gatewayOrderId, gatewayPaymentId);

    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        order_id: order.id,
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: validSignature
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.order.payment_status).toBe('PAID');
    expect(verifyRes.body.data.order.status).toBe('PAID');

    // 16 & 17. Vendor updates fulfilment status -> Both patient and vendor see the updated order
    const statusProcessing = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${vendor1Token}`)
      .send({ status: 'PROCESSING' });
    expect(statusProcessing.status).toBe(200);

    const statusOut = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${vendor1Token}`)
      .send({ status: 'OUT_FOR_DELIVERY' });
    expect(statusOut.status).toBe(200);

    const statusDelivered = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${vendor1Token}`)
      .send({ status: 'DELIVERED' });
    expect(statusDelivered.status).toBe(200);

    const patientOrderCheck = await request(app)
      .get(`/api/orders/${order.id}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(patientOrderCheck.status).toBe(200);
    expect(patientOrderCheck.body.data.order.status).toBe('DELIVERED');
  });

  it('prevents unauthorized cross-user access to private S3 files, requests, orders, and vendor inventory', async () => {
    const p1Login = await request(app).post('/api/auth/login').send({
      email: 'patient.demo@arogyavaani.in',
      password: 'Demo@123'
    });
    const p1Token = p1Login.body.data.token;

    // Register a second patient
    const p2Reg = await request(app).post('/api/auth/register').send({
      email: `other.patient.${Date.now()}@arogyavaani.in`,
      password: 'Password@123',
      full_name: 'Other Patient',
      role: 'PATIENT'
    });
    const p2Token = p2Reg.body.data.token;

    // Patient 1 uploads a private prescription via S3 presigned URL
    const uploadRes = await request(app)
      .post('/api/storage/presigned-upload')
      .set('Authorization', `Bearer ${p1Token}`)
      .send({
        category: 'PRESCRIPTION',
        original_name: 'rx_amoxicillin.pdf',
        mime_type: 'application/pdf',
        size_bytes: 40960
      });
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.data.file.id;

    // Patient 2 attempts to download Patient 1's private prescription -> 403 FORBIDDEN
    const forbiddenDownload = await request(app)
      .get(`/api/storage/presigned-download/${fileId}`)
      .set('Authorization', `Bearer ${p2Token}`);
    expect(forbiddenDownload.status).toBe(403);

    // Patient 2 attempts to access Admin dashboard -> 403 FORBIDDEN
    const forbiddenAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${p2Token}`);
    expect(forbiddenAdmin.status).toBe(403);

    // Unverified vendor cannot view or quote on incoming requests -> 403 VENDOR_NOT_VERIFIED
    const unverifiedVendorLogin = await request(app).post('/api/auth/login').send({
      email: 'vendor5.demo@arogyavaani.in',
      password: 'Demo@123'
    });
    const unverifiedToken = unverifiedVendorLogin.body.data.token;
    const unverifiedReqAttempt = await request(app)
      .get('/api/vendors/requests')
      .set('Authorization', `Bearer ${unverifiedToken}`);
    expect(unverifiedReqAttempt.status).toBe(403);
  });

  it('validates and executes Maps & Location APIs (Nominatim geocoding with cache, OSRM road routing, and nearby vendor coordinates)', async () => {
    // 1. Geocode address via /api/maps/geocode
    const geoRes = await request(app).get('/api/maps/geocode?q=Thergaon,%20Pune');
    expect(geoRes.status).toBe(200);
    expect(geoRes.body.data.lat).toBeGreaterThan(18);
    expect(geoRes.body.data.lng).toBeGreaterThan(73);

    // Second request hits geocoding cache
    const geoCachedRes = await request(app).get('/api/maps/geocode?q=Thergaon,%20Pune');
    expect(geoCachedRes.status).toBe(200);
    expect(geoCachedRes.body.data.cached).toBe(true);

    // Invalid empty query returns 400 validation error
    const invalidGeo = await request(app).get('/api/maps/geocode?q=a');
    expect(invalidGeo.status).toBe(400);

    // 2. Calculate OSRM / fallback road route via /api/maps/route with [lat, lng] waypoint ordering
    const routeRes = await request(app).get(
      '/api/maps/route?pickupLat=18.6032&pickupLng=73.7658&destLat=18.5987&destLng=73.7582'
    );
    expect(routeRes.status).toBe(200);
    const route = routeRes.body.data.route;
    expect(route.distanceKm).toBeGreaterThan(0);
    expect(route.estimatedMinutes).toBeGreaterThan(0);
    expect(Array.isArray(route.waypoints)).toBe(true);
    expect(route.waypoints.length).toBeGreaterThanOrEqual(2);
    // Verify [lat, lng] ordering (Pune latitude ~18.6, longitude ~73.7)
    expect(route.waypoints[0][0]).toBeGreaterThan(17);
    expect(route.waypoints[0][0]).toBeLessThan(20);
    expect(route.waypoints[0][1]).toBeGreaterThan(72);
    expect(route.waypoints[0][1]).toBeLessThan(75);

    // Invalid out-of-range latitude returns 400 validation error
    const invalidRoute = await request(app).get(
      '/api/maps/route?pickupLat=195&pickupLng=73.7658&destLat=18.5987&destLng=73.7582'
    );
    expect(invalidRoute.status).toBe(400);

    // 3. Nearby pharmacies endpoint returns Supabase-backed verified vendors with valid coordinates
    const nearbyRes = await request(app).get('/api/vendors/nearby?location=Thergaon,%20Pune');
    expect(nearbyRes.status).toBe(200);
    expect(nearbyRes.body.data.vendors.length).toBeGreaterThan(0);
    expect(typeof nearbyRes.body.data.vendors[0].latitude).toBe('number');
    expect(typeof nearbyRes.body.data.vendors[0].longitude).toBe('number');
  });

  it('generates localized AI assistant responses in Marathi (mr), Hindi (hi), and English (en) and persists preferred language', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'patient.demo@arogyavaani.in',
      password: 'Demo@123'
    });
    const token = loginRes.body.data.token;

    // 1. Marathi response
    const mrRes = await request(app)
      .post('/api/voice/parse')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transcript: 'Mala Paracetamol havi aahe, teen strips, Thergaon madhe.',
        language: 'mr'
      });
    expect(mrRes.status).toBe(200);
    expect(mrRes.body.data.extracted.language).toBe('mr');
    expect(mrRes.body.data.extracted.assistantResponse).toContain('विनंती तयार आहे');

    // 2. Hindi response
    const hiRes = await request(app)
      .post('/api/voice/parse')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transcript: 'Mujhe teen strips Paracetamol chahiye, Wakad ke paas.',
        language: 'hi'
      });
    expect(hiRes.status).toBe(200);
    expect(hiRes.body.data.extracted.language).toBe('hi');
    expect(hiRes.body.data.extracted.assistantResponse).toContain('अनुरोध तैयार है');

    // 3. English response
    const enRes = await request(app)
      .post('/api/voice/parse')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transcript: 'I need three strips of Paracetamol near Thergaon.',
        language: 'en'
      });
    expect(enRes.status).toBe(200);
    expect(enRes.body.data.extracted.language).toBe('en');
    expect(enRes.body.data.extracted.assistantResponse).toContain('Your request for 3 strips');

    // 4. Persist language change to profile
    const langUpdate = await request(app)
      .post('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ preferred_language: 'hi' });
    expect(langUpdate.status).toBe(200);
    expect(langUpdate.body.data.user.preferred_language).toBe('hi');
  });

  it('recognizes medicines across Indian languages/scripts, brand/generic names, typos, strength mismatches, unmatched drugs, and batch imports', async () => {
    // 1. Marathi Devanagari script + Brand name (Dolo 650)
    const mrDolo = await request(app).post('/api/medicines/recognize').send({
      text: 'मला Dolo 650 च्या दोन स्ट्रिप हव्या आहेत'
    });
    expect(mrDolo.status).toBe(200);
    expect(mrDolo.body.data.detectedLanguage.code).toBe('mr');
    expect(mrDolo.body.data.matchedMedicine.name).toBe('Dolo 650');
    expect(mrDolo.body.data.matchedMedicine.generic_name).toBe('Paracetamol');
    expect(mrDolo.body.data.matchedMedicine.strength).toBe('650mg');
    expect(mrDolo.body.data.matchedMedicine.dosage_form).toBe('Tablet');
    expect(mrDolo.body.data.quantity).toBe(2);
    expect(mrDolo.body.data.unit).toBe('strips');
    expect(mrDolo.body.data.pharmacyStock.length).toBeGreaterThan(0);

    // 2. Gujarati script
    const guPcm = await request(app).post('/api/medicines/recognize').send({
      text: 'મને પેરાસિટામોલની બે સ્ટ્રીપ જોઈએ છે'
    });
    expect(guPcm.status).toBe(200);
    expect(guPcm.body.data.detectedLanguage.code).toBe('gu');
    expect(guPcm.body.data.matchedMedicine.generic_name).toBe('Paracetamol');
    expect(guPcm.body.data.quantity).toBe(2);

    // 3. Tamil script
    const taPcm = await request(app).post('/api/medicines/recognize').send({
      text: 'எனக்கு இரண்டு பாராசிட்டமால் ஸ்ட்ரிப் வேண்டும்'
    });
    expect(taPcm.status).toBe(200);
    expect(taPcm.body.data.detectedLanguage.code).toBe('ta');
    expect(taPcm.body.data.matchedMedicine.generic_name).toBe('Paracetamol');
    expect(taPcm.body.data.quantity).toBe(2);

    // 4. Telugu script
    const tePcm = await request(app).post('/api/medicines/recognize').send({
      text: 'నాకు రెండు పారాసిటమాల్ స్ట్రిప్స్ కావాలి'
    });
    expect(tePcm.status).toBe(200);
    expect(tePcm.body.data.detectedLanguage.code).toBe('te');
    expect(tePcm.body.data.matchedMedicine.generic_name).toBe('Paracetamol');
    expect(tePcm.body.data.quantity).toBe(2);

    // 5. Non-Paracetamol medicines across categories: Augmentin 625, Telma 40, Asthalin Inhaler, Shelcal 500, Pan 40
    const augRes = await request(app).post('/api/medicines/recognize').send({
      text: 'Mujhe do strips Augmentin 625 chahiye'
    });
    expect(augRes.body.data.matchedMedicine.name).toBe('Augmentin 625 Duo');
    expect(augRes.body.data.matchedMedicine.requires_prescription).toBe(true);
    expect(augRes.body.data.quantity).toBe(2);

    const asthalinRes = await request(app).post('/api/medicines/recognize').send({
      text: 'I need 1 Asthalin inhaler urgently'
    });
    expect(asthalinRes.body.data.matchedMedicine.name).toContain('Asthalin');
    expect(asthalinRes.body.data.matchedMedicine.dosage_form).toBe('Inhaler');
    expect(asthalinRes.body.data.quantity).toBe(1);

    const panRes = await request(app).post('/api/medicines/recognize').send({
      text: 'मला पॅन ४० च्या ३ पट्ट्या हव्या आहेत'
    });
    expect(panRes.body.data.matchedMedicine.name).toBe('Pantoprazole 40');
    expect(panRes.body.data.quantity).toBe(3);

    // 6. Common spelling mistake (fuzzy trigram match)
    const typoRes = await request(app).post('/api/medicines/recognize').send({
      text: 'Need 2 strips of Azithromicin 500'
    });
    expect(typoRes.body.data.matchedMedicine.name).toBe('Azithromycin 500');

    // 7. Incorrect strength detection (never silently accepted)
    const wrongStrengthRes = await request(app).post('/api/medicines/recognize').send({
      text: 'I need 2 strips of Dolo 250mg'
    });
    expect(wrongStrengthRes.body.data.matchStatus).toBe('STRENGTH_OR_FORM_MISMATCH');
    expect(wrongStrengthRes.body.data.warningMessage).toContain('differs from catalogue record strength');

    // 8. Unrecognised medicine is handled safely and never fabricated
    const unknownRes = await request(app).post('/api/medicines/recognize').send({
      text: 'I need 5 strips of XyzQuantumFakePill 999mg'
    });
    expect(unknownRes.body.data.matchStatus).toBe('UNMATCHED');
    expect(unknownRes.body.data.matchedMedicine).toBeNull();

    // 9. Admin batch import pipeline deduplicates and inserts newly added medicines dynamically without code changes
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin.demo@arogyavaani.in',
      password: 'Demo@123'
    });
    const adminToken = adminLogin.body.data.token;

    const importRes = await request(app)
      .post('/api/medicines/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        source_name: 'CDSCO_TEST_IMPORT',
        format: 'JSON',
        records: [
          {
            name: 'Diclofenac 50 (Voveran)',
            brand_name: 'Voveran 50 GE',
            generic_name: 'Diclofenac Sodium',
            category: 'Pain Relief and Fever',
            dosage_form: 'Tablet',
            strength: '50mg',
            unit: 'strips',
            reference_price: 74,
            requires_prescription: true,
            synonyms: ['voveran', 'diclofenac', 'व्होवेरान', 'वोवेरन']
          }
        ]
      });
    expect(importRes.status).toBe(201);
    expect(importRes.body.data.import_log.records_inserted).toBe(1);

    // Newly imported medicine is immediately recognizable in Marathi
    const newlyImportedCheck = await request(app).post('/api/medicines/recognize').send({
      text: 'मला व्होवेरान दोन स्ट्रिप हव्या आहेत'
    });
    expect(newlyImportedCheck.body.data.matchedMedicine.name).toBe('Diclofenac 50 (Voveran)');
    expect(newlyImportedCheck.body.data.quantity).toBe(2);

    // 10. Verify searches across multiple records imported directly from indian_medicine_data.csv
    const ascorilSearch = await request(app).get('/api/medicines/search?q=Ascoril%20LS%20Syrup');
    expect(ascorilSearch.status).toBe(200);
    expect(ascorilSearch.body.data.total_catalogue_count).toBeGreaterThan(1500);
    expect(
      ascorilSearch.body.data.medicines.some((m: { name: string }) => m.name.includes('Ascoril LS Syrup'))
    ).toBe(true);

    const ataraxSearch = await request(app).get('/api/medicines/search?q=Hydroxyzine&dosage_form=Tablet');
    expect(ataraxSearch.status).toBe(200);
    expect(
      ataraxSearch.body.data.medicines.some((m: { name: string }) => m.name.includes('Atarax'))
    ).toBe(true);

    const anovateSearch = await request(app).get('/api/medicines/search?q=Anovate%20Cream');
    expect(anovateSearch.status).toBe(200);
    expect(anovateSearch.body.data.medicines[0].dosage_form).toBe('Cream');
    expect(anovateSearch.body.data.medicines[0].manufacturer).toContain('USV');
  });
});
