import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  getCountryHubSummary,
  getCountryName,
  getPortName,
  getWorkplaceCountry,
  getWorkRegionName,
  localizeRecentSearchItem,
  MARITIME_PORTS,
  WORK_REGIONS,
  WORKPLACE_COUNTRIES,
} from '@crewlink/maritime-constants';
import { useI18n } from '../../store/language.store';
import type { RecentJobSearchItem } from '../../store/seafarer.store';
import { Button, Checkbox, Chip, clean, Dialog, Input, radius, Row, space, T, Tap, useTheme } from '../../ui';
import { describeWorkplace, type Workplace } from './filters';

const ANYWHERE: Workplace = { region: 'ALL', country: 'ALL', port: 'ALL' };

export function LocationDialog({
  visible,
  value,
  openGlobalOnly,
  countryCounts = {},
  recentSearches,
  onClose,
  onApply,
}: {
  visible: boolean;
  value: Workplace;
  openGlobalOnly: boolean;
  countryCounts?: Record<string, number>;
  recentSearches: RecentJobSearchItem[];
  onClose: () => void;
  onApply: (next: Workplace, openGlobalOnly: boolean) => void;
}) {
  const { language, extra, fmt } = useI18n();
  const { color } = useTheme();
  const t = extra.locationModal;
  const [draft, setDraft] = useState<Workplace>(value);
  const [openGlobal, setOpenGlobal] = useState(openGlobalOnly);
  const [query, setQuery] = useState('');

  const styles = useMemo(
    () =>
      StyleSheet.create({
        country: {
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 200,
          minWidth: 0,
          maxWidth: '100%',
          gap: 2,
          padding: space.md,
          borderWidth: 1,
          borderColor: color.line,
          borderRadius: radius.md,
        },
      }),
    [color.line],
  );

  useEffect(() => {
    if (!visible) return;
    setDraft(value);
    setOpenGlobal(openGlobalOnly);
    setQuery('');
    // Chỉ nạp lại bản nháp mỗi lần mở hộp thoại.
  }, [visible]);

  const q = query.trim().toLowerCase();

  const recents = useMemo(() => {
    const seen = new Map<string, { label: string; place: Workplace }>();
    for (const item of recentSearches) {
      const place = { region: item.workRegion, country: item.workCountry, port: item.joiningPortCode };
      const key = Object.values(place).join('|');
      if (key === 'ALL|ALL|ALL' || seen.has(key)) continue;
      const label = clean(localizeRecentSearchItem(item, language).locationSummary);
      if (label) seen.set(key, { label, place });
    }
    return [...seen.values()].slice(0, 5);
  }, [language, recentSearches]);

  const { countries, ports } = useMemo(() => {
    const portHit = (p: (typeof MARITIME_PORTS)[number]) =>
      [p.nameVi, p.nameEn, getPortName(p.code, language)].some((s) => s.toLowerCase().includes(q));
    const matchedCountries = WORKPLACE_COUNTRIES.filter((c) => {
      if (!q) return draft.region === 'ALL' || c.regionCode === draft.region;
      return (
        [
          c.code,
          c.nameVi,
          c.nameEn,
          c.hubSummaryVi,
          getCountryName(c.code, language),
          getCountryHubSummary(c.code, language),
          getWorkRegionName(c.regionCode, language),
        ].some((s) => s.toLowerCase().includes(q)) ||
        MARITIME_PORTS.some((p) => p.countryCode === c.code && portHit(p))
      );
    });
    const matchedPorts =
      draft.country !== 'ALL'
        ? MARITIME_PORTS.filter((p) => p.countryCode === draft.country && (!q || portHit(p)))
        : q
          ? MARITIME_PORTS.filter(portHit).slice(0, 8)
          : [];
    return { countries: matchedCountries, ports: matchedPorts };
  }, [draft.country, draft.region, language, q]);

  const countryName = draft.country !== 'ALL' ? getCountryName(draft.country, language) : '';

  return (
    <Dialog
      visible={visible}
      title={t.title}
      onClose={onClose}
      width={820}
      toolbar={
        <Input
          accessibilityLabel={t.title}
          value={query}
          onChangeText={setQuery}
          placeholder={t.searchPlaceholder}
        />
      }
      footer={
        <>
          <View style={{ flexGrow: 1, flexBasis: 160 }}>
            <T variant="small" tone="inkMuted">
              {t.selectedFooterLabel}
            </T>
            <T variant="strong" numberOfLines={1}>
              {describeWorkplace(draft, language) ?? clean(t.globalAllTitle)}
            </T>
          </View>
          <Button
            kind="ghost"
            label={t.resetGlobalBtn}
            onPress={() => {
              setDraft(ANYWHERE);
              setOpenGlobal(false);
              setQuery('');
            }}
          />
          <Button
            label={t.applyLocationBtn}
            onPress={() => {
              onApply(draft, openGlobal);
              onClose();
            }}
          />
        </>
      }
    >
      {recents.length > 0 && (
        <Group label={clean(t.recentLocationsLabel)}>
          {recents.map((r) => (
            <Chip
              key={r.label}
              icon="clock"
              label={r.label}
              selected={
                draft.region === r.place.region && draft.country === r.place.country && draft.port === r.place.port
              }
              onPress={() => setDraft(r.place)}
            />
          ))}
        </Group>
      )}

      <Group label={t.regionsLabel}>
        {WORK_REGIONS.map((r) => (
          <Chip
            key={r.code}
            label={getWorkRegionName(r.code, language, true)}
            selected={draft.region === r.code}
            onPress={() => setDraft({ region: r.code, country: 'ALL', port: 'ALL' })}
          />
        ))}
      </Group>

      <Group label={fmt(t.countriesLabel, { count: countries.length })}>
        {countries.map((c) => {
          const on = draft.country === c.code;
          return (
            <Tap
              key={c.code}
              accessibilityState={{ selected: on }}
              onPress={() =>
                setDraft(
                  on
                    ? { ...draft, country: 'ALL', port: 'ALL' }
                    : { region: c.regionCode, country: c.code, port: 'ALL' },
                )
              }
              style={({ hovered }) => [
                styles.country,
                hovered && { borderColor: color.primary },
                on && { borderColor: color.primary, backgroundColor: color.shoal },
              ]}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="strong" tone={on ? 'primary' : 'ink'} numberOfLines={1} style={{ flex: 1 }}>
                  {getCountryName(c.code, language)}
                </T>
                <T variant="label" tone={countryCounts[c.code] ? 'primary' : 'inkMuted'}>
                  {countryCounts[c.code] ?? 0}
                </T>
              </Row>
              <T variant="small" tone="inkMuted" numberOfLines={1}>
                {getCountryHubSummary(c.code, language)}
              </T>
            </Tap>
          );
        })}
      </Group>

      {ports.length > 0 && (
        <Group label={clean(countryName ? fmt(t.portsInCountryLabel, { country: countryName }) : t.portsMatchingLabel)}>
          {countryName !== '' && (
            <Chip
              label={fmt(t.allPortsInCountry, { country: countryName })}
              selected={draft.port === 'ALL'}
              onPress={() => setDraft({ ...draft, port: 'ALL' })}
            />
          )}
          {ports.map((p) => (
            <Chip
              key={p.code}
              label={getPortName(p.code, language, { short: true })}
              selected={draft.port === p.code}
              onPress={() => {
                if (draft.port === p.code) return setDraft({ ...draft, port: 'ALL' });
                const c = getWorkplaceCountry(p.countryCode);
                setDraft({ region: c?.regionCode ?? draft.region, country: c?.code ?? draft.country, port: p.code });
              }}
            />
          ))}
        </Group>
      )}

      <Checkbox
        label={`${clean(t.multiNatTitle)}. ${t.multiNatSub}`}
        checked={openGlobal}
        onToggle={() => setOpenGlobal((v) => !v)}
      />
    </Dialog>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <T variant="h3">{label}</T>
      <Row wrap style={{ alignItems: 'stretch' }}>
        {children}
      </Row>
    </View>
  );
}
