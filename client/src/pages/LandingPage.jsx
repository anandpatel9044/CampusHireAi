import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { checkBackendHealth } from '../services/api';

const FEATURES = [
  {
    title: 'Resume-to-JD Heuristic Analyzer',
    description:
      'Compare student resumes against target campus job descriptions to surface matched competencies, missing keywords, and actionable bullet-point improvements.',
    badge: 'Student Workspace',
  },
  {
    title: 'Role-Based Mock Interviews',
    description:
      'Practice 5-stage structured technical and behavioral interviews tailored to specific campus roles with instant heuristic feedback.',
    badge: 'Interactive Practice',
  },
  {
    title: 'Placement Cell Batch Analytics',
    description:
      'Monitor cohort readiness scores, publish new campus job openings, and identify institution-wide skill gaps before placement drives begin.',
    badge: 'Admin Console',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [healthState, setHealthState] = useState({
    status: 'checking',
    message: 'Checking API...',
  });

  const verifyHealth = useCallback(async () => {
    setHealthState({ status: 'checking', message: 'Checking API...' });
    try {
      const data = await checkBackendHealth();
      setHealthState({
        status: 'online',
        message: data?.message || 'API online',
      });
    } catch (error) {
      setHealthState({
        status: 'offline',
        message: error.message || 'API unreachable',
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkBackendHealth()
      .then((data) => {
        if (active) {
          setHealthState({
            status: 'online',
            message: data?.message || 'API online',
          });
        }
      })
      .catch((error) => {
        if (active) {
          setHealthState({
            status: 'offline',
            message: error.message || 'API unreachable',
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const badgeStyles = {
    checking: 'border-amber-200 bg-amber-50 text-amber-800',
    online: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    offline: 'border-rose-200 bg-rose-50 text-rose-800',
  };

  const dotStyles = {
    checking: 'bg-amber-500 animate-pulse',
    online: 'bg-emerald-500',
    offline: 'bg-rose-500',
  };

  const primaryDestination =
    user?.role === 'admin'
      ? { to: '/admin', label: 'Go to Admin Console' }
      : user?.role === 'student'
        ? { to: '/student', label: 'Go to Student Dashboard' }
        : { to: '/login', label: 'Login' };

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-700 ring-1 ring-indigo-200 ring-inset">
            Campus Placement Readiness Platform
          </span>

          <div className="flex items-center gap-2">
            <div
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${badgeStyles[healthState.status]}`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${dotStyles[healthState.status]}`}
              />
              <span>Backend /api/health: {healthState.message}</span>
            </div>
            <button
              type="button"
              onClick={verifyHealth}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-8 max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Prepare every student for campus drives with{' '}
            <span className="text-indigo-600">CampusHire AI</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            Unify resume-to-JD heuristic evaluations, role-based AI mock
            interviews, and placement cell skill-gap analytics in one focused
            campus workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={primaryDestination.to}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              {primaryDestination.label}
            </Link>

            {!user ? (
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Sign Up
              </Link>
            ) : (
              user.role === 'student' && (
                <Link
                  to="/interview"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Launch Mock Interview
                </Link>
              )
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="features-heading" className="mt-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="features-heading"
              className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
            >
              Built for Students and Placement Teams
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              End-to-end Day 2 workflows powered by modular services and role-aware
              navigation.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div>
                <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {feature.badge}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {feature.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default LandingPage;
