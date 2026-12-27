import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { getCompanyTypeLabel, getLifecycleDictionary } from '@crewlink/maritime-constants';
import { RegisterSchema, type CompanyType, type PublicRegistrableRole } from '@crewlink/shared-types';
import { AuthFrame } from '../../src/features/shell/AuthFrame';
import {
  getRoleLandingRoute,
  GuestOnly,
  sanitizeInternalRedirect,
} from '../../src/features/shell/guards';
import { PasswordInput } from '../../src/features/shell/PasswordInput';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import { Button, Checkbox, Field, Input, Notice, Row, Segmented, space, T, useCopy } from '../../src/ui';

type FieldKey = 'fullName' | 'companyName' | 'email' | 'phone' | 'password';

export default function RegisterScreen() {
  const { redirect } = useLocalSearchParams<{ redirect?: string | string[] }>();
  const safeRedirect = sanitizeInternalRedirect(redirect);
  const [role, setRole] = useState<PublicRegistrableRole>('SEAFARER');
  const [companyType, setCompanyType] = useState<CompanyType>('SHIPOWNER');
  const [form, setForm] = useState<Record<FieldKey, string>>({
    fullName: '',
    companyName: '',
    email: '',
    phone: '',
    password: '',
  });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const register = useAuthStore((s) => s.register);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const { language, dict } = useI18n();
  const c = useCopy();
  const t = dict.auth;
  const life = getLifecycleDictionary(language).authExtended;
  const [agreedTerms, setAgreedTerms] = useState(true);
  const employer = role === 'EMPLOYER';

  const set = (key: FieldKey) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async () => {
    const parsed = RegisterSchema.safeParse({
      fullName: form.fullName,
      email: form.email,
      phone: form.phone.trim() || undefined,
      password: form.password,
      role,
      companyName: employer ? form.companyName.trim() || undefined : undefined,
      companyType: employer ? companyType : undefined,
    });
    if (!parsed.success) {
      const next: Partial<Record<FieldKey, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as FieldKey;
        next[key] ??= language === 'vi' ? issue.message : t.checkAgainFallback;
      }
      setErrors(next);
      return;
    }
    setServerError(null);
    try {
      const user = await register(parsed.data);
      const target =
        user.role === 'SEAFARER' && safeRedirect ? safeRedirect : getRoleLandingRoute(user.role);
      router.replace(target as never);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : t.checkAgainFallback);
    }
  };

  return (
    <GuestOnly redirectTo={safeRedirect}>
      <AuthFrame>
        <T variant="h1">{t.registerHeading}</T>
        {serverError && (
          <Notice tone="danger" title={t.registerFailedTitle}>
            {serverError}
          </Notice>
        )}
        <View style={{ gap: space.lg }}>
          <Field label={c('accountType')}>
            <Segmented
              full
              value={role}
              onChange={setRole}
              items={[
                { key: 'SEAFARER', label: t.roleSeafarer },
                { key: 'EMPLOYER', label: t.roleEmployer },
              ]}
            />
          </Field>
          <Field label={t.fullNameLabel} error={errors.fullName}>
            <Input
              accessibilityLabel={t.fullNameLabel}
              autoComplete="name"
              invalid={Boolean(errors.fullName)}
              value={form.fullName}
              onChangeText={set('fullName')}
              placeholder={t.fullNamePlaceholder}
            />
          </Field>
          {employer && (
            <>
              <Field label={t.companyNameLabel} error={errors.companyName}>
                <Input
                  accessibilityLabel={t.companyNameLabel}
                  invalid={Boolean(errors.companyName)}
                  value={form.companyName}
                  onChangeText={set('companyName')}
                  placeholder={t.companyNamePlaceholder}
                />
              </Field>
              <Segmented
                full
                value={companyType}
                onChange={setCompanyType}
                items={[
                  { key: 'SHIPOWNER', label: getCompanyTypeLabel('SHIPOWNER', language) },
                  { key: 'MANNING_AGENCY', label: getCompanyTypeLabel('MANNING_AGENCY', language) },
                ]}
              />
            </>
          )}
          <Field label={t.emailLabel} error={errors.email}>
            <Input
              accessibilityLabel={t.emailLabel}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              invalid={Boolean(errors.email)}
              value={form.email}
              onChangeText={set('email')}
              placeholder={t.emailPlaceholder}
            />
          </Field>
          <Field label={t.phoneLabel} error={errors.phone}>
            <Input
              accessibilityLabel={t.phoneLabel}
              autoComplete="tel"
              keyboardType="phone-pad"
              invalid={Boolean(errors.phone)}
              value={form.phone}
              onChangeText={set('phone')}
              placeholder={t.phonePlaceholder}
            />
          </Field>
          <Field label={t.registerPasswordLabel} error={errors.password}>
            <PasswordInput
              accessibilityLabel={t.registerPasswordLabel}
              autoComplete="new-password"
              invalid={Boolean(errors.password)}
              value={form.password}
              onChangeText={set('password')}
              onSubmitEditing={() => void submit()}
            />
          </Field>
        </View>
        <View style={{ gap: space.xs ?? 4 }}>
          <Checkbox
            checked={agreedTerms}
            onToggle={() => setAgreedTerms((v) => !v)}
            label={life.termsAgreeLabel}
          />
          <Button
            kind="ghost"
            size="sm"
            style={{ alignSelf: 'flex-start' }}
            label={life.legalLinkLabel}
            onPress={() => router.push('/legal' as never)}
          />
        </View>
        <Button
          full
          size="lg"
          disabled={!agreedTerms}
          loading={isSubmitting}
          label={t.registerSubmit}
          onPress={() => void submit()}
        />
        <Row wrap gap={4}>
          <T tone="inkMuted">{t.hasAccountPrompt}</T>
          <Button
            kind="ghost"
            size="sm"
            label={t.goToLoginLink}
            onPress={() =>
              router.push(
                (safeRedirect
                  ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
                  : '/login') as never,
              )
            }
          />
        </Row>
      </AuthFrame>
    </GuestOnly>
  );
}
