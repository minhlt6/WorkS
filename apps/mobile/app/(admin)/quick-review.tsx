import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getVerifyStatusLabel, localizeCompany } from '@crewlink/maritime-constants';
import type { AdminOverviewDto } from '@crewlink/shared-types';
import { RoleGuard } from '../../src/features/shell/guards';
import { Page } from '../../src/features/shell/Page';
import { apiRequest } from '../../src/services/api-client';
import {
  checkAppAndOtaUpdates,
  reloadToApplyOtaUpdate,
  type OtaCheckOutcome,
} from '../../src/services/ota-updater';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import {
  Badge,
  Button,
  Card,
  clean,
  Divider,
  Empty,
  Loading,
  Notice,
  Row,
  SectionTitle,
  space,
  T,
  useCopy,
} from '../../src/ui';

export default function QuickReviewScreen() {
  return (
    <RoleGuard allow={['ADMIN']}>
      <QuickReview />
    </RoleGuard>
  );
}

function QuickReview() {
  const { dict } = useI18n();
  return (
    <Page title={dict.header.navAdminOta} maxWidth={900}>
      <CompanyReview />
      <OtaCheck />
    </Page>
  );
}

function CompanyReview() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { language, dict, fmt } = useI18n();
  const t = dict.quickReview;
  const c = useCopy();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['admin-overview', userId],
    queryFn: () => apiRequest<AdminOverviewDto>('/admin/overview', { authenticated: true }),
  });
  const verify = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/companies/${id}/verify`, {
        method: 'PATCH',
        authenticated: true,
        body: JSON.stringify({ verifyStatus: 'VERIFIED' }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-overview', userId] });
      void queryClient.invalidateQueries({ queryKey: ['marketplace-jobs'] });
    },
  });
  // Hồ sơ chờ duyệt lên đầu.
  const companies = [...(data?.companies ?? [])].sort(
    (a, b) => Number(b.verifyStatus === 'PENDING') - Number(a.verifyStatus === 'PENDING'),
  );

  return (
    <Card>
      <SectionTitle title={fmt(t.kycTitle, { count: companies.length })} />
      {verify.isError && (
        <Notice tone="danger">
          {verify.error instanceof Error ? verify.error.message : dict.auth.tryAgainFallback}
        </Notice>
      )}
      {isPending ? (
        <Loading />
      ) : isError ? (
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void refetch()} />
        </Empty>
      ) : (
        <View>
          {companies.map((company, i) => {
            const loc = localizeCompany(company, language);
            const status = company.verifyStatus;
            return (
              <View key={company.id}>
                {i > 0 && <Divider />}
                <Row wrap gap={space.md} style={{ paddingVertical: 14 }}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280, gap: 2 }}>
                    <T variant="strong">{`${loc.name} (${company.shortCode})`}</T>
                    <T variant="small" tone="inkMuted">
                      {`${company.taxCode ?? t.taxPending} • ${loc.location}`}
                    </T>
                  </View>
                  <Badge
                    tone={status === 'VERIFIED' ? 'ok' : status === 'PENDING' ? 'sand' : 'danger'}
                    label={clean(getVerifyStatusLabel(status, language))}
                  />
                  {status !== 'VERIFIED' && (
                    <Button
                      size="sm"
                      label={clean(t.approveVerifyBtn)}
                      loading={verify.isPending && verify.variables === company.id}
                      onPress={() => verify.mutate(company.id)}
                    />
                  )}
                </Row>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

function OtaCheck() {
  const { language, dict, fmt } = useI18n();
  const t = dict.quickReview;
  const [result, setResult] = useState<OtaCheckOutcome | null>(null);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    try {
      setResult(await checkAppAndOtaUpdates());
    } finally {
      setChecking(false);
    }
  };

  const messages: Record<OtaCheckOutcome['status'], string> = {
    DEV_MODE: t.otaMsgDevMode,
    REQUIRES_NATIVE_UPGRADE: t.otaMsgRequiresUpgrade,
    OTA_DOWNLOADED_READY: t.otaMsgDownloadedReady,
    DEFERRED_AT_SEA:
      language === 'vi'
        ? 'Đã tạm hoãn tự tải gói OTA vì đang BẬT Chế độ Mạng biển (tiết kiệm băng thông tàu).'
        : 'Deferred automatic OTA download because At-Sea Data Saver mode is ON.',
    UP_TO_DATE: t.otaMsgUpToDate,
    OFFLINE_OR_SKIPPED: t.otaMsgOffline,
  };

  return (
    <Card>
      <SectionTitle
        title={t.otaTitle}
        sub={t.otaDesc}
        action={
          <Button kind="secondary" icon="refresh-cw" loading={checking} label={t.otaCheckBtn} onPress={() => void check()} />
        }
      />
      {result && (
        <Notice
          tone={
            result.status === 'REQUIRES_NATIVE_UPGRADE' || result.status === 'OFFLINE_OR_SKIPPED'
              ? 'sand'
              : result.status === 'DEV_MODE'
                ? 'primary'
                : 'ok'
          }
          title={fmt(t.otaStatusCodeLabel, { status: result.status })}
        >
          <T variant="small">{language === 'vi' ? result.messageVi : messages[result.status]}</T>
          {result.status === 'OTA_DOWNLOADED_READY' && (
            <Button
              size="sm"
              style={{ alignSelf: 'flex-start' }}
              label={t.otaApplyBtn}
              onPress={() => void reloadToApplyOtaUpdate()}
            />
          )}
        </Notice>
      )}
    </Card>
  );
}
