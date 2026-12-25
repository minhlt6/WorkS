import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { MlcReportReason } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  Divider,
  Field,
  Input,
  Loading,
  Notice,
  Row,
  Segmented,
  Select,
  space,
  T,
  useCopy,
} from '../../ui';

const MLC_REASONS: readonly MlcReportReason[] = [
  'ILLEGAL_BROKER_FEE',
  'FAKE_JOB',
  'MISLEADING_TERMS',
  'HARASSMENT',
  'OTHER',
];

export function MlcReportDialog({
  visible,
  jobId,
  companyId,
  targetLabel,
  onClose,
}: {
  visible: boolean;
  jobId?: string;
  companyId?: string;
  targetLabel: string;
  onClose: () => void;
}) {
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).trustAndMlc;
  const m5 = useM5Copy();
  const c = useCopy();

  const [reasonCode, setReasonCode] = useState<MlcReportReason>('ILLEGAL_BROKER_FEE');
  const [description, setDescription] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      api.reviews.createMlcReport({
        ...(jobId ? { jobId } : {}),
        ...(companyId ? { companyId } : {}),
        reasonCode,
        description: description.trim(),
      }),
    onSuccess: () => {
      setDone(true);
      setDescription('');
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback);
    },
  });

  const handleClose = () => {
    setDone(false);
    setError(null);
    onClose();
  };

  return (
    <Dialog
      visible={visible}
      title={life.mlcReportTitle}
      sub={targetLabel}
      width={540}
      onClose={handleClose}
      footer={
        <>
          <Button kind="ghost" label={done ? dict.header.close : c('cancel')} onPress={handleClose} />
          {!done && (
            <Button
              kind="danger"
              loading={submit.isPending}
              disabled={description.trim().length < 10}
              label={life.submitReportBtn}
              onPress={() => {
                setError(null);
                submit.mutate();
              }}
            />
          )}
        </>
      }
    >
      {done ? (
        <Notice tone="ok">{m5('reportSubmitted')}</Notice>
      ) : (
        <>
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label={life.reasonLabel}>
            <Select
              label={life.reasonLabel}
              value={reasonCode}
              onChange={(v) => setReasonCode(v as MlcReportReason)}
              options={MLC_REASONS.map((r) => ({
                value: r,
                label: m5(`mlcReason${r}`),
              }))}
            />
          </Field>
          <Field label={life.mlcReportTitle}>
            <Input
              multiline
              value={description}
              onChangeText={setDescription}
              placeholder={life.descriptionPlaceholder}
            />
          </Field>
        </>
      )}
    </Dialog>
  );
}

export function ReviewDialog({
  visible,
  applicationId,
  targetLabel,
  onSubmitted,
  onClose,
}: {
  visible: boolean;
  applicationId: string;
  targetLabel: string;
  onSubmitted: () => void;
  onClose: () => void;
}) {
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).trustAndMlc;
  const m5 = useM5Copy();
  const c = useCopy();

  const [rating, setRating] = useState('5');
  const [paidOnTime, setPaidOnTime] = useState(true);
  const [vesselSafety, setVesselSafety] = useState(true);
  const [noIllegalFee, setNoIllegalFee] = useState(true);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      api.reviews.createReview(applicationId, {
        rating: Number(rating),
        paidOnTime,
        vesselSafety,
        noIllegalFee,
        comment: comment.trim() || undefined,
      }),
    onSuccess: () => {
      onSubmitted();
      onClose();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : dict.auth.tryAgainFallback);
    },
  });

  return (
    <Dialog
      visible={visible}
      title={life.reviewModalTitle}
      sub={targetLabel}
      width={540}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={submit.isPending}
            label={life.submitReviewBtn}
            onPress={() => {
              setError(null);
              submit.mutate();
            }}
          />
        </>
      }
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label={life.ratingLabel}>
        <Segmented
          full
          value={rating}
          onChange={setRating}
          items={['1', '2', '3', '4', '5'].map((n) => ({ key: n, label: `${n} ★` }))}
        />
      </Field>
      <View>
        <Checkbox
          checked={paidOnTime}
          onToggle={() => setPaidOnTime((v) => !v)}
          label={life.paidOnTimeLabel}
        />
        <Checkbox
          checked={vesselSafety}
          onToggle={() => setVesselSafety((v) => !v)}
          label={life.vesselSafetyLabel}
        />
        <Checkbox
          checked={noIllegalFee}
          onToggle={() => setNoIllegalFee((v) => !v)}
          label={life.noIllegalFeeLabel}
        />
      </View>
      <Field label={life.reviewModalTitle}>
        <Input
          multiline
          value={comment}
          onChangeText={setComment}
          placeholder={life.commentPlaceholder}
        />
      </Field>
    </Dialog>
  );
}

export function ReviewsListDialog({
  visible,
  targetType,
  targetId,
  targetName,
  onClose,
}: {
  visible: boolean;
  targetType: 'COMPANY' | 'TALENT';
  targetId: string;
  targetName: string;
  onClose: () => void;
}) {
  const { dict, langOption } = useI18n();
  const m5 = useM5Copy();

  const companyReviews = useQuery({
    queryKey: ['company-reviews', targetId],
    queryFn: () => api.reviews.getCompanyReviews(targetId),
    enabled: visible && targetType === 'COMPANY' && Boolean(targetId),
  });

  const talentReviews = useQuery({
    queryKey: ['talent-reviews', targetId],
    queryFn: () => api.reviews.getTalentReviews(targetId),
    enabled: visible && targetType === 'TALENT' && Boolean(targetId),
  });

  const isLoading =
    targetType === 'COMPANY' ? companyReviews.isPending : talentReviews.isPending;
  const items =
    targetType === 'COMPANY'
      ? (companyReviews.data?.items ?? [])
      : (talentReviews.data?.items ?? []);
  const avg =
    targetType === 'COMPANY'
      ? companyReviews.data?.rating
      : talentReviews.data?.averageRating;
  const count =
    targetType === 'COMPANY'
      ? (companyReviews.data?.reviewCount ?? 0)
      : (talentReviews.data?.reviewCount ?? 0);

  return (
    <Dialog
      visible={visible}
      title={m5('reviewsTitle')}
      sub={targetName}
      width={560}
      onClose={onClose}
      footer={<Button label={dict.header.close} onPress={onClose} />}
    >
      {isLoading ? (
        <Loading />
      ) : (
        <View style={{ gap: space.md }}>
          {avg !== null && avg !== undefined && (
            <Row gap={space.sm}>
              <Badge tone="ok" icon="star" label={`${avg.toFixed(1)} ★ (${count})`} />
            </Row>
          )}
          {items.length === 0 ? (
            <T tone="inkMuted">{m5('noReviewsYet')}</T>
          ) : (
            items.map((rev, idx) => (
              <View key={rev.id}>
                {idx > 0 && <Divider />}
                <View style={{ paddingVertical: 10, gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T variant="strong">{rev.reviewerName ?? rev.reviewerRole}</T>
                    <Badge tone="primary" label={`${rev.rating} ★`} />
                  </Row>
                  {rev.comment ? <T variant="small">{rev.comment}</T> : null}
                  <T variant="tiny" tone="inkMuted">
                    {new Date(rev.createdAt).toLocaleDateString(langOption.htmlLang)}
                  </T>
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </Dialog>
  );
}
