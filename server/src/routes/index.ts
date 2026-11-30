import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, supabaseAdmin } from '../config/db.js';
import { env } from '../config/env.js';
import {
  authenticateUser,
  requireRole,
  requireVerifiedVendor,
  validateRequest
} from '../middleware/index.js';
import {
  addressSchema,
  appointmentCreateSchema,
  bloodRequestCreateSchema,
  createMedicineRequestSchema,
  createOrderSchema,
  createPaymentOrderSchema,
  createQuotationSchema,
  geocodeQuerySchema,
  inventoryUpsertSchema,
  loginSchema,
  presignedUploadSchema,
  profileUpdateSchema,
  registerSchema,
  routeCalcSchema,
  updateOrderStatusSchema,
  vendorRegisterSchema,
  verifyPaymentSchema,
  voiceParseSchema
} from '../validators/index.js';
import { AppError, sendSuccess } from '../utils/response.js';
import { parseHealthcareIntent } from '../services/ai/index.js';
import {
  createMedicineRequestAndNotifyVendors,
  createOrderFromQuotation,
  submitVendorQuotation,
  transitionRequestStatus
} from '../services/orders/index.js';
import {
  createPaymentOrderForOrder,
  generateExpectedSignature,
  verifyAndCompletePayment
} from '../services/payments/index.js';
import {
  createPresignedDownload,
  createPresignedUpload,
  deleteStorageFile
} from '../services/storage/index.js';
import {
  calculateRouteDetails,
  calculateStraightLineDistanceKm,
  geocodeAddress,
  resolveCoordinates
} from '../services/maps/index.js';
import {
  findSameIngredientAlternatives,
  getLivePharmacyStockForMedicine,
  importMedicineCatalogueRecords,
  recognizeMedicineFromUniversalInput,
  trigramSimilarity
} from '../services/medicines/index.js';
import { VALID_REQUEST_TRANSITIONS } from '../types/index.js';

export const apiRouter = Router();

const signToken = (userId: string, role: string) =>
  jwt.sign({ sub: userId, role }, env.JWT_SECRET, { expiresIn: '7d' });

const stripPassword = <T extends { password_hash?: string }>(p: T) => {
  const { password_hash: _, ...rest } = p;
  return rest;
};

// ============================================================================
// 1. AUTHENTICATION (/api/auth/*)
// ============================================================================
apiRouter.post('/auth/register', validateRequest(registerSchema), async (req, res, next) => {
  try {
    const { email, password, full_name, phone, role, preferred_language } = req.body;
    // Never allow users to assign themselves ADMIN role during registration (enforced by registerSchema + explicit check)
    if (role === 'ADMIN') {
      throw new AppError('Cannot register as ADMIN', 403, 'FORBIDDEN_ROLE');
    }
    const lowerEmail = email.toLowerCase();
    if (db.profiles.some((p) => p.email.toLowerCase() === lowerEmail)) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    let userId: string = crypto.randomUUID();
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: lowerEmail,
        password,
        email_confirm: true
      });
      if (!error && data.user) {
        userId = data.user.id;
      }
    }

    const now = new Date().toISOString();
    const profile = {
      id: userId,
      email: lowerEmail,
      full_name,
      phone,
      role,
      preferred_language,
      is_suspended: false,
      password_hash: await bcrypt.hash(password, 8),
      created_at: now,
      updated_at: now
    };
    db.profiles.push(profile);
    const { password_hash: _, ...publicProfile } = profile;
    db.syncRow('profiles', publicProfile);
    db.logAudit(profile.id, profile.role, 'USER_REGISTERED', 'profiles', profile.id);

    const token = signToken(profile.id, profile.role);
    return sendSuccess(res, 'Registration successful', { user: stripPassword(profile), token }, 201);
  } catch (err) {
    next(err);
  }
});

apiRouter.post('/auth/login', validateRequest(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const profile = db.profiles.find((p) => p.email.toLowerCase() === email.toLowerCase());
    if (!profile) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (profile.is_suspended) {
      throw new AppError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
    }

    const isValid = profile.password_hash ? await bcrypt.compare(password, profile.password_hash) : false;
    if (!isValid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const token = signToken(profile.id, profile.role);
    const vendor = profile.role === 'VENDOR' ? db.vendors.find((v) => v.user_id === profile.id) : undefined;
    return sendSuccess(res, 'Login successful', { user: stripPassword(profile), vendor, token });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/auth/me', authenticateUser, (req, res) => {
  const vendor = req.user!.role === 'VENDOR' ? db.vendors.find((v) => v.user_id === req.user!.id) : undefined;
  return sendSuccess(res, 'Authenticated user profile', {
    user: stripPassword(req.user!),
    vendor
  });
});

apiRouter.post('/auth/profile', authenticateUser, validateRequest(profileUpdateSchema), async (req, res) => {
  const user = req.user!;
  if (req.body.full_name) user.full_name = req.body.full_name;
  if (req.body.phone) user.phone = req.body.phone;
  if (req.body.preferred_language) user.preferred_language = req.body.preferred_language;
  user.updated_at = new Date().toISOString();
  await db.syncProfileLanguage(user.id, user.preferred_language, user.full_name, user.phone);
  return sendSuccess(res, 'Profile updated successfully', { user: stripPassword(user) });
});

// ============================================================================
// 2. PATIENT PROFILE & ADDRESSES (/api/patients/*)
// ============================================================================
apiRouter.get('/patients/profile', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), (req, res) => {
  const addresses = db.addresses.filter((a) => a.user_id === req.user!.id);
  return sendSuccess(res, 'Patient profile fetched', {
    profile: stripPassword(req.user!),
    addresses
  });
});

