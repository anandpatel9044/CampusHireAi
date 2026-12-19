import { useEffect, useState } from 'react';
import { API_BASE_URL, getAuthProviders } from '../../services/api';

export function GoogleAuthButton({
  label = 'Continue with Google',
  role = 'student',
  adminInviteCode = '',
}) {
  const [googleConfigured, setGoogleConfigured] = useState(null);

  useEffect(() => {
    let active = true;
    getAuthProviders()
      .then((providers) => {
        if (active) {
          setGoogleConfigured(Boolean(providers.google));
        }
      })
      .catch(() => {
        if (active) {
          setGoogleConfigured(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleGoogleLogin = () => {
    const url = new URL(`${API_BASE_URL}/auth/google`);
    if (role === 'admin') {
      url.searchParams.set('role', 'admin');
      if (adminInviteCode.trim()) {
        url.searchParams.set('adminInviteCode', adminInviteCode.trim());
      }
    }
    window.location.assign(url.toString());
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleGoogleLogin}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.11A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.26A7.2 7.2 0 0 1 4.89 12c0-.78.14-1.55.38-2.26V6.63H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.37l4.01-3.11Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.26 6.63l4.01 3.11C6.22 6.88 8.87 4.77 12 4.77Z"
          />
        </svg>
        <span>{label}</span>
      </button>
      {googleConfigured === false && (
        <p className="mt-1.5 text-center text-[11px] text-slate-500">
          Set <code>GOOGLE_CLIENT_ID</code> &amp; <code>GOOGLE_CLIENT_SECRET</code>{' '}
          in <code>server/.env</code> to activate Google OAuth.
        </p>
      )}
    </div>
  );
}

export default GoogleAuthButton;
