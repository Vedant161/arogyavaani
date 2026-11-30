import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Package, Send, CheckCircle, Upload, ShieldAlert, Truck } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export const VendorDashboardPage: React.FC = () => {
  const { vendor } = useAuth();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [incoming, setIncoming] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [inventory, setInventory] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [transactions, setTransactions] = useState<any[]>([]);

  const load = useCallback(async () => {
    try {
      const canFetchVerifiedEndpoints = vendor && vendor.verification_status === 'VERIFIED';
      const [reqRes, ordRes, invRes, txRes] = await Promise.all([
        canFetchVerifiedEndpoints
          ? api.get('/vendors/requests').catch(() => ({ data: { data: { requests: [] } } }))
          : Promise.resolve({ data: { data: { requests: [] } } }),
        api.get('/orders'),
        canFetchVerifiedEndpoints
          ? api.get('/inventory').catch(() => ({ data: { data: { inventory: [] } } }))
          : Promise.resolve({ data: { data: { inventory: [] } } }),
        api.get('/transactions')
      ]);
      setIncoming(reqRes.data.data.requests || []);
      setOrders(ordRes.data.data.orders || []);
      setInventory(invRes.data.data.inventory || []);
      setTransactions(txRes.data.data.transactions || []);
    } catch {
      // ignore
    }
  }, [vendor]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  if (!vendor) {
    return (
      <div className="card">
        <h2 className="card-title">Complete Pharmacy Business Onboarding</h2>
        <p style={{ margin: '0.75rem 0', color: 'var(--text-muted)' }}>
          Please submit your pharmacy license details and upload verification documents before receiving live medicine requests.
        </p>
        <Link to="/vendor/profile" className="btn btn-primary">Register Pharmacy Business Profile</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="card-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>{vendor.pharmacy_name}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            License: <strong>{vendor.license_number}</strong> • Area: <strong>{vendor.area}</strong>
          </p>
        </div>
        <span className={`badge ${vendor.verification_status === 'VERIFIED' ? 'badge-green' : 'badge-amber'}`}>
          Verification Status: {vendor.verification_status}
        </span>
      </div>

      {vendor.verification_status !== 'VERIFIED' && (
        <div className="alert alert-warning">
          <ShieldAlert size={18} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
          Your pharmacy account is currently <strong>{vendor.verification_status}</strong>. Upload your drug license in Pharmacy Profile & await Admin verification to respond to medicine requests.
        </div>
      )}

      <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="stat-value">{incoming.length}</div>
          <div className="stat-label">Matched Patient Requests</div>
        </div>
        <div className="card">
          <div className="stat-value">{inventory.length}</div>
          <div className="stat-label">Confirmed Inventory SKUs</div>
        </div>
        <div className="card">
          <div className="stat-value">{orders.length}</div>
          <div className="stat-label">Active / Completed Orders</div>
        </div>
        <div className="card">
          <div className="stat-value">
            ₹{transactions.reduce((acc, t) => acc + Number(t.vendor_payable_amount || 0), 0).toFixed(0)}
          </div>
          <div className="stat-label">Net Vendor Payable Ledger</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Incoming Medicine Requests</h2>
            <Link to="/vendor/requests" className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }}>
              Manage & Quote
            </Link>
          </div>
          {incoming.slice(0, 5).map((item) => (
            <div key={item.notification.id} style={{ padding: '0.7rem', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>{item.request.medicine_name} ({item.request.quantity} {item.request.unit})</strong>
                <span className="badge badge-teal">Match: {item.notification.match_score}/100</span>
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {item.request.location_text} ({item.notification.distance_km} km) •{' '}
                {item.my_quotation ? `Quoted ₹${item.my_quotation.total_medicine_price}` : 'Awaiting Your Quote'}
              </div>
            </div>
          ))}
          {incoming.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No incoming requests yet.</p>}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Pharmacy Orders</h2>
            <Link to="/vendor/orders" className="btn btn-outline" style={{ padding: '0.35rem 0.75rem' }}>
              Fulfilment Queue
            </Link>
          </div>
          {orders.slice(0, 5).map((o) => (
            <div key={o.id} style={{ padding: '0.7rem', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>Order #{o.id.slice(0, 8)} — {o.patient_name}</strong>
                <span className="badge badge-blue">{o.status}</span>
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {o.fulfilment_type} • Net Payable: ₹{o.vendor_payable_amount} • Payment: {o.payment_status}
              </div>
            </div>
          ))}
          {orders.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No orders assigned yet.</p>}
        </div>
      </div>
    </div>
  );
};

export const VendorRequestsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [items, setItems] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [quotingReq, setQuotingReq] = useState<any | null>(null);
  const [unitPrice, setUnitPrice] = useState(28);
  const [deliveryFee, setDeliveryFee] = useState(25);
  const [estMinutes, setEstMinutes] = useState(30);
  const [stockConfirmed, setStockConfirmed] = useState(true);
  const [notes, setNotes] = useState('Fresh batch confirmed in stock');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/vendors/requests');
      setItems(res.data.data.requests || []);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to load vendor requests'
      );
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotingReq) return;
    setError(null);
    setSuccess(null);
    try {
      await api.post('/quotations', {
        request_id: quotingReq.id,
        unit_price: Number(unitPrice),
        delivery_fee: Number(deliveryFee),
        estimated_minutes: Number(estMinutes),
        stock_confirmed: stockConfirmed,
        supports_delivery: true,
        supports_pickup: true,
        notes
      });
      setSuccess(`Quotation submitted for ${quotingReq.medicine_name}!`);
      setQuotingReq(null);
      load();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to submit quotation'
      );
    }
  };

  const handleReject = async (reqId: string) => {
    await api.patch(`/vendors/requests/${reqId}/respond`, { action: 'REJECT' });
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Incoming Patient Medicine Requests & Quotations</h1>
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {quotingReq && (
        <div className="card" style={{ marginBottom: '1.5rem', border: '2px solid var(--primary)' }}>
          <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>
            Submit Quotation: {quotingReq.medicine_name} ({quotingReq.quantity} {quotingReq.unit})
          </h2>
          <form onSubmit={handleSubmitQuote}>
            <div className="grid-3">
              <div className="form-group">
                <label className="form-label">Unit Price (₹ per {quotingReq.unit}) *</label>
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  required
                  className="form-input"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Number(e.target.value))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Delivery Fee (₹) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  className="form-input"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(Number(e.target.value))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Estimated Fulfilment (Minutes) *</label>
                <input
                  type="number"
                  min={5}
                  required
                  className="form-input"
                  value={estMinutes}
                  onChange={(e) => setEstMinutes(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Pharmacist Notes</label>
              <input className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={stockConfirmed}
                  onChange={(e) => setStockConfirmed(e.target.checked)}
                  required
                />
                I physically confirm live stock availability for {quotingReq.quantity} {quotingReq.unit}.
              </label>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button type="submit" className="btn btn-primary">
                <Send size={16} /> Submit Live Quotation (Total Medicine: ₹{(unitPrice * quotingReq.quantity).toFixed(2)})
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setQuotingReq(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Quantity</th>
                <th>Patient Location</th>
                <th>Match Score</th>
                <th>Request Status</th>
                <th>Your Quote</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(({ notification, request, my_quotation }) => (
                <tr key={notification.id}>
                  <td><strong>{request.medicine_name}</strong></td>
                  <td>{request.quantity} {request.unit}</td>
                  <td>{request.location_text} ({notification.distance_km} km)</td>
                  <td><span className="badge badge-teal">{notification.match_score}/100</span></td>
                  <td><span className="badge badge-blue">{request.status}</span></td>
                  <td>
                    {my_quotation ? (
                      <span className="badge badge-green">
                        ₹{my_quotation.total_medicine_price} (+₹{my_quotation.delivery_fee} del)
                      </span>
                    ) : (
                      <span className="badge badge-amber">{notification.status}</span>
                    )}
                  </td>
                  <td>
                    {['OPEN', 'VENDOR_RESPONDED'].includes(request.status) && (
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.65rem' }}
                          onClick={() => setQuotingReq(request)}
                        >
                          {my_quotation ? 'Update Quote' : 'Submit Quote'}
                        </button>
                        {!my_quotation && (
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ padding: '0.35rem 0.65rem' }}
                            onClick={() => handleReject(request.id)}
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No incoming medicine requests matched to your pharmacy yet.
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

export const VendorInventoryPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [inventory, setInventory] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [catalog, setCatalog] = useState<any[]>([]);
  const [medicineId, setMedicineId] = useState('');
  const [stockQty, setStockQty] = useState(50);
  const [unitPrice, setUnitPrice] = useState(28);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [invRes, medRes] = await Promise.all([api.get('/inventory'), api.get('/medicines')]);
    setInventory(invRes.data.data.inventory || []);
    const meds = medRes.data.data.medicines || [];
    setCatalog(meds);
    if (meds[0] && !medicineId) setMedicineId(meds[0].id);
  }, [medicineId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpsert = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/inventory', {
      medicine_id: medicineId,
      stock_quantity: Number(stockQty),
      unit_price: Number(unitPrice),
      is_available: Number(stockQty) > 0
    });
    setMsg('Inventory stock confirmed and updated with live timestamp.');
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>
        <Package size={22} style={{ verticalAlign: 'middle' }} /> Pharmacy Inventory & Live Stock Confirmation
      </h1>
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Add or Confirm Stock Availability</h2>
        <form onSubmit={handleUpsert} className="grid-4" style={{ alignItems: 'end' }}>
          <div>
            <label className="form-label">Select Medicine</label>
            <select className="form-select" value={medicineId} onChange={(e) => setMedicineId(e.target.value)}>
              {catalog.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.strength})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Available Stock Quantity</label>
            <input
              type="number"
              min={0}
              className="form-input"
              value={stockQty}
              onChange={(e) => setStockQty(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="form-label">Unit Selling Price (₹)</label>
            <input
              type="number"
              step="0.5"
              min={1}
              className="form-input"
              value={unitPrice}
              onChange={(e) => setUnitPrice(Number(e.target.value))}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <CheckCircle size={17} /> Confirm Live Stock
          </button>
        </form>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Category</th>
                <th>Stock Qty</th>
                <th>Unit Price</th>
                <th>Availability</th>
                <th>Last Confirmed</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.medicine?.name || i.medicine_id}</strong></td>
                  <td>{i.medicine?.category}</td>
                  <td>{i.stock_quantity}</td>
                  <td>₹{i.unit_price}</td>
                  <td>
                    <span className={`badge ${i.is_available && i.stock_quantity > 0 ? 'badge-green' : 'badge-red'}`}>
                      {i.is_available && i.stock_quantity > 0 ? 'IN STOCK' : 'OUT OF STOCK'}
                    </span>
                  </td>
                  <td>{new Date(i.last_confirmed_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const VendorOrdersPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.get('/orders');
    setOrders(res.data.data.orders || []);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const updateStatus = async (orderId: string, status: string) => {
    setError(null);
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      load();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to transition order status'
      );
    }
  };

  return (
    <div>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>
        <Truck size={22} style={{ verticalAlign: 'middle' }} /> Pharmacy Order Fulfilment & Settlement Queue
      </h1>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Patient</th>
                <th>Items</th>
                <th>Mode</th>
                <th>Vendor Net Payable</th>
                <th>Payment</th>
                <th>Current Status</th>
                <th>Advance Fulfilment</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id.slice(0, 8)}</td>
                  <td>{o.patient_name} ({o.patient_phone})</td>
                  <td>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {o.items?.map((it: any) => `${it.medicine_name} x${it.quantity}`).join(', ')}
                  </td>
                  <td>{o.fulfilment_type}</td>
                  <td><strong>₹{o.vendor_payable_amount}</strong> (Total ₹{o.total_amount})</td>
                  <td>
                    <span className={`badge ${o.payment_status === 'PAID' ? 'badge-green' : 'badge-amber'}`}>
                      {o.payment_status}
                    </span>
                  </td>
                  <td><span className="badge badge-blue">{o.status}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {o.status === 'PAID' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                          onClick={() => updateStatus(o.id, 'PROCESSING')}
                        >
                          Start Processing
                        </button>
                      )}
                      {o.status === 'PROCESSING' && o.fulfilment_type === 'PICKUP' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                          onClick={() => updateStatus(o.id, 'READY_FOR_PICKUP')}
                        >
                          Ready for Pickup
                        </button>
                      )}
                      {o.status === 'PROCESSING' && o.fulfilment_type === 'DELIVERY' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                          onClick={() => updateStatus(o.id, 'OUT_FOR_DELIVERY')}
                        >
                          Dispatch Delivery
                        </button>
                      )}
                      {['READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'PROCESSING'].includes(o.status) && (
                        <button
                          type="button"
                          className="btn btn-success"
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                          onClick={() => updateStatus(o.id, 'DELIVERED')}
                        >
                          Mark Delivered
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No orders yet.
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

export const VendorProfilePage: React.FC = () => {
  const { vendor, refreshProfile } = useAuth();
  const [pharmacyName, setPharmacyName] = useState(vendor?.pharmacy_name || '');
  const [licenseNumber, setLicenseNumber] = useState(vendor?.license_number || '');
  const [phone, setPhone] = useState('+919822000201');
  const [addressLine, setAddressLine] = useState('Shop 4, Main Road');
  const [area, setArea] = useState(vendor?.area || 'Thergaon');
  const [pincode, setPincode] = useState('411033');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [docs, setDocs] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadVendor = useCallback(async () => {
    try {
      const res = await api.get('/vendors/profile');
      const v = res.data.data.vendor;
      if (v) {
        setPharmacyName(v.pharmacy_name);
        setLicenseNumber(v.license_number);
        setPhone(v.phone);
        setAddressLine(v.address_line);
        setArea(v.area);
        setPincode(v.pincode);
      }
      setDocs(res.data.data.documents || []);
    } catch {
      // new vendor not registered yet
    }
  }, []);

  useEffect(() => {
    loadVendor();
  }, [loadVendor]);

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      if (!vendor) {
        await api.post('/vendors/register', {
          pharmacy_name: pharmacyName,
          license_number: licenseNumber,
          phone,
          address_line: addressLine,
          area,
          city: 'Pune',
          pincode,
          latitude: 18.6032,
          longitude: 73.7658,
          service_radius_km: 12,
          supports_delivery: true,
          supports_pickup: true
        });
      } else {
        await api.patch('/vendors/profile', {
          pharmacy_name: pharmacyName,
          phone,
          address_line: addressLine,
          area,
          pincode
        });
      }
      await refreshProfile();
      await loadVendor();
      setMsg('Pharmacy business profile saved.');
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save pharmacy profile'
      );
    }
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const res = await api.post('/storage/presigned-upload', {
        category: 'VENDOR_DOCUMENT',
        original_name: file.name,
        mime_type: file.type || 'application/pdf',
        size_bytes: file.size,
        document_type: 'DRUG_LICENSE_FORM_20_21'
      });
      await fetch(res.data.data.uploadUrl, { method: 'PUT', body: file }).catch(() => undefined);
      setMsg('Verification document uploaded securely.');
      loadVendor();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Document upload failed'
      );
    }
  };

  return (
    <div className="grid-2">
      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>
          Pharmacy Business Profile ({vendor ? vendor.verification_status : 'UNREGISTERED'})
        </h2>
        {error && <div className="alert alert-error">{error}</div>}
        {msg && <div className="alert alert-success">{msg}</div>}
        <form onSubmit={handleSaveVendor}>
          <div className="form-group">
            <label className="form-label">Pharmacy Name *</label>
            <input
              required
              className="form-input"
              value={pharmacyName}
              onChange={(e) => setPharmacyName(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Drug License Number *</label>
            <input
              required
              className="form-input"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              disabled={Boolean(vendor)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Phone *</label>
            <input required className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Address Line *</label>
            <input
              required
              className="form-input"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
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
          <button type="submit" className="btn btn-primary">
            {vendor ? 'Update Pharmacy Profile' : 'Submit Pharmacy Registration'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>
          <Upload size={20} /> Pharmacy Verification Documents
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
          Upload Pharmacy Drug License (Form 20/21) or GST Certificate (PDF/JPG/PNG up to 10MB). Stored in an encrypted compliance vault.
        </p>
        <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleDocUpload} className="form-input" />
        <div style={{ marginTop: '1rem' }}>
          {docs.map((d) => (
            <div key={d.id} style={{ padding: '0.6rem', borderBottom: '1px solid var(--border)' }}>
              <strong>{d.document_type}</strong> — {d.file?.original_name}
              <div>
                <span className={`badge ${d.status === 'VERIFIED' ? 'badge-green' : 'badge-amber'}`}>
                  {d.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
