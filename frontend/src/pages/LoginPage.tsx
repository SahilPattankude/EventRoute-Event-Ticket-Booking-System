import { FormEvent, useId, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError } from '../services/apiClient';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailErrorId = useId();
  const passwordErrorId = useId();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError(null);

    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setApiError(err.message);
      } else {
        setApiError('Unable to sign in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FDFCF7] bg-[radial-gradient(ellipse_at_top,rgba(29,90,108,0.09),transparent_55%)] flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-[#D9CFB8] bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(16,59,71,0.05),0_12px_32px_rgba(16,59,71,0.09)]">
        <div className="mb-6 border-b border-[#E8DFC8] pb-5">
          <div className="mb-4">
            <BrandMark size="md" />
          </div>
          <h1 className="font-display text-2xl font-medium text-[#103B47]">
            Sign in to EventRoute
          </h1>
          <p className="mt-1 font-serif-accent italic text-base text-[#3A3A3A]">
            Book concerts, conferences, sports, and theatre events.
          </p>
        </div>

        {apiError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-[#B8593E]/40 bg-[#B8593E]/10 px-4 py-3 text-sm text-[#8B3A24]"
          >
            {apiError}
          </div>
        )}

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-sm font-medium text-[#103B47]"
            >
              Email address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? emailErrorId : undefined}
              className="w-full min-h-12 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3.5 py-2.5 text-base text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
              placeholder="you@example.com"
            />
            {fieldErrors.email && (
              <p id={emailErrorId} className="mt-1 text-sm text-[#B8593E]">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[#103B47]"
              >
                Password
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-medium text-[#1D5A6C] hover:text-[#103B47] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Show
                  </>
                )}
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
              className="w-full min-h-12 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3.5 py-2.5 text-base text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
            />
            {fieldErrors.password && (
              <p id={passwordErrorId} className="mt-1 text-sm text-[#B8593E]">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D5A6C] px-4 py-2.5 text-base font-semibold text-[#FDFCF7] hover:bg-[#103B47] disabled:cursor-not-allowed disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
          >
            <LogIn className="h-4 w-4 text-[#EBC783]" aria-hidden="true" />
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#3A3A3A]">
          New here?{' '}
          <Link
            to="/register"
            className="rounded font-semibold text-[#1D5A6C] hover:text-[#103B47] underline decoration-[#D89A3E]/60 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
          >
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}
