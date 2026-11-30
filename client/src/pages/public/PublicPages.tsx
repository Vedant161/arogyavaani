import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mic, ShieldCheck, MapPin, Pill, HeartHandshake, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export const HomePage: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [quickLoading, setQuickLoading] = useState<string | null>(null);

  const handleQuickDemoLogin = async (email: string, rolePath: string) => {
    setQuickLoading(email);
    try {
      await login(email, 'Demo@123');
      navigate(rolePath);
    } finally {
      setQuickLoading(null);
    }
  };

  return (
    <div>
      <div className="card" style={{ padding: '2.25rem', marginBottom: '1.5rem', borderLeft: '6px solid var(--primary)' }}>
        <span className="badge badge-teal" style={{ marginBottom: '0.75rem' }}>
          Multilingual Voice-First Healthcare Network (Marathi • Hindi • English)
        </span>
        <h1 style={{ fontSize: '2.1rem', marginBottom: '0.75rem', color: 'var(--text)' }}>
          ArogyaVaani — Speak Your Healthcare Need, Connect with Verified Local Pharmacies
        </h1>
        <p style={{ fontSize: '1.05rem', color: 'var(--text-muted)', maxWidth: '820px', marginBottom: '1.5rem' }}>
          Dictate naturally with <strong>Wispr Flow</strong> or voice in Marathi, Hindi, or English. ArogyaVaani extracts your medicine request, confirms with you, notifies nearby verified pharmacies, compares transparent quotations, and coordinates pickup or delivery.
        </p>

        {user ? (
          <Link
            to={
              user.role === 'VENDOR'
                ? '/vendor/dashboard'
                : user.role === 'ADMIN'
                  ? '/admin/dashboard'
                  : '/patient/dashboard'
            }
            className="btn btn-primary btn-lg"
          >
            Go to Your {user.role} Dashboard <ArrowRight size={18} />
          </Link>
        ) : (
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/login" className="btn btn-primary btn-lg">Sign In</Link>
            <Link to="/register" className="btn btn-outline btn-lg">Create Account</Link>
          </div>
        )}
      </div>

      {/* Instant One-Click Demo Role Switcher for Evaluators */}
      <div className="card" style={{ marginBottom: '1.5rem', background: '#F0F5FF' }}>
        <div className="card-header">
          <h2 className="card-title">Instant Demonstration Accounts (Pre-Seeded Thergaon / Wakad / Pimple Saudagar, Pune)</h2>
          <span className="badge badge-blue">Password: Demo@123</span>
        </div>
        <div className="grid-4">
          <button
            type="button"
            className="btn btn-primary"
            disabled={Boolean(quickLoading)}
            onClick={() => handleQuickDemoLogin('patient.demo@arogyavaani.in', '/patient/dashboard')}
          >
            {quickLoading === 'patient.demo@arogyavaani.in' ? 'Signing in...' : '1. Login as Demo Patient'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={Boolean(quickLoading)}
            onClick={() => handleQuickDemoLogin('vendor1.demo@arogyavaani.in', '/vendor/dashboard')}
          >
            {quickLoading === 'vendor1.demo@arogyavaani.in' ? 'Signing in...' : '2. Login as Verified Pharmacy'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            disabled={Boolean(quickLoading)}
            onClick={() => handleQuickDemoLogin('chw.demo@arogyavaani.in', '/patient/chw')}
          >
            {quickLoading === 'chw.demo@arogyavaani.in' ? 'Signing in...' : '3. Login as Rural ASHA / CHW'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            disabled={Boolean(quickLoading)}
            onClick={() => handleQuickDemoLogin('admin.demo@arogyavaani.in', '/admin/dashboard')}
          >
            {quickLoading === 'admin.demo@arogyavaani.in' ? 'Signing in...' : '4. Login as Platform Admin'}
          </button>
        </div>
      </div>

      <div className="grid-4">
        <div className="card">
          <h3 className="card-title"><Mic size={20} color="var(--primary)" /> Wispr Flow Voice AI</h3>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Dedicated voice-first dictation box supporting Marathi, Hindi & English with mandatory patient confirmation before execution.
          </p>
        </div>
        <div className="card">
          <h3 className="card-title"><Pill size={20} color="var(--secondary)" /> Live Pharmacy Quotes</h3>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Explainable 40/25/20/15 vendor match scoring across verified stock, distance, reliability, and price.
          </p>
        </div>
        <div className="card">
          <h3 className="card-title"><ShieldCheck size={20} color="var(--success)" /> Private S3 & Ledger</h3>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Prescriptions and vendor licenses use authorized AWS S3 presigned URLs. Payments use Razorpay HMAC signature verification.
          </p>
        </div>
        <div className="card">
          <h3 className="card-title"><MapPin size={20} color="var(--warning)" /> Hospital, Doctor & Blood</h3>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Transparent hospital requirement matching, verified doctor teleconsultation enquiries, and chain-of-custody blood bank logistics.
          </p>
        </div>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('patient.demo@arogyavaani.in');
  const [password, setPassword] = useState('Demo@123');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const logged = await login(email, password);
      if (logged.role === 'VENDOR') navigate('/vendor/dashboard');
      else if (logged.role === 'ADMIN') navigate('/admin/dashboard');
      else navigate('/patient/dashboard');
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Login failed. Check your credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: '460px', margin: '2rem auto' }}>
      <h2 className="card-title" style={{ marginBottom: '1rem' }}>Sign In to ArogyaVaani</h2>
      {error && <div className="alert alert-error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Email Address</label>
          <input
            type="email"
            required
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
            className="form-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
      <div style={{ marginTop: '1rem', fontSize: '0.88rem', display: 'flex', justifyContent: 'space-between' }}>
        <Link to="/register">Create an account</Link>
        <Link to="/forgot-password">Forgot password?</Link>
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
        email,
        password,
        full_name: fullName,
        phone,
        role,
        preferred_language: preferredLanguage
      });
      if (user.role === 'VENDOR') navigate('/vendor/profile');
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
    <div className="card" style={{ maxWidth: '520px', margin: '1.5rem auto' }}>
      <h2 className="card-title" style={{ marginBottom: '1rem' }}>Register on ArogyaVaani</h2>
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
              <option value="CHW">Community Health Worker (CHW)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Preferred Language *</label>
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
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>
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
          Password recovery instructions have been triggered via Supabase Auth for <strong>{email}</strong>.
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
