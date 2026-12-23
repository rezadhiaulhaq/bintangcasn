import React, { Component, Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { captureReferralFromSearch } from './utils/referral';
import { trackMetaPageView } from './utils/metaPixel';
import LandingPage from './pages/LandingPage';
import { LoginPage, RegisterPage, VerifyEmailPage, ForgotPasswordPage, ResetPasswordPage } from './pages/AuthPages';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('AppErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F8FF] flex items-center justify-center p-4 text-[#1E2030]">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 text-center space-y-4 shadow-sm">
            <h1 className="text-lg font-extrabold">Terjadi Gangguan Tampilan</h1>
            <p className="text-xs sm:text-sm text-[#525866]">
              Halaman mengalami kendala saat dimuat. Silakan muat ulang halaman untuk melanjutkan.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[42px] px-5 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8]"
              >
                Muat Ulang Halaman
              </button>
              <a
                href="/login"
                className="min-h-[42px] px-5 rounded-full border border-slate-200 bg-white text-[#1E2030] text-xs font-bold inline-flex items-center"
              >
                Ke Halaman Login
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ParticipantOverview = lazy(() => import('./pages/participant/ParticipantOverview'));
const BatchSchedulePage = lazy(() => import('./pages/participant/BatchSchedulePage'));
const ParticipantPaymentsPage = lazy(() => import('./pages/participant/ParticipantPaymentsPage'));
const ParticipantHistoryPage = lazy(() => import('./pages/participant/ParticipantHistoryPage'));
const ParticipantProfilePage = lazy(() => import('./pages/participant/ParticipantProfilePage'));

const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminAnalyticsPage = lazy(() => import('./pages/admin/AdminAnalyticsPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminReferralsPage = lazy(() => import('./pages/admin/AdminReferralsPage'));
const AdminBatchesPage = lazy(() => import('./pages/admin/AdminBatchesPage'));
const AdminPackagesPage = lazy(() => import('./pages/admin/AdminPackagesPage'));
const AdminModulesPage = lazy(() => import('./pages/admin/AdminModulesPage'));
const AdminMailPage = lazy(() => import('./pages/admin/AdminMailPage'));
const AdminQuestionsPage = lazy(() => import('./pages/admin/AdminQuestionsPage'));
const AdminMonitoringPage = lazy(() => import('./pages/admin/AdminMonitoringPage'));
const AdminResultsPage = lazy(() => import('./pages/admin/AdminResultsPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage'));

const CatExamPage = lazy(() => import('./pages/CatExamPage'));
const ExamResultPage = lazy(() => import('./pages/ExamResultPage'));
const RankingPage = lazy(() => import('./pages/RankingPage'));
const DrillingPage = lazy(() => import('./pages/DrillingPage'));
const VerifyCertificatePage = lazy(() => import('./pages/VerifyCertificatePage'));
const ReferralReportPage = lazy(() => import('./pages/ReferralReportPage'));

function ProtectedRoute({ children, adminOnly = false, allowWhenPendingLocked = false }) {
  const { user, loading, isAdmin, participantAccess } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center">Memuat...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/dashboard" replace />;
  if (!adminOnly && !isAdmin) {
    if (!participantAccess.loaded) {
      return <div className="min-h-screen flex items-center justify-center text-slate-600">Memuat akses peserta...</div>;
    }
    if (participantAccess.locked && !allowWhenPendingLocked) {
      return <Navigate to="/dashboard" replace />;
    }
  }
  return children;
}

function ReferralTracker() {
  const location = useLocation();
  useEffect(() => {
    captureReferralFromSearch(location.search);
  }, [location.search]);
  useEffect(() => {
    trackMetaPageView();
  }, [location.pathname, location.search]);
  return null;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <ReferralTracker />
          <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-600">Memuat halaman...</div>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-certificate/:attemptId" element={<VerifyCertificatePage />} />
          <Route path="/referral-report/:code" element={<ReferralReportPage />} />

          {/* Participant Routes */}
          <Route path="/dashboard" element={<ProtectedRoute allowWhenPendingLocked><ParticipantOverview /></ProtectedRoute>} />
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
          <Route path="/admin/analytics" element={<ProtectedRoute adminOnly><AdminAnalyticsPage /></ProtectedRoute>} />
          <Route path="/admin/payments" element={<ProtectedRoute adminOnly><AdminPaymentsPage /></ProtectedRoute>} />
          <Route path="/admin/referrals" element={<ProtectedRoute adminOnly><AdminReferralsPage /></ProtectedRoute>} />
          <Route path="/admin/batches" element={<ProtectedRoute adminOnly><AdminBatchesPage /></ProtectedRoute>} />
          <Route path="/admin/packages" element={<ProtectedRoute adminOnly><AdminPackagesPage /></ProtectedRoute>} />
          <Route path="/admin/modules" element={<ProtectedRoute adminOnly><AdminModulesPage /></ProtectedRoute>} />
          <Route path="/admin/mail" element={<ProtectedRoute adminOnly><AdminMailPage /></ProtectedRoute>} />
          <Route path="/admin/questions" element={<ProtectedRoute adminOnly><AdminQuestionsPage /></ProtectedRoute>} />
          <Route path="/admin/monitoring" element={<ProtectedRoute adminOnly><AdminMonitoringPage /></ProtectedRoute>} />
          <Route path="/admin/results" element={<ProtectedRoute adminOnly><AdminResultsPage /></ProtectedRoute>} />
          <Route path="/admin/participants" element={<ProtectedRoute adminOnly><AdminUsersPage group="PARTICIPANT" /></ProtectedRoute>} />
          <Route path="/admin/admins" element={<ProtectedRoute adminOnly><AdminUsersPage group="ADMIN" /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute adminOnly><AdminUsersPage group="PARTICIPANT" /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute adminOnly><AdminSettingsPage /></ProtectedRoute>} />
          <Route path="/admin/profile" element={<ProtectedRoute adminOnly><AdminProfilePage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
