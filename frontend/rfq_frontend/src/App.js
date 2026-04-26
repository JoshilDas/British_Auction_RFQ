import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

import LoginPage         from './pages/LoginPage';
import BuyerDashboard    from './pages/BuyerDashboard';
import SupplierDashboard from './pages/SupplierDashboard';
import AuctionDetail     from './pages/AuctionDetail';
import CreateAuction     from './pages/CreateAuction';

function RequireAuth({ children, role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/login" replace />;
  return children;
}

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'BUYER'
    ? <Navigate to="/buyer/dashboard" replace />
    : <Navigate to="/supplier/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/"       element={<RootRedirect />} />
          <Route path="/login"  element={<LoginPage />} />

          <Route path="/buyer/dashboard" element={
            <RequireAuth role="BUYER"><BuyerDashboard /></RequireAuth>
          } />
          <Route path="/buyer/create" element={
            <RequireAuth role="BUYER"><CreateAuction /></RequireAuth>
          } />

          <Route path="/supplier/dashboard" element={
            <RequireAuth role="SUPPLIER"><SupplierDashboard /></RequireAuth>
          } />

          <Route path="/auction/:id" element={
            <RequireAuth><AuctionDetail /></RequireAuth>
          } />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
