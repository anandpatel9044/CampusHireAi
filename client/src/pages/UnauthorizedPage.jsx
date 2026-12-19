import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function UnauthorizedPage() {
  const { user } = useAuth();

  const homeDestination =
    user?.role === 'admin'
      ? { to: '/admin', label: 'Go to Admin Console' }
      : user?.role === 'student'
        ? { to: '/student', label: 'Go to Student Dashboard' }
        : null;

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-600">
          403 · Access Restricted
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
          You don&apos;t have permission to view this page
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {user
            ? `You are currently signed in as ${user.role}. Please sign in with an authorized account or return to your workspace.`
            : 'Please sign in with an authorized account to continue.'}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Back to Home
          </Link>
          {homeDestination && (
            <Link
              to={homeDestination.to}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {homeDestination.label}
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}

export default UnauthorizedPage;
