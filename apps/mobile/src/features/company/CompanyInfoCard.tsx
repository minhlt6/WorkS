import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Image, Linking, Platform, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getCompanyTypeLabel } from '@crewlink/maritime-constants';
import type { CompanySummaryDto } from '@crewlink/shared-types';
import { api, getApiOrigin } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import { useNetworkModeStore } from '../../store/network-mode.store';
import {
  Badge,
  Button,
  Icon,
  radius,
  Row,
  space,
  T,
  Tap,
  useTheme,
} from '../../ui';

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

export function CompanyInfoCard({
  company,
  activeJobsCount,
  onOpenReviews,
}: {
  company: CompanySummaryDto;
  activeJobsCount?: number;
  onOpenReviews?: () => void;
}) {
  const { color } = useTheme();
  const { language } = useI18n();
  const isVi = language === 'vi';
  const user = useAuthStore((s) => s.user);
  const atSeaMode = useNetworkModeStore((s) => s.atSeaMode);
  const [imgFailed, setImgFailed] = useState(false);

  const publicProfileQuery = useQuery({
    queryKey: ['public-company-profile', company.id, user?.id ?? 'guest'],
    queryFn: () => api.companies.getPublicProfile(company.id),
    enabled: Boolean(company.id),
  });

  const displayCompany = publicProfileQuery.data ?? company;
  const effectiveActiveJobsCount = activeJobsCount ?? publicProfileQuery.data?.activeJobsCount;
  const logoUri = atSeaMode ? null : resolveLogoUri(displayCompany.logoPublicUrl);
  const websiteUrl = resolveSafeHttpUrl(displayCompany.websiteUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [displayCompany.logoPublicUrl]);

  const isLoggedIn = Boolean(user);
  const contactPhoneDisplay = isLoggedIn
    ? (publicProfileQuery.data?.contactPhone ??
      displayCompany.contactZalo ??
      displayCompany.contactPhoneMasked)
    : displayCompany.contactPhoneMasked;
  const contactEmailDisplay = isLoggedIn ? (publicProfileQuery.data?.contactEmail ?? null) : null;

  const metaParts: string[] = [];
  if (displayCompany.taxCode) {
    metaParts.push(`${isVi ? 'MST' : 'Tax'} ${displayCompany.taxCode}`);
  }
  metaParts.push(
    `${displayCompany.managedVesselCount} ${isVi ? 'tàu quản lý' : 'vessels'}`,
  );
  if (effectiveActiveJobsCount !== undefined) {
    metaParts.push(
      `${effectiveActiveJobsCount} ${isVi ? 'tin đang tuyển' : 'active jobs'}`,
    );
  }

  return (
    <View
      testID={`company-info-card-${displayCompany.id}`}
      style={{
        padding: space.lg,
        borderRadius: radius.lg,
        backgroundColor: color.sunken,
        borderWidth: 1,
        borderColor: color.line,
        gap: space.md,
      }}
    >
      <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
        {logoUri && !imgFailed ? (
          <Image
            source={{ uri: logoUri }}
            onError={() => setImgFailed(true)}
            style={{
              width: 48,
              height: 48,
              borderRadius: radius.md,
              backgroundColor: color.surface,
              borderWidth: 1,
              borderColor: color.line,
            }}
            resizeMode="cover"
          />
        ) : (
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: radius.md,
              backgroundColor: color.shoal,
              borderWidth: 1,
              borderColor: color.lineStrong,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 4,
            }}
          >
            <T variant="label" weight={700} tone="primary" numberOfLines={1}>
              {displayCompany.shortCode}
            </T>
          </View>
        )}

        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Row wrap gap={6} style={{ alignItems: 'center' }}>
            <Tap
              onPress={() => router.push(`/companies/${displayCompany.id}` as never)}
              style={({ hovered }) => ({
                flexShrink: 1,
                minWidth: 0,
                opacity: hovered ? 0.8 : 1,
              })}
            >
              <T variant="h3" weight={700} tone="primary" numberOfLines={2}>
                {displayCompany.name}
              </T>
            </Tap>
            {displayCompany.verifyStatus === 'VERIFIED' && (
              <Badge
                tone="ok"
                icon="check-circle"
                label={isVi ? 'Đã xác thực' : 'Verified'}
              />
            )}
          </Row>

          <T variant="small" tone="inkSoft">
            {[
              getCompanyTypeLabel(displayCompany.companyType, language),
              displayCompany.foundedYear
                ? isVi
                  ? `Thành lập ${displayCompany.foundedYear}`
                  : `Est. ${displayCompany.foundedYear}`
                : null,
              displayCompany.locationVi,
            ]
              .filter(Boolean)
              .join(' · ')}
          </T>

          <T variant="tiny" tone="inkMuted">
            {metaParts.join(' · ')}
          </T>

          <Row gap={4} style={{ alignItems: 'center' }}>
            <Icon name="star" size={13} tone="sand" />
            <T variant="small" weight={600}>
              {displayCompany.rating.toFixed(1)}
            </T>
            <T variant="tiny" tone="inkMuted">
              {`(${displayCompany.reviewCount ?? 0} ${isVi ? 'đánh giá' : 'reviews'})`}
            </T>
          </Row>
        </View>
      </Row>

      {displayCompany.description ? (
        <T variant="small" tone="inkSoft" numberOfLines={2}>
          {displayCompany.description}
        </T>
      ) : null}

      <View style={{ gap: 4 }}>
        {websiteUrl ? (
          <Row gap={6} style={{ alignItems: 'center' }}>
            <Icon name="globe" size={13} tone="primary" />
            <Tap onPress={() => openExternalUrl(websiteUrl)} style={{ flexShrink: 1, minWidth: 0 }}>
              <T variant="small" tone="primary" numberOfLines={1}>
                {websiteUrl}
              </T>
            </Tap>
          </Row>
        ) : null}

        <Row wrap gap={6} style={{ alignItems: 'center' }}>
          <Icon name="phone" size={13} tone="inkSoft" />
          <T variant="small" weight={500} testID="company-info-contact-phone">
            {isLoggedIn
              ? contactPhoneDisplay
              : `${contactPhoneDisplay} (${isVi ? 'đăng nhập để xem' : 'sign in to view'})`}
          </T>
        </Row>

        {isLoggedIn && contactEmailDisplay ? (
          <Row gap={6} style={{ alignItems: 'center' }}>
            <Icon name="mail" size={13} tone="inkSoft" />
            <T variant="small" tone="inkSoft" numberOfLines={1} testID="company-info-contact-email">
              {contactEmailDisplay}
            </T>
          </Row>
        ) : null}
      </View>

      <Row wrap gap={space.sm}>
        <Button
          kind="secondary"
          size="sm"
          icon="briefcase"
          label={isVi ? 'Xem hồ sơ công ty' : 'View company profile'}
          onPress={() => router.push(`/companies/${displayCompany.id}` as never)}
        />
        {onOpenReviews ? (
          <Button
            kind="ghost"
            size="sm"
            icon="star"
            label={isVi ? 'Xem đánh giá' : 'View reviews'}
            onPress={onOpenReviews}
          />
        ) : null}
      </Row>
    </View>
  );
}
