import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LandingPage from './pages/LandingPage';
import { LoginPage, RegisterPage, VerifyEmailPage, ForgotPasswordPage, ResetPasswordPage } from './pages/AuthPages';

const ParticipantOverview = lazy(() => import('./pages/participant/ParticipantOverview'));
const BatchSchedulePage = lazy(() => import('./pages/participant/BatchSchedulePage'));
const ParticipantPaymentsPage = lazy(() => import('./pages/participant/ParticipantPaymentsPage'));
const ParticipantHistoryPage = lazy(() => import('./pages/participant/ParticipantHistoryPage'));
const ParticipantProfilePage = lazy(() => import('./pages/participant/ParticipantProfilePage'));

const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminBatchesPage = lazy(() => import('./pages/admin/AdminBatchesPage'));
const AdminPackagesPage = lazy(() => import('./pages/admin/AdminPackagesPage'));
const AdminQuestionsPage = lazy(() => import('./pages/admin/AdminQuestionsPage'));
const AdminMonitoringPage = lazy(() => import('./pages/admin/AdminMonitoringPage'));
const AdminResultsPage = lazy(() => import('./pages/admin/AdminResultsPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));

const CatExamPage = lazy(() => import('./pages/CatExamPage'));
const ExamResultPage = lazy(() => import('./pages/ExamResultPage'));
const RankingPage = lazy(() => import('./pages/RankingPage'));
const DrillingPage = lazy(() => import('./pages/DrillingPage'));
const VerifyCertificatePage = lazy(() => import('./pages/VerifyCertificatePage'));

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
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-600">Memuat halaman...</div>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-certificate/:attemptId" element={<VerifyCertificatePage />} />

          {/* Participant Routes */}
          <Route path="/dashboard" element={<ProtectedRoute><ParticipantOverview /></ProtectedRoute>} />
          <Route path="/dashboard/batches" element={<ProtectedRoute><BatchSchedulePage /></ProtectedRoute>} />
          <Route path="/dashboard/drilling" element={<ProtectedRoute><DrillingPage /></ProtectedRoute>} />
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
          <Route path="/admin/packages" element={<ProtectedRoute adminOnly><AdminPackagesPage /></ProtectedRoute>} />
          <Route path="/admin/questions" element={<ProtectedRoute adminOnly><AdminQuestionsPage /></ProtectedRoute>} />
          <Route path="/admin/monitoring" element={<ProtectedRoute adminOnly><AdminMonitoringPage /></ProtectedRoute>} />
          <Route path="/admin/results" element={<ProtectedRoute adminOnly><AdminResultsPage /></ProtectedRoute>} />
          <Route path="/admin/participants" element={<ProtectedRoute adminOnly><AdminUsersPage group="PARTICIPANT" /></ProtectedRoute>} />
          <Route path="/admin/admins" element={<ProtectedRoute adminOnly><AdminUsersPage group="ADMIN" /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute adminOnly><AdminUsersPage group="PARTICIPANT" /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute adminOnly><AdminSettingsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
