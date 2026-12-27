import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCompanyTypeLabel,
  getLifecycleDictionary,
  getVerifyStatusLabel,
} from '@crewlink/maritime-constants';
import type { CompanyType } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { pickDocumentOrImage } from '../../services/file-picker';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Card,
  clean,
  Empty,
  Field,
  Input,
  Loading,
  Notice,
  Row,
  SectionTitle,
  Segmented,
  space,
  useCopy,
} from '../../ui';

export function CompanyKyc() {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const { language, dict, fmt } = useI18n();
  const isVi = language === 'vi';
  const life = getLifecycleDictionary(language).employerExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const companyQuery = useQuery({
    queryKey: ['employer-company', userId],
    queryFn: () => api.employer.getCompany(),
  });

  const [name, setName] = useState('');
  const [companyType, setCompanyType] = useState<CompanyType>('SHIPOWNER');
  const [taxCode, setTaxCode] = useState('');
  const [locationVi, setLocationVi] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactZalo, setContactZalo] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [foundedYear, setFoundedYear] = useState('');
  const [licensePrivateFileKey, setLicensePrivateFileKey] = useState<string | null>(null);
  const [logoPublicUrl, setLogoPublicUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'LOGO' | 'KYC' | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    const co = companyQuery.data;
    if (!co) return;
    setName(co.name ?? '');
    setCompanyType(co.companyType);
    setTaxCode(co.taxCode ?? '');
    setLocationVi(co.locationVi ?? '');
    setContactPhone(co.contactPhone ?? '');
    setContactZalo(co.contactZalo ?? '');
    setContactEmail(co.contactEmail ?? '');
    setAddress(co.address ?? '');
    setDescription(co.description ?? '');
    setWebsiteUrl(co.websiteUrl ?? '');
    setFoundedYear(co.foundedYear != null ? String(co.foundedYear) : '');
    setLicensePrivateFileKey(co.licensePrivateFileKey ?? null);
    setLogoPublicUrl(co.logoPublicUrl ?? null);
  }, [companyQuery.data]);

  const saveMutation = useMutation({
    onMutate: () => {
      setFeedback(null);
    },
    mutationFn: async () => {
      const trimmedDesc = description.trim();
      const trimmedUrl = websiteUrl.trim();
      const trimmedYear = foundedYear.trim();

      if (trimmedDesc.length > 1000) {
        throw new Error(
          isVi
            ? 'Giới thiệu công ty tối đa 1.000 ký tự'
            : 'Company description must be at most 1,000 characters',
        );
      }

      if (trimmedUrl) {
        if (!/^https?:\/\//i.test(trimmedUrl)) {
          throw new Error(
            isVi
              ? 'Website phải bắt đầu bằng http:// hoặc https://'
              : 'Website must start with http:// or https://',
          );
        }
        try {
          const parsed = new URL(trimmedUrl);
          if (!/^https?:$/i.test(parsed.protocol)) {
            throw new Error('invalid');
          }
        } catch {
          throw new Error(
            isVi ? 'Website không đúng định dạng URL' : 'Website URL is not valid',
          );
        }
      }

      let parsedYear: number | null = null;
      if (trimmedYear) {
        const currentYear = new Date().getFullYear();
        if (!/^\d{4}$/.test(trimmedYear)) {
          throw new Error(
            isVi
              ? `Năm thành lập phải là số nguyên 4 chữ số từ 1900 đến ${currentYear}`
              : `Founded year must be a 4-digit integer between 1900 and ${currentYear}`,
          );
        }
        const y = Number(trimmedYear);
        if (!Number.isInteger(y) || y < 1900 || y > currentYear) {
          throw new Error(
            isVi
              ? `Năm thành lập phải nằm trong khoảng 1900 đến ${currentYear}`
              : `Founded year must be between 1900 and ${currentYear}`,
          );
        }
        parsedYear = y;
      }

      return api.employer.updateCompany({
        name: name.trim(),
        companyType,
        taxCode: taxCode.trim() || null,
        locationVi: locationVi.trim(),
        contactPhone: contactPhone.trim() || null,
        contactZalo: contactZalo.trim() || null,
        contactEmail: contactEmail.trim() || null,
        address: address.trim() || null,
        description: trimmedDesc || null,
        websiteUrl: trimmedUrl || null,
        foundedYear: parsedYear,
        licensePrivateFileKey,
        logoPublicUrl,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-company', userId] });
      void queryClient.invalidateQueries({ queryKey: ['public-company-profile'] });
      setFeedback({ tone: 'ok', text: m5('companySaved') });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const handleUpload = async (kind: 'LOGO' | 'KYC', mode: 'DOCUMENT' | 'GALLERY') => {
    setFeedback(null);
    setUploading(kind);
    try {
      const file = await pickDocumentOrImage(mode);
      if (!file) return;
      const folder = kind === 'LOGO' ? 'company-logos' : 'company-kyc';
      const uploaded = await api.storage.uploadAndVerify(folder, file);
      if (kind === 'LOGO') {
        setLogoPublicUrl(uploaded.publicUrl ?? uploaded.fileKey);
        setFeedback({ tone: 'ok', text: m5('logoUploaded') });
      } else {
        setLicensePrivateFileKey(uploaded.fileKey);
        setFeedback({ tone: 'ok', text: m5('licenseUploaded') });
      }
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    } finally {
      setUploading(null);
    }
  };

  const handleViewLicense = async () => {
    if (!licensePrivateFileKey || !companyQuery.data) return;
    try {
      const res = await api.storage.presignView({
        privateFileKey: licensePrivateFileKey,
        companyId: companyQuery.data.id,
      });
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(res.viewUrl, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(res.viewUrl);
      }
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : m5('viewScanError'),
      });
    }
  };

  if (companyQuery.isPending) return <Loading />;
  if (companyQuery.isError || !companyQuery.data) {
    return (
      <Card>
        <Empty icon="wifi-off" title={c('resultsLoadError')}>
          <Button kind="secondary" label={c('retry')} onPress={() => void companyQuery.refetch()} />
        </Empty>
      </Card>
    );
  }

  const co = companyQuery.data;
  const verifyTone =
    co.verifyStatus === 'VERIFIED'
      ? 'ok'
      : co.verifyStatus === 'REJECTED'
        ? 'danger'
        : 'sand';
  const cell = { flexGrow: 1, flexBasis: 240 } as const;

  return (
    <Card>
      <SectionTitle
        title={life.companyProfileTitle}
        sub={`${co.shortCode} • ${co.managedVesselCount} ${c('vesselName').toLowerCase()}`}
        action={
          <Badge
            tone={verifyTone}
            label={clean(getVerifyStatusLabel(co.verifyStatus, language))}
          />
        }
      />

      {co.verifyStatus === 'REJECTED' && (
        <Notice tone="danger">
          {fmt(life.rejectedKycBanner, { reason: co.kycRejectionReason ?? '—' })}
        </Notice>
      )}
      {(co.verifyStatus === 'PENDING' || co.verifyStatus === 'UNVERIFIED') && (
        <Notice tone="sand">{life.pendingKycBanner}</Notice>
      )}
      {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}

      <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
        <Field label={dict.employer.companyNameLabel} style={cell}>
          <Input value={name} onChangeText={setName} />
        </Field>
        <Field label={m5('companyTypeLabel')} style={cell}>
          <Segmented
            full
            value={companyType}
            onChange={setCompanyType}
            items={[
              { key: 'SHIPOWNER', label: getCompanyTypeLabel('SHIPOWNER', language) },
              { key: 'MANNING_AGENCY', label: getCompanyTypeLabel('MANNING_AGENCY', language) },
            ]}
          />
        </Field>
        <Field label={m5('taxCode')} style={cell}>
          <Input value={taxCode} onChangeText={setTaxCode} placeholder="0201..." />
        </Field>
        <Field label={m5('officeLocation')} style={cell}>
          <Input value={locationVi} onChangeText={setLocationVi} />
        </Field>
        <Field label={m5('hotline')} style={cell}>
          <Input keyboardType="phone-pad" value={contactPhone} onChangeText={setContactPhone} />
        </Field>
        <Field label={m5('zaloLabel')} style={cell}>
          <Input value={contactZalo} onChangeText={setContactZalo} />
        </Field>
        <Field label={m5('emailLabel')} style={cell}>
          <Input autoCapitalize="none" value={contactEmail} onChangeText={setContactEmail} />
        </Field>
        <Field label={m5('addressLabel')} style={cell}>
          <Input value={address} onChangeText={setAddress} />
        </Field>
        <Field label="Website" style={cell}>
          <Input
            autoCapitalize="none"
            keyboardType="url"
            value={websiteUrl}
            onChangeText={setWebsiteUrl}
            placeholder="https://..."
          />
        </Field>
        <Field label={isVi ? 'Năm thành lập' : 'Founded year'} style={cell}>
          <Input
            keyboardType="number-pad"
            maxLength={4}
            value={foundedYear}
            onChangeText={setFoundedYear}
            placeholder="2008"
          />
        </Field>
      </Row>

      <Field
        label={isVi ? 'Giới thiệu công ty' : 'Company description'}
        hint={`${description.length}/1000`}
      >
        <Input
          multiline
          maxLength={1000}
          value={description}
          onChangeText={setDescription}
          placeholder={
            isVi
              ? 'Giới thiệu đội tàu, tuyến hoạt động, văn hóa tuyển dụng...'
              : 'Describe your fleet, routes, and crewing culture...'
          }
        />
      </Field>

      <View style={{ gap: space.md }}>
        <Row wrap gap={space.sm}>
          <Button
            kind="secondary"
            size="sm"
            icon="image"
            loading={uploading === 'LOGO'}
            label={life.uploadLogoBtn}
            onPress={() => void handleUpload('LOGO', 'GALLERY')}
          />
          {logoPublicUrl && <Badge tone="ok" icon="check" label={m5('logoUploaded')} />}
        </Row>

        <Row wrap gap={space.sm}>
          <Button
            kind="secondary"
            size="sm"
            icon="upload"
            loading={uploading === 'KYC'}
            label={life.uploadLicenseBtn}
            onPress={() => void handleUpload('KYC', 'DOCUMENT')}
          />
          {licensePrivateFileKey && (
            <>
              <Badge tone="ok" icon="file-text" label={m5('kycLicenseStatus')} />
              <Button
                kind="ghost"
                size="sm"
                icon="eye"
                label={clean(life.viewDocScanBtn)}
                onPress={() => void handleViewLicense()}
              />
            </>
          )}
        </Row>
      </View>

      <Button
        style={{ alignSelf: 'flex-start' }}
        loading={saveMutation.isPending}
        disabled={name.trim().length < 2}
        label={life.submitKycBtn}
        onPress={() => saveMutation.mutate()}
      />
    </Card>
  );
}
