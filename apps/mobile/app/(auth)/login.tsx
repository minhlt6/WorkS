import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import { LoginSchema } from '@crewlink/shared-types';
import { AuthFrame } from '../../src/features/shell/AuthFrame';
import {
  getRoleLandingRoute,
  GuestOnly,
  sanitizeInternalRedirect,
} from '../../src/features/shell/guards';
import { PasswordInput } from '../../src/features/shell/PasswordInput';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import { Button, Field, Input, Notice, Row, space, T } from '../../src/ui';

export default function LoginScreen() {
  const { redirect } = useLocalSearchParams<{ redirect?: string | string[] }>();
  const safeRedirect = sanitizeInternalRedirect(redirect);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const login = useAuthStore((s) => s.login);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const { language, dict } = useI18n();
  const t = dict.auth;
  const life = getLifecycleDictionary(language).authExtended;

  const submit = async () => {
    const parsed = LoginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setError(language === 'vi' ? (parsed.error.issues[0]?.message ?? t.tryAgainFallback) : t.tryAgainFallback);
      return;
    }
    setError(null);
    try {
      const user = await login(parsed.data);
      const target =
        user.role === 'SEAFARER' && safeRedirect ? safeRedirect : getRoleLandingRoute(user.role);
      router.replace(target as never);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.tryAgainFallback);
    }
  };

  return (
    <GuestOnly redirectTo={safeRedirect}>
      <AuthFrame>
        <View style={{ gap: 4 }}>
          <T variant="h1">{t.loginHeading}</T>
          <T tone="inkMuted">{t.loginSub}</T>
        </View>
        {error && (
          <Notice tone="danger" title={t.loginFailedTitle}>
            {error}
          </Notice>
        )}
        <View style={{ gap: space.lg }}>
          <Field label={t.identifierLabel}>
            <Input
              accessibilityLabel={t.identifierLabel}
              autoCapitalize="none"
              autoComplete="username"
              value={identifier}
              onChangeText={setIdentifier}
              placeholder={t.identifierPlaceholder}
              onSubmitEditing={() => void submit()}
            />
          </Field>
          <Field label={t.passwordLabel}>
            <PasswordInput
              accessibilityLabel={t.passwordLabel}
              autoComplete="current-password"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={() => void submit()}
            />
          </Field>
        </View>
        <Row wrap style={{ justifyContent: 'space-between' }}>
          <Button
            kind="ghost"
            size="sm"
            label={life.forgotPasswordLink}
            onPress={() => router.push('/forgot-password' as never)}
          />
          <Button
            kind="ghost"
            size="sm"
            label={life.legalLinkLabel}
            onPress={() => router.push('/legal' as never)}
          />
        </Row>
        <Row wrap gap={4}>
          <T tone="inkMuted">{t.noAccountPrompt}</T>
          <Button
            kind="ghost"
            size="sm"
            label={t.goToRegisterLink}
            onPress={() =>
              router.push(
                (safeRedirect
                  ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
                  : '/register') as never,
              )
            }
          />
        </Row>
        <Button full size="lg" loading={isSubmitting} label={t.loginSubmit} onPress={() => void submit()} />
      </AuthFrame>
    </GuestOnly>
  );
}
