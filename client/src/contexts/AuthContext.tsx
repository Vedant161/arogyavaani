import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: 'PATIENT' | 'VENDOR' | 'ADMIN' | 'CHW';
  preferred_language: 'en' | 'hi' | 'mr';
  is_suspended: boolean;
}

export interface VendorProfile {
  id: string;
  pharmacy_name: string;
  license_number: string;
  area: string;
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
  supports_delivery: boolean;
  supports_pickup: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  vendor: VendorProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    phone: string;
    role: 'PATIENT' | 'VENDOR' | 'CHW';
    preferred_language: 'en' | 'hi' | 'mr';
  }) => Promise<AuthUser>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateLanguagePreference: (lang: 'en' | 'hi' | 'mr') => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshProfile = async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setVendor(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data.user);
      setVendor(res.data.data.vendor || null);
    } catch {
      setAuthToken(null);
      setUser(null);
      setVendor(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: loggedUser, vendor: vendorRecord } = res.data.data;
    setAuthToken(token);
    setUser(loggedUser);
    setVendor(vendorRecord || null);
    return loggedUser;
  };

  const register = async (payload: {
    email: string;
    password: string;
    full_name: string;
    phone: string;
    role: 'PATIENT' | 'VENDOR' | 'CHW';
    preferred_language: 'en' | 'hi' | 'mr';
  }): Promise<AuthUser> => {
    const res = await api.post('/auth/register', payload);
    const { token, user: regUser } = res.data.data;
    setAuthToken(token);
    setUser(regUser);
    setVendor(null);
    return regUser;
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setVendor(null);
  };

  const updateLanguagePreference = async (lang: 'en' | 'hi' | 'mr') => {
    if (user) {
      setUser({ ...user, preferred_language: lang });
      try {
        await api.post('/auth/profile', { preferred_language: lang });
      } catch {
        // Keep optimistic UI language state
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, vendor, loading, login, register, logout, refreshProfile, updateLanguagePreference }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
