import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { ChefHat, Sparkles } from 'lucide-react';
import { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';

const QUICK_FILL_ACCOUNTS = [
  { label: 'Admin Chef', identifier: 'admin', role: 'ADMIN' },
  { label: 'Bếp Trưởng Lan', identifier: 'cheflan', role: 'CHEF' },
  { label: 'Minh Foodie', identifier: 'foodieminh', role: 'USER' },
] as const;

export function AuthPage() {
  const { t } = useLanguage();
  const { login, loginWithGoogle, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const resolvePostAuthTarget = (role: string): string => {
    const rawRedirect = searchParams.get('redirect')?.trim() ?? '';
    const isSafeInternal =
      rawRedirect.startsWith('/') &&
      !rawRedirect.startsWith('//') &&
      !rawRedirect.startsWith('/auth');
    if (isSafeInternal) {
      if (rawRedirect.startsWith('/admin') && role !== 'ADMIN' && role !== 'CHEF') {
        return '/';
      }
      return rawRedirect;
    }
    return role === 'ADMIN' || role === 'CHEF' ? '/admin' : '/';
  };

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        const user = await login(identifier.trim(), password);
        navigate(resolvePostAuthTarget(user.role), { replace: true });
      } else {
        const user = await register({
          email: email.trim(),
          username: username.trim(),
          displayName: displayName.trim(),
          password,
        });
        navigate(resolvePostAuthTarget(user.role), { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credential?: string) => {
    if (!credential) {
      setError(t.auth.googleTokenMissing);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const user = await loginWithGoogle(credential);
      navigate(resolvePostAuthTarget(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = (accountIdentifier: string) => {
    setMode('signin');
    setIdentifier(accountIdentifier);
    setPassword('Pa$$w0rd');
    setError(null);
  };

  return (
    <div className="mx-auto flex max-w-5xl items-center justify-center px-4 py-12 sm:px-6">
      <div className="grid w-full overflow-hidden rounded-3xl border border-[#E6DDD0] bg-white shadow-sm lg:grid-cols-12">
        {/* Left Editorial Panel */}
        <div className="relative hidden flex-col justify-between bg-[#1C1917] p-10 text-[#FAF7F2] lg:col-span-5 lg:flex">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C84B31]">
              <ChefHat className="h-5 w-5 text-white" />
            </span>
            <span className="font-editorial text-xl font-bold">{t.brand}</span>
          </div>

          <div>
            <p className="font-editorial text-3xl font-semibold leading-snug">
              {t.home.heroTitle}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#D6CBBC]">{t.auth.subtitle}</p>
          </div>

          <p className="text-xs text-[#A8A29E]">{t.auth.editorialFooter}</p>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 lg:col-span-7">
          <h1 className="font-editorial text-2xl font-semibold text-[#1C1917] sm:text-3xl">
            {mode === 'signin' ? t.auth.signInTitle : t.auth.signUpTitle}
          </h1>
          <p className="mt-1.5 text-xs text-[#78716C]">{t.auth.subtitle}</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signin' ? (
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">
                  {t.auth.emailOrUsername}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.auth.emailOrUsernamePlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#C84B31] focus:bg-white focus:outline-none"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.auth.displayName}
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t.auth.displayNamePlaceholder}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E]">
                      {t.auth.username}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t.auth.usernamePlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#C84B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E]">
                      {t.auth.email}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#C84B31] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#57534E]">
                {t.auth.password}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#C84B31] focus:bg-white focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#C84B31] py-2.5 text-sm font-semibold text-white transition hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
            >
              {mode === 'signin' ? t.auth.signInBtn : t.auth.signUpBtn}
            </button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[#E6DDD0]" />
              </div>
              <div className="relative flex justify-center text-[13px] uppercase">
                <span className="bg-white px-3 text-[#A8A29E]">{t.auth.orDivider}</span>
              </div>
            </div>

            {GOOGLE_CLIENT_ID ? (
              <div className="flex justify-center">
                <GoogleLogin
                  onSuccess={(res) => void handleGoogleSuccess(res.credential)}
                  onError={() => setError(t.auth.googleLoginFailed)}
                  shape="pill"
                  size="large"
                  width="320"
                />
              </div>
            ) : (
              <button
                type="button"
                disabled
                className="w-full rounded-full border border-[#E6DDD0] bg-[#FAF7F2] py-2.5 text-xs font-semibold text-[#78716C] opacity-75"
              >
                {t.auth.googleBtn}
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError(null);
            }}
            className="mt-5 block w-full text-center text-xs font-semibold text-[#C84B31] hover:underline cursor-pointer"
          >
            {mode === 'signin' ? t.auth.switchToSignUp : t.auth.switchToSignIn}
          </button>

          {/* Quick-Fill Test Accounts (dev-only helper; hidden in production builds) */}
          {import.meta.env.DEV && (
            <div className="mt-7 border-t border-[#F2ECE1] pt-5">
              <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-wider text-[#78716C]">
                <Sparkles className="h-3.5 w-3.5 text-[#C84B31]" />
                {t.auth.quickDemoTitle}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {QUICK_FILL_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.identifier}
                    type="button"
                    onClick={() => handleQuickFill(acc.identifier)}
                    className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-left transition hover:border-[#C84B31] hover:bg-white cursor-pointer"
                  >
                    <p className="truncate text-xs font-semibold text-[#1C1917]">{acc.label}</p>
                    <p className="text-[12px] font-medium text-[#C84B31]">
                      @{acc.identifier} · {acc.role}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
