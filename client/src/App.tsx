import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { HomePage, LoginPage, RegisterPage, ForgotPasswordPage } from './pages/public/PublicPages';
import {
  PatientDashboardPage,
  PatientAssistantPage,
  PatientMedicinesPage,
  PatientRequestsPage,
  PatientRequestDetailPage,
  PatientOrdersPage,
  PatientOrderDetailPage,
  PatientHospitalsPage,
  PatientDoctorsPage,
  PatientBloodAssistancePage,
  RuralCHWModePage,
  PatientAddressesPage,
  PatientProfilePage,
  PatientTransactionsPage
} from './pages/patient/PatientPages';
import {
  VendorDashboardPage,
  VendorRequestsPage,
  VendorInventoryPage,
  VendorOrdersPage,
  VendorProfilePage
} from './pages/vendor/VendorPages';
import {
  AdminDashboardPage,
  AdminVendorsPage,
  AdminPatientsPage,
  AdminRequestsPage,
  AdminOrdersPage,
  AdminTransactionsPage,
  AdminReportsAndAuditPage
} from './pages/admin/AdminPages';

const ProtectedRoute: React.FC<{
  allowedRoles: Array<'PATIENT' | 'VENDOR' | 'ADMIN' | 'CHW'>;
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="card">Verifying session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppLayout>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Patient & Community Health Worker Routes */}
            <Route
              path="/patient/dashboard"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/assistant"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientAssistantPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/medicines"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientMedicinesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/requests"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientRequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/requests/:requestId"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientRequestDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/orders"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/orders/:orderId"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientOrderDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/addresses"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientAddressesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/profile"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/transactions"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientTransactionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/hospitals"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientHospitalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/doctors"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientDoctorsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/blood"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <PatientBloodAssistancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient/chw"
              element={
                <ProtectedRoute allowedRoles={['PATIENT', 'CHW']}>
                  <RuralCHWModePage />
                </ProtectedRoute>
              }
            />

            {/* Vendor Routes */}
            <Route
              path="/vendor/dashboard"
              element={
                <ProtectedRoute allowedRoles={['VENDOR']}>
                  <VendorDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendor/requests"
              element={
                <ProtectedRoute allowedRoles={['VENDOR']}>
                  <VendorRequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendor/inventory"
              element={
                <ProtectedRoute allowedRoles={['VENDOR']}>
                  <VendorInventoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendor/orders"
              element={
                <ProtectedRoute allowedRoles={['VENDOR']}>
                  <VendorOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendor/profile"
              element={
                <ProtectedRoute allowedRoles={['VENDOR']}>
                  <VendorProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/patients"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminPatientsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/vendors"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminVendorsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/vendors/:vendorId"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminVendorsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/requests"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminRequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/transactions"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminTransactionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminReportsAndAuditPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminReportsAndAuditPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