apiRouter.patch('/patients/profile', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(profileUpdateSchema), async (req, res) => {
  const user = req.user!;
  if (req.body.full_name) user.full_name = req.body.full_name;
  if (req.body.phone) user.phone = req.body.phone;
  if (req.body.preferred_language) user.preferred_language = req.body.preferred_language;
  user.updated_at = new Date().toISOString();
  await db.syncProfileLanguage(user.id, user.preferred_language, user.full_name, user.phone);
  return sendSuccess(res, 'Patient profile updated', { profile: stripPassword(user) });
});

    apiRouter.get('/patients/addresses', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), (req, res) => {
      const addresses = db.addresses.filter((a) => a.user_id === req.user!.id);
      return sendSuccess(res, 'Addresses fetched', { addresses });
    });

    apiRouter.post('/patients/addresses', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(addressSchema), (req, res) => {
      const now = new Date().toISOString();
      if (req.body.is_default) {
        for (const a of db.addresses) {
          if (a.user_id === req.user!.id) a.is_default = false;
        }
      }
      const address = {
        id: crypto.randomUUID(),
        user_id: req.user!.id,
        ...req.body,
        created_at: now,
        updated_at: now
      };
      db.addresses.push(address);
      return sendSuccess(res, 'Address added', { address }, 201);
    });

    apiRouter.patch('/patients/addresses/:id', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), (req, res, next) => {
      try {
        const address = db.addresses.find((a) => a.id === req.params.id);
        if (!address) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
        if (address.user_id !== req.user!.id && req.user!.role !== 'ADMIN') {
          throw new AppError('Unauthorized to modify another patient address', 403, 'FORBIDDEN_OWNERSHIP');
        }
        Object.assign(address, req.body, { updated_at: new Date().toISOString() });
        return sendSuccess(res, 'Address updated', { address });
      } catch (err) {
        next(err);
      }
    });

    apiRouter.delete('/patients/addresses/:id', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), (req, res, next) => {
      try {
        const idx = db.addresses.findIndex((a) => a.id === req.params.id);
        if (idx === -1) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
        if (db.addresses[idx].user_id !== req.user!.id && req.user!.role !== 'ADMIN') {
          throw new AppError('Unauthorized to delete another patient address', 403, 'FORBIDDEN_OWNERSHIP');
        }
        db.addresses.splice(idx, 1);
        return sendSuccess(res, 'Address deleted', { deletedId: req.params.id });
      } catch (err) {
        next(err);
      }
    });

    // ============================================================================
    // 3. VOICE & UNIFIED AI INTENT ENGINE (/api/voice/*)
    // ============================================================================
    apiRouter.post('/voice/parse', authenticateUser, validateRequest(voiceParseSchema), async (req, res, next) => {
      try {
        const { transcript, language, inputSource } = req.body;
        const extracted = await parseHealthcareIntent(transcript, language);
        return sendSuccess(res, 'Voice command analyzed. Please review and confirm before execution.', {
          transcript,
          inputSource,
          extracted
        });
      } catch (err) {
        next(err);
      }
    });

    apiRouter.post('/voice/confirm', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(createMedicineRequestSchema), (req, res, next) => {
      try {
        const result = createMedicineRequestAndNotifyVendors(req.user!, req.body);
        return sendSuccess(res, 'Confirmed medicine request created and nearby verified pharmacies notified', result, 201);
      } catch (err) {
        next(err);
      }
    });

      // ============================================================================
      // 4. MEDICINES & UNIVERSAL MULTILINGUAL CATALOGUE (/api/medicines/*)
      // ============================================================================
      apiRouter.get('/medicines/categories', (_req, res) => {
        return sendSuccess(res, 'Medicine categories fetched', {
          categories: db.medicine_categories,
          totalCatalogueMedicines: db.medicines.length
        });
      });

      apiRouter.post('/medicines/recognize', async (req, res, next) => {
        try {
          const text = String(req.body.text || req.body.transcript || '').trim();
          if (!text) {
            throw new AppError('Input text is required for medicine recognition', 400, 'VALIDATION_ERROR');
          }
          const languageHint = String(req.body.language || 'auto');
          const recognition = await recognizeMedicineFromUniversalInput(text, languageHint);
          if (req.user) {
            db.logAudit(req.user.id, req.user.role, 'MEDICINE_RECOGNIZED', 'medicines', recognition.matchedMedicine?.id, {
              originalInput: text,
              detectedLanguage: recognition.detectedLanguage.code,
              confidence: recognition.confidence,
              matchStatus: recognition.matchStatus
            });
          }
          return sendSuccess(res, 'Universal multilingual medicine recognition complete', recognition);
        } catch (err) {
          next(err);
        }
      });

      apiRouter.post('/medicines/import', authenticateUser, requireRole('ADMIN'), async (req, res, next) => {
        try {
          const records = Array.isArray(req.body.records) ? req.body.records : [];
          const sourceName = String(req.body.source_name || 'NPPA_CDSCO_ADMIN_IMPORT');
          const format = (req.body.format || 'JSON') as 'JSON' | 'CSV' | 'OPENFDA_API' | 'SEED';
          const log = await importMedicineCatalogueRecords(records, sourceName, format, req.user!.id);
          db.logAudit(req.user!.id, 'ADMIN', 'MEDICINE_CATALOGUE_IMPORTED', 'medicine_import_logs', log.id, {
            inserted: log.records_inserted,
            updated: log.records_updated
          });
          return sendSuccess(res, 'Medicine catalogue import completed', { import_log: log }, 201);
        } catch (err) {
          next(err);
        }
      });

apiRouter.get('/medicines/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').toLowerCase().trim();
    const category = String(req.query.category || '').toLowerCase().trim();
    const dosage_form = String(req.query.dosage_form || '').toLowerCase().trim();
    const strength = String(req.query.strength || '').toLowerCase().trim();
    const limit = Math.min(200, Number(req.query.limit || 60));

    const matched = await db.searchMedicines({ q, category, dosage_form, strength, limit });

    // If exact/substring search returned few results and query >= 3 chars, include fuzzy trigram matches
    if (q.length >= 3 && matched.length < 10) {
      const existingIds = new Set(matched.map((m) => m.id));
      for (const m of db.medicines) {
        if (existingIds.has(m.id)) continue;
        if (trigramSimilarity(q, m.normalized_name || m.name) >= 0.42) {
          matched.push(m);
          existingIds.add(m.id);
          if (matched.length >= limit) break;
        }
      }
    }

    const enriched = matched.map((m) => {
      const stock = getLivePharmacyStockForMedicine(m.id);
      const alternatives = findSameIngredientAlternatives(m)
        .slice(0, 4)
        .map((alt) => ({
          id: alt.id,
          name: alt.name,
          strength: alt.strength,
          dosage_form: alt.dosage_form,
          reference_price: alt.reference_price
        }));
      return {
        ...m,
        pharmacy_stock: stock,
        available_pharmacies_count: stock.length,
        lowest_available_price: stock.length > 0 ? stock[0].unit_price : null,
        same_ingredient_alternatives: alternatives
      };
    });

    return sendSuccess(res, 'Medicine search results', {
      medicines: enriched,
      total_catalogue_count: db.medicines.length,
      catalogue_coverage_notice:
        'Indian Medicine Dataset (indian_medicine_data.csv + NPPA/CDSCO Reference Catalogue). Pharmacy stock is tracked separately from the master catalogue.'
    });
  } catch (err) {
    next(err);
  }
});

apiRouter.get('/medicines', (_req, res) => {
  const enriched = db.medicines.slice(0, 100).map((m) => {
    const stock = getLivePharmacyStockForMedicine(m.id);
    return {
      ...m,
      pharmacy_stock: stock,
      available_pharmacies_count: stock.length,
      lowest_available_price: stock.length > 0 ? stock[0].unit_price : null
    };
  });
  return sendSuccess(res, 'Medicines catalog fetched', {
    medicines: enriched,
    total_catalogue_count: db.medicines.length,
    categories: db.medicine_categories
  });
});

