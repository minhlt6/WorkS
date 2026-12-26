import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getLifecycleDictionary,
  getRouteScopeLabel,
  getVesselTypeName,
  localizeFlagState,
  VESSEL_TYPES,
  type RouteScope,
} from '@crewlink/maritime-constants';
import type { VesselSpecDto } from '@crewlink/shared-types';
import { useM5Copy } from '../../constants/m5-i18n';
import { api } from '../../services/api-client';
import { useAuthStore } from '../../store/auth.store';
import { useI18n } from '../../store/language.store';
import {
  Button,
  Card,
  clean,
  Dialog,
  Divider,
  Empty,
  Fact,
  Field,
  Input,
  Loading,
  Notice,
  Row,
  SectionTitle,
  Select,
  space,
  T,
  useCopy,
} from '../../ui';

export function Fleet({ fleet, loading }: { fleet: VesselSpecDto[]; loading: boolean }) {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const { language, dict, fmt } = useI18n();
  const life = getLifecycleDictionary(language).employerExtended;
  const m5 = useM5Copy();
  const c = useCopy();

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<VesselSpecDto | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => api.employer.deleteFleetVessel(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-fleet', userId] });
      setFeedback({ tone: 'ok', text: m5('vesselDeleted') });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : dict.auth.tryAgainFallback,
      });
    },
  });

  const cell = { flexGrow: 1, flexBasis: 150 } as const;
  return (
    <Card>
      <SectionTitle
        title={fmt(dict.employer.fleetHeading, { count: fleet.length })}
        action={<Button icon="plus" label={c('addVessel')} onPress={() => setAdding(true)} />}
      />
      {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
      {loading ? (
        <Loading />
      ) : fleet.length === 0 ? (
        <Empty icon="anchor" title={c('noFleetTitle')} />
      ) : (
        <View>
          {fleet.map((v, i) => (
            <View key={v.id}>
              {i > 0 && <Divider />}
              <View style={{ paddingVertical: space.lg, gap: space.md }}>
                <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0 }}>
                    <T variant="h3">{v.name}</T>
                    <T variant="small" tone="inkMuted">
                      {`${v.imoOrVrNumber} • ${getVesselTypeName(v.vesselTypeCode, language)}`}
                    </T>
                  </View>
                  <Row wrap gap={space.sm}>
                    <Button
                      kind="secondary"
                      size="sm"
                      icon="edit-2"
                      label={life.editVesselBtn}
                      onPress={() => setEditing(v)}
                    />
                    <Button
                      kind="danger"
                      size="sm"
                      icon="trash-2"
                      loading={remove.isPending && remove.variables === v.id}
                      label={life.deleteVesselBtn}
                      onPress={() => {
                        setFeedback(null);
                        remove.mutate(v.id);
                      }}
                    />
                  </Row>
                </Row>
                <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
                  <Fact
                    style={cell}
                    label="DWT / GRT"
                    value={`${v.dwt.toLocaleString()} / ${v.grt.toLocaleString()}`}
                  />
                  <Fact
                    style={cell}
                    label={c('engine')}
                    value={`${v.mainEngineMake} • ${v.engineKw.toLocaleString()} kW`}
                  />
                  <Fact style={cell} label={c('flag')} value={localizeFlagState(v.flagState, language)} />
                  <Fact style={cell} label={c('built')} value={String(v.buildYear)} />
                </Row>
              </View>
            </View>
          ))}
        </View>
      )}
      {adding && <VesselDialog onClose={() => setAdding(false)} />}
      {editing && (
        <VesselDialog
          existing={editing}
          onSaved={() => setFeedback({ tone: 'ok', text: m5('vesselUpdated') })}
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  );
}

