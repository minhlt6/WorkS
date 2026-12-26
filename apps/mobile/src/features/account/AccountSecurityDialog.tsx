import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { OtpChannel } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Dialog,
  Divider,
  Field,
  Input,
  Notice,
  Row,
  Segmented,
  space,
  T,
  useCopy,
} from '../../ui';
import { PasswordInput } from '../shell/PasswordInput';

export function AccountSecurityDialog({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const logout = useAuthStore((s) => s.logout);
  const { language, dict, fmt } = useI18n();
  const life = getLifecycleDictionary(language).authExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [otpTarget, setOtpTarget] = useState<'VERIFY_EMAIL' | 'VERIFY_PHONE' | null>(null);
  const [phoneChannel, setPhoneChannel] = useState<OtpChannel>('SMS');
  const [phoneInput, setPhoneInput] = useState(user?.phone ?? '');
  const [otpCode, setOtpCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  if (!user) return null;

  const startOtp = async (purpose: 'VERIFY_EMAIL' | 'VERIFY_PHONE') => {
    setNotice(null);
    setBusy(true);
    try {
      const targetPhone = phoneInput.trim() || user.phone || '';
      if (purpose === 'VERIFY_PHONE' && targetPhone.length < 8) {
        throw new Error(m5('phoneLabel'));
      }
      const res = await api.auth.requestOtp({
        ...(purpose === 'VERIFY_EMAIL' ? { email: user.email } : { phone: targetPhone }),
        purpose,
        channel: purpose === 'VERIFY_EMAIL' ? 'EMAIL' : phoneChannel,
      });
      setOtpTarget(purpose);
      setOtpCode('');
      setDevCode(res.devCode ?? null);
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    } finally {
      setBusy(false);
    }
  };

  const confirmOtp = async () => {
    if (!otpTarget || otpCode.trim().length !== 6) {
      setNotice({ tone: 'danger', text: life.otpCodeLabel });
      return;
    }
    setNotice(null);
    setBusy(true);
    try {
      const targetPhone = phoneInput.trim() || user.phone || '';
      await api.auth.verifyOtp({
        ...(otpTarget === 'VERIFY_EMAIL' ? { email: user.email } : { phone: targetPhone }),
        code: otpCode.trim(),
        purpose: otpTarget,
      });
      await refreshMe();
      setOtpTarget(null);
      setOtpCode('');
      setDevCode(null);
      setNotice({ tone: 'ok', text: life.verifiedBadge });
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    } finally {
      setBusy(false);
    }
  };

  const submitChangePassword = async () => {
    if (!currentPassword || newPassword.length < 8) {
      setNotice({ tone: 'danger', text: life.newPasswordLabel });
      return;
    }
    setNotice(null);
    setBusy(true);
    try {
      await api.auth.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setNotice({ tone: 'ok', text: life.changeSuccessMsg });
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      await api.auth.deleteAccount();
      onClose();
      await logout();
      router.replace('/login');
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      title={m5('securityTitle')}
      sub={`${user.fullName} • ${user.email}`}
      onClose={onClose}
      width={560}
      footer={<Button label={dict.header.close} onPress={onClose} />}
    >
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <View style={{ gap: space.md }}>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="strong">{life.verifyEmailTitle}</T>
            <T variant="small" tone="inkMuted">
              {user.email}
            </T>
          </View>
          <Badge
            tone={user.emailVerified ? 'ok' : 'sand'}
            label={user.emailVerified ? life.verifiedBadge : life.unverifiedBadge}
          />
          {!user.emailVerified && (
            <Button
              size="sm"
              kind="secondary"
              loading={busy}
              label={life.sendOtpBtn}
              onPress={() => void startOtp('VERIFY_EMAIL')}
            />
          )}
        </Row>

        <Divider />

        <View style={{ gap: space.sm }}>
          <Row style={{ justifyContent: 'space-between' }} wrap>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="strong">{life.verifyPhoneTitle}</T>
              <T variant="small" tone="inkMuted">
                {user.phone ?? '—'}
              </T>
            </View>
            <Badge
              tone={user.phoneVerified ? 'ok' : 'sand'}
              label={user.phoneVerified ? life.verifiedBadge : life.unverifiedBadge}
            />
          </Row>
          {!user.phoneVerified && (
            <Row wrap gap={space.sm}>
              <Input
                style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0 }}
                keyboardType="phone-pad"
                value={phoneInput}
                onChangeText={setPhoneInput}
                placeholder="090..."
              />
              <Segmented
                value={phoneChannel}
                onChange={setPhoneChannel}
                items={[
                  { key: 'SMS', label: 'SMS' },
                  { key: 'ZALO_ZNS', label: 'Zalo' },
                ]}
              />
              <Button
                size="sm"
                kind="secondary"
                loading={busy}
                label={life.sendOtpBtn}
                onPress={() => void startOtp('VERIFY_PHONE')}
              />
            </Row>
          )}
        </View>

        {otpTarget && (
          <View style={{ gap: space.sm }}>
            {devCode && <Notice tone="primary">{fmt(m5('devOtpHint'), { code: devCode })}</Notice>}
            <Row gap={space.sm}>
              <Input
                style={{ flex: 1 }}
                keyboardType="number-pad"
                maxLength={6}
                value={otpCode}
                onChangeText={setOtpCode}
                placeholder={life.otpCodeLabel}
              />
              <Button loading={busy} label={life.verifyOtpBtn} onPress={() => void confirmOtp()} />
            </Row>
          </View>
        )}
      </View>

      <Divider />

      <View style={{ gap: space.md }}>
        <T variant="h3">{life.changePasswordTitle}</T>
        <Field label={life.currentPasswordLabel}>
          <PasswordInput value={currentPassword} onChangeText={setCurrentPassword} />
        </Field>
        <Field label={life.newPasswordLabel}>
          <PasswordInput value={newPassword} onChangeText={setNewPassword} />
        </Field>
        <Button
          kind="secondary"
          style={{ alignSelf: 'flex-start' }}
          loading={busy}
          label={life.changePasswordTitle}
          onPress={() => void submitChangePassword()}
        />
      </View>

      <Divider />

      <Row wrap style={{ justifyContent: 'space-between' }}>
        <Button
          kind="ghost"
          size="sm"
          icon="file-text"
          label={life.legalLinkLabel}
          onPress={() => {
            onClose();
            router.push('/legal' as never);
          }}
        />
        {!confirmDelete ? (
          <Button
            kind="danger"
            size="sm"
            label={m5('deleteAccountBtn')}
            onPress={() => setConfirmDelete(true)}
          />
        ) : (
          <Row gap={space.sm}>
            <Button kind="ghost" size="sm" label={c('cancel')} onPress={() => setConfirmDelete(false)} />
            <Button
              kind="danger"
              size="sm"
              loading={busy}
              label={m5('deleteAccountConfirm')}
              onPress={() => void handleDeleteAccount()}
            />
          </Row>
        )}
      </Row>
    </Dialog>
  );
}
