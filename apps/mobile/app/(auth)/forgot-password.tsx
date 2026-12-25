import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { OtpChannel } from '@crewlink/shared-types';
import { useM5Copy } from '../../src/constants/m5-i18n';
import { AuthFrame } from '../../src/features/shell/AuthFrame';
import { GuestOnly } from '../../src/features/shell/guards';
import { PasswordInput } from '../../src/features/shell/PasswordInput';
import { api } from '../../src/services/api-client';
import { useI18n } from '../../src/store/language.store';
import { Button, Field, Input, Notice, Row, Segmented, space, T, useCopy } from '../../src/ui';

export default function ForgotPasswordScreen() {
  const { language, fmt } = useI18n();
  const life = getLifecycleDictionary(language).authExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState<OtpChannel>('EMAIL');
  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildTarget = () => {
    const trimmed = identifier.trim();
    if (trimmed.includes('@')) {
      return { email: trimmed.toLowerCase() };
    }
    return { phone: trimmed };
  };

  const handleRequestOtp = async () => {
    const trimmed = identifier.trim();
    if (trimmed.length < 3) {
      setError(m5('identifierOrEmail'));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.auth.requestOtp({
        ...buildTarget(),
        purpose: 'RESET_PASSWORD',
        channel,
      });
      setDevCode(res.devCode ?? null);
      setStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request OTP failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpCode.trim().length !== 6) {
      setError(life.otpCodeLabel);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.auth.verifyOtp({
        ...buildTarget(),
        code: otpCode.trim(),
        purpose: 'RESET_PASSWORD',
      });
      if (!res.verified || !res.resetToken) {
        throw new Error('OTP verification failed');
      }
      setResetToken(res.resetToken);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verify OTP failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 8) {
      setError(life.newPasswordLabel);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await api.auth.resetPassword({
        ...buildTarget(),
        resetToken,
        newPassword,
      });
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset password failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <GuestOnly>
      <AuthFrame>
        <View style={{ gap: 4 }}>
          <T variant="h1">{life.resetPasswordTitle}</T>
          <T variant="small" tone="inkMuted">
            {step === 0
              ? m5('stepRequestOtp')
              : step === 1
                ? m5('stepVerifyOtp')
                : step === 2
                  ? m5('stepNewPass')
                  : life.resetSuccessMsg}
          </T>
        </View>

        {error && <Notice tone="danger">{error}</Notice>}
        {devCode && step === 1 && (
          <Notice tone="primary">{fmt(m5('devOtpHint'), { code: devCode })}</Notice>
        )}

        {step === 0 && (
          <View style={{ gap: space.lg }}>
            <Field label={m5('identifierOrEmail')}>
              <Input
                accessibilityLabel={m5('identifierOrEmail')}
                autoCapitalize="none"
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="seafarer@crewlink.vn / 090..."
              />
            </Field>
            <Field label={life.otpChannelLabel}>
              <Segmented
                full
                value={channel}
                onChange={setChannel}
                items={[
                  { key: 'EMAIL', label: 'Email' },
                  { key: 'SMS', label: 'SMS' },
                  { key: 'ZALO_ZNS', label: 'Zalo ZNS' },
                ]}
              />
            </Field>
            <Button
              full
              size="lg"
              loading={loading}
              label={life.sendOtpBtn}
              onPress={() => void handleRequestOtp()}
            />
          </View>
        )}

        {step === 1 && (
          <View style={{ gap: space.lg }}>
            <Field label={life.otpCodeLabel}>
              <Input
                accessibilityLabel={life.otpCodeLabel}
                keyboardType="number-pad"
                maxLength={6}
                value={otpCode}
                onChangeText={setOtpCode}
                placeholder="123456"
              />
            </Field>
            <Row gap={space.sm}>
              <Button
                kind="secondary"
                label={c('back')}
                onPress={() => {
                  setError(null);
                  setStep(0);
                }}
              />
              <Button
                style={{ flex: 1 }}
                loading={loading}
                label={life.verifyOtpBtn}
                onPress={() => void handleVerifyOtp()}
              />
            </Row>
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: space.lg }}>
            <Field label={life.newPasswordLabel}>
              <PasswordInput
                accessibilityLabel={life.newPasswordLabel}
                autoComplete="new-password"
                value={newPassword}
                onChangeText={setNewPassword}
              />
            </Field>
            <Button
              full
              size="lg"
              loading={loading}
              label={life.resetPasswordTitle}
              onPress={() => void handleResetPassword()}
            />
          </View>
        )}

        {step === 3 && (
          <Notice tone="ok" title={life.resetSuccessMsg} />
        )}

        <Button
          kind="ghost"
          size="sm"
          icon="arrow-left"
          style={{ alignSelf: 'flex-start' }}
          label={m5('backToLogin')}
          onPress={() => router.replace('/login')}
        />
      </AuthFrame>
    </GuestOnly>
  );
}
