import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Header from './components/Header.jsx';
import LeaveRequestForm from './components/LeaveRequestForm.jsx';
import RegulationsPanel from './components/RegulationsPanel.jsx';
import ApprovalQueue from './components/ApprovalQueue.jsx';
import Dashboard from './components/Dashboard.jsx';
import Login from './pages/Login.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import { useAuth } from './context/AuthContext.jsx';

export default function App() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-pea-mist">
      {user && <Header />}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <LeaveRequestForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/regulations"
          element={
            <ProtectedRoute>
              <RegulationsPanel />
            </ProtectedRoute>
          }
        />
        <Route
          path="/approvals"
          element={
            <ProtectedRoute allowedRoles={['hr', 'principal', 'administrator']}>
              <ApprovalQueue />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['hr', 'principal', 'administrator']}>
              <Dashboard />
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}