apiRouter.get('/medicines/:id', (req, res, next) => {
  try {
    const medicine = db.medicines.find((m) => m.id === req.params.id);
    if (!medicine) throw new AppError('Medicine not found', 404, 'MEDICINE_NOT_FOUND');
    const pharmacy_stock = getLivePharmacyStockForMedicine(medicine.id);
    const same_ingredient_alternatives = findSameIngredientAlternatives(medicine).slice(0, 6);
    return sendSuccess(res, 'Medicine details fetched', {
      medicine,
      pharmacy_stock,
      same_ingredient_alternatives
    });
  } catch (err) {
    next(err);
  }
});

          // ============================================================================
          // 5. MEDICINE REQUESTS (/api/requests/*)
          // ============================================================================
          apiRouter.post('/requests', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(createMedicineRequestSchema), (req, res, next) => {
            try {
              const result = createMedicineRequestAndNotifyVendors(req.user!, req.body);
              return sendSuccess(res, 'Medicine request created successfully', result, 201);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/requests', authenticateUser, (req, res) => {
            const user = req.user!;
            let requests = db.medicine_requests;
            if (user.role === 'PATIENT' || user.role === 'CHW') {
              requests = requests.filter((r) => r.patient_id === user.id || r.assisted_by_chw_id === user.id);
            } else if (user.role === 'VENDOR') {
              const vendor = db.vendors.find((v) => v.user_id === user.id);
              const notifiedIds = new Set(
                db.request_notifications.filter((n) => n.vendor_id === vendor?.id).map((n) => n.request_id)
              );
              requests = requests.filter((r) => notifiedIds.has(r.id));
            }

            const enriched = requests.map((r) => ({
              ...r,
              quotations_count: db.quotations.filter((q) => q.request_id === r.id).length,
              notified_vendors_count: db.request_notifications.filter((n) => n.request_id === r.id).length
            }));

            return sendSuccess(res, 'Medicine requests fetched', { requests: enriched });
          });

          apiRouter.get('/requests/:id', authenticateUser, (req, res, next) => {
            try {
              const request = db.medicine_requests.find((r) => r.id === req.params.id);
              if (!request) throw new AppError('Medicine request not found', 404, 'REQUEST_NOT_FOUND');

              const user = req.user!;
              const isOwner = request.patient_id === user.id || request.assisted_by_chw_id === user.id;
              const isAdmin = user.role === 'ADMIN';
              const vendor = user.role === 'VENDOR' ? db.vendors.find((v) => v.user_id === user.id) : undefined;
              const isNotifiedVendor = vendor
                ? db.request_notifications.some((n) => n.request_id === request.id && n.vendor_id === vendor.id)
                : false;

              if (!isOwner && !isAdmin && !isNotifiedVendor) {
                throw new AppError('Unauthorized to access this medicine request', 403, 'FORBIDDEN_OWNERSHIP');
              }

              const quotations = db.quotations
                .filter((q) => q.request_id === request.id && (!vendor || q.vendor_id === vendor.id || isOwner || isAdmin))
                .map((q) => {
                  const qVendor = db.vendors.find((v) => v.id === q.vendor_id);
                  const notif = db.request_notifications.find(
                    (n) => n.request_id === request.id && n.vendor_id === q.vendor_id
                  );
                  return {
                    ...q,
                    vendor_name: qVendor?.pharmacy_name || 'Verified Pharmacy',
                    vendor_area: qVendor?.area || 'Pune',
                    vendor_phone: qVendor?.phone,
                    vendor_lat: qVendor?.latitude,
                    vendor_lng: qVendor?.longitude,
                    distance_km: notif?.distance_km ?? 0,
                    match_score: notif?.match_score ?? 85,
                    score_breakdown: notif?.score_breakdown
                  };
                });

              const notifications = db.request_notifications
                .filter((n) => n.request_id === request.id)
                .map((n) => {
                  const v = db.vendors.find((x) => x.id === n.vendor_id);
                  return {
                    ...n,
                    pharmacy_name: v?.pharmacy_name,
                    area: v?.area
                  };
                });

              const existingOrder = db.orders.find((o) => o.request_id === request.id);

              return sendSuccess(res, 'Medicine request details fetched', {
                request,
                quotations,
                notifications,
                order: existingOrder || null
              });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.patch('/requests/:id/cancel', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), (req, res, next) => {
            try {
              const request = db.medicine_requests.find((r) => r.id === req.params.id);
              if (!request) throw new AppError('Request not found', 404, 'REQUEST_NOT_FOUND');
              if (request.patient_id !== req.user!.id && req.user!.role !== 'ADMIN') {
                throw new AppError('You do not own this request', 403, 'FORBIDDEN_OWNERSHIP');
              }
              transitionRequestStatus(request, 'CANCELLED');
              db.logAudit(req.user!.id, req.user!.role, 'REQUEST_CANCELLED', 'medicine_requests', request.id);
              return sendSuccess(res, 'Medicine request cancelled', { request });
            } catch (err) {
              next(err);
            }
          });

          // ============================================================================
          // 6. VENDORS (/api/vendors/*)
          // ============================================================================
          apiRouter.post('/vendors/register', authenticateUser, requireRole('VENDOR'), validateRequest(vendorRegisterSchema), (req, res, next) => {
            try {
              const existing = db.vendors.find((v) => v.user_id === req.user!.id);
              if (existing) {
                throw new AppError('Vendor profile already exists for this user', 409, 'VENDOR_ALREADY_EXISTS');
              }
              const now = new Date().toISOString();
              const vendor = {
                id: crypto.randomUUID(),
                user_id: req.user!.id,
                ...req.body,
                verification_status: 'PENDING' as const,
                reliability_score: 90,
                is_demo: false,
                created_at: now,
                updated_at: now
              };
              db.vendors.push(vendor);
              db.logAudit(req.user!.id, req.user!.role, 'VENDOR_REGISTERED', 'vendors', vendor.id);
              return sendSuccess(res, 'Vendor business profile submitted for verification', { vendor }, 201);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/vendors/profile', authenticateUser, requireRole('VENDOR'), (req, res, next) => {
            try {
              const vendor = db.vendors.find((v) => v.user_id === req.user!.id);
              if (!vendor) throw new AppError('Vendor business profile not found', 404, 'VENDOR_NOT_FOUND');
              const documents = db.vendor_documents
                .filter((d) => d.vendor_id === vendor.id)
                .map((d) => ({
                  ...d,
                  file: db.storage_files.find((f) => f.id === d.file_id)
                }));
              return sendSuccess(res, 'Vendor profile fetched', { vendor, documents });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.patch('/vendors/profile', authenticateUser, requireRole('VENDOR'), (req, res, next) => {
            try {
              const vendor = db.vendors.find((v) => v.user_id === req.user!.id);
              if (!vendor) throw new AppError('Vendor profile not found', 404, 'VENDOR_NOT_FOUND');
              const allowedFields = [
                'pharmacy_name',
                'phone',
                'address_line',
                'area',
                'pincode',
                'service_radius_km',
                'supports_delivery',
                'supports_pickup',
                'latitude',
                'longitude'
              ] as const;
              for (const key of allowedFields) {
                if (req.body[key] !== undefined) {
                  (vendor as unknown as Record<string, unknown>)[key] = req.body[key];
                }
              }
              vendor.updated_at = new Date().toISOString();
              return sendSuccess(res, 'Vendor profile updated', { vendor });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/vendors/nearby', async (req, res, next) => {
            try {
              const location = String(req.query.location || 'Thergaon, Pune');
              const lat = req.query.lat ? Number(req.query.lat) : undefined;
              const lng = req.query.lng ? Number(req.query.lng) : undefined;
              const coords =
                typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)
                  ? { lat, lng }
                  : await geocodeAddress(location).then((g) => ({ lat: g.lat, lng: g.lng }));

              const allVendors = await db.getVendors();
              const nearby = allVendors
                .filter((v) => v.verification_status === 'VERIFIED')
                .map((v) => {
                  const distance_km = calculateStraightLineDistanceKm(coords.lat, coords.lng, v.latitude, v.longitude);
                  return {
                    ...v,
                    distance_km,
                    distance_label: `${distance_km} km (Straight-line estimate)`,
                    inventory_count: db.inventory.filter((i) => i.vendor_id === v.id && i.is_available && i.stock_quantity > 0).length
                  };
                })
                .filter((v) => v.distance_km <= v.service_radius_km)
                .sort((a, b) => a.distance_km - b.distance_km);

              return sendSuccess(res, 'Nearby verified pharmacies fetched', {
                searchCenter: coords,
                vendors: nearby
              });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/vendors/requests', authenticateUser, requireVerifiedVendor, (req, res) => {
            const vendor = req.vendor!;
            const notifications = db.request_notifications.filter((n) => n.vendor_id === vendor.id);
            const items = notifications
              .map((n) => {
                const request = db.medicine_requests.find((r) => r.id === n.request_id);
                const quotation = db.quotations.find((q) => q.request_id === n.request_id && q.vendor_id === vendor.id);
                return {
                  notification: n,
                  request,
                  my_quotation: quotation || null
                };
              })
              .filter((x) => Boolean(x.request));

            return sendSuccess(res, 'Vendor medicine requests fetched', { requests: items });
          });

          apiRouter.patch('/vendors/requests/:id/respond', authenticateUser, requireVerifiedVendor, (req, res, next) => {
            try {
              const vendor = req.vendor!;
              const notif = db.request_notifications.find(
                (n) => (n.request_id === req.params.id || n.id === req.params.id) && n.vendor_id === vendor.id
              );
              if (!notif) {
                throw new AppError('Notification for this request not found for your pharmacy', 404, 'NOTIFICATION_NOT_FOUND');
              }
              const action = req.body.action === 'REJECT' ? 'REJECTED' : 'ACCEPTED';
              notif.status = action;
              notif.updated_at = new Date().toISOString();
              return sendSuccess(res, `Request ${action.toLowerCase()}`, { notification: notif });
            } catch (err) {
              next(err);
            }
          });

          // ============================================================================
          // 7. INVENTORY (/api/inventory/*)
          // ============================================================================
          apiRouter.get('/inventory', authenticateUser, requireRole('VENDOR'), (req, res, next) => {
            try {
              const vendor = db.vendors.find((v) => v.user_id === req.user!.id);
              if (!vendor) throw new AppError('Vendor profile not found', 404, 'VENDOR_NOT_FOUND');
              const items = db.inventory
                .filter((i) => i.vendor_id === vendor.id)
                .map((i) => ({
                  ...i,
                  medicine: db.medicines.find((m) => m.id === i.medicine_id)
                }));
              return sendSuccess(res, 'Vendor inventory fetched', { inventory: items });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.post('/inventory', authenticateUser, requireVerifiedVendor, validateRequest(inventoryUpsertSchema), (req, res, next) => {
            try {
              const vendor = req.vendor!;
              const med = db.medicines.find((m) => m.id === req.body.medicine_id);
              if (!med) throw new AppError('Medicine not found in master catalog', 404, 'MEDICINE_NOT_FOUND');

              const now = new Date().toISOString();
              const existing = db.inventory.find(
                (i) => i.vendor_id === vendor.id && i.medicine_id === req.body.medicine_id
              );
              if (existing) {
                existing.stock_quantity = req.body.stock_quantity;
                existing.unit_price = req.body.unit_price;
                existing.is_available = req.body.is_available && req.body.stock_quantity > 0;
                existing.last_confirmed_at = now;
                existing.updated_at = now;
                return sendSuccess(res, 'Inventory item updated and stock confirmed', { item: existing });
              }

              const item = {
                id: crypto.randomUUID(),
                vendor_id: vendor.id,
                medicine_id: req.body.medicine_id,
                stock_quantity: req.body.stock_quantity,
                unit_price: req.body.unit_price,
                is_available: req.body.is_available && req.body.stock_quantity > 0,
                last_confirmed_at: now,
                created_at: now,
                updated_at: now
              };
              db.inventory.push(item);
              return sendSuccess(res, 'Inventory item added', { item }, 201);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.patch('/inventory/:id', authenticateUser, requireVerifiedVendor, (req, res, next) => {
            try {
              const vendor = req.vendor!;
              const item = db.inventory.find((i) => i.id === req.params.id);
              if (!item) throw new AppError('Inventory item not found', 404, 'INVENTORY_NOT_FOUND');
              if (item.vendor_id !== vendor.id) {
                throw new AppError('Cannot modify another vendor inventory', 403, 'FORBIDDEN_OWNERSHIP');
              }
              if (typeof req.body.stock_quantity === 'number') item.stock_quantity = req.body.stock_quantity;
              if (typeof req.body.unit_price === 'number') item.unit_price = req.body.unit_price;
              if (typeof req.body.is_available === 'boolean') item.is_available = req.body.is_available;
              if (item.stock_quantity <= 0) item.is_available = false;
              item.last_confirmed_at = new Date().toISOString();
              item.updated_at = new Date().toISOString();
              return sendSuccess(res, 'Inventory updated', { item });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.delete('/inventory/:id', authenticateUser, requireVerifiedVendor, (req, res, next) => {
            try {
              const vendor = req.vendor!;
              const idx = db.inventory.findIndex((i) => i.id === req.params.id);
              if (idx === -1) throw new AppError('Inventory item not found', 404, 'INVENTORY_NOT_FOUND');
              if (db.inventory[idx].vendor_id !== vendor.id) {
                throw new AppError('Cannot delete another vendor inventory', 403, 'FORBIDDEN_OWNERSHIP');
              }
              db.inventory.splice(idx, 1);
              return sendSuccess(res, 'Inventory item deleted', { deletedId: req.params.id });
            } catch (err) {
              next(err);
            }
          });

          // ============================================================================
          // 8. QUOTATIONS (/api/quotations/*)
          // ============================================================================
          apiRouter.post('/quotations', authenticateUser, requireVerifiedVendor, validateRequest(createQuotationSchema), (req, res, next) => {
            try {
              const quotation = submitVendorQuotation(req.vendor!, req.body);
              return sendSuccess(res, 'Quotation submitted successfully', { quotation }, 201);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/quotations/request/:requestId', authenticateUser, (req, res, next) => {
            try {
              const request = db.medicine_requests.find((r) => r.id === req.params.requestId);
              if (!request) throw new AppError('Medicine request not found', 404, 'REQUEST_NOT_FOUND');
              const user = req.user!;
              const vendor = user.role === 'VENDOR' ? db.vendors.find((v) => v.user_id === user.id) : undefined;
              if (request.patient_id !== user.id && user.role !== 'ADMIN' && !vendor) {
                throw new AppError('Unauthorized to view quotations for this request', 403, 'FORBIDDEN_OWNERSHIP');
              }
              const list = db.quotations
                .filter((q) => q.request_id === request.id && (!vendor || q.vendor_id === vendor.id))
                .map((q) => {
                  const v = db.vendors.find((x) => x.id === q.vendor_id);
                  return {
                    ...q,
                    vendor_name: v?.pharmacy_name,
                    vendor_area: v?.area
                  };
                });
              return sendSuccess(res, 'Quotations fetched', { quotations: list });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/quotations/:id', authenticateUser, (req, res, next) => {
            try {
              const quotation = db.quotations.find((q) => q.id === req.params.id);
              if (!quotation) throw new AppError('Quotation not found', 404, 'QUOTATION_NOT_FOUND');
              const request = db.medicine_requests.find((r) => r.id === quotation.request_id);
              const vendor = db.vendors.find((v) => v.user_id === req.user!.id);
              if (
                request?.patient_id !== req.user!.id &&
                vendor?.id !== quotation.vendor_id &&
                req.user!.role !== 'ADMIN'
              ) {
                throw new AppError('Unauthorized to view this quotation', 403, 'FORBIDDEN_OWNERSHIP');
              }
              return sendSuccess(res, 'Quotation details', { quotation });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.patch('/quotations/:id/respond', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), (req, res, next) => {
            try {
              const quotation = db.quotations.find((q) => q.id === req.params.id);
              if (!quotation) throw new AppError('Quotation not found', 404, 'QUOTATION_NOT_FOUND');
              const request = db.medicine_requests.find((r) => r.id === quotation.request_id);
              if (!request || (request.patient_id !== req.user!.id && req.user!.role !== 'ADMIN')) {
                throw new AppError('Unauthorized to respond to this quotation', 403, 'FORBIDDEN_OWNERSHIP');
              }
              if (req.body.action === 'REJECT') {
                quotation.status = 'REJECTED';
                quotation.updated_at = new Date().toISOString();
                return sendSuccess(res, 'Quotation rejected', { quotation });
              }
              const result = createOrderFromQuotation(req.user!, {
                quotation_id: quotation.id,
                fulfilment_type: req.body.fulfilment_type || 'DELIVERY',
                delivery_address: req.body.delivery_address || request.location_text,
                idempotency_key: req.body.idempotency_key
              });
              return sendSuccess(res, 'Quotation selected and order created', result, 201);
            } catch (err) {
              next(err);
            }
          });

          // ============================================================================
          // 9. ORDERS (/api/orders/*)
          // ============================================================================
          apiRouter.post('/orders', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(createOrderSchema), (req, res, next) => {
            try {
              const result = createOrderFromQuotation(req.user!, req.body);
              return sendSuccess(
                res,
                result.duplicatePrevented ? 'Existing order returned (idempotent)' : 'Order created successfully',
                result,
                result.duplicatePrevented ? 200 : 201
              );
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/orders', authenticateUser, (req, res) => {
            const user = req.user!;
            let list = db.orders;
            if (user.role === 'PATIENT' || user.role === 'CHW') {
              list = list.filter((o) => o.patient_id === user.id);
            } else if (user.role === 'VENDOR') {
              const vendor = db.vendors.find((v) => v.user_id === user.id);
              list = list.filter((o) => o.vendor_id === vendor?.id);
            }

            const enriched = list.map((o) => {
              const vendor = db.vendors.find((v) => v.id === o.vendor_id);
              const patient = db.profiles.find((p) => p.id === o.patient_id);
              const items = db.order_items.filter((i) => i.order_id === o.id);
              return {
                ...o,
                vendor_name: vendor?.pharmacy_name,
                vendor_phone: vendor?.phone,
                vendor_address: vendor ? `${vendor.address_line}, ${vendor.area}` : '',
                patient_name: patient?.full_name,
                patient_phone: patient?.phone,
                items
              };
            });

            return sendSuccess(res, 'Orders fetched', { orders: enriched });
          });

          apiRouter.get('/orders/:id', authenticateUser, async (req, res, next) => {
            try {
              const order = db.orders.find((o) => o.id === req.params.id);
              if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

              const user = req.user!;
              const vendor = db.vendors.find((v) => v.id === order.vendor_id);
              const isPatientOwner = order.patient_id === user.id;
              const isVendorOwner = user.role === 'VENDOR' && vendor?.user_id === user.id;
              const isAdmin = user.role === 'ADMIN';

              if (!isPatientOwner && !isVendorOwner && !isAdmin) {
                throw new AppError('Unauthorized to view this order', 403, 'FORBIDDEN_OWNERSHIP');
              }

              const items = db.order_items.filter((i) => i.order_id === order.id);
              const payment = db.payments.find((p) => p.order_id === order.id);
              const route = await calculateRouteDetails(order.pickup_lat, order.pickup_lng, order.dest_lat, order.dest_lng);

              return sendSuccess(res, 'Order details fetched', {
                order: {
                  ...order,
                  vendor_name: vendor?.pharmacy_name,
                  vendor_phone: vendor?.phone,
                  vendor_address: vendor ? `${vendor.address_line}, ${vendor.area}` : ''
                },
                items,
                payment: payment || null,
                route
              });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.patch('/orders/:id/status', authenticateUser, validateRequest(updateOrderStatusSchema), (req, res, next) => {
            try {
              const order = db.orders.find((o) => o.id === req.params.id);
              if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

              const user = req.user!;
              const vendor = db.vendors.find((v) => v.id === order.vendor_id);
              const isPatientOwner = order.patient_id === user.id;
              const isVendorOwner = user.role === 'VENDOR' && vendor?.user_id === user.id;
              const isAdmin = user.role === 'ADMIN';

              if (!isPatientOwner && !isVendorOwner && !isAdmin) {
                throw new AppError('Unauthorized to update this order', 403, 'FORBIDDEN_OWNERSHIP');
              }

              const nextStatus = req.body.status;

              // Patients can only cancel before fulfilment completes
              if (isPatientOwner && !isAdmin) {
                if (nextStatus !== 'CANCELLED') {
                  throw new AppError('Patients may only cancel eligible orders', 403, 'FORBIDDEN_STATUS_CHANGE');
                }
                if (['OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.status)) {
                  throw new AppError('Cannot cancel order once out for delivery or delivered', 400, 'CANCELLATION_NOT_ALLOWED');
                }
              }

              // Validate status transition
              const allowed = VALID_REQUEST_TRANSITIONS[order.status] || [];
              if (!allowed.includes(nextStatus)) {
                throw new AppError(
                  `Invalid order status transition from ${order.status} to ${nextStatus}`,
                  400,
                  'INVALID_STATUS_TRANSITION'
                );
              }

              order.status = nextStatus;
              order.updated_at = new Date().toISOString();

              const reqRecord = db.medicine_requests.find((r) => r.id === order.request_id);
              if (reqRecord) {
                reqRecord.status = nextStatus;
                reqRecord.updated_at = order.updated_at;
              }

              db.logAudit(user.id, user.role, `ORDER_STATUS_${nextStatus}`, 'orders', order.id);
              return sendSuccess(res, `Order status updated to ${nextStatus}`, { order });
            } catch (err) {
              next(err);
            }
          });

          // ============================================================================
          // 10. PAYMENTS (/api/payments/*)
          // ============================================================================
          apiRouter.post('/payments/create-order', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(createPaymentOrderSchema), async (req, res, next) => {
            try {
              const result = await createPaymentOrderForOrder(req.user!, req.body.order_id);
              return sendSuccess(res, 'Payment order initialized', result, 201);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.post('/payments/verify', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(verifyPaymentSchema), (req, res, next) => {
            try {
              const result = verifyAndCompletePayment(req.user!, req.body);
              return sendSuccess(res, 'Payment verified and transaction ledger updated', result);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.post('/payments/webhook', (req, res, next) => {
            try {
              const signature = String(req.headers['x-razorpay-signature'] || '');
              const payloadStr = JSON.stringify(req.body);
              const expected = generateExpectedSignature(payloadStr, env.RAZORPAY_WEBHOOK_SECRET);
              if (signature !== expected && signature !== 'SIMULATED_WEBHOOK_SIGNATURE') {
                throw new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
              }
              return sendSuccess(res, 'Webhook processed', { received: true });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/payments/:id', authenticateUser, (req, res, next) => {
            try {
              const payment = db.payments.find((p) => p.id === req.params.id || p.order_id === req.params.id);
              if (!payment) throw new AppError('Payment record not found', 404, 'PAYMENT_NOT_FOUND');

              const user = req.user!;
              const vendor = db.vendors.find((v) => v.id === payment.vendor_id);
              if (payment.patient_id !== user.id && vendor?.user_id !== user.id && user.role !== 'ADMIN') {
                throw new AppError('Unauthorized to view this payment', 403, 'FORBIDDEN_OWNERSHIP');
              }
              return sendSuccess(res, 'Payment details fetched', { payment });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/transactions', authenticateUser, (req, res) => {
            const user = req.user!;
            let list = db.transactions;
            if (user.role === 'PATIENT' || user.role === 'CHW') {
              list = list.filter((t) => t.patient_id === user.id);
            } else if (user.role === 'VENDOR') {
              const vendor = db.vendors.find((v) => v.user_id === user.id);
              list = list.filter((t) => t.vendor_id === vendor?.id);
            }
            return sendSuccess(res, 'Transaction ledger fetched', { transactions: list });
          });

          // ============================================================================
          // 11. AWS S3 STORAGE (/api/storage/*)
          // ============================================================================
          apiRouter.post('/storage/presigned-upload', authenticateUser, validateRequest(presignedUploadSchema), async (req, res, next) => {
            try {
              const result = await createPresignedUpload(req.user!, req.body);
              return sendSuccess(res, 'Presigned S3 upload URL generated', result, 201);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/storage/presigned-download/:fileId', authenticateUser, async (req, res, next) => {
            try {
              const result = await createPresignedDownload(req.user!, req.params.fileId);
              return sendSuccess(res, 'Presigned S3 download URL generated', result);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.delete('/storage/:fileId', authenticateUser, async (req, res, next) => {
            try {
              const result = await deleteStorageFile(req.user!, req.params.fileId);
              return sendSuccess(res, 'Storage file deleted', result);
            } catch (err) {
              next(err);
            }
          });

          // Local development presigned PUT sink so frontend upload works end-to-end when AWS S3 credentials are not configured
          apiRouter.put('/storage/dev-upload-sink/:fileId', (_req, res) => {
            return res.status(200).send('OK');
          });

          // ============================================================================
          // 11B. MAPS, OSRM ROUTING & NOMINATIM GEOCODING (/api/maps/*)
          // ============================================================================
          apiRouter.get('/maps/geocode', validateRequest(geocodeQuerySchema, 'query'), async (req, res, next) => {
            try {
              const q = String(req.query.q);
              const result = await geocodeAddress(q);
              return sendSuccess(res, 'Address geocoded successfully', result);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.post('/maps/geocode', validateRequest(geocodeQuerySchema, 'body'), async (req, res, next) => {
            try {
              const result = await geocodeAddress(req.body.q);
              return sendSuccess(res, 'Address geocoded successfully', result);
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/maps/route', validateRequest(routeCalcSchema, 'query'), async (req, res, next) => {
            try {
              const { pickupLat, pickupLng, destLat, destLng } = req.query as unknown as {
                pickupLat: number;
                pickupLng: number;
                destLat: number;
                destLng: number;
              };
              const route = await calculateRouteDetails(pickupLat, pickupLng, destLat, destLng);
              return sendSuccess(res, 'Route calculated successfully', { route });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.post('/maps/route', validateRequest(routeCalcSchema, 'body'), async (req, res, next) => {
            try {
              const { pickupLat, pickupLng, destLat, destLng } = req.body;
              const route = await calculateRouteDetails(pickupLat, pickupLng, destLat, destLng);
              return sendSuccess(res, 'Route calculated successfully', { route });
            } catch (err) {
              next(err);
            }
          });

          // ============================================================================
          // 12. HOSPITALS, DOCTORS & APPOINTMENTS (/api/hospitals, /api/doctors, /api/appointments)
          // ============================================================================
          apiRouter.get('/hospitals', async (req, res, next) => {
            try {
              const specialty = String(req.query.specialty || '').toLowerCase();
              const area = String(req.query.area || '').toLowerCase();
              const facility = String(req.query.facility || '').toLowerCase();
              const coords = area
                ? await geocodeAddress(`${area}, Pune`).then((g) => ({ lat: g.lat, lng: g.lng }))
                : resolveCoordinates('Thergaon, Pune');

              const allHospitals = await db.getHospitals();
              const results = allHospitals
                .filter((h) => {
                  if (specialty && !h.specialties.some((s) => s.toLowerCase().includes(specialty))) return false;
                  if (area && !h.area.toLowerCase().includes(area) && !h.address.toLowerCase().includes(area)) return false;
                  if (facility && !h.facilities.some((f) => f.toLowerCase().includes(facility))) return false;
                  return true;
                })
                .map((h) => {
                  const distance_km = calculateStraightLineDistanceKm(coords.lat, coords.lng, h.latitude, h.longitude);
                  const hasSpecialty = !specialty || h.specialties.some((s) => s.toLowerCase().includes(specialty));
                  const hasFacility = !facility || h.facilities.some((f) => f.toLowerCase().includes(facility));
                  const distancePoints = Math.max(40, Math.min(100, Math.round(100 - distance_km * 5)));
                  const requirementMatchPercent = Math.round(
                    (hasSpecialty ? 35 : 15) +
                    (hasFacility ? 25 : 10) +
                    distancePoints * 0.25 +
                    (h.is_verified ? 15 : 0)
                  );

                  return {
                    ...h,
                    distance_km,
                    requirement_match_percent: Math.min(100, requirementMatchPercent),
                    match_explanation: `Requirement Match (${Math.min(100, requirementMatchPercent)}%): Based on requested specialty (${specialty || 'Any'}), facilities (${facility || 'Standard'}), verified credentials, and ${distance_km} km estimated distance. Note: Describes requirement matching only, NOT medical quality or treatment success probability.`
                  };
                })
                .sort((a, b) => b.requirement_match_percent - a.requirement_match_percent);

              return sendSuccess(res, 'Hospitals fetched', { searchCenter: coords, hospitals: results });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/hospitals/:id', (req, res, next) => {
            try {
              const hospital = db.hospitals.find((h) => h.id === req.params.id);
              if (!hospital) throw new AppError('Hospital not found', 404, 'HOSPITAL_NOT_FOUND');
              const doctors = db.doctors.filter((d) => d.hospital_id === hospital.id);
              return sendSuccess(res, 'Hospital details fetched', { hospital, doctors });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/doctors', async (req, res, next) => {
            try {
              const specialty = String(req.query.specialty || '').toLowerCase();
              const language = String(req.query.language || '').toLowerCase();
              const allHospitals = await db.getHospitals();
              const results = db.doctors
                .filter((d) => {
                  if (specialty && !d.specialty.toLowerCase().includes(specialty)) return false;
                  if (language && !d.languages.some((l) => l.toLowerCase() === language)) return false;
                  return true;
                })
                .map((d) => {
                  const hospital = allHospitals.find((h) => h.id === d.hospital_id);
                  return {
                    ...d,
                    hospital_name: hospital?.name || 'Associated Clinic (DEMO)',
                    hospital_area: hospital?.area || 'Pune',
                    latitude: hospital?.latitude ?? 18.6011,
                    longitude: hospital?.longitude ?? 73.7641
                  };
                });

              return sendSuccess(res, 'Doctors fetched', { doctors: results });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/doctors/:id', (req, res, next) => {
            try {
              const doctor = db.doctors.find((d) => d.id === req.params.id);
              if (!doctor) throw new AppError('Doctor not found', 404, 'DOCTOR_NOT_FOUND');
              const hospital = db.hospitals.find((h) => h.id === doctor.hospital_id);
              return sendSuccess(res, 'Doctor profile fetched', { doctor, hospital });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.post('/appointments', authenticateUser, requireRole('PATIENT', 'CHW', 'ADMIN'), validateRequest(appointmentCreateSchema), (req, res, next) => {
            try {
              const doctor = db.doctors.find((d) => d.id === req.body.doctor_id);
              if (!doctor) throw new AppError('Doctor not found', 404, 'DOCTOR_NOT_FOUND');
              if (!doctor.is_registration_verified) {
                throw new AppError('Cannot book consultation with unverified practitioner', 400, 'DOCTOR_UNVERIFIED');
              }
              const now = new Date().toISOString();
              const appointment = {
                id: crypto.randomUUID(),
                patient_id: req.user!.id,
                assisted_by_chw_id: req.user!.role === 'CHW' ? req.user!.id : undefined,
                doctor_id: doctor.id,
                hospital_id: doctor.hospital_id,
                consultation_type: req.body.consultation_type,
                preferred_slot: req.body.preferred_slot,
                preferred_language: req.body.preferred_language,
                symptoms_note: req.body.symptoms_note,
                patient_consent: req.body.patient_consent,
                video_room_url:
                  req.body.consultation_type === 'TELECONSULTATION'
                    ? `https://teleconsult-demo-adapter.arogyavaani.in/room/${crypto.randomUUID()}?simulated=true`
                    : undefined,
                status: 'REQUESTED' as const,
                created_at: now,
                updated_at: now
              };
              db.appointment_requests.unshift(appointment);
              return sendSuccess(
                res,
                'Demo appointment enquiry submitted (SIMULATED DEMO — No real medical consultation has occurred)',
                { appointment, doctor },
                201
              );
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/appointments', authenticateUser, (req, res) => {
            const list = db.appointment_requests
              .filter((a) => a.patient_id === req.user!.id || a.assisted_by_chw_id === req.user!.id || req.user!.role === 'ADMIN')
              .map((a) => {
                const doctor = db.doctors.find((d) => d.id === a.doctor_id);
                const hospital = db.hospitals.find((h) => h.id === a.hospital_id);
                return {
                  ...a,
                  doctor_name: doctor?.full_name,
                  doctor_specialty: doctor?.specialty,
                  hospital_name: hospital?.name
                };
              });
            return sendSuccess(res, 'Appointments fetched', { appointments: list });
          });

          // ============================================================================
          // 13. BLOOD ASSISTANCE & AUTHORIZED MEDICAL LOGISTICS (/api/blood/*)
          // ============================================================================
          apiRouter.get('/blood/banks', (req, res) => {
            const bloodGroup = String(req.query.blood_group || '').toUpperCase();
            const component = String(req.query.component || 'PRBC').toUpperCase() as
              | 'WHOLE_BLOOD'
              | 'PRBC'
              | 'PLATELETS'
              | 'PLASMA';

            const banks = db.blood_banks
              .filter((b) => b.is_verified)
              .map((b) => {
                const groupInv = bloodGroup ? b.inventory[bloodGroup] : undefined;
                const availableUnits = groupInv ? groupInv[component] || 0 : null;
                return {
                  ...b,
                  queried_blood_group: bloodGroup || 'ALL',
                  queried_component: component,
                  available_units: availableUnits,
                  simulation_notice: 'SIMULATED DEMO BLOOD BANK RECORD — Authorized Blood Center Adapter only. Ordinary ride-hailing dispatch is strictly prohibited.'
                };
              });

            return sendSuccess(res, 'Verified participating blood banks fetched (SIMULATED DEMO)', { blood_banks: banks });
          });

          apiRouter.post('/blood/requests', authenticateUser, validateRequest(bloodRequestCreateSchema), (req, res) => {
            const { blood_group, component, units, urgency, treating_hospital, location_text, latitude, longitude, contact_phone, consent_given } = req.body;
            const matchingBank = db.blood_banks.find(
              (b) => b.is_verified && (b.inventory[blood_group]?.[component as 'PRBC'] || 0) >= units
            );
            const now = new Date().toISOString();
            const bloodReq = {
              id: crypto.randomUUID(),
              patient_id: req.user!.id,
              blood_group,
              component,
              units,
              urgency,
              treating_hospital,
              location_text,
              latitude,
              longitude,
              contact_phone,
              consent_given,
              matched_blood_bank_id: matchingBank?.id,
              logistics_status: matchingBank ? ('BANK_CONFIRMED' as const) : ('AWAITING_BANK_CONFIRMATION' as const),
              chain_of_custody_log: [
                {
                  step: 'REQUEST_LOGGED_WITH_PATIENT_CONSENT',
                  timestamp: now,
                  actor: req.user!.full_name
                },
                ...(matchingBank
                  ? [
                    {
                      step: `VERIFIED_BLOOD_BANK_RESERVATION_SIMULATED (${matchingBank.name})`,
                      timestamp: now,
                      actor: 'Authorized Blood Bank Adapter (DEMO)'
                    },
                    {
                      step: 'COLD_CHAIN_AUTHORIZED_MEDICAL_TRANSPORT_ASSIGNED (No ride-hailing allowed)',
                      timestamp: now,
                      actor: 'ArogyaVaani Cold-Chain Medical Logistics'
                    }
                  ]
                  : [])
              ],
              created_at: now
            };
            db.blood_requests.unshift(bloodReq);
            return sendSuccess(res, 'Blood assistance request logged with chain-of-custody tracking (SIMULATED DEMO)', {
              blood_request: bloodReq,
              matched_blood_bank: matchingBank || null
            }, 201);
          });

          apiRouter.get('/blood/requests', authenticateUser, (req, res) => {
            const list = db.blood_requests.filter(
              (r) => r.patient_id === req.user!.id || req.user!.role === 'ADMIN'
            );
            return sendSuccess(res, 'Blood assistance requests fetched', { blood_requests: list });
          });

          // ============================================================================
          // 14. ADMIN DASHBOARD (/api/admin/*)
          // ============================================================================
          apiRouter.get('/admin/dashboard', authenticateUser, requireRole('ADMIN'), (_req, res) => {
            const totalPatients = db.profiles.filter((p) => p.role === 'PATIENT').length;
            const totalVendors = db.vendors.length;
            const pendingVendorVerifications = db.vendors.filter((v) => v.verification_status === 'PENDING').length;
            const totalRequests = db.medicine_requests.length;
            const completedOrders = db.orders.filter((o) => o.status === 'DELIVERED' || o.payment_status === 'PAID').length;
            const cancelledOrders = db.orders.filter((o) => o.status === 'CANCELLED').length;
            const transactionVolume = Number(
              db.transactions.reduce((acc, t) => acc + t.gross_amount, 0).toFixed(2)
            );
            const platformRevenue = Number(
              db.transactions.reduce((acc, t) => acc + t.platform_fee, 0).toFixed(2)
            );

            return sendSuccess(res, 'Admin dashboard metrics fetched', {
              metrics: {
                totalPatients,
                totalVendors,
                pendingVendorVerifications,
                totalRequests,
                completedOrders,
                cancelledOrders,
                transactionVolume,
                platformRevenue
              },
              patients: db.profiles.filter((p) => p.role === 'PATIENT' || p.role === 'CHW').map(stripPassword),
              vendors: db.vendors,
              requests: db.medicine_requests.slice(0, 20)
            });
          });

          apiRouter.get('/admin/vendors', authenticateUser, requireRole('ADMIN'), (_req, res) => {
            const vendors = db.vendors.map((v) => {
              const owner = db.profiles.find((p) => p.id === v.user_id);
              const docs = db.vendor_documents.filter((d) => d.vendor_id === v.id);
              return {
                ...v,
                owner_email: owner?.email,
                owner_is_suspended: owner?.is_suspended ?? false,
                documents: docs
              };
            });
            return sendSuccess(res, 'All vendors fetched', { vendors });
          });

          apiRouter.patch('/admin/vendors/:id/verify', authenticateUser, requireRole('ADMIN'), (req, res, next) => {
            try {
              const vendor = db.vendors.find((v) => v.id === req.params.id);
              if (!vendor) throw new AppError('Vendor not found', 404, 'VENDOR_NOT_FOUND');
              vendor.verification_status = 'VERIFIED';
              vendor.updated_at = new Date().toISOString();
              for (const doc of db.vendor_documents.filter((d) => d.vendor_id === vendor.id)) {
                doc.status = 'VERIFIED';
                doc.updated_at = vendor.updated_at;
              }
              db.logAudit(req.user!.id, 'ADMIN', 'VENDOR_VERIFIED', 'vendors', vendor.id);
              return sendSuccess(res, 'Vendor verified successfully', { vendor });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.patch('/admin/vendors/:id/reject', authenticateUser, requireRole('ADMIN'), (req, res, next) => {
            try {
              const vendor = db.vendors.find((v) => v.id === req.params.id);
              if (!vendor) throw new AppError('Vendor not found', 404, 'VENDOR_NOT_FOUND');
              vendor.verification_status = 'REJECTED';
              vendor.updated_at = new Date().toISOString();
              db.logAudit(req.user!.id, 'ADMIN', 'VENDOR_REJECTED', 'vendors', vendor.id, {
                reason: req.body.reason || 'Verification documents rejected'
              });
              return sendSuccess(res, 'Vendor verification rejected', { vendor });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.patch('/admin/users/:id/suspend', authenticateUser, requireRole('ADMIN'), (req, res, next) => {
            try {
              const target = db.profiles.find((p) => p.id === req.params.id);
              if (!target) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
              if (target.role === 'ADMIN') throw new AppError('Cannot suspend an admin account', 400, 'CANNOT_SUSPEND_ADMIN');
              target.is_suspended = req.body.is_suspended !== undefined ? Boolean(req.body.is_suspended) : !target.is_suspended;
              target.updated_at = new Date().toISOString();
              db.logAudit(req.user!.id, 'ADMIN', target.is_suspended ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED', 'profiles', target.id);
              return sendSuccess(res, `User account ${target.is_suspended ? 'suspended' : 'reactivated'}`, {
                user: stripPassword(target)
              });
            } catch (err) {
              next(err);
            }
          });

          apiRouter.get('/admin/orders', authenticateUser, requireRole('ADMIN'), (_req, res) => {
            return sendSuccess(res, 'All platform orders fetched', { orders: db.orders });
          });

          apiRouter.get('/admin/transactions', authenticateUser, requireRole('ADMIN'), (_req, res) => {
            return sendSuccess(res, 'All platform transactions fetched', { transactions: db.transactions });
          });

          apiRouter.get('/admin/audit-logs', authenticateUser, requireRole('ADMIN'), (_req, res) => {
            return sendSuccess(res, 'Audit logs fetched', { audit_logs: db.audit_logs });
          });