function VesselDialog({
  existing,
  onSaved,
  onClose,
}: {
  existing?: VesselSpecDto;
  onSaved?: () => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { language, dict } = useI18n();
  const life = getLifecycleDictionary(language).employerExtended;
  const c = useCopy();

  const [form, setForm] = useState({
    name: existing?.name ?? '',
    imo: existing?.imoOrVrNumber ?? '',
    flag: existing?.flagState ?? '',
    dwt: existing ? String(existing.dwt) : '',
    grt: existing ? String(existing.grt) : '',
    kw: existing ? String(existing.engineKw) : '',
    engine: existing?.mainEngineMake ?? '',
    built: existing ? String(existing.buildYear) : '',
  });
  const [type, setType] = useState(existing?.vesselTypeCode ?? 'BULK_CARRIER');
  const [route, setRoute] = useState<RouteScope>(existing?.routeScope ?? 'INTERNATIONAL');
  const [error, setError] = useState<string | null>(null);
  const num = (v: string) => parseInt(v.replace(/\D/g, ''), 10) || 0;

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        vesselTypeCode: type,
        routeScope: route,
        imoOrVrNumber: form.imo.trim(),
        flagState: form.flag.trim() || 'Việt Nam',
        dwt: num(form.dwt),
        grt: num(form.grt),
        engineKw: num(form.kw),
        mainEngineMake: form.engine.trim() || 'MAN B&W',
        buildYear: num(form.built),
      };
      return existing
        ? api.employer.updateFleetVessel(existing.id, payload)
        : api.employer.addFleetVessel(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer-fleet', userId] });
      onSaved?.();
      onClose();
    },
  });

  const submit = () => {
    const year = num(form.built);
    const ok =
      form.name.trim().length >= 2 &&
      form.imo.trim().length >= 3 &&
      num(form.dwt) > 0 &&
      num(form.kw) > 0 &&
      year >= 1980 &&
      year <= 2030;
    setError(ok ? null : c('errVessel'));
    if (ok) save.mutate();
  };

  const cell = { flexGrow: 1, flexBasis: 200 } as const;
  const input = (key: keyof typeof form, label: string, numeric?: boolean) => (
    <Field label={label} style={cell}>
      <Input
        accessibilityLabel={label}
        keyboardType={numeric ? 'number-pad' : undefined}
        value={form[key]}
        onChangeText={(v) => setForm((f) => ({ ...f, [key]: v }))}
      />
    </Field>
  );
  const failure =
    error ??
    (save.isError ? (save.error instanceof Error ? save.error.message : dict.auth.tryAgainFallback) : null);

  return (
    <Dialog
      visible
      title={existing ? life.editVesselBtn : c('addVessel')}
      onClose={onClose}
      footer={
        <>
          <Button kind="ghost" label={c('cancel')} onPress={onClose} />
          <Button
            loading={save.isPending}
            label={existing ? c('save') : clean(dict.employer.addShipBtn)}
            onPress={submit}
          />
        </>
      }
    >
      {failure && <Notice tone="danger">{failure}</Notice>}
      <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
        {input('name', c('vesselName'))}
        {input('imo', c('imo'))}
        <Field label={c('vesselType')} style={cell}>
          <Select
            label={c('vesselType')}
            value={type}
            onChange={setType}
            options={VESSEL_TYPES.map((v) => ({
              value: v.code,
              label: getVesselTypeName(v.code, language),
            }))}
          />
        </Field>
        <Field label={c('route')} style={cell}>
          <Select
            label={c('route')}
            value={route}
            onChange={(v) => setRoute(v as RouteScope)}
            options={(['INTERNATIONAL', 'DOMESTIC_VRSB', 'BOTH'] as RouteScope[]).map((r) => ({
              value: r,
              label: getRouteScopeLabel(r, language, 'chip'),
            }))}
          />
        </Field>
        {input('dwt', 'DWT', true)}
        {input('grt', 'GRT', true)}
        {input('engine', c('engine'))}
        {input('kw', c('power'), true)}
        {input('flag', c('flag'))}
        {input('built', c('built'), true)}
      </Row>
    </Dialog>
  );
}
