import { useCallback, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BRAND } from '../config/brand';
import { isSupabaseConfigured, supabase, SUPABASE_CONFIG_ERROR } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  getDefaultRouteForRole,
  getRoleLabel,
  translateSupabaseError,
} from '../utils/format';

function readOAuthErrorFromUrl() {
  const searchParams = new URLSearchParams(window.location.search);
  const hashString = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashString);

  return (
    searchParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error_description') ||
    hashParams.get('error') ||
    ''
  );
}

function resolveProfileWithTimeout(promise, timeoutMs = 3000) {
  let timerId = null;
  const timeoutFallback = new Promise((resolve) => {
    timerId = window.setTimeout(() => resolve({ role: 'kasir', is_active: true }), timeoutMs);
  });

  return Promise.race([
    promise.catch(() => ({ role: 'kasir', is_active: true })),
    timeoutFallback,
  ]).finally(() => {
    if (timerId) window.clearTimeout(timerId);
  });
}

export default function AuthCallbackPage() {
  const { session, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isMountedRef = useRef(true);
  const redirectedRef = useRef(false);
  const resolvingUserIdRef = useRef(null);

  useEffect(() => {
    document.title = `Memproses Masuk Staf | ${BRAND.name}`;
  }, []);

  const redirectWithError = useCallback(
    (rawError) => {
      if (!isMountedRef.current || redirectedRef.current) return;
      redirectedRef.current = true;
      showToast(
        translateSupabaseError(
          rawError,
          'Proses masuk dengan Google belum berhasil. Silakan coba lagi.'
        ),
        'error'
      );
      navigate('/login', { replace: true });
    },
    [navigate, showToast]
  );

  const finalizeSessionUser = useCallback(
    async (authUser) => {
      if (!authUser || !isMountedRef.current || redirectedRef.current) return;
      if (resolvingUserIdRef.current === authUser.id) return;
      resolvingUserIdRef.current = authUser.id;

      const loadedProfile = await resolveProfileWithTimeout(
        refreshProfile(authUser, { retries: 1, timeoutMs: 3000 }),
        3000
      );

      if (!isMountedRef.current || redirectedRef.current) return;
      redirectedRef.current = true;

      if (loadedProfile && loadedProfile.is_active === false) {
        showToast('Akun staf Anda saat ini nonaktif. Hubungi Admin.', 'error');
        navigate('/login', { replace: true });
        return;
      }

      const targetRole = loadedProfile?.role || 'kasir';
      showToast(`Berhasil masuk sebagai ${getRoleLabel(targetRole)}.`, 'success');
      navigate(getDefaultRouteForRole(targetRole), { replace: true });
    },
    [navigate, refreshProfile, showToast]
  );

  useEffect(() => {
    isMountedRef.current = true;
    resolvingUserIdRef.current = null;

    if (!isSupabaseConfigured) {
      redirectWithError(SUPABASE_CONFIG_ERROR);
      return undefined;
    }

    const urlError = readOAuthErrorFromUrl();
    if (urlError) {
      redirectWithError(urlError);
      return undefined;
    }

    const sessionTimeoutId = window.setTimeout(() => {
      if (!redirectedRef.current && !resolvingUserIdRef.current) {
        redirectWithError(
          'Sesi masuk Google tidak ditemukan atau waktu autentikasi habis. Silakan coba lagi.'
        );
      }
    }, 6000);

    async function checkInitialSession() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!isMountedRef.current || redirectedRef.current) return;
        if (error) {
          redirectWithError(error);
          return;
        }
        if (data?.session?.user) {
          finalizeSessionUser(data.session.user);
        }
      } catch (err) {
        redirectWithError(err);
      }
    }

    checkInitialSession();

    return () => {
      isMountedRef.current = false;
      resolvingUserIdRef.current = null;
      window.clearTimeout(sessionTimeoutId);
    };
  }, [finalizeSessionUser, redirectWithError]);

  useEffect(() => {
    if (session?.user) {
      finalizeSessionUser(session.user);
    }
  }, [session, finalizeSessionUser]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#FAF7F2] px-4 py-12 text-[#2C1E1A]">
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-md rounded-2xl border border-[#E8E1D5] bg-white p-8 text-center shadow-sm"
      >
        <p className="font-display text-xl font-bold text-[#2C1E1A]">{BRAND.name}</p>
        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-10 w-10 animate-spin rounded-full border-4 border-[#F3EDE2] border-t-[#B85C38]"
        />
        <h1 className="mt-5 text-lg font-bold text-[#2C1E1A]">
          Menyelesaikan proses masuk staf
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6B5B53]">
          Mohon tunggu sebentar, kami sedang memeriksa sesi akun Google dan peran operasional Anda.
        </p>
        <div className="mt-6">
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E8E1D5] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#2C1E1A] hover:bg-[#F3EDE2]"
          >
            Kembali ke halaman Masuk
          </Link>
        </div>
      </div>
    </main>
  );
}
