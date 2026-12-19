import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ErrorBanner from '../components/ui/ErrorBanner';
import Loader from '../components/ui/Loader';
import { useAuth } from '../context/AuthContext';

export function AuthCallbackPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const oauthError = searchParams.get('oauthError');
    if (oauthError) {
      navigate(`/login?oauthError=${encodeURIComponent(oauthError)}`, {
        replace: true,
      });
      return undefined;
    }

    refreshUser()
      .then((authenticatedUser) => {
        if (!active) {
          return;
        }
        if (authenticatedUser) {
          navigate(
            authenticatedUser.role === 'admin' ? '/admin' : '/student',
            { replace: true },
          );
        } else {
          setError('Google sign-in did not establish a session. Please try again.');
        }
      })
      .catch(() => {
        if (active) {
          setError('Unable to verify your session after Google sign-in.');
        }
      });

    return () => {
      active = false;
    };
  }, [navigate, refreshUser, searchParams]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4">
      {error ? (
        <ErrorBanner
          title="Authentication Callback Failed"
          message={error}
          onRetry={() => navigate('/login', { replace: true })}
          retryLabel="Back to Login"
        />
      ) : (
        <Loader label="Completing Google sign-in..." size="lg" />
      )}
    </main>
  );
}

export default AuthCallbackPage;
