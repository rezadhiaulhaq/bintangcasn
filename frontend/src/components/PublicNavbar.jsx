import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const NAV_LEFT = [
  { hash: '#keunggulan', label: 'Keunggulan' },
  { hash: '#materi', label: 'Materi SKD' },
  { hash: '#jadwal', label: 'Jadwal Batch' },
];

const NAV_RIGHT = [
  { hash: '#harga', label: 'Biaya' },
  { hash: '#faq', label: 'FAQ' },
];

export default function PublicNavbar() {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLanding = location.pathname === '/';
  const isAdmin = user?.roles?.some((r) => r !== 'PARTICIPANT');

  const resolveHashHref = (hash) => (isLanding ? hash : `/${hash}`);
  const registerHref = isLanding ? '#form-booking' : '/register';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm">
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 lg:h-[72px] flex items-center justify-between lg:grid lg:grid-cols-3 gap-4 border-b border-slate-200/70">
          {/* Desktop Left Links */}
          <nav aria-label="Navigasi utama kiri" className="hidden lg:flex items-center gap-7 text-[13px] font-medium text-[#475569]">
            {NAV_LEFT.map((item) => (
              <a key={item.hash} href={resolveHashHref(item.hash)} className="hover:text-[#2563EB] transition-colors">
                {item.label}
              </a>
            ))}
          </nav>

          {/* Center Brand */}
          <Link
            to="/"
            className="inline-flex items-center font-extrabold text-lg sm:text-xl tracking-tight text-[#1E2030] lg:justify-center"
          >
            <span>
              Bintang<span className="text-[#2563EB]">CASN</span>
            </span>
          </Link>

          {/* Desktop Right Links + Account Circle */}
          <div className="hidden lg:flex items-center justify-end gap-6">
            <nav aria-label="Navigasi utama kanan" className="flex items-center gap-6 text-[13px] font-medium text-[#475569]">
              {NAV_RIGHT.map((item) => (
                <a key={item.hash} href={resolveHashHref(item.hash)} className="hover:text-[#2563EB] transition-colors">
                  {item.label}
                </a>
              ))}
              {!user && (
                <Link to="/login" className="hover:text-[#2563EB] transition-colors">
                  Masuk
                </Link>
              )}
            </nav>
            {user ? (
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-full bg-[#2563EB] text-white text-xs font-bold hover:bg-[#1D4ED8] transition-colors"
              >
                Dashboard
              </Link>
            ) : isLanding ? (
              <a
                href="#form-booking"
                aria-label="Daftar akun peserta Bintang CASN"
                title="Daftar & Pesan Batch"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] hover:bg-[#BAE6FD] transition-colors"
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
              </a>
            ) : (
              <Link
                to="/register"
                aria-label="Daftar akun peserta Bintang CASN"
                title="Daftar Akun"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] hover:bg-[#BAE6FD] transition-colors"
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>

          {/* Mobile Actions & Menu Trigger */}
          <div className="flex lg:hidden items-center gap-2">
            {user ? (
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-full bg-[#2563EB] text-white text-xs font-bold"
              >
                Dashboard
              </Link>
            ) : isLanding ? (
              <a
                href="#form-booking"
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full bg-[#1D4ED8] text-white text-xs font-bold"
              >
                Daftar
              </a>
            ) : (
              <Link
                to="/register"
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full bg-[#1D4ED8] text-white text-xs font-bold"
              >
                Daftar
              </Link>
            )}
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-landing-nav"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white text-[#1E2030]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div id="mobile-landing-nav" className="lg:hidden border-t border-slate-100 bg-white px-4 py-3 space-y-1 shadow-sm">
          {[...NAV_LEFT, ...NAV_RIGHT].map((item) => (
            <a
              key={item.hash}
              href={resolveHashHref(item.hash)}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#1E2030] hover:bg-[#EFF6FF]"
            >
              {item.label}
            </a>
          ))}
          {!user && (
            <div className="pt-2 mt-2 border-t border-slate-100 flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 inline-flex items-center justify-center min-h-[44px] rounded-full border border-slate-200 text-sm font-semibold text-[#1E2030]"
              >
                Masuk
              </Link>
              {isLanding ? (
                <a
                  href={registerHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 inline-flex items-center justify-center min-h-[44px] rounded-full bg-[#1D4ED8] text-sm font-semibold text-white"
                >
                  Daftar Akun
                </a>
              ) : (
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 inline-flex items-center justify-center min-h-[44px] rounded-full bg-[#1D4ED8] text-sm font-semibold text-white"
                >
                  Daftar Akun
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
