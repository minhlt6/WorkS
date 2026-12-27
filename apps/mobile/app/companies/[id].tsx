import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Image, Linking, Platform, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {
  getCompanyTypeLabel,
  getVerifyStatusLabel,
  getVesselTypeName,
} from '@crewlink/maritime-constants';
import { JobRow } from '../../src/features/jobs/JobRow';
import { useJobMatcher } from '../../src/features/jobs/useJobMatcher';
import { Page } from '../../src/features/shell/Page';
import { ReviewsListDialog } from '../../src/features/trust/TrustDialogs';
import { api, getApiOrigin } from '../../src/services/api-client';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import { useNetworkModeStore } from '../../src/store/network-mode.store';
import {
  Badge,
  Button,
  Card,
  clean,
  Empty,
  Fact,
  Icon,
  Loading,
  radius,
  Row,
  SectionTitle,
  space,
  T,
  Tap,
  useCopy,
  useTheme,
} from '../../src/ui';

function resolveSafeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function resolveLogoUri(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${getApiOrigin()}${trimmed}`;
  return null;
}

function openExternalUrl(url: string): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    void Linking.openURL(url);
  }
}

export default function PublicCompanyProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { color } = useTheme();
  const { language, langOption } = useI18n();
  const isVi = language === 'vi';
  const c = useCopy();
  const user = useAuthStore((s) => s.user);
  const atSeaMode = useNetworkModeStore((s) => s.atSeaMode);
  const matchJob = useJobMatcher();

  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['public-company-profile', id, user?.id ?? 'guest'],
    queryFn: () => api.companies.getPublicProfile(id!),
    enabled: Boolean(id),
  });

  const company = profileQuery.data;

  useEffect(() => {
    setImgFailed(false);
  }, [company?.logoPublicUrl]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  if (profileQuery.isPending) {
    return (
      <Page maxWidth={880}>
        <Button
          kind="ghost"
          size="sm"
          icon="arrow-left"
          style={{ alignSelf: 'flex-start', marginLeft: -12 }}
          label={isVi ? 'Quay lại' : 'Back'}
          onPress={handleBack}
        />
        <Loading label={isVi ? 'Đang tải hồ sơ công ty...' : 'Loading company profile...'} />
      </Page>
    );
  }

  if (profileQuery.isError || !company) {
    return (
      <Page maxWidth={880}>
        <Button
          kind="ghost"
          size="sm"
          icon="arrow-left"
          style={{ alignSelf: 'flex-start', marginLeft: -12 }}
          label={isVi ? 'Quay lại' : 'Back'}
          onPress={handleBack}
        />
        <Card>
          <Empty
            icon="briefcase"
            title={isVi ? 'Không tìm thấy công ty' : 'Company not found'}
            sub={
              isVi
                ? 'Hồ sơ doanh nghiệp không tồn tại hoặc chưa được công khai trên sàn.'
                : 'This company profile does not exist or is not publicly available.'
            }
          >
            <Button kind="secondary" label={c('retry')} onPress={() => void profileQuery.refetch()} />
            <Button label={isVi ? 'Về trang chủ' : 'Back to home'} onPress={() => router.replace('/')} />
          </Empty>
        </Card>
      </Page>
    );
  }

  const isLoggedIn = Boolean(user);
  const logoUri = atSeaMode ? null : resolveLogoUri(company.logoPublicUrl);
  const websiteUrl = resolveSafeHttpUrl(company.websiteUrl);
  const verifyTone =
    company.verifyStatus === 'VERIFIED'
      ? 'ok'
      : company.verifyStatus === 'REJECTED'
        ? 'danger'
        : 'sand';
  const memberSinceText = (() => {
    const parsed = new Date(company.memberSince);
    return Number.isNaN(parsed.getTime())
      ? company.memberSince
      : parsed.toLocaleDateString(langOption.htmlLang);
  })();
  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(`/companies/${company.id}`)}`;

  return (
    <Page maxWidth={880}>
      <Button
        kind="ghost"
        size="sm"
        icon="arrow-left"
        style={{ alignSelf: 'flex-start', marginLeft: -12 }}
        label={isVi ? 'Quay lại' : 'Back'}
        onPress={handleBack}
      />

      {/* 1. Header */}
      <Card>
        <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
          {logoUri && !imgFailed ? (
            <Image
              source={{ uri: logoUri }}
              onError={() => setImgFailed(true)}
              style={{
                width: 68,
                height: 68,
                borderRadius: radius.lg,
                backgroundColor: color.sunken,
                borderWidth: 1,
                borderColor: color.line,
              }}
              resizeMode="cover"
            />
          ) : (
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: radius.lg,
                backgroundColor: color.shoal,
                borderWidth: 1,
                borderColor: color.lineStrong,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 6,
              }}
            >
              <T variant="h3" weight={700} tone="primary" numberOfLines={1}>
                {company.shortCode}
              </T>
            </View>
          )}

          <View style={{ flex: 1, minWidth: 220, gap: 6 }}>
            <Row wrap gap={space.sm} style={{ alignItems: 'center' }}>
              <T variant="h1">{company.name}</T>
              <Badge
                tone={verifyTone}
                icon={company.verifyStatus === 'VERIFIED' ? 'check-circle' : undefined}
                label={clean(getVerifyStatusLabel(company.verifyStatus, language))}
              />
            </Row>

            <T variant="body" tone="inkSoft">
              {[
                getCompanyTypeLabel(company.companyType, language),
                company.foundedYear
                  ? isVi
                    ? `Thành lập ${company.foundedYear}`
                    : `Est. ${company.foundedYear}`
                  : null,
                company.locationVi,
              ]
                .filter(Boolean)
                .join(' · ')}
            </T>

            <T variant="small" tone="inkMuted">
              {`${isVi ? 'Tham gia từ' : 'Member since'}: ${memberSinceText}`}
            </T>
          </View>
        </Row>
      </Card>

      {/* 2. Giới thiệu / About */}
      <Card>
        <SectionTitle title={isVi ? 'Giới thiệu' : 'About'} />
        {company.description ? (
          <T variant="body" style={{ maxWidth: 740 }}>
            {company.description}
          </T>
        ) : (
          <T variant="body" tone="inkMuted">
            {isVi
              ? 'Doanh nghiệp chưa cập nhật phần giới thiệu.'
              : 'This company has not added a description yet.'}
          </T>
        )}
      </Card>

      {/* 3. Thông tin cơ bản & Liên hệ / Basic Info & Contacts */}
      <Card>
        <SectionTitle title={isVi ? 'Thông tin cơ bản & Liên hệ' : 'Basic Info & Contacts'} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, minWidth: 0 }}>
          <Fact
            label={isVi ? 'Mã số thuế' : 'Tax code'}
            value={company.taxCode || '—'}
            style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 }}
          />
          <Fact
            label={isVi ? 'Địa chỉ' : 'Address'}
            value={company.address ?? company.locationVi}
            style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 }}
          />
          <View style={{ gap: 2, flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 }}>
            <T variant="small" tone="inkMuted">
              Website
            </T>
            {websiteUrl ? (
              <Tap onPress={() => openExternalUrl(websiteUrl)} style={{ alignSelf: 'flex-start' }}>
                <T variant="body" weight={500} tone="primary" numberOfLines={1}>
                  {websiteUrl}
                </T>
              </Tap>
            ) : (
              <T variant="body" weight={500}>
                —
              </T>
            )}
          </View>
        </View>

        {isLoggedIn ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, minWidth: 0 }}>
            <Fact
              label={isVi ? 'Hotline / Điện thoại' : 'Hotline / Phone'}
              value={company.contactPhone ?? company.contactPhoneMasked}
              style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 }}
            />
            <Fact
              label="Zalo"
              value={company.contactZalo ?? '—'}
              style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 }}
            />
            <Fact
              label="Email"
              value={company.contactEmail ?? '—'}
              style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 }}
            />
          </View>
        ) : (
          <View
            style={{
              padding: space.md,
              borderRadius: radius.md,
              backgroundColor: color.sunken,
              borderWidth: 1,
              borderColor: color.line,
              gap: space.sm,
            }}
          >
            <Row gap={6} style={{ alignItems: 'center' }}>
              <Icon name="phone" size={14} tone="inkSoft" />
              <T variant="body" weight={500}>
                {company.contactPhoneMasked}
              </T>
            </Row>
            <Row wrap gap={space.sm} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <T variant="small" tone="inkMuted" style={{ flex: 1, minWidth: 200 }}>
                {isVi
                  ? 'Đăng nhập để xem số điện thoại, Zalo và Email liên hệ trực tiếp của phòng thuyền viên.'
                  : 'Sign in to view full phone, Zalo, and email contact details.'}
              </T>
              <Button
                kind="secondary"
                size="sm"
                icon="log-in"
                label={isVi ? 'Đăng nhập để xem liên hệ' : 'Sign in to view contacts'}
                onPress={() => router.push(loginRedirectUrl as never)}
              />
            </Row>
          </View>
        )}
      </Card>

      {/* 4. Đội tàu / Fleet */}
      <Card>
        <SectionTitle
          title={isVi ? 'Đội tàu' : 'Fleet'}
          sub={`${company.managedVesselCount} ${isVi ? 'tàu quản lý' : 'managed vessels'}`}
        />
        {company.fleetByVesselType.length > 0 ? (
          <Row wrap gap={space.sm}>
            {company.fleetByVesselType.map((item) => (
              <Badge
                key={item.vesselTypeCode}
                tone="primary"
                icon="anchor"
                label={`${getVesselTypeName(item.vesselTypeCode, language, { short: true })} × ${item.count}`}
              />
            ))}
          </Row>
        ) : (
          <T variant="small" tone="inkMuted">
            {isVi
              ? 'Chưa có thống kê loại tàu cụ thể.'
              : 'No vessel type breakdown recorded yet.'}
          </T>
        )}
      </Card>

      {/* 5. Đánh giá / Reviews */}
      <Card>
        <SectionTitle
          title={isVi ? 'Đánh giá' : 'Reviews'}
          action={
            <Button
              kind="secondary"
              size="sm"
              icon="star"
              label={isVi ? 'Xem tất cả đánh giá' : 'View all reviews'}
              onPress={() => setReviewsOpen(true)}
            />
          }
        />
        <Row gap={space.sm} style={{ alignItems: 'center' }}>
          <Badge tone="ok" icon="star" label={`${company.rating.toFixed(1)} ★`} />
          <T variant="body" tone="inkSoft">
            {`${company.reviewCount ?? 0} ${isVi ? 'đánh giá từ thuyền viên' : 'seafarer reviews'}`}
          </T>
        </Row>
      </Card>

      {/* 6. Tin đang tuyển / Active Jobs */}
      <Card>
        <SectionTitle
          title={isVi ? 'Tin đang tuyển' : 'Active Jobs'}
          sub={`${company.activeJobsCount} ${isVi ? 'vị trí đang mở' : 'open positions'}`}
        />
        {company.activeJobs.length > 0 ? (
          <View style={{ gap: space.md }}>
            {company.activeJobs.map((job) => (
              <JobRow
                key={job.id}
                job={job}
                match={matchJob(job)}
                onSelect={(selectedJob) => router.push(`/jobs/${selectedJob.id}` as never)}
              />
            ))}
          </View>
        ) : (
          <Empty
            icon="inbox"
            title={isVi ? 'Hiện chưa có tin tuyển dụng đang mở' : 'No active jobs right now'}
            sub={
              isVi
                ? 'Doanh nghiệp hiện không có vị trí nào đang tuyển trên sàn.'
                : 'This company has no open positions at the moment.'
            }
          />
        )}
      </Card>

      <ReviewsListDialog
        visible={reviewsOpen}
        targetType="COMPANY"
        targetId={company.id}
        targetName={company.name}
        onClose={() => setReviewsOpen(false)}
      />
    </Page>
  );
}
