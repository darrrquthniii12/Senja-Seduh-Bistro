export const SESSION_STORAGE_KEY = 'senja_seduh_qr_session_v2';

export function readStoredTableSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.session_token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredTableSession(sessionData) {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData));
  } catch {
    // Abaikan jika localStorage dibatasi browser.
  }
}

export function clearStoredTableSession() {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Abaikan jika localStorage dibatasi browser.
  }
}
