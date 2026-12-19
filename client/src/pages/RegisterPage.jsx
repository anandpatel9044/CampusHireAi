import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import ErrorBanner from '../components/ui/ErrorBanner';
import GoogleAuthButton from '../components/ui/GoogleAuthButton';
import Loader from '../components/ui/Loader';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [formValues, setFormValues] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    adminInviteCode: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin' : '/student'}
        replace
      />
    );
  }

  const handleFieldChange = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};

    if (!formValues.name.trim()) {
      nextErrors.name = 'Full name is required.';
    } else if (formValues.name.trim().length < 2) {
      nextErrors.name = 'Name must be at least 2 characters.';
    }

    if (!formValues.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formValues.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!formValues.password) {
      nextErrors.password = 'Password is required.';
    } else if (formValues.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }

    if (formValues.confirmPassword !== formValues.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (formValues.role === 'admin' && !formValues.adminInviteCode.trim()) {
      nextErrors.adminInviteCode =
        'Admin Invite Code is required to register as Placement Admin.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const createdUser = await register({
        name: formValues.name,
        email: formValues.email,
        password: formValues.password,
        role: formValues.role,
        adminInviteCode: formValues.adminInviteCode,
      });
      navigate(createdUser?.role === 'admin' ? '/admin' : '/student', {
        replace: true,
      });
    } catch (error) {
      setSubmitError(
        error.message || 'Unable to create your account. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign up as a Student or Placement Admin (invite code required).
          </p>
        </div>

        <ErrorBanner message={submitError} className="mt-5" />

        <div className="mt-6">
          <GoogleAuthButton
            label="Sign up with Google"
            role={formValues.role}
            adminInviteCode={formValues.adminInviteCode}
          />
        </div>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2.5 font-medium text-slate-500">
              or register manually
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="block text-sm font-medium text-slate-800"
            >
              Full name <span className="text-rose-600">*</span>
            </label>
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={
                fieldErrors.name ? 'register-name-error' : undefined
              }
              value={formValues.name}
              onChange={(event) => handleFieldChange('name', event.target.value)}
              placeholder="Aarav Sharma"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            {fieldErrors.name && (
              <p
                id="register-name-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-sm font-medium text-slate-800"
            >
              Email address <span className="text-rose-600">*</span>
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? 'register-email-error' : undefined
              }
              value={formValues.email}
              onChange={(event) =>
                handleFieldChange('email', event.target.value)
              }
              placeholder="aarav@campus.edu"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            {fieldErrors.email && (
              <p
                id="register-email-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-role"
              className="block text-sm font-medium text-slate-800"
            >
              Account role <span className="text-rose-600">*</span>
            </label>
            <select
              id="register-role"
              name="role"
              aria-required="true"
              value={formValues.role}
              onChange={(event) => handleFieldChange('role', event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="student">Student</option>
              <option value="admin">Placement Admin</option>
            </select>
          </div>

          {formValues.role === 'admin' && (
            <div>
              <label
                htmlFor="register-admin-code"
                className="block text-sm font-medium text-slate-800"
              >
                Admin Invite Code <span className="text-rose-600">*</span>
              </label>
              <input
                id="register-admin-code"
                name="adminInviteCode"
                type="password"
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.adminInviteCode)}
                aria-describedby={
                  fieldErrors.adminInviteCode
                    ? 'register-admin-code-error'
                    : undefined
                }
                value={formValues.adminInviteCode}
                onChange={(event) =>
                  handleFieldChange('adminInviteCode', event.target.value)
                }
                placeholder="Enter placement cell invite code"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
              {fieldErrors.adminInviteCode && (
                <p
                  id="register-admin-code-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-rose-600"
                >
                  {fieldErrors.adminInviteCode}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="register-password"
              className="block text-sm font-medium text-slate-800"
            >
              Password <span className="text-rose-600">*</span>
            </label>
            <input
              id="register-password"
              name="password"
              type="password"
              autoComplete="new-password"
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'register-password-error' : undefined
              }
              value={formValues.password}
              onChange={(event) =>
                handleFieldChange('password', event.target.value)
              }
              placeholder="Minimum 6 characters"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            {fieldErrors.password && (
              <p
                id="register-password-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-sm font-medium text-slate-800"
            >
              Confirm password <span className="text-rose-600">*</span>
            </label>
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword
                  ? 'register-confirm-password-error'
                  : undefined
              }
              value={formValues.confirmPassword}
              onChange={(event) =>
                handleFieldChange('confirmPassword', event.target.value)
              }
              placeholder="Re-enter your password"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            {fieldErrors.confirmPassword && (
              <p
                id="register-confirm-password-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {submitting ? (
              <Loader size="sm" label="Creating account..." />
            ) : (
              'Sign Up'
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Login
          </Link>
        </p>
      </section>
    </main>
  );
}

export default RegisterPage;
