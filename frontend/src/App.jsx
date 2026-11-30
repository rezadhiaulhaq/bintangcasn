import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LandingPage from './pages/LandingPage';
import { LoginPage, RegisterPage, VerifyEmailPage, ForgotPasswordPage } from './pages/AuthPages';
import {
  ParticipantOverview,
  BatchSchedulePage,
  ParticipantPaymentsPage,
  ParticipantHistoryPage,
  ParticipantProfilePage,
} from './pages/ParticipantDashboard';
import CatExamPage from './pages/CatExamPage';
import ExamResultPage from './pages/ExamResultPage';
import RankingPage from './pages/RankingPage';
import {
  AdminOverviewPage,
  AdminPaymentsPage,
  AdminBatchesPage,
  AdminQuestionsPage,
  AdminMonitoringPage,
  AdminResultsPage,
  AdminUsersPage,
  AdminSettingsPage,
} from './pages/AdminDashboard';

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center">Memuat...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Participant Routes */}
          <Route path="/dashboard" element={<ProtectedRoute><ParticipantOverview /></ProtectedRoute>} />
          <Route path="/dashboard/batches" element={<ProtectedRoute><BatchSchedulePage /></ProtectedRoute>} />
          <Route path="/dashboard/payments" element={<ProtectedRoute><ParticipantPaymentsPage /></ProtectedRoute>} />
          <Route path="/dashboard/history" element={<ProtectedRoute><ParticipantHistoryPage /></ProtectedRoute>} />
          <Route path="/dashboard/ranking" element={<ProtectedRoute><RankingPage /></ProtectedRoute>} />
          <Route path="/dashboard/profile" element={<ProtectedRoute><ParticipantProfilePage /></ProtectedRoute>} />

          {/* CAT Exam & Results */}
          <Route path="/exam/:attemptId" element={<ProtectedRoute><CatExamPage /></ProtectedRoute>} />
          <Route path="/exam/result/:attemptId" element={<ProtectedRoute><ExamResultPage /></ProtectedRoute>} />

          {/* Admin Routes */}
          <Route path="/admin" element={<ProtectedRoute adminOnly><AdminOverviewPage /></ProtectedRoute>} />
          <Route path="/admin/payments" element={<ProtectedRoute adminOnly><AdminPaymentsPage /></ProtectedRoute>} />
          <Route path="/admin/batches" element={<ProtectedRoute adminOnly><AdminBatchesPage /></ProtectedRoute>} />
          <Route path="/admin/questions" element={<ProtectedRoute adminOnly><AdminQuestionsPage /></ProtectedRoute>} />
          <Route path="/admin/monitoring" element={<ProtectedRoute adminOnly><AdminMonitoringPage /></ProtectedRoute>} />
          <Route path="/admin/results" element={<ProtectedRoute adminOnly><AdminResultsPage /></ProtectedRoute>} />
          <Route path="/admin/participants" element={<ProtectedRoute adminOnly><AdminUsersPage group="PARTICIPANT" /></ProtectedRoute>} />
          <Route path="/admin/admins" element={<ProtectedRoute adminOnly><AdminUsersPage group="ADMIN" /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute adminOnly><AdminUsersPage group="PARTICIPANT" /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute adminOnly><AdminSettingsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
