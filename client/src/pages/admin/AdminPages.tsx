import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, XCircle, Ban, CheckCircle } from 'lucide-react';
import { api } from '../../services/api';

export const AdminDashboardPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any | null>(null);

  const load = useCallback(async () => {
    const res = await api.get('/admin/dashboard');
    setData(res.data.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <div className="card">Loading platform operations overview...</div>;
  const { metrics } = data;

  return (
    <div>
      <h1 style={{ fontSize: '1.6rem', marginBottom: '1rem' }}>ArogyaVaani Administrative Control Center</h1>

      <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="stat-value">{metrics.totalPatients}</div>
          <div className="stat-label">Registered Patients</div>
        </div>
        <div className="card">
          <div className="stat-value">{metrics.totalVendors}</div>
          <div className="stat-label">Registered Pharmacies</div>
        </div>
        <div className="card">
          <div className="stat-value" style={{ color: 'var(--warning)' }}>{metrics.pendingVendorVerifications}</div>
          <div className="stat-label">Pending Vendor Verifications</div>
        </div>
        <div className="card">
          <div className="stat-value">{metrics.totalRequests}</div>
          <div className="stat-label">Total Medicine Requests</div>
        </div>
        <div className="card">
          <div className="stat-value" style={{ color: 'var(--success)' }}>{metrics.completedOrders}</div>
          <div className="stat-label">Paid / Completed Orders</div>
        </div>
        <div className="card">
          <div className="stat-value" style={{ color: 'var(--error)' }}>{metrics.cancelledOrders}</div>
          <div className="stat-label">Cancelled Orders</div>
        </div>
        <div className="card">
          <div className="stat-value">₹{metrics.transactionVolume}</div>
          <div className="stat-label">Gross Transaction Volume</div>
        </div>
        <div className="card">
          <div className="stat-value" style={{ color: 'var(--secondary)' }}>₹{metrics.platformRevenue}</div>
          <div className="stat-label">Transparent Platform Fee Revenue</div>
        </div>
      </div>

      <AdminVendorsPage />
    </div>
  );
};

export const AdminVendorsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [vendors, setVendors] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.get('/admin/vendors');
    setVendors(res.data.data.vendors || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerify = async (id: string) => {
    await api.patch(`/admin/vendors/${id}/verify`);
    setMsg('Vendor verified and audit log recorded.');
    load();
  };

  const handleReject = async (id: string) => {
    await api.patch(`/admin/vendors/${id}/reject`, { reason: 'Incomplete drug license document' });
    setMsg('Vendor verification rejected and audit log recorded.');
    load();
  };

  return (
    <div className="card" style={{ marginBottom: '1.5rem' }}>
      <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>Pharmacy Vendor Verification Queue ({vendors.length})</h2>
      {msg && <div className="alert alert-success">{msg}</div>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pharmacy Name</th>
              <th>License Number</th>
              <th>Area</th>
              <th>Documents</th>
              <th>Status</th>
              <th>Admin Actions</th>
            </tr>
          </thead>
          <tbody>
            {vendors.map((v) => (
              <tr key={v.id}>
                <td><strong>{v.pharmacy_name}</strong></td>
                <td>{v.license_number}</td>
                <td>{v.area}, {v.city}</td>
                <td>{v.documents?.length || 0} S3 files</td>
                <td>
                  <span
                    className={`badge ${
                      v.verification_status === 'VERIFIED'
                        ? 'badge-green'
                        : v.verification_status === 'PENDING'
                          ? 'badge-amber'
                          : 'badge-red'
                    }`}
                  >
                    {v.verification_status}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {v.verification_status !== 'VERIFIED' && (
                      <button
                        type="button"
                        className="btn btn-success"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                        onClick={() => handleVerify(v.id)}
                      >
                        <ShieldCheck size={14} /> Verify
                      </button>
                    )}
                    {v.verification_status !== 'REJECTED' && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                        onClick={() => handleReject(v.id)}
                      >
                        <XCircle size={14} /> Reject
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminPatientsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [patients, setPatients] = useState<any[]>([]);

  const load = useCallback(async () => {
    const res = await api.get('/admin/dashboard');
    setPatients(res.data.data.patients || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSuspend = async (userId: string, currentSuspended: boolean) => {
    await api.patch(`/admin/users/${userId}/suspend`, { is_suspended: !currentSuspended });
    load();
  };

  return (
    <div className="card">
      <h1 className="card-title" style={{ marginBottom: '1rem' }}>Registered Patients & Community Health Workers</h1>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Full Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Language</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.full_name}</strong></td>
                <td>{p.email}</td>
                <td><span className="badge badge-blue">{p.role}</span></td>
                <td>{p.preferred_language.toUpperCase()}</td>
                <td>
                  <span className={`badge ${p.is_suspended ? 'badge-red' : 'badge-green'}`}>
                    {p.is_suspended ? 'SUSPENDED' : 'ACTIVE'}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className={`btn ${p.is_suspended ? 'btn-success' : 'btn-danger'}`}
                    style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                    onClick={() => toggleSuspend(p.id, p.is_suspended)}
                  >
                    {p.is_suspended ? <><CheckCircle size={14} /> Reactivate</> : <><Ban size={14} /> Suspend</>}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminRequestsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [requests, setRequests] = useState<any[]>([]);

  useEffect(() => {
    api.get('/requests').then((res) => setRequests(res.data.data.requests || []));
  }, []);

  return (
    <div className="card">
      <h1 className="card-title" style={{ marginBottom: '1rem' }}>All Platform Medicine Requests ({requests.length})</h1>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Medicine</th>
              <th>Quantity</th>
              <th>Location</th>
              <th>Language</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>#{r.id.slice(0, 8)}</td>
                <td><strong>{r.medicine_name}</strong></td>
                <td>{r.quantity} {r.unit}</td>
                <td>{r.location_text}</td>
                <td>{r.language?.toUpperCase()}</td>
                <td><span className="badge badge-blue">{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminOrdersPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    api.get('/admin/orders').then((res) => setOrders(res.data.data.orders || []));
  }, []);

  return (
    <div className="card">
      <h1 className="card-title" style={{ marginBottom: '1rem' }}>Platform Orders Monitor ({orders.length})</h1>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Fulfilment</th>
              <th>Gross Total</th>
              <th>Platform Fee</th>
              <th>Vendor Payable</th>
              <th>Payment</th>
              <th>Order Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>#{o.id.slice(0, 8)}</td>
                <td>{o.fulfilment_type}</td>
                <td>₹{o.total_amount}</td>
                <td>₹{o.platform_fee}</td>
                <td>₹{o.vendor_payable_amount}</td>
                <td><span className="badge badge-green">{o.payment_status}</span></td>
                <td><span className="badge badge-blue">{o.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminTransactionsPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [txs, setTxs] = useState<any[]>([]);

  useEffect(() => {
    api.get('/admin/transactions').then((res) => setTxs(res.data.data.transactions || []));
  }, []);

  return (
    <div className="card">
      <h1 className="card-title" style={{ marginBottom: '1rem' }}>Unified Platform Financial & Settlement Ledger</h1>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Gateway Reference</th>
              <th>Gross Amount</th>
              <th>Delivery Fee</th>
              <th>Platform Fee</th>
              <th>Vendor Payable</th>
              <th>Settlement Ledger Status</th>
            </tr>
          </thead>
          <tbody>
            {txs.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.gateway_reference}</strong></td>
                <td>₹{t.gross_amount}</td>
                <td>₹{t.delivery_fee}</td>
                <td>₹{t.platform_fee}</td>
                <td>₹{t.vendor_payable_amount}</td>
                <td><span className="badge badge-teal">{t.settlement_status}</span></td>
              </tr>
            ))}
            {txs.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No ledger entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminReportsAndAuditPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    api.get('/admin/audit-logs').then((res) => setLogs(res.data.data.audit_logs || []));
  }, []);

  return (
    <div className="card">
      <h1 className="card-title" style={{ marginBottom: '1rem' }}>Security Audit Trail & Compliance Logs ({logs.length})</h1>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor Role</th>
              <th>Action</th>
              <th>Entity Type</th>
              <th>Entity ID</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{new Date(l.created_at).toLocaleString()}</td>
                <td><span className="badge badge-blue">{l.actor_role || 'SYSTEM'}</span></td>
                <td><strong>{l.action}</strong></td>
                <td>{l.entity_type}</td>
                <td>{l.entity_id ? l.entity_id.slice(0, 8) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
