import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { HomePage } from '../pages/HomePage.jsx';
import { ServicesPage } from '../pages/ServicesPage.jsx';
import { AboutPage } from '../pages/AboutPage.jsx';
import { TrackOrderPage } from '../pages/TrackOrderPage.jsx';
import { LoginPage } from '../pages/LoginPage.jsx';
import { SignupPage } from '../pages/SignupPage.jsx';
import { CustomerPortal } from '../pages/CustomerPortal.jsx';
import { ProviderPortal } from '../pages/ProviderPortal.jsx';
import { AdminPortal } from '../pages/AdminPortal.jsx';

function RoleRoute({ allowedRole, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm text-slate-500">
        Verifying Sahulat session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== allowedRole) {
    const redirectMap = {
      Customer: '/customer',
      Provider: '/provider',
      Admin: '/admin',
    };
    return <Navigate to={redirectMap[user.role]} replace />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/services" element={<ServicesPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/track" element={<TrackOrderPage />} />
      <Route path="/track/:trackingNumber" element={<TrackOrderPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route
        path="/customer"
        element={
          <RoleRoute allowedRole="Customer">
            <CustomerPortal />
          </RoleRoute>
        }
      />
      <Route
        path="/provider"
        element={
          <RoleRoute allowedRole="Provider">
            <ProviderPortal />
          </RoleRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <RoleRoute allowedRole="Admin">
            <AdminPortal />
          </RoleRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
