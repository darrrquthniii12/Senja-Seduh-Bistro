import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ClipboardList, LogIn, Menu, QrCode, X } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { useAuth } from '../../contexts/AuthContext';
import { getDefaultRouteForRole, getRoleLabel } from '../../utils/format';
import { readStoredTableSession } from '../../utils/tableSession';
import ConfigNoticeBanner from '../ui/ConfigNoticeBanner';

export default function GuestLayout({ children, bottomReserve = false }) {
  const { user, role } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storedSession, setStoredSession] = useState(() => readStoredTableSession());
  const mobileToggleRef = useRef(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setStoredSession(readStoredTableSession());
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const navLinkClass = ({ isActive }) =>
    `inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-[#F3EDE2] text-[#2C1E1A]'
        : 'text-[#6B5B53] hover:bg-[#F3EDE2]/70 hover:text-[#2C1E1A]'
    }`;

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF7F2] text-[#2C1E1A]">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      <ConfigNoticeBanner />

      <header className="sticky top-0 z-30 border-b border-[#E8E1D5] bg-[#FAF7F2]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center font-display text-lg font-bold tracking-tight text-[#2C1E1A] sm:text-xl"
          >
            {BRAND.name}
          </Link>

          <nav aria-label="Navigasi tamu" className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Beranda
            </NavLink>
            {storedSession && (
              <NavLink to="/pesan" className={navLinkClass}>
                <QrCode className="h-4 w-4" aria-hidden="true" />
                Menu Meja {storedSession.nomor_meja}
              </NavLink>
            )}
            <NavLink to="/status" className={navLinkClass}>
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              Status Pesanan
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            {user && role ? (
              <Link
                to={getDefaultRouteForRole(role)}
                className="hidden min-h-[44px] items-center rounded-xl bg-[#B85C38] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#9A4929] md:inline-flex"
              >
                Panel {getRoleLabel(role)}
              </Link>
            ) : (
              <Link
                to="/login"
                className="hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8E1D5] bg-white px-4 text-sm font-semibold text-[#2C1E1A] transition-colors hover:bg-[#F3EDE2] md:inline-flex"
              >
                <LogIn className="h-4 w-4 text-[#9A4929]" aria-hidden="true" />
                Masuk Staf
              </Link>
            )}

            <button
              ref={mobileToggleRef}
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="guest-mobile-nav"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8E1D5] bg-white px-3 text-sm font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2] md:hidden"
            >
              {mobileMenuOpen ? (
                <>
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <Menu className="h-4 w-4" aria-hidden="true" />
                  <span>Menu</span>
                </>
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="guest-mobile-nav"
            aria-label="Navigasi seluler"
            className="border-t border-[#E8E1D5] bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Beranda &amp; Simulasi QR
              </NavLink>
              {storedSession && (
                <NavLink to="/pesan" className={navLinkClass}>
                  Pesan Menu (Meja {storedSession.nomor_meja})
                </NavLink>
              )}
              <NavLink to="/status" className={navLinkClass}>
                Status Pesanan Saya
              </NavLink>
            </div>

            <div className="mt-3 border-t border-[#E8E1D5] pt-3">
              {user && role ? (
                <Link
                  to={getDefaultRouteForRole(role)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#B85C38] px-4 text-sm font-semibold text-white"
                >
                  Buka Panel {getRoleLabel(role)}
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E8E1D5] bg-[#FAF7F2] px-4 text-sm font-semibold text-[#2C1E1A]"
                >
                  <LogIn className="h-4 w-4 text-[#9A4929]" aria-hidden="true" />
                  Masuk Staf Operasional
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 ${bottomReserve ? 'pb-28 md:pb-0' : ''}`}
      >
        {children}
      </main>

      <footer className="border-t border-[#E8E1D5] bg-[#F3EDE2]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-9 sm:px-6 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-lg font-bold text-[#2C1E1A]">{BRAND.name}</p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#6B5B53]">
              {BRAND.tagline}
            </p>
          </div>

          <div className="md:col-span-4">
            <h2 className="text-sm font-bold text-[#2C1E1A]">Jam Buka &amp; Lokasi</h2>
            <p className="mt-2 text-sm text-[#6B5B53]">{BRAND.openingHours}</p>
            <p className="mt-1 text-sm text-[#6B5B53]">{BRAND.address}</p>
            <p className="mt-1 text-sm text-[#6B5B53]">Telepon: {BRAND.phone}</p>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-[#2C1E1A]">Akses Cepat</h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              <li>
                <Link to="/" className="inline-flex py-1 font-medium text-[#6B5B53] hover:text-[#2C1E1A]">
                  Beranda &amp; Simulasi QR
                </Link>
              </li>
              <li>
                <Link
                  to="/status"
                  className="inline-flex py-1 font-medium text-[#6B5B53] hover:text-[#2C1E1A]"
                >
                  Lacak Status Pesanan
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className="inline-flex py-1 font-medium text-[#6B5B53] hover:text-[#2C1E1A]"
                >
                  Login Staf (Kasir, Dapur, Pelayan, Admin)
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#E8E1D5] px-4 py-4 text-center text-xs text-[#6B5B53]">
          &copy; {new Date().getFullYear()} {BRAND.name}. Sistem Pemesanan QR Code Meja &amp; Manajemen Dapur.
        </div>
      </footer>
    </div>
  );
}
