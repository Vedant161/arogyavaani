import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  FileText,
  CreditCard,
  CheckCircle,
  XCircle,
  Building2,
  Stethoscope,
  Droplet,
  WifiOff,
  RefreshCw,
  Download
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { WisprVoiceAssistant, ExtractedIntentResult } from '../../components/voice/WisprVoiceAssistant';
import { HealthcareMap, PharmacyMap } from '../../components/maps/PharmacyMap';

// ============================================================================
// 1. PATIENT DASHBOARD (/patient/dashboard)
// ============================================================================
export const PatientDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [requests, setRequests] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [nearbyVendors, setNearbyVendors] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [addresses, setAddresses] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [routeWaypoints, setRouteWaypoints] = useState<Array<[number, number]> | undefined>(undefined);
  const [routeLabel, setRouteLabel] = useState<string>('Click any pharmacy marker to calculate live road route.');

  const loadDashboard = useCallback(async () => {
    try {
      const [reqRes, ordRes, venRes, addrRes] = await Promise.all([
        api.get('/requests'),
        api.get('/orders'),
        api.get('/vendors/nearby?location=Thergaon'),
        api.get('/patients/addresses')
      ]);
      setRequests(reqRes.data.data.requests || []);
      setOrders(ordRes.data.data.orders || []);
      setNearbyVendors(venRes.data.data.vendors || []);
      setAddresses(addrRes.data.data.addresses || []);
      setMapError(null);
    } catch {
      setMapError('Unable to load live nearby pharmacies from server.');
    } finally {
      setMapLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    // Realtime fallback polling every 6 seconds
    const timer = setInterval(loadDashboard, 6000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  const handleNavigateIntent = (intent: ExtractedIntentResult) => {
    if (intent.intent === 'HOSPITAL_DISCOVERY' || intent.intent === 'EMERGENCY_NAVIGATION') {
      navigate('/patient/hospitals');
    } else if (intent.intent === 'DOCTOR_DISCOVERY' || intent.intent === 'APPOINTMENT_REQUEST') {
      navigate('/patient/doctors');
    } else if (intent.intent === 'BLOOD_ASSISTANCE') {
      navigate('/patient/blood');
    } else if (intent.intent === 'ORDER_TRACKING') {
      navigate('/patient/orders');
    } else {
      navigate('/patient/medicines');
    }
  };

  return (
    <div>
      {/* Rich Gradient Welcome Banner + Quick Stats */}
      <div
        className="card"
        style={{
          marginBottom: '1.5rem',
          padding: '1.65rem 1.85rem',
          background: 'linear-gradient(135deg, #0F172A 0%, #0F52BA 58%, #0D9488 100%)',
          color: '#FFFFFF',
          border: 'none',
          boxShadow: '0 16px 32px -12px rgba(15, 82, 186, 0.3)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span
              className="badge"
              style={{
                background: 'rgba(255,255,255,0.16)',
                color: '#99F6E4',
                border: '1px solid rgba(255,255,255,0.25)',
                marginBottom: '0.45rem'
              }}
            >
              ● Voice-First Patient Workspace
            </span>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
              Namaste, {user?.full_name}
            </h1>
            <p style={{ color: 'rgba(226, 232, 240, 0.9)', fontSize: '0.92rem', marginTop: '0.2rem' }}>
              Delivery Area:{' '}
              <strong>{addresses[0] ? `${addresses[0].address_line}, ${addresses[0].area}` : 'Thergaon, Pune'}</strong> • Speak in any Indian language or English below
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Link
              to="/patient/hospitals"
              className="btn"
              style={{ background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.3)' }}
            >
              <Building2 size={16} /> Nearby Hospitals
            </Link>
            <Link
              to="/patient/doctors"
              className="btn"
              style={{ background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.3)' }}
            >
              <Stethoscope size={16} /> Find Doctors
            </Link>
            <Link
              to="/patient/blood"
              className="btn"
              style={{ background: '#FFFFFF', color: '#0F52BA', fontWeight: 700 }}
            >
              <Droplet size={16} /> Blood Aid
            </Link>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '0.85rem',
            marginTop: '1.25rem',
            paddingTop: '1.1rem',
            borderTop: '1px solid rgba(255,255,255,0.16)'
          }}
        >
          <div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#93C5FD' }}>{requests.length}</div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(226, 232, 240, 0.8)' }}>Active Medicine Requests</div>
          </div>
          <div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#5EEAD4' }}>{orders.length}</div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(226, 232, 240, 0.8)' }}>Tracked Pharmacy Orders</div>
          </div>
          <div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#6EE7B7' }}>{nearbyVendors.length}</div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(226, 232, 240, 0.8)' }}>Verified Nearby Pharmacies</div>
          </div>
          <div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#FDE68A' }}>253,973</div>
            <div style={{ fontSize: '0.78rem', color: 'rgba(226, 232, 240, 0.8)' }}>Catalogue Medicines Available</div>
          </div>
        </div>
      </div>

      {/* Primary Feature: Wispr Flow Voice Assistant */}
      <div style={{ marginBottom: '1.5rem' }}>
        <WisprVoiceAssistant
          onRequestCreated={(reqId) => navigate(`/patient/requests/${reqId}`)}
          onNavigateIntent={handleNavigateIntent}
        />
      </div>

      {/* Quick Medicine Search Bar */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/patient/medicines?q=${encodeURIComponent(searchQuery)}`);
          }}
          style={{ display: 'flex', gap: '0.75rem' }}
        >
          <input
            className="form-input"
            placeholder="Quick Medicine Search (e.g., Paracetamol, Amoxicillin, Metformin, ORS)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Search size={17} /> Search Catalog
          </button>
        </form>
      </div>

      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        {/* Active Requests */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Active Medicine Requests ({requests.length})</h2>
            <Link to="/patient/requests" className="btn btn-outline" style={{ padding: '0.3rem 0.65rem', fontSize: '0.82rem' }}>
              View All
            </Link>
          </div>
          {requests.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No requests yet. Speak into the Voice Assistant above to request medicines.
            </p>
          ) : (
            requests.slice(0, 4).map((r) => (
              <div
                key={r.id}
                style={{
                  padding: '0.75rem',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <strong>{r.medicine_name}</strong> ({r.quantity} {r.unit})
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {r.location_text} • {r.quotations_count || 0} Quotations Received
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="badge badge-blue">{r.status}</span>
                  <Link to={`/patient/requests/${r.id}`} className="btn btn-primary" style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}>
                    Compare Quotes
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Active Orders */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Active Orders ({orders.length})</h2>
            <Link to="/patient/orders" className="btn btn-outline" style={{ padding: '0.3rem 0.65rem', fontSize: '0.82rem' }}>
              Track All
            </Link>
          </div>
          {orders.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No orders placed yet. Select a pharmacy quotation on your request to create an order.
            </p>
          ) : (
            orders.slice(0, 4).map((o) => (
              <div
                key={o.id}
                style={{
                  padding: '0.75rem',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <strong>{o.vendor_name}</strong> — ₹{o.total_amount}
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {o.fulfilment_type} • Payment: {o.payment_status}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className={`badge ${o.payment_status === 'PAID' ? 'badge-green' : 'badge-amber'}`}>
                    {o.status}
                  </span>
                  <Link to={`/patient/orders/${o.id}`} className="btn btn-outline" style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}>
                    Track / Pay
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Nearby Verified Pharmacies Map */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title"><MapPin size={20} color="var(--primary)" /> Nearby Verified Pharmacies</h2>
          <span className="badge badge-teal">{nearbyVendors.length} Verified Pharmacies Active</span>
        </div>
        <HealthcareMap
          center={[addresses[0]?.latitude || 18.6011, addresses[0]?.longitude || 73.7641]}
          loading={mapLoading}
          error={mapError}
          emptyMessage="No verified pharmacies found within service radius."
          distanceLabel={routeLabel}
          routeWaypoints={routeWaypoints}
          onSelectMarker={async (marker) => {
            if (marker.type === 'patient') return;
            const pLat = addresses[0]?.latitude || 18.6011;
            const pLng = addresses[0]?.longitude || 73.7641;
            try {
              const res = await api.get(
                `/maps/route?pickupLat=${marker.lat}&pickupLng=${marker.lng}&destLat=${pLat}&destLng=${pLng}`
              );
              const r = res.data.data.route;
              setRouteWaypoints(r.waypoints);
              setRouteLabel(`${marker.title} → Patient: ${r.distanceLabel}`);
            } catch {
              setMapError('Could not calculate route to selected pharmacy.');
            }
          }}
          markers={[
            {
              id: 'patient-home',
              title: `Patient Location: ${user?.full_name || 'You'}`,
              subtitle: addresses[0] ? `${addresses[0].address_line}, ${addresses[0].area}` : 'Thergaon, Pune',
              lat: Number(addresses[0]?.latitude ?? 18.6011),
              lng: Number(addresses[0]?.longitude ?? 73.7641),
              type: 'patient'
            },
            ...nearbyVendors.map((v) => ({
              id: v.id,
              title: v.pharmacy_name,
              subtitle: `${v.area} • ${v.distance_km} km est.`,
              lat: Number(v.latitude),
              lng: Number(v.longitude),
              type: 'pharmacy' as const
            }))
          ]}
        />
      </div>
    </div>
  );
};

// ============================================================================
// 2. DEDICATED VOICE ASSISTANT PAGE (/patient/assistant)
// ============================================================================
export const PatientAssistantPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Multilingual Voice Healthcare Assistant</h1>
      <WisprVoiceAssistant
        onRequestCreated={(reqId) => navigate(`/patient/requests/${reqId}`)}
        onNavigateIntent={(ext) => {
          if (ext.intent.includes('HOSPITAL') || ext.intent.includes('EMERGENCY')) navigate('/patient/hospitals');
          else if (ext.intent.includes('DOCTOR') || ext.intent.includes('APPOINTMENT')) navigate('/patient/doctors');
          else if (ext.intent.includes('BLOOD')) navigate('/patient/blood');
          else navigate('/patient/requests');
        }}
      />
    </div>
  );
};

// ============================================================================
// 3. MEDICINES CATALOG & MANUAL REQUEST CREATION (/patient/medicines)
// ============================================================================
export const PatientMedicinesPage: React.FC = () => {
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [medicines, setMedicines] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [query, setQuery] = useState('');
  const [coverageNotice, setCoverageNotice] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedMed, setSelectedMed] = useState<any | null>(null);
  const [quantity, setQuantity] = useState(2);
  const [locationText, setLocationText] = useState('Thergaon, Pune');
  const [deliveryPref, setDeliveryPref] = useState<'DELIVERY' | 'PICKUP' | 'EITHER'>('EITHER');
  const [prescriptionFileId, setPrescriptionFileId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchMedicines = useCallback(async (q = '', cat = '') => {
    const res = await api.get(
      `/medicines/search?q=${encodeURIComponent(q)}&category=${encodeURIComponent(cat)}`
    );
    setMedicines(res.data.data.medicines || []);
    setCoverageNotice(res.data.data.catalogue_coverage_notice || '');
  }, []);

  useEffect(() => {
    fetchMedicines();
    api.get('/medicines/categories').then((res) => setCategories(res.data.data.categories || []));
  }, [fetchMedicines]);

  const handleRxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const res = await api.post('/storage/presigned-upload', {
        category: 'PRESCRIPTION',
        original_name: file.name,
        mime_type: file.type || 'application/pdf',
        size_bytes: file.size
      });
      const { uploadUrl, file: stored } = res.data.data;
      await fetch(uploadUrl, { method: 'PUT', body: file }).catch(() => undefined);
      setPrescriptionFileId(stored.id);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to upload prescription'
      );
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMed) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post('/requests', {
        medicine_id: selectedMed.id,
        medicine_name: selectedMed.name,
        quantity,
        unit: selectedMed.unit,
        location_text: locationText,
        delivery_preference: deliveryPref,
        prescription_file_id: prescriptionFileId
      });
      navigate(`/patient/requests/${res.data.data.request.id}`);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not create request'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Universal Medicine Catalogue &amp; Live Pharmacy Inventory</h1>
          {coverageNotice && (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>{coverageNotice}</p>
          )}
        </div>
        <span className="badge badge-blue">{medicines.length} Verified Catalogue Products</span>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="grid-2">
          <input
            className="form-input"
            placeholder="Search in any script or language (Brand, Generic Salt, Strength, e.g., Dolo 650, প্যারাসিটামল, પેરાસિટામોલ, Augmentin)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              fetchMedicines(e.target.value, selectedCategory);
            }}
          />
          <select
            className="form-select"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              fetchMedicines(query, e.target.value);
            }}
          >
            <option value="">All Therapeutic Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedMed && (
        <div className="card" style={{ marginBottom: '1.5rem', border: '2px solid var(--primary)' }}>
          <div className="card-header">
            <h2 className="card-title">Request Availability: {selectedMed.name}</h2>
            <button type="button" className="btn btn-outline" onClick={() => setSelectedMed(null)}>Close</button>
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handleCreateRequest}>
            <div className="grid-3">
              <div className="form-group">
                <label className="form-label">Quantity ({selectedMed.unit}) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  className="form-input"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Delivery / Pickup Area *</label>
                <input
                  required
                  className="form-input"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Preference</label>
                <select
                  className="form-select"
                  value={deliveryPref}
                  onChange={(e) => setDeliveryPref(e.target.value as 'DELIVERY' | 'PICKUP' | 'EITHER')}
                >
                  <option value="EITHER">Either Delivery or Pickup</option>
                  <option value="DELIVERY">Home Delivery</option>
                  <option value="PICKUP">Store Pickup</option>
                </select>
              </div>
            </div>

            {selectedMed.requires_prescription && (
              <div className="form-group">
                <label className="form-label" style={{ color: 'var(--error)' }}>
                  * Doctor Prescription Required for {selectedMed.name} (Upload PDF/JPG)
                </label>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleRxUpload} className="form-input" />
                {prescriptionFileId && (
                  <small style={{ color: 'var(--success)' }}>✓ Prescription uploaded ({prescriptionFileId.slice(0, 8)})</small>
                )}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Sending Request...' : 'Broadcast Request to Nearby Verified Pharmacies'}
            </button>
          </form>
        </div>
      )}

      <div className="grid-3">
        {medicines.map((m) => (
          <div key={m.id} className="card">
            <div className="card-header">
              <div>
                <strong>{m.name}</strong>
                {m.brand_name && m.brand_name !== m.name && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--primary)' }}>Brand: {m.brand_name}</div>
                )}
              </div>
              <span className={`badge ${m.requires_prescription ? 'badge-amber' : 'badge-green'}`}>
                {m.requires_prescription ? 'Rx Required' : 'OTC'}
              </span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              <strong>Salt:</strong> {m.generic_name} • <strong>Form:</strong> {m.dosage_form} ({m.strength})
            </p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              <strong>Category:</strong> {m.category} • <strong>Mfr:</strong> {m.manufacturer || 'Licensed Pharma'}
            </p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              <strong>Pack:</strong> {m.pack_size || 'Standard Pack'} • <strong>SKU:</strong> {m.sku || 'N/A'}
            </p>
            <div style={{ margin: '0.5rem 0', padding: '0.45rem 0.6rem', background: '#F8FAFC', borderRadius: '6px', fontSize: '0.84rem' }}>
              <div>Reference MRP: <strong>₹{m.reference_price}</strong> / {m.unit}</div>
              {m.available_pharmacies_count > 0 ? (
                <div style={{ color: 'var(--success)', fontWeight: 600 }}>
                  ✓ In Stock at {m.available_pharmacies_count} Verified Pharmacies (From ₹{m.lowest_available_price}/{m.unit})
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)' }}>
                  Catalogue Product (Request live pharmacy quote)
                </div>
              )}
            </div>
            {m.same_ingredient_alternatives && m.same_ingredient_alternatives.length > 0 && (
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                <strong>Same-Salt Alternatives:</strong>{' '}
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {m.same_ingredient_alternatives.map((alt: any) => `${alt.name} (${alt.strength})`).join(', ')}
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                setSelectedMed(m);
                setError(null);
              }}
            >
              Request from Nearby Pharmacies
            </button>
          </div>
        ))}
        {medicines.length === 0 && (
          <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center' }}>
            <strong>No verified medicine found matching &ldquo;{query}&rdquo;.</strong>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
              ArogyaVaani only displays verified catalogue records and never fabricates unverified drugs. Try searching by generic salt name or clear the category filter.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 4. PATIENT REQUESTS LIST & DETAIL / QUOTATION COMPARISON (/patient/requests/:requestId)
// ============================================================================
export const PatientRequestsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [requests, setRequests] = useState<any[]>([]);

  const load = useCallback(async () => {
    const res = await api.get('/requests');
    setRequests(res.data.data.requests || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="card-header">
        <h1 style={{ fontSize: '1.5rem' }}>My Medicine Requests</h1>
        <Link to="/patient/assistant" className="btn btn-primary">+ New Voice Request</Link>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Qty</th>
                <th>Location</th>
                <th>Status</th>
                <th>Quotations</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.medicine_name}</strong></td>
                  <td>{r.quantity} {r.unit}</td>
                  <td>{r.location_text}</td>
                  <td><span className="badge badge-blue">{r.status}</span></td>
                  <td>{r.quotations_count || 0} quotes ({r.notified_vendors_count || 0} notified)</td>
                  <td>
                    <Link to={`/patient/requests/${r.id}`} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }}>
                      View & Select Quote
                    </Link>
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No medicine requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const PatientRequestDetailPage: React.FC = () => {
  const { requestId } = useParams<{ requestId: string }>();
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any | null>(null);
  const [fulfilmentType, setFulfilmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [error, setError] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!requestId) return;
    const res = await api.get(`/requests/${requestId}`);
    setData(res.data.data);
  }, [requestId]);

  useEffect(() => {
    loadDetail();
    const timer = setInterval(loadDetail, 4000);
    return () => clearInterval(timer);
  }, [loadDetail]);

  const handleSelectQuotation = async (quotationId: string) => {
    setSelectingId(quotationId);
    setError(null);
    try {
      const res = await api.post('/orders', {
        quotation_id: quotationId,
        fulfilment_type: fulfilmentType,
        delivery_address: data?.request?.location_text,
        idempotency_key: `sel_${quotationId}`
      });
      navigate(`/patient/orders/${res.data.data.order.id}`);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to create order from quotation'
      );
    } finally {
      setSelectingId(null);
    }
  };

  const handleCancelRequest = async () => {
    if (!requestId) return;
    try {
      await api.patch(`/requests/${requestId}/cancel`);
      loadDetail();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Cannot cancel request'
      );
    }
  };

  if (!data) return <div className="card">Loading request details...</div>;
  const { request, quotations, notifications, order } = data;

  return (
    <div>
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-header">
          <div>
            <h1 style={{ fontSize: '1.4rem' }}>
              Request: {request.medicine_name} ({request.quantity} {request.unit})
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Location: {request.location_text} • Preference: {request.delivery_preference}
              {request.source_transcript && ` • Voice Transcript: "${request.source_transcript}"`}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <span className="badge badge-blue">{request.status}</span>
            {['OPEN', 'VENDOR_RESPONDED'].includes(request.status) && (
              <button type="button" className="btn btn-danger" onClick={handleCancelRequest}>
                <XCircle size={16} /> Cancel Request
              </button>
            )}
          </div>
        </div>

        {order && (
          <div className="alert alert-success" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Order Created (#{order.id.slice(0, 8)}) — Status: <strong>{order.status}</strong></span>
            <Link to={`/patient/orders/${order.id}`} className="btn btn-primary">Go to Order & Payment</Link>
          </div>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-header">
          <h2 className="card-title">Responding Pharmacy Quotations ({quotations.length})</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 600 }}>Choose Fulfilment Mode:</label>
            <select
              className="form-select"
              style={{ width: 'auto' }}
              value={fulfilmentType}
              onChange={(e) => setFulfilmentType(e.target.value as 'DELIVERY' | 'PICKUP')}
            >
              <option value="DELIVERY">Home Delivery</option>
              <option value="PICKUP">Self Store Pickup (₹0 Delivery Fee)</option>
            </select>
          </div>
        </div>

        {quotations.length === 0 ? (
          <div className="alert alert-info">
            Waiting for nearby verified pharmacies to submit quotations ({notifications.length} eligible pharmacies notified)...
          </div>
        ) : (
          <div className="grid-2">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {quotations.map((q: any) => (
              <div key={q.id} className="card" style={{ border: '2px solid var(--primary)' }}>
                <div className="card-header">
                  <strong>{q.vendor_name}</strong>
                  <span className="badge badge-green">Match Score: {q.match_score}/100</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Area: {q.vendor_area} • Distance: {q.distance_km} km est. • Est. Time: {q.estimated_minutes} mins
                </p>
                {q.score_breakdown && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    Explainable Score (40/25/20/15): Stock {q.score_breakdown.availabilityScore} • Dist {q.score_breakdown.distanceScore} • Rel {q.score_breakdown.reliabilityScore} • Price {q.score_breakdown.priceScore}
                  </p>
                )}
                <div style={{ margin: '0.75rem 0', padding: '0.6rem', background: '#F8FAFC', borderRadius: '8px' }}>
                  <div>Medicine Subtotal: <strong>₹{q.total_medicine_price}</strong> (₹{q.unit_price}/unit)</div>
                  <div>Delivery Fee: <strong>₹{fulfilmentType === 'DELIVERY' ? q.delivery_fee : 0}</strong></div>
                  <div style={{ fontSize: '1.05rem', marginTop: '0.25rem', color: 'var(--primary)' }}>
                    Total Payable: <strong>₹{q.total_medicine_price + (fulfilmentType === 'DELIVERY' ? q.delivery_fee : 0)}</strong>
                  </div>
                </div>
                {['OPEN', 'VENDOR_RESPONDED'].includes(request.status) && (
                  <button
                    type="button"
                    className="btn btn-success"
                    style={{ width: '100%' }}
                    disabled={selectingId === q.id}
                    onClick={() => handleSelectQuotation(q.id)}
                  >
                    <CheckCircle size={17} />{' '}
                    {selectingId === q.id ? 'Creating Order...' : `Select ${q.vendor_name} & Create Order`}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: '0.75rem' }}>
          Notified Verified Pharmacies ({notifications.length})
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pharmacy</th>
                <th>Area</th>
                <th>Est. Distance</th>
                <th>Match Score (0-100)</th>
                <th>Notification Status</th>
              </tr>
            </thead>
            <tbody>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {notifications.map((n: any) => (
                <tr key={n.id}>
                  <td>{n.pharmacy_name}</td>
                  <td>{n.area}</td>
                  <td>{n.distance_km} km (Straight-line est.)</td>
                  <td><strong>{n.match_score}</strong></td>
                  <td><span className="badge badge-blue">{n.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. PATIENT ORDERS & PAYMENT VERIFICATION (/patient/orders & /patient/orders/:orderId)
// ============================================================================
export const PatientOrdersPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    api.get('/orders').then((res) => setOrders(res.data.data.orders || []));
  }, []);

  return (
    <div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>My Medicine Orders</h1>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Pharmacy</th>
                <th>Fulfilment</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Order Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id.slice(0, 8)}</td>
                  <td><strong>{o.vendor_name}</strong></td>
                  <td>{o.fulfilment_type}</td>
                  <td>₹{o.total_amount}</td>
                  <td>
                    <span className={`badge ${o.payment_status === 'PAID' ? 'badge-green' : 'badge-amber'}`}>
                      {o.payment_status}
                    </span>
                  </td>
                  <td><span className="badge badge-blue">{o.status}</span></td>
                  <td>
                    <Link to={`/patient/orders/${o.id}`} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }}>
                      Track & Pay
                    </Link>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const PatientOrderDetailPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [detail, setDetail] = useState<any | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    const res = await api.get(`/orders/${orderId}`);
    setDetail(res.data.data);
  }, [orderId]);

  useEffect(() => {
    loadOrder();
    const timer = setInterval(loadOrder, 4000);
    return () => clearInterval(timer);
  }, [loadOrder]);

  const handlePayNow = async () => {
    if (!orderId) return;
    setPaying(true);
    setError(null);
    setPaymentMessage(null);
    try {
      const createRes = await api.post('/payments/create-order', { order_id: orderId });
      const { payment, testCheckoutAuth } = createRes.data.data;

      // Verify payment using server-computed HMAC SHA-256 signature
      const verifyRes = await api.post('/payments/verify', {
        order_id: orderId,
        razorpay_order_id: payment.gateway_order_id,
        razorpay_payment_id: testCheckoutAuth?.razorpay_payment_id || `pay_${Date.now()}`,
        razorpay_signature: testCheckoutAuth?.razorpay_signature || 'SIMULATED_VALID_SIGNATURE'
      });

      setPaymentMessage(
        `Payment completed and verified! Transaction Reference: ${verifyRes.data.data.transaction.gateway_reference}`
      );
      await loadOrder();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Payment processing failed'
      );
    } finally {
      setPaying(false);
    }
  };

  if (!detail) return <div className="card">Loading order tracking...</div>;
  const { order, items, route } = detail;

  return (
    <div>
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-header">
          <div>
            <h1 style={{ fontSize: '1.4rem' }}>Order #{order.id.slice(0, 8)} — {order.vendor_name}</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Fulfilment: <strong>{order.fulfilment_type}</strong> • Address: {order.delivery_address} • Logistics: {order.logistics_partner}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <span className={`badge ${order.payment_status === 'PAID' ? 'badge-green' : 'badge-amber'}`}>
              Payment: {order.payment_status}
            </span>
            <span className="badge badge-blue">Status: {order.status}</span>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {paymentMessage && <div className="alert alert-success">{paymentMessage}</div>}

        <div className="grid-2" style={{ marginTop: '1rem' }}>
          <div className="card" style={{ background: '#F8FAFC' }}>
            <h3 className="card-title" style={{ marginBottom: '0.5rem' }}>Transparent Financial Breakdown</h3>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {items.map((it: any) => (
              <div key={it.id} style={{ marginBottom: '0.35rem' }}>
                {it.medicine_name} ({it.quantity} {it.unit} × ₹{it.unit_price}) = <strong>₹{it.subtotal}</strong>
              </div>
            ))}
            <div>Delivery Fee: <strong>₹{order.delivery_fee}</strong></div>
            <div>Transparent Platform Fee (included): <strong>₹{order.platform_fee}</strong></div>
            <div>Net Vendor Payable Ledger Amount: <strong>₹{order.vendor_payable_amount}</strong></div>
            <div style={{ fontSize: '1.15rem', marginTop: '0.5rem', color: 'var(--primary)' }}>
              Total Amount: <strong>₹{order.total_amount} INR</strong>
            </div>

            {order.payment_status !== 'PAID' && (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ marginTop: '1rem', width: '100%' }}
                onClick={handlePayNow}
                disabled={paying}
              >
                <CreditCard size={18} />{' '}
                {paying ? 'Processing Payment...' : `Pay ₹${order.total_amount} Now`}
              </button>
            )}
          </div>

          <div>
            <HealthcareMap
              center={[order.pickup_lat, order.pickup_lng]}
              distanceLabel={route ? `${route.distanceKm} km (${route.distanceLabel}) • Est. ${route.estimatedMinutes} mins` : undefined}
              routeWaypoints={route?.waypoints}
              markers={[
                {
                  id: 'pickup',
                  title: `Pharmacy Pickup: ${order.vendor_name}`,
                  subtitle: order.vendor_address,
                  lat: Number(order.pickup_lat),
                  lng: Number(order.pickup_lng),
                  type: 'pharmacy'
                },
                {
                  id: 'dest',
                  title: 'Patient Delivery / Location',
                  subtitle: order.delivery_address,
                  lat: Number(order.dest_lat),
                  lng: Number(order.dest_lng),
                  type: 'patient'
                }
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. HOSPITALS & DOCTORS DISCOVERY (/patient/hospitals & /patient/doctors)
// ============================================================================
export const PatientHospitalsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [specialty, setSpecialty] = useState('');
  const [area, setArea] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [routeWaypoints, setRouteWaypoints] = useState<Array<[number, number]> | undefined>(undefined);
  const [routeLabel, setRouteLabel] = useState<string>('Click any hospital marker to preview road route.');

  const loadHospitals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(
        `/hospitals?specialty=${encodeURIComponent(specialty)}&area=${encodeURIComponent(area)}`
      );
      setHospitals(res.data.data.hospitals || []);
    } catch {
      setError('Failed to fetch hospital records from server.');
    } finally {
      setLoading(false);
    }
  }, [specialty, area]);

  useEffect(() => {
    loadHospitals();
  }, [loadHospitals]);

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Hospital Discovery &amp; Facility Matching</h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Requirement Match % reflects stated facility and specialty availability.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="grid-2">
          <input
            className="form-input"
            placeholder="Filter by Specialty (e.g., Cardiology, Pediatrics, Emergency)..."
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
          />
          <input
            className="form-input"
            placeholder="Filter by Area (e.g., Thergaon, Wakad, Pimple Saudagar)..."
            value={area}
            onChange={(e) => setArea(e.target.value)}
          />
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <HealthcareMap
          center={[18.6011, 73.7641]}
          loading={loading}
          error={error}
          emptyMessage="No hospitals match the selected specialty or area filters."
          distanceLabel={routeLabel}
          routeWaypoints={routeWaypoints}
          onSelectMarker={async (marker) => {
            if (marker.type === 'patient') return;
            try {
              const res = await api.get(
                `/maps/route?pickupLat=18.6011&pickupLng=73.7641&destLat=${marker.lat}&destLng=${marker.lng}`
              );
              const r = res.data.data.route;
              setRouteWaypoints(r.waypoints);
              setRouteLabel(`Patient → ${marker.title}: ${r.distanceLabel}`);
            } catch {
              setError('Unable to calculate road route.');
            }
          }}
          markers={[
            {
              id: 'patient-origin',
              title: 'Patient Search Center (Thergaon, Pune)',
              lat: 18.6011,
              lng: 73.7641,
              type: 'patient'
            },
            ...hospitals.map((h) => ({
              id: h.id,
              title: h.name,
              subtitle: `${h.area} • Match: ${h.requirement_match_percent}%`,
              lat: Number(h.latitude),
              lng: Number(h.longitude),
              type: 'hospital' as const
            }))
          ]}
        />
      </div>

      <div className="grid-2">
        {hospitals.map((h) => (
          <div key={h.id} className="card">
            <div className="card-header">
              <strong>{h.name}</strong>
              <span className="badge badge-teal">Requirement Match: {h.requirement_match_percent}%</span>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              {h.address} • Phone: {h.phone} • Est. {h.distance_km} km
            </p>
            <div style={{ margin: '0.5rem 0' }}>
              <strong>Specialties:</strong> {h.specialties.join(', ')}
            </div>
            <div style={{ margin: '0.5rem 0' }}>
              <strong>Facilities:</strong> {h.facilities.join(', ')}
            </div>
            <div className="alert alert-info" style={{ fontSize: '0.8rem', marginBottom: 0 }}>
              {h.match_explanation}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PatientDoctorsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [doctors, setDoctors] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [appointments, setAppointments] = useState<any[]>([]);
  const [specialty, setSpecialty] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [bookingDoc, setBookingDoc] = useState<any | null>(null);
  const [slot, setSlot] = useState('10:00 AM');
  const [consultType, setConsultType] = useState<'IN_PERSON' | 'TELECONSULTATION'>('TELECONSULTATION');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setMapError(null);
    try {
      const [dRes, aRes] = await Promise.all([
        api.get(`/doctors?specialty=${encodeURIComponent(specialty)}`),
        api.get('/appointments')
      ]);
      setDoctors(dRes.data.data.doctors || []);
      setAppointments(aRes.data.data.appointments || []);
    } catch {
      setMapError('Unable to load verified doctors.');
    } finally {
      setLoading(false);
    }
  }, [specialty]);

  useEffect(() => {
    load();
  }, [load]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoc) return;
    const res = await api.post('/appointments', {
      doctor_id: bookingDoc.id,
      consultation_type: consultType,
      preferred_slot: slot,
      preferred_language: 'mr',
      symptoms_note: notes,
      patient_consent: true
    });
    setMsg(res.data.message);
    setBookingDoc(null);
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
        Verified Doctor Discovery &amp; Teleconsultation Enquiry
      </h1>
      <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
        Connect with registered medical practitioners for in-person or video consultations.
      </p>

      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <input
          className="form-input"
          placeholder="Search by Specialty (General Medicine, Cardiology, Pediatrics, Orthopedics, Gynecology)..."
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
        />
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <HealthcareMap
          center={[18.6011, 73.7641]}
          loading={loading}
          error={mapError}
          emptyMessage="No verified doctors found for the selected specialty."
          markers={doctors.map((d, idx) => ({
            id: d.id,
            title: d.full_name,
            subtitle: `${d.specialty} • ${d.hospital_name} (₹${d.consultation_fee})`,
            lat: Number(d.latitude ?? 18.6011) + idx * 0.001,
            lng: Number(d.longitude ?? 73.7641) + idx * 0.001,
            type: 'doctor' as const
          }))}
        />
      </div>

      {bookingDoc && (
        <div className="card" style={{ marginBottom: '1.25rem', border: '2px solid var(--primary)' }}>
          <h3 className="card-title" style={{ marginBottom: '0.75rem' }}>
            Request Appointment with {bookingDoc.full_name}
          </h3>
          <form onSubmit={handleBook}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Consultation Mode</label>
                <select
                  className="form-select"
                  value={consultType}
                  onChange={(e) => setConsultType(e.target.value as 'IN_PERSON' | 'TELECONSULTATION')}
                >
                  <option value="TELECONSULTATION">Video Teleconsultation</option>
                  <option value="IN_PERSON">In-Person Hospital Visit</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Available Slot</label>
                <select className="form-select" value={slot} onChange={(e) => setSlot(e.target.value)}>
                  {bookingDoc.available_slots.map((s: string) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Brief Visit Reason (For Registered Doctor Review Only)</label>
              <input
                className="form-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Routine blood pressure follow-up"
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary">Confirm Appointment Request</button>
              <button type="button" className="btn btn-outline" onClick={() => setBookingDoc(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="grid-3" style={{ marginBottom: '1.5rem' }}>
        {doctors.map((d) => (
          <div key={d.id} className="card">
            <div className="card-header">
              <strong>{d.full_name}</strong>
              <span className="badge badge-green">Reg: {d.registration_number} ✓</span>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              {d.specialty} • {d.qualifications}
            </p>
            <p style={{ fontSize: '0.85rem', margin: '0.35rem 0' }}>
              Hospital: {d.hospital_name} ({d.hospital_area})
            </p>
            <p style={{ fontSize: '0.85rem' }}>
              Languages: {d.languages.join(', ').toUpperCase()} • Fee: <strong>₹{d.consultation_fee}</strong>
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '0.75rem' }}
              onClick={() => {
                setBookingDoc(d);
                setSlot(d.available_slots[0] || '10:00 AM');
              }}
            >
              Request Appointment Enquiry
            </button>
          </div>
        ))}
      </div>

      {appointments.length > 0 && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '0.75rem' }}>My Appointment Enquiries</h3>
          <table>
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Hospital</th>
                <th>Mode</th>
                <th>Slot</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a.id}>
                  <td>{a.doctor_name}</td>
                  <td>{a.hospital_name}</td>
                  <td>{a.consultation_type}</td>
                  <td>{a.preferred_slot}</td>
                  <td><span className="badge badge-blue">{a.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 7. BLOOD ASSISTANCE & CHAIN-OF-CUSTODY LOGISTICS (/patient/blood)
// ============================================================================
export const PatientBloodAssistancePage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [banks, setBanks] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [requests, setRequests] = useState<any[]>([]);
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [component, setComponent] = useState<'WHOLE_BLOOD' | 'PRBC' | 'PLATELETS' | 'PLASMA'>('PRBC');
  const [units, setUnits] = useState(2);
  const [hospital, setHospital] = useState('Aditya Care Multispecialty Hospital, Thergaon');
  const [phone, setPhone] = useState('+919822000101');
  const [consent, setConsent] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [bRes, rRes] = await Promise.all([
      api.get(`/blood/banks?blood_group=${encodeURIComponent(bloodGroup)}&component=${component}`),
      api.get('/blood/requests')
    ]);
    setBanks(bRes.data.data.blood_banks || []);
    setRequests(rRes.data.data.blood_requests || []);
  }, [bloodGroup, component]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.post('/blood/requests', {
      blood_group: bloodGroup,
      component,
      units,
      urgency: 'URGENT',
      treating_hospital: hospital,
      location_text: 'Thergaon, Pune',
      contact_phone: phone,
      consent_given: consent
    });
    setMsg(res.data.message);
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '0.4rem' }}>
        <Droplet size={22} color="var(--error)" style={{ verticalAlign: 'middle' }} /> Authorized Blood Bank Discovery & Chain-of-Custody Logistics
      </h1>
      <div className="alert alert-info">
        <strong>Authorized Blood Bank Network:</strong> Only licensed regional blood centers are queried for verified cold-chain dispatch.
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Log Authorized Blood Requirement</h2>
          <form onSubmit={handleSubmit}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Blood Group *</label>
                <select className="form-select" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Component *</label>
                <select
                  className="form-select"
                  value={component}
                  onChange={(e) => setComponent(e.target.value as 'WHOLE_BLOOD' | 'PRBC' | 'PLATELETS' | 'PLASMA')}
                >
                  <option value="PRBC">Packed Red Blood Cells (PRBC)</option>
                  <option value="WHOLE_BLOOD">Whole Blood</option>
                  <option value="PLATELETS">Platelet Concentrate</option>
                  <option value="PLASMA">Fresh Frozen Plasma</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Required Units *</label>
              <input
                type="number"
                min={1}
                max={10}
                className="form-input"
                value={units}
                onChange={(e) => setUnits(Number(e.target.value))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Treating Hospital / Facility *</label>
              <input
                required
                className="form-input"
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Emergency Contact Phone *</label>
              <input
                required
                className="form-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  required
                />
                I provide explicit patient/attendant consent to share requisition details with verified blood banks.
              </label>
            </div>
            <button type="submit" className="btn btn-danger" style={{ width: '100%' }}>
              Request Authorized Blood Bank & Cold-Chain Transport
            </button>
          </form>
        </div>

        <div>
          <div className="card" style={{ marginBottom: '1rem' }}>
            <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>
              Participating Verified Blood Centers ({bloodGroup} / {component})
            </h2>
            {banks.map((b) => (
              <div key={b.id} style={{ padding: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{b.name}</strong>
                  <span className="badge badge-green">{b.available_units ?? 0} Units Available</span>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {b.area}, {b.city} • Phone: {b.phone} • Last Updated: {new Date(b.last_updated_at).toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>

          {requests.length > 0 && (
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: '0.5rem' }}>Chain-of-Custody Requisition Logs</h3>
              {requests.map((r) => (
                <div key={r.id} style={{ padding: '0.6rem', borderBottom: '1px solid var(--border)', fontSize: '0.86rem' }}>
                  <strong>{r.blood_group} ({r.component}) — {r.units} Units</strong> for {r.treating_hospital}
                  <div>Status: <span className="badge badge-blue">{r.logistics_status}</span></div>
                  <ul style={{ marginLeft: '1.1rem', marginTop: '0.35rem', color: 'var(--text-muted)' }}>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {r.chain_of_custody_log.map((c: any, idx: number) => (
                      <li key={idx}>{c.step} — {c.actor}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 8. RURAL COMMUNITY HEALTH WORKER (CHW) & OFFLINE DRAFT SYNC (/patient/chw)
// ============================================================================
export const RuralCHWModePage: React.FC = () => {
  const navigate = useNavigate();
  const [patientName, setPatientName] = useState('');
  const [medicineName, setMedicineName] = useState('Paracetamol 650');
  const [quantity, setQuantity] = useState(3);
  const [villageArea, setVillageArea] = useState('Thergaon Rural Sub-Center, Pune');
  const [consent, setConsent] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [offlineDrafts, setOfflineDrafts] = useState<any[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('arogyavaani_chw_offline_drafts') || '[]');
    } catch {
      return [];
    }
  });
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const saveOfflineDraft = () => {
    const draft = {
      draftId: crypto.randomUUID(),
      assisted_patient_name: patientName || 'Assisted Rural Citizen',
      medicine_name: medicineName,
      quantity,
      unit: 'strips',
      location_text: villageArea,
      patient_consent: consent,
      savedAt: new Date().toLocaleTimeString()
    };
    const updated = [draft, ...offlineDrafts];
    setOfflineDrafts(updated);
    localStorage.setItem('arogyavaani_chw_offline_drafts', JSON.stringify(updated));
    setSyncMessage('Offline request draft saved locally for low-bandwidth village synchronization.');
  };

  const syncDraftsToServer = async () => {
    if (offlineDrafts.length === 0) return;
    let syncedCount = 0;
    for (const d of offlineDrafts) {
      await api.post('/requests', {
        medicine_name: d.medicine_name,
        quantity: d.quantity,
        unit: d.unit,
        location_text: d.location_text,
        notes: `Assisted CHW Request for Patient: ${d.assisted_patient_name}`,
        patient_consent: d.patient_consent
      });
      syncedCount++;
    }
    setOfflineDrafts([]);
    localStorage.removeItem('arogyavaani_chw_offline_drafts');
    setSyncMessage(`Synchronized ${syncedCount} offline rural health drafts to central server!`);
    setTimeout(() => navigate('/patient/requests'), 1200);
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ fontSize: '1.5rem' }}>Rural Community Health Worker (ASHA / CHW) Assisted Mode</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            High-contrast, low-bandwidth interface for assisted patient requests with offline draft queuing and one-tap sync.
          </p>
        </div>
      </div>

      {syncMessage && <div className="alert alert-success">{syncMessage}</div>}

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Assisted Citizen Medicine Request</h2>
          <div className="form-group">
            <label className="form-label">Assisted Patient Full Name *</label>
            <input
              className="form-input"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="e.g., Shantabai Kale (Age 68)"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Medicine Required *</label>
            <input
              className="form-input"
              value={medicineName}
              onChange={(e) => setMedicineName(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Quantity (Strips / Packs) *</label>
            <input
              type="number"
              min={1}
              className="form-input"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Gram Panchayat / Sub-Center Location *</label>
            <input
              className="form-input"
              value={villageArea}
              onChange={(e) => setVillageArea(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              Citizen verbal/written consent recorded by Community Health Worker
            </label>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-lg" onClick={saveOfflineDraft}>
              <WifiOff size={18} /> Queue Offline Draft
            </button>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={async () => {
                await api.post('/requests', {
                  medicine_name: medicineName,
                  quantity,
                  unit: 'strips',
                  location_text: villageArea,
                  notes: `Assisted CHW Request for Patient: ${patientName || 'Rural Citizen'}`,
                  patient_consent: consent
                });
                navigate('/patient/requests');
              }}
            >
              Submit Directly Online
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Queued Offline Drafts ({offlineDrafts.length})</h2>
            <button
              type="button"
              className="btn btn-success"
              disabled={offlineDrafts.length === 0}
              onClick={syncDraftsToServer}
            >
              <RefreshCw size={16} /> Sync All Drafts Now
            </button>
          </div>
          {offlineDrafts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No offline drafts queued.</p>
          ) : (
            offlineDrafts.map((d) => (
              <div key={d.draftId} style={{ padding: '0.65rem', borderBottom: '1px solid var(--border)' }}>
                <strong>{d.assisted_patient_name}</strong> — {d.medicine_name} ({d.quantity} {d.unit})
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {d.location_text} • Saved at {d.savedAt}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 9. PATIENT ADDRESSES, PROFILE & TRANSACTIONS (/patient/addresses, /patient/profile, /patient/transactions)
// ============================================================================
export const PatientAddressesPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [addresses, setAddresses] = useState<any[]>([]);
  const [label, setLabel] = useState('Home');
  const [addressLine, setAddressLine] = useState('');
  const [area, setArea] = useState('Thergaon');
  const [pincode, setPincode] = useState('411033');
  const [geocoded, setGeocoded] = useState<{ lat: number; lng: number; displayName: string } | null>(null);
  const [geocoding, setGeocoding] = useState(false);

  const load = async () => {
    const res = await api.get('/patients/addresses');
    setAddresses(res.data.data.addresses || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleGeocodePreview = async () => {
    setGeocoding(true);
    try {
      const q = `${addressLine ? addressLine + ', ' : ''}${area}, Pune ${pincode}`;
      const res = await api.get(`/maps/geocode?q=${encodeURIComponent(q)}`);
      setGeocoded(res.data.data);
    } finally {
      setGeocoding(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    let coords = geocoded;
    if (!coords) {
      const q = `${addressLine}, ${area}, Pune ${pincode}`;
      const geoRes = await api.get(`/maps/geocode?q=${encodeURIComponent(q)}`);
      coords = geoRes.data.data;
    }
    await api.post('/patients/addresses', {
      label,
      address_line: addressLine,
      area,
      city: 'Pune',
      pincode,
      latitude: Number(coords?.lat ?? 18.6011),
      longitude: Number(coords?.lng ?? 73.7641),
      is_default: addresses.length === 0
    });
    setAddressLine('');
    setGeocoded(null);
    load();
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/patients/addresses/${id}`);
    load();
  };

  return (
    <div className="grid-2">
      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Add Saved Address</h2>
        <form onSubmit={handleAdd}>
          <div className="form-group">
            <label className="form-label">Label</label>
            <input className="form-input" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Address Line *</label>
            <input
              required
              className="form-input"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Flat / House No., Street"
            />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Area *</label>
              <input required className="form-input" value={area} onChange={(e) => setArea(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Pincode *</label>
              <input required className="form-input" value={pincode} onChange={(e) => setPincode(e.target.value)} />
            </div>
          </div>
          {geocoded && (
            <div className="alert alert-info" style={{ fontSize: '0.82rem' }}>
              Geocoded Coordinates: <strong>{geocoded.lat.toFixed(4)}, {geocoded.lng.toFixed(4)}</strong> ({geocoded.displayName})
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline" onClick={handleGeocodePreview} disabled={geocoding}>
              {geocoding ? 'Locating...' : 'Verify Map Coordinates'}
            </button>
            <button type="submit" className="btn btn-primary">Save Address</button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Saved Addresses ({addresses.length})</h2>
        <div style={{ marginBottom: '1rem' }}>
          <HealthcareMap
            center={[addresses[0]?.latitude || 18.6011, addresses[0]?.longitude || 73.7641]}
            emptyMessage="No saved addresses yet. Add one on the left."
            markers={addresses.map((a) => ({
              id: a.id,
              title: `${a.label}: ${a.area}`,
              subtitle: `${a.address_line}, ${a.city} - ${a.pincode}`,
              lat: Number(a.latitude),
              lng: Number(a.longitude),
              type: 'patient' as const
            }))}
          />
        </div>
        {addresses.map((a) => (
          <div
            key={a.id}
            style={{
              padding: '0.75rem',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <div>
              <strong>{a.label}</strong> {a.is_default && <span className="badge badge-green">Default</span>}
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {a.address_line}, {a.area}, {a.city} - {a.pincode} ({Number(a.latitude).toFixed(4)}, {Number(a.longitude).toFixed(4)})
              </div>
            </div>
            <button type="button" className="btn btn-outline" onClick={() => handleDelete(a.id)}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PatientProfilePage: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [lang, setLang] = useState<'en' | 'hi' | 'mr'>(user?.preferred_language || 'mr');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.patch('/patients/profile', {
      full_name: fullName,
      phone,
      preferred_language: lang
    });
    await refreshProfile();
    setSaved(true);
  };

  return (
    <div className="card" style={{ maxWidth: '540px' }}>
      <h1 className="card-title" style={{ marginBottom: '1rem' }}>Manage Patient Profile & Language</h1>
      {saved && <div className="alert alert-success">Profile preferences updated.</div>}
      <form onSubmit={handleSave}>
        <div className="form-group">
          <label className="form-label">Full Name</label>
          <input className="form-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Phone</label>
          <input className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Preferred Voice & UI Language</label>
          <select
            className="form-select"
            value={lang}
            onChange={(e) => setLang(e.target.value as 'en' | 'hi' | 'mr')}
          >
            <option value="mr">मराठी (Marathi)</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="en">English</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary">Save Changes</button>
      </form>
    </div>
  );
};

export const PatientTransactionsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [transactions, setTransactions] = useState<any[]>([]);

  useEffect(() => {
    api.get('/transactions').then((res) => setTransactions(res.data.data.transactions || []));
  }, []);

  return (
    <div className="card">
      <h1 className="card-title" style={{ marginBottom: '1rem' }}>
        <FileText size={20} /> Transparent Payment & Transaction Ledger
      </h1>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Gateway Ref</th>
              <th>Order ID</th>
              <th>Gross Amount</th>
              <th>Delivery Fee</th>
              <th>Platform Fee</th>
              <th>Vendor Payable</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) => (
              <tr key={t.id}>
                <td>
                  <strong>{t.gateway_reference}</strong>
                </td>
                <td>#{t.order_id.slice(0, 8)}</td>
                <td>₹{t.gross_amount}</td>
                <td>₹{t.delivery_fee}</td>
                <td>₹{t.platform_fee}</td>
                <td>₹{t.vendor_payable_amount}</td>
                <td><span className="badge badge-green">{t.payment_status}</span></td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No completed transactions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
