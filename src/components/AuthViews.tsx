import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import { LOCALE_LABELS, type Dictionary, type Locale } from '../i18n/translations';
import type { AppRoute } from '../types';

const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerFormSchema = z
  .object({
    displayName: z.string().trim().min(2, 'At least 2 characters').max(60),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'At least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter your birth date'),
    acceptTerms: z.boolean().refine((v) => v === true, 'Accept terms to continue'),
    acceptPrivacy: z.boolean().refine((v) => v === true, 'Accept privacy policy to continue'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type LoginValues = z.infer<typeof loginFormSchema>;
type RegisterValues = z.infer<typeof registerFormSchema>;

interface AuthViewProps {
  mode: 'login' | 'register';
  t: Dictionary;
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
  onNavigate: (route: AppRoute) => void;
  onAuthenticated: (isNewAccount: boolean) => void;
}

export function AuthViews({
  mode,
  t,
  locale,
  onLocaleChange,
  onNavigate,
  onAuthenticated,
}: AuthViewProps) {
  const [serverError, setServerError] = useState('');

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      confirmPassword: '',
      dateOfBirth: '',
      acceptTerms: false,
      acceptPrivacy: false,
    },
  });

  async function handleLogin(values: LoginValues) {
    setServerError('');
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setAuthToken(res.token);
      onAuthenticated(false);
    } catch (err) {
      setServerError((err as Error).message);
    }
  }

  async function handleRegister(values: RegisterValues) {
    setServerError('');
    try {
      const res = await apiFetch<{ token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...values, preferredLocale: locale }),
      });
      setAuthToken(res.token);
      onAuthenticated(true);
    } catch (err) {
      setServerError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F8F6] flex flex-col">
      <header className="border-b border-[#E4E4DE] bg-[#F8F8F6]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 text-sm text-[#52525B] hover:text-[#18181B] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.auth.backHome}</span>
          </button>
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => onLocaleChange(e.target.value as Locale)}
            className="text-sm bg-transparent text-[#18181B] font-medium focus:outline-none cursor-pointer"
          >
            {(Object.keys(LOCALE_LABELS) as Locale[]).map((code) => (
              <option key={code} value={code}>
                {LOCALE_LABELS[code]}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md bg-white border border-[#E4E4DE] rounded-xl p-8">
          <h1 className="font-display text-2xl font-medium text-[#18181B]">
            {mode === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
          </h1>
          <p className="text-sm text-[#52525B] mt-1.5">
            {mode === 'login' ? t.auth.loginSubtitle : t.auth.registerSubtitle}
          </p>

          {serverError && (
            <div className="mt-5 p-3 rounded-lg bg-[#F9ECEE] border border-[#9F3A42]/20 text-sm text-[#9F3A42]">
              {serverError}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(handleLogin)} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.auth.email}</label>
                <input
                  type="email"
                  autoComplete="email"
                  {...loginForm.register('email')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                />
                {loginForm.formState.errors.email && (
                  <p className="text-xs text-[#9F3A42] mt-1">{loginForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.auth.password}</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                />
                {loginForm.formState.errors.password && (
                  <p className="text-xs text-[#9F3A42] mt-1">{loginForm.formState.errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {loginForm.formState.isSubmitting ? t.common.loading : t.auth.submitLogin}
              </button>

              <p className="text-sm text-[#52525B] text-center pt-2">
                {t.auth.noAccount}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setServerError('');
                    onNavigate('register');
                  }}
                  className="text-[#1E4A3E] font-medium hover:underline cursor-pointer"
                >
                  {t.auth.submitRegister}
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={registerForm.handleSubmit(handleRegister)} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.auth.displayName}</label>
                <input
                  type="text"
                  {...registerForm.register('displayName')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                />
                {registerForm.formState.errors.displayName && (
                  <p className="text-xs text-[#9F3A42] mt-1">{registerForm.formState.errors.displayName.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.auth.email}</label>
                <input
                  type="email"
                  autoComplete="email"
                  {...registerForm.register('email')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                />
                {registerForm.formState.errors.email && (
                  <p className="text-xs text-[#9F3A42] mt-1">{registerForm.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.auth.dateOfBirth}</label>
                <input
                  type="date"
                  {...registerForm.register('dateOfBirth')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                />
                <p className="text-xs text-[#52525B] mt-1">{t.auth.adultNote}</p>
                {registerForm.formState.errors.dateOfBirth && (
                  <p className="text-xs text-[#9F3A42] mt-1">{registerForm.formState.errors.dateOfBirth.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.auth.password}</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    {...registerForm.register('password')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                  />
                  {registerForm.formState.errors.password && (
                    <p className="text-xs text-[#9F3A42] mt-1">{registerForm.formState.errors.password.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.auth.confirmPassword}</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    {...registerForm.register('confirmPassword')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                  />
                  {registerForm.formState.errors.confirmPassword && (
                    <p className="text-xs text-[#9F3A42] mt-1">{registerForm.formState.errors.confirmPassword.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-start gap-2.5 text-sm text-[#52525B] cursor-pointer">
                  <input type="checkbox" {...registerForm.register('acceptTerms')} className="mt-1 accent-[#1E4A3E]" />
                  <span>{t.auth.acceptTerms}</span>
                </label>
                {registerForm.formState.errors.acceptTerms && (
                  <p className="text-xs text-[#9F3A42]">{registerForm.formState.errors.acceptTerms.message}</p>
                )}
                <label className="flex items-start gap-2.5 text-sm text-[#52525B] cursor-pointer">
                  <input type="checkbox" {...registerForm.register('acceptPrivacy')} className="mt-1 accent-[#1E4A3E]" />
                  <span>{t.auth.acceptPrivacy}</span>
                </label>
                {registerForm.formState.errors.acceptPrivacy && (
                  <p className="text-xs text-[#9F3A42]">{registerForm.formState.errors.acceptPrivacy.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={registerForm.formState.isSubmitting}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {registerForm.formState.isSubmitting ? t.common.loading : t.auth.submitRegister}
              </button>

              <p className="text-sm text-[#52525B] text-center pt-2">
                {t.auth.haveAccount}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setServerError('');
                    onNavigate('login');
                  }}
                  className="text-[#1E4A3E] font-medium hover:underline cursor-pointer"
                >
                  {t.auth.submitLogin}
                </button>
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
