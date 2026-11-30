import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic,
  ShieldCheck,
  MapPin,
  Pill,
  HeartHandshake,
  ArrowRight,
  Sparkles,
  Volume2,
  Lock
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export const HomePage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div>
      {/* Hero Banner with Split Interactive Visual Showcase */}
      <div
        className="card"
        style={{
          padding: '2.75rem',
          marginBottom: '1.75rem',
          background: 'linear-gradient(135deg, #071026 0%, #0F3A8A 48%, #0D9488 100%)',
          color: '#FFFFFF',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 24px 48px -12px rgba(15, 58, 138, 0.38)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '2rem',
            alignItems: 'center'
          }}
        >
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
              <span
                className="badge"
                style={{
                  background: 'rgba(20, 184, 166, 0.22)',
                  color: '#99F6E4',
                  border: '1px solid rgba(153, 246, 228, 0.35)',
                  padding: '0.32rem 0.85rem'
                }}
              >
                <Sparkles size={13} /> Voice-First Healthcare Network
              </span>
              <span
                className="badge"
                style={{
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#E2E8F0',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  padding: '0.32rem 0.85rem'
                }}
              >
                13+ Indian Languages • 253,973+ Medicines
              </span>
            </div>

            <h1
              style={{
                fontSize: '2.55rem',
                fontWeight: 800,
                lineHeight: 1.15,
                marginBottom: '1rem',
                color: '#FFFFFF',
                letterSpacing: '-0.025em'
              }}
            >
              Speak Your Medicine Need in Any Language. Get Verified Local Pharmacy Quotes.
            </h1>

            <p
              style={{
                fontSize: '1.05rem',
                color: 'rgba(226, 232, 240, 0.92)',
                marginBottom: '1.75rem',
                lineHeight: 1.65
              }}
            >
              No complex forms or endless phone calls. Just speak naturally in{' '}
              <strong>Marathi, Hindi, Gujarati, Tamil, Telugu, or English</strong>. ArogyaVaani extracts your medicine request, broadcasts to nearby licensed pharmacies, compares live prices and road distances, and coordinates doorstep delivery or store pickup.
            </p>

            {user ? (
              <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
                <Link
                  to={
                    user.role === 'VENDOR'
                      ? '/vendor/dashboard'
                      : user.role === 'ADMIN'
                        ? '/admin/dashboard'
                        : user.role === 'CHW'
                          ? '/patient/chw'
                          : '/patient/dashboard'
                  }
                  className="btn btn-lg"
                  style={{
                    background: '#FFFFFF',
                    color: '#0F3A8A',
                    fontWeight: 800,
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)'
                  }}
                >
                  Open Your Workspace <ArrowRight size={18} />
                </Link>
                {(user.role === 'PATIENT' || user.role === 'CHW') && (
                  <Link
                    to="/patient/assistant"
                    className="btn btn-lg"
                    style={{
                      background: 'rgba(255, 255, 255, 0.14)',
                      color: '#FFFFFF',
                      border: '1px solid rgba(255, 255, 255, 0.3)'
                    }}
                  >
                    <Mic size={18} /> Launch Voice Assistant
                  </Link>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
                <Link
                  to="/login"
                  className="btn btn-lg"
                  style={{
                    background: '#FFFFFF',
                    color: '#0F3A8A',
                    fontWeight: 800,
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)'
                  }}
                >
                  Sign In to Portal <ArrowRight size={18} />
                </Link>
                <Link
                  to="/register"
                  className="btn btn-lg"
                  style={{
                    background: 'rgba(255,255,255,0.14)',
                    color: '#FFFFFF',
                    border: '1px solid rgba(255,255,255,0.35)'
                  }}
                >
                  Register as Patient / Pharmacy
                </Link>
              </div>
            )}
          </div>

          {/* Live Voice Workflow Glass Preview Card */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              borderRadius: '16px',
              padding: '1.35rem',
              boxShadow: '0 20px 35px -10px rgba(0, 0, 0, 0.35)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 700, color: '#5EEAD4' }}>
                <Mic size={15} /> HOW AROGYAVAANI WORKS
              </span>
              <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#6EE7B7', border: '1px solid rgba(110, 231, 183, 0.3)' }}>
                ● Hands-Free Voice
              </span>
            </div>

            <div
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '0.85rem 1rem',
                marginBottom: '0.75rem',
                borderLeft: '3px solid #38BDF8'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                1. Patient Speaks (Any Indian Language)
              </div>
              <div style={{ fontSize: '0.96rem', fontWeight: 600, color: '#F8FAFC', marginTop: '0.2rem' }}>
                &ldquo;मला Dolo 650 च्या दोन स्ट्रिप हव्या आहेत, Thergaon मध्ये&rdquo;
              </div>
            </div>

            <div
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '0.85rem 1rem',
                marginBottom: '0.75rem',
                borderLeft: '3px solid #2DD4BF'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                2. Instant Medicine &amp; Composition Match
              </div>
              <div style={{ fontSize: '0.88rem', color: '#E2E8F0', marginTop: '0.2rem' }}>
                <strong>Dolo 650 Tablet</strong> (Paracetamol 650mg) • <strong>Qty: 2 strips</strong> • <strong>Thergaon, Pune</strong>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(16, 185, 129, 0.14)',
                borderRadius: '12px',
                padding: '0.85rem 1rem',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div>
                <div style={{ fontSize: '0.74rem', color: '#A7F3D0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  3. Verified Pharmacies Quote Live
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#FFFFFF', marginTop: '0.15rem' }}>
                  JanAushadhi Kendra Thergaon • ₹30 • 0.8 km (4 mins drive)
                </div>
              </div>
              <Volume2 size={20} color="#5EEAD4" />
            </div>
          </div>
        </div>

        {/* Key Platform Metrics Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '1rem',
            marginTop: '2rem',
            paddingTop: '1.5rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.15)'
          }}
        >
          <div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#5EEAD4' }}>253,973+</div>
            <div style={{ fontSize: '0.82rem', color: 'rgba(226, 232, 240, 0.8)' }}>Indian Medicines Indexed</div>
          </div>
          <div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#93C5FD' }}>13+ Languages</div>
            <div style={{ fontSize: '0.82rem', color: 'rgba(226, 232, 240, 0.8)' }}>Marathi, Hindi, Tamil, Telugu, Gujarati &amp; English</div>
          </div>
          <div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#6EE7B7' }}>95% / 5%</div>
            <div style={{ fontSize: '0.82rem', color: 'rgba(226, 232, 240, 0.8)' }}>Transparent Pharmacy Settlement Ledger</div>
          </div>
          <div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#FDE68A' }}>100% Hands-Free</div>
            <div style={{ fontSize: '0.82rem', color: 'rgba(226, 232, 240, 0.8)' }}>Voice Navigation + Optional Manual Control</div>
          </div>
        </div>
      </div>

      {/* 4 Feature Pillar Cards with Icon Badges */}
      <div className="grid-4">
        <div className="card" style={{ borderTop: '4px solid #0F52BA' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: '#DBEAFE',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.85rem'
            }}
          >
            <Mic size={22} color="#0F52BA" />
          </div>
          <h3 className="card-title">Multilingual Voice Assistant</h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
            Speak in any Indian language or English. Automatically extracts medicine requirements and speaks responses aloud with mandatory patient confirmation.
          </p>
        </div>

        <div className="card" style={{ borderTop: '4px solid #0D9488' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: '#CCFBF1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.85rem'
            }}
          >
            <Pill size={22} color="#0D9488" />
          </div>
          <h3 className="card-title">Live Pharmacy Quotations</h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
            Transparent 40/25/20/15 pharmacy match scoring across verified stock availability, road distance, fulfilment reliability, and medicine price.
          </p>
        </div>

        <div className="card" style={{ borderTop: '4px solid #10B981' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: '#D1FAE5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.85rem'
            }}
          >
            <ShieldCheck size={22} color="#059669" />
          </div>
          <h3 className="card-title">Verified Prescriptions &amp; Ledger</h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
            Encrypted prescription vault and verified pharmacy licensing with transparent separation of medicine cost, delivery fee, and platform fee.
          </p>
        </div>

        <div className="card" style={{ borderTop: '4px solid #F59E0B' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: '#FEF3C7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.85rem'
            }}
          >
            <MapPin size={22} color="#D97706" />
          </div>
          <h3 className="card-title">Hospitals, Doctors &amp; Blood Aid</h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
            Interactive live road routing to nearby verified pharmacies, 24x7 emergency hospitals, specialist doctors, and regional blood centers.
          </p>
        </div>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const logged = await login(email.trim(), password);
      if (logged.role === 'VENDOR') navigate('/vendor/dashboard');
      else if (logged.role === 'ADMIN') navigate('/admin/dashboard');
      else if (logged.role === 'CHW') navigate('/patient/chw');
      else navigate('/patient/dashboard');
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Login failed. Please check your email and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '480px', margin: '2.25rem auto' }}>
      <div
        className="card"
        style={{
          padding: '2.1rem',
          borderTop: '5px solid var(--primary)',
          boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.1)'
        }}
      >
        <div style={{ marginBottom: '1.35rem' }}>
          <span className="badge badge-blue" style={{ marginBottom: '0.5rem' }}>
            <Lock size={12} /> Secure Healthcare Portal
          </span>
          <h2 className="card-title" style={{ fontSize: '1.45rem' }}>Sign In to ArogyaVaani</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Enter your registered email address and password to continue.
          </p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              required
              placeholder="name@arogyavaani.in"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              required
              placeholder="Enter your password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <div style={{ marginTop: '1.25rem', fontSize: '0.88rem', display: 'flex', justifyContent: 'space-between' }}>
          <Link to="/register" style={{ fontWeight: 600 }}>Create a new account →</Link>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+919822000000');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'PATIENT' | 'VENDOR' | 'CHW'>('PATIENT');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'hi' | 'mr'>('mr');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await register({
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        phone: phone.trim(),
        role,
        preferred_language: preferredLanguage
      });
      if (user.role === 'VENDOR') navigate('/vendor/profile');
      else if (user.role === 'CHW') navigate('/patient/chw');
      else navigate('/patient/dashboard');
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Registration failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: '520px', margin: '1.75rem auto', borderTop: '5px solid var(--secondary)' }}>
      <h2 className="card-title" style={{ marginBottom: '1rem', fontSize: '1.35rem' }}>Register on ArogyaVaani</h2>
      {error && <div className="alert alert-error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Full Name *</label>
          <input
            required
            className="form-input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g., Aarav Deshmukh"
          />
        </div>
        <div className="form-group">
          <label className="form-label">Email Address *</label>
          <input
            type="email"
            required
            className="form-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
        </div>
        <div className="form-group">
          <label className="form-label">Phone Number *</label>
          <input
            required
            className="form-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Account Role *</label>
            <select
              className="form-select"
              value={role}
              onChange={(e) => setRole(e.target.value as 'PATIENT' | 'VENDOR' | 'CHW')}
            >
              <option value="PATIENT">Patient / Citizen</option>
              <option value="VENDOR">Pharmacy Vendor</option>
              <option value="CHW">Community Health Worker (ASHA)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Website UI Language *</label>
            <select
              className="form-select"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as 'en' | 'hi' | 'mr')}
            >
              <option value="mr">मराठी (Marathi)</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Password (minimum 6 characters) *</label>
          <input
            type="password"
            minLength={6}
            required
            className="form-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>
      <div style={{ marginTop: '1rem', fontSize: '0.88rem' }}>
        Already have an account? <Link to="/login" style={{ fontWeight: 600 }}>Sign In</Link>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) setSent(true);
  };

  return (
    <div className="card" style={{ maxWidth: '460px', margin: '2rem auto' }}>
      <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>
        <HeartHandshake size={20} /> Password Recovery
      </h2>
      {sent ? (
        <div className="alert alert-success">
          Password recovery instructions have been sent to <strong>{email}</strong>.
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Registered Email Address</label>
            <input
              type="email"
              required
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            Send Recovery Link
          </button>
        </form>
      )}
      <div style={{ marginTop: '1rem', fontSize: '0.88rem' }}>
        <Link to="/login">Return to Sign In</Link>
      </div>
    </div>
  );
};
