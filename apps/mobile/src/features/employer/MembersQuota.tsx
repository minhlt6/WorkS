import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { CompanyMemberRole } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import {
  Badge,
  Button,
  Card,
  Divider,
  Empty,
  Fact,
  Field,
  IconButton,
  Input,
  Loading,
  Notice,
  Row,
  SectionTitle,
  Select,
  space,
  T,
  useCopy,
  useScreenSize,
} from '../../ui';

const MEMBER_ROLES: readonly CompanyMemberRole[] = ['OWNER', 'RECRUITER', 'VIEWER'];

export function MembersQuota() {
  const { compact } = useScreenSize();
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).employerExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CompanyMemberRole>('RECRUITER');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const quotaQuery = useQuery({
    queryKey: ['employer-quota', userId],
    queryFn: () => api.employer.getCompanyQuota(),
  });

  const membersQuery = useQuery({
    queryKey: ['employer-members', userId],
    queryFn: () => api.employer.getCompanyMembers(),
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      api.employer.inviteCompanyMember({
        email: inviteEmail.trim().toLowerCase(),
        memberRole: inviteRole,
      }),
    onSuccess: () => {
      setInviteEmail('');
      void queryClient.invalidateQueries({ queryKey: ['employer-members', userId] });
      setFeedback({ tone: 'ok', text: m5('memberInvited') });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ memberId, memberRole }: { memberId: string; memberRole: CompanyMemberRole }) =>
      api.employer.updateCompanyMember(memberId, { memberRole }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-members', userId] });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => api.employer.removeCompanyMember(memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-members', userId] });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const cell = { flexGrow: 1, flexBasis: 180 } as const;

  return (
    <View style={{ gap: space.xl }}>
      <Card>
        <SectionTitle
          title={life.tabQuota}
          action={
            quotaQuery.data ? (
              <Badge tone="primary" label={quotaQuery.data.planCode} />
            ) : undefined
          }
        />
        {quotaQuery.isPending ? (
          <Loading />
        ) : quotaQuery.isError || !quotaQuery.data ? (
          <Empty icon="wifi-off" title={c('resultsLoadError')}>
            <Button kind="secondary" label={c('retry')} onPress={() => void quotaQuery.refetch()} />
          </Empty>
        ) : (
          <Row wrap gap={space.xl}>
            <Fact
              style={cell}
              label={life.quotaActiveJobsLabel}
              value={`${quotaQuery.data.activeJobsUsed ?? 0} / ${quotaQuery.data.activeJobPostQuota}`}
            />
            <Fact
              style={cell}
              label={life.quotaUnlockCreditsLabel}
              value={String(quotaQuery.data.cvUnlockCredits)}
            />
            <Fact
              style={cell}
              label={life.quotaUrgentCreditsLabel}
              value={String(quotaQuery.data.urgentPostCredits)}
            />
          </Row>
        )}
      </Card>

      <Card>
        <SectionTitle title={life.inviteMemberTitle} />
        {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}

        <Row wrap gap={space.md} style={{ alignItems: 'flex-end' }}>
          <Field label={m5('emailLabel')} style={{ flexGrow: 1, flexBasis: 200, minWidth: 0 }}>
            <Input
              autoCapitalize="none"
              keyboardType="email-address"
              value={inviteEmail}
              onChangeText={setInviteEmail}
              placeholder={m5('memberEmailPlaceholder')}
            />
          </Field>
          <Field
            label={life.memberRoleLabel}
            style={{ width: compact ? '100%' : 170, maxWidth: '100%', minWidth: 0 }}
          >
            <Select
              label={life.memberRoleLabel}
              value={inviteRole}
              onChange={(v) => setInviteRole(v as CompanyMemberRole)}
              options={MEMBER_ROLES.map((r) => ({ value: r, label: r }))}
            />
          </Field>
          <Button
            full={compact}
            loading={inviteMutation.isPending}
            disabled={!inviteEmail.includes('@')}
            label={c('add')}
            onPress={() => {
              setFeedback(null);
              inviteMutation.mutate();
            }}
          />
        </Row>

        {membersQuery.isPending ? (
          <Loading />
        ) : membersQuery.isError ? (
          <Notice tone="danger">{c('resultsLoadError')}</Notice>
        ) : (membersQuery.data ?? []).length === 0 ? (
          <Empty icon="users" title={m5('noMembers')} />
        ) : (
          <View>
            {(membersQuery.data ?? []).map((member, idx) => (
              <View key={member.id}>
                {idx > 0 && <Divider />}
                <Row wrap gap={space.md} style={{ paddingVertical: 12 }}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, gap: 2 }}>
                    <T variant="strong">{member.fullName}</T>
                    <T variant="small" tone="inkMuted">
                      {`${member.email}${member.phone ? ` • ${member.phone}` : ''}`}
                    </T>
                  </View>
                  <View style={{ width: compact ? '100%' : 160, maxWidth: '100%', minWidth: 0, flexShrink: 1 }}>
                    <Select
                      label={life.memberRoleLabel}
                      value={member.memberRole}
                      onChange={(v) =>
                        updateRoleMutation.mutate({
                          memberId: member.id,
                          memberRole: v as CompanyMemberRole,
                        })
                      }
                      options={MEMBER_ROLES.map((r) => ({ value: r, label: r }))}
                    />
                  </View>
                  {member.userId !== userId && (
                    <IconButton
                      icon="trash-2"
                      label={`${c('remove')} ${member.fullName}`}
                      onPress={() => removeMutation.mutate(member.id)}
                    />
                  )}
                </Row>
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}
