'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Anchor } from 'lucide-react';
import { BRAND_CONFIG } from '@crewlink/maritime-constants';
import { LanguagePicker } from '@/components/admin/ui';
import { getAdminSession, loginAdmin } from '@/lib/admin-api';
import { useAdminLanguage } from '@/lib/use-admin-language';

export default function AdminLoginPage() {
  const router = useRouter();
  const { language, selectLanguage, dict } = useAdminLanguage();
  const [ready, setReady] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vi = language === 'vi';

  useEffect(() => {
    if (getAdminSession()?.user.role === 'ADMIN') router.replace('/');
    else setReady(true);
  }, [router]);

  useEffect(() => {
    document.title = `${BRAND_CONFIG.appName} — ${dict.auth.loginHeading} (${dict.webAdmin.headerTitleSuffix})`;
  }, [dict]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!identifier.trim() || !password) {
      setError(vi ? 'Vui lòng nhập đầy đủ Email/SĐT và Mật khẩu quản trị.' : dict.auth.tryAgainFallback);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await loginAdmin(identifier.trim(), password);
      router.replace('/');
    } catch (err) {
      setError((err instanceof Error && err.message) || dict.auth.tryAgainFallback);
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready) return <div className="min-h-screen" />;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-white">
          <Anchor size={19} aria-hidden />
        </span>
        <span className="text-lg font-bold">{BRAND_CONFIG.appName}</span>
      </div>

      <section className="panel w-full max-w-[420px] p-6 sm:p-8">
        <h1 className="text-xl font-bold">{vi ? 'Đăng nhập Quản trị viên' : dict.auth.loginHeading}</h1>
        <p className="mt-1.5 leading-relaxed text-ink-soft">
          {vi ? 'Chỉ tài khoản có vai trò Quản trị viên (ADMIN) mới được phép truy cập.' : dict.auth.loginSub}
        </p>

        {error && (
          <p
            role="alert"
            data-testid="admin-login-error"
            className="mt-5 rounded-lg bg-danger-bg px-3.5 py-3 font-medium text-danger"
          >
            {error}
          </p>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-identifier" className="mb-1.5 block text-[13px] font-medium">
              {dict.auth.identifierLabel}
            </label>
            <input
              id="admin-identifier"
              name="identifier"
              autoComplete="username"
              data-testid="admin-login-identifier"
              className="field h-11"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-[13px] font-medium">
              {dict.auth.passwordLabel}
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              data-testid="admin-login-password"
              className="field h-11"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            data-testid="admin-login-submit"
            className="btn btn-primary h-11 w-full text-sm"
          >
            {submitting ? dict.auth.loginSubmitting : dict.auth.loginSubmit}
          </button>
        </form>
      </section>

      <LanguagePicker
        language={language}
        onSelect={selectLanguage}
        label={dict.header.languageModalTitle}
        testIdPrefix="admin-login-lang"
      />
    </main>
  );
}
