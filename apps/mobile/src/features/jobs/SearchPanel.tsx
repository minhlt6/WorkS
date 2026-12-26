import { useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  getDepartmentFilterLabel,
  getRankName,
  getVesselTypeName,
  localizeRecentSearchItem,
  MARITIME_RANKS,
  VESSEL_TYPES,
  type MaritimeDepartment,
} from '@crewlink/maritime-constants';
import { getCompactFilterLabels } from '../../constants/filter-bar-i18n';
import { useI18n } from '../../store/language.store';
import type { RecentJobSearchItem } from '../../store/seafarer.store';
import {
  bp,
  Button,
  Checkbox,
  Chip,
  clean,
  Field,
  Icon,
  IconButton,
  Input,
  radius,
  Row,
  Select,
  space,
  T,
  Tap,
  useCopy,
  useTheme,
  type ColorPalette,
} from '../../ui';
import { countFilters, DWT_BANDS, EMPTY_FILTERS, type JobFilters } from './filters';

const DEPARTMENTS: readonly ('ALL' | MaritimeDepartment)[] = ['ALL', 'DECK', 'ENGINE', 'ELECTRO', 'GALLEY'];
const POPULAR_RANKS = ['MASTER', 'CHIEF_OFFICER', 'SECOND_ENGINEER', 'ETO', 'OILER'];
const POPULAR_VESSELS = ['BULK_CARRIER', 'CHEMICAL_TANKER', 'CONTAINER'];

interface SearchPanelProps {
  keyword: string;
  onKeyword: (value: string) => void;
  locationQuery: string;
  onLocationQuery: (value: string) => void;
  workplaceLabel: string | null;
  onClearWorkplace: () => void;
  onOpenLocation: () => void;
  filters: JobFilters;
  onFilters: (patch: Partial<JobFilters>) => void;
  recentSearches: RecentJobSearchItem[];
  onApplyRecent: (item: RecentJobSearchItem) => void;
  onRemoveRecent: (id: string) => void;
  onClearRecents: () => void;
  onSubmit: (filters?: Partial<JobFilters>) => void;
}

export function SearchPanel(p: SearchPanelProps) {
  const winWidth = useWindowDimensions().width;
  const desktop = winWidth >= bp.desktop;
  const compact = winWidth < bp.compact;
  const { language, dict, extra } = useI18n();
  const { color, elevation } = useTheme();
  const styles = useSearchPanelStyles(color);
  const labels = getCompactFilterLabels(language);
  const c = useCopy();
  const j = dict.jobBoard;
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const f = p.filters;
  const filterCount = countFilters(f);

  const suggestions = useMemo(() => {
    const q = p.keyword.trim().toLowerCase();
    const ranks = MARITIME_RANKS.filter((r) =>
      q
        ? [r.nameVi, r.nameEn, r.shortCode, getRankName(r.code, language)].some((s) => s.toLowerCase().includes(q))
        : POPULAR_RANKS.includes(r.code),
    ).slice(0, 5);
    const vessels = VESSEL_TYPES.filter((v) =>
      q
        ? [v.nameVi, v.nameEn, getVesselTypeName(v.code, language)].some((s) => s.toLowerCase().includes(q))
        : POPULAR_VESSELS.includes(v.code),
    ).slice(0, 3);
    return { ranks, vessels };
  }, [language, p.keyword]);

  const hasSuggestions =
    p.recentSearches.length + suggestions.ranks.length + suggestions.vessels.length > 0;

  const submit = (patch?: Partial<JobFilters>) => {
    setSuggestOpen(false);
    setAdvancedOpen(false);
    p.onSubmit(patch);
  };
  const pick = (patch: Partial<JobFilters>) => {
    p.onKeyword('');
    p.onFilters(patch);
    submit(patch);
  };

  const activeChips: { label: string; clear: Partial<JobFilters> }[] = [];
  if (f.department !== 'ALL')
    activeChips.push({
      label: getDepartmentFilterLabel(f.department as MaritimeDepartment, language),
      clear: { department: 'ALL', rankCode: 'ALL' },
    });
  if (f.rankCode !== 'ALL')
    activeChips.push({ label: getRankName(f.rankCode, language, { withShortCode: true }), clear: { rankCode: 'ALL' } });
  if (f.vesselTypeCode !== 'ALL')
    activeChips.push({
      label: getVesselTypeName(f.vesselTypeCode, language, { short: true }),
      clear: { vesselTypeCode: 'ALL' },
    });
  if (f.dwtBand !== 'ALL')
    activeChips.push({
      label: DWT_BANDS.find((b) => b.code === f.dwtBand)?.label ?? f.dwtBand,
      clear: { dwtBand: 'ALL' },
    });
  if (f.openGlobalOnly)
    activeChips.push({ label: clean(extra.heroConsole.openGlobalQuickChip), clear: { openGlobalOnly: false } });

  const all = (label: string) => ({ value: 'ALL', label });
  const routeToggle = (scope: string) => p.onFilters({ routeScope: f.routeScope === scope ? 'ALL' : scope });

  return (
    <View style={{ gap: space.md, zIndex: 10, minWidth: 0, maxWidth: '100%' }}>
      <View
        style={[
          styles.bar,
          !desktop && { flexDirection: 'column', alignItems: 'stretch' },
        ]}
      >
        <View style={[{ position: 'relative', zIndex: 20, minWidth: 0 }, desktop && { flex: 1.3 }]}>
          <View style={[styles.segment, compact && { minHeight: 48, paddingLeft: 12 }]}>
            <Icon name="search" size={18} />
            <Input
              bare
              accessibilityLabel={c('suggestions')}
              style={{ flex: 1, minWidth: 0 }}
              value={p.keyword}
              onChangeText={p.onKeyword}
              placeholder={extra.heroConsole.positionPlaceholder}
              returnKeyType="search"
              onSubmitEditing={() => submit()}
              onFocus={() => {
                if (blurTimer.current) clearTimeout(blurTimer.current);
                setSuggestOpen(true);
              }}
              onBlur={() => {
                blurTimer.current = setTimeout(() => setSuggestOpen(false), 180);
              }}
            />
            {p.keyword !== '' && (
              <IconButton icon="x" label={c('remove')} onPress={() => p.onKeyword('')} />
            )}
          </View>

          {suggestOpen && hasSuggestions && (
            <View
              style={[
                styles.suggest,
                elevation,
                desktop && { right: undefined, width: 460, maxWidth: '100%' },
              ]}
            >
              {p.recentSearches.length > 0 && (
                <View style={{ gap: 2 }}>
                  <Row style={{ justifyContent: 'space-between', paddingLeft: 10 }} wrap>
                    <T variant="label" tone="inkMuted">
                      {c('recentSearches')}
                    </T>
                    <Button
                      kind="ghost"
                      size="sm"
                      label={extra.heroConsole.clearHistoryLink}
                      onPress={p.onClearRecents}
                    />
                  </Row>
                  {p.recentSearches.slice(0, 4).map((item) => (
                    <Row key={item.id}>
                      <SuggestRow
                        icon="clock"
                        label={clean(localizeRecentSearchItem(item, language).label)}
                        onPress={() => {
                          setSuggestOpen(false);
                          p.onApplyRecent(item);
                        }}
                      />
                      <IconButton icon="x" label={c('remove')} onPress={() => p.onRemoveRecent(item.id)} />
                    </Row>
                  ))}
                </View>
              )}
              {suggestions.ranks.length + suggestions.vessels.length > 0 && (
                <View style={{ gap: 2 }}>
                  <T variant="label" tone="inkMuted" style={{ paddingLeft: 10, paddingVertical: 6 }}>
                    {c('suggestions')}
                  </T>
                  {suggestions.ranks.map((r) => (
                    <SuggestRow
                      key={r.code}
                      icon="user"
                      label={getRankName(r.code, language, { withShortCode: true })}
                      onPress={() => pick({ department: r.department, rankCode: r.code })}
                    />
                  ))}
                  {suggestions.vessels.map((v) => (
                    <SuggestRow
                      key={v.code}
                      icon="anchor"
                      label={getVesselTypeName(v.code, language)}
                      onPress={() => pick({ vesselTypeCode: v.code })}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        <View style={desktop ? styles.vRule : styles.hRule} />

        <View
          style={[
            styles.segment,
            compact && { minHeight: 48, paddingLeft: 12, paddingVertical: 6, flexWrap: 'wrap' },
            desktop && { flex: 1, minWidth: 0 },
          ]}
        >
          <Icon name="map-pin" size={18} />
          {p.workplaceLabel && (
            <Chip selected label={p.workplaceLabel} onRemove={p.onClearWorkplace} />
          )}
          <Input
            bare
            accessibilityLabel={extra.locationModal.title}
            style={{ flex: 1, minWidth: 96 }}
            value={p.locationQuery}
            onChangeText={p.onLocationQuery}
            placeholder={
              p.workplaceLabel
                ? extra.heroConsole.locationMorePlaceholder
                : extra.heroConsole.locationEmptyPlaceholder
            }
            returnKeyType="search"
            onSubmitEditing={() => submit()}
          />
          <IconButton
            testID="workplace-location-trigger"
            icon="map"
            label={extra.locationModal.title}
            onPress={p.onOpenLocation}
          />
        </View>

        <View style={{ padding: 6 }}>
          <Button
            full={!desktop}
            size={compact ? 'md' : 'lg'}
            label={labels.searchBtnShort}
            testID="hero-search-submit"
            onPress={() => submit()}
          />
        </View>
      </View>

      <Row wrap style={{ zIndex: -1 }}>
        <Chip
          testID="advanced-filter-toggle"
          icon="sliders"
          selected={advancedOpen || filterCount > 0}
          label={filterCount > 0 ? `${labels.advancedFilterBtn} (${filterCount})` : labels.advancedFilterBtn}
          onPress={() => setAdvancedOpen((v) => !v)}
        />
        <Chip
          label={clean(j.quickUrgent)}
          selected={f.urgentOnly}
          onPress={() => p.onFilters({ urgentOnly: !f.urgentOnly })}
        />
        <Chip
          label={j.quickInternational}
          selected={f.routeScope === 'INTERNATIONAL'}
          onPress={() => routeToggle('INTERNATIONAL')}
        />
        <Chip
          label={j.quickDomestic}
          selected={f.routeScope === 'DOMESTIC_VRSB'}
          onPress={() => routeToggle('DOMESTIC_VRSB')}
        />
        <Chip
          testID="filter-chip-cadet"
          label={language === 'vi' ? 'Nhận Thực tập (Cadet)' : 'Accepts Cadet'}
          selected={f.acceptsCadetOnly}
          onPress={() => p.onFilters({ acceptsCadetOnly: !f.acceptsCadetOnly })}
        />
        <Chip
          testID="filter-chip-first-in-rank"
          label={language === 'vi' ? 'Nhận Mới lên chức' : 'First-in-Rank OK'}
          selected={f.acceptsFirstInRankOnly}
          onPress={() => p.onFilters({ acceptsFirstInRankOnly: !f.acceptsFirstInRankOnly })}
        />
        {!advancedOpen &&
          activeChips.map((chip) => (
            <Chip key={chip.label} selected label={chip.label} onRemove={() => p.onFilters(chip.clear)} />
          ))}
      </Row>

      {advancedOpen && (
        <View style={styles.advanced}>
          <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
            <Field label={clean(extra.talentsExtra.deptLabel).replace(/:$/, '')} style={styles.advField}>
              <Select
                label={extra.talentsExtra.deptLabel}
                value={f.department}
                onChange={(department) => p.onFilters({ department, rankCode: 'ALL' })}
                options={DEPARTMENTS.map((d) => ({ value: d, label: getDepartmentFilterLabel(d, language) }))}
              />
            </Field>
            <Field label={c('rank')} style={styles.advField}>
              <Select
                label={c('rank')}
                value={f.rankCode}
                onChange={(rankCode) => p.onFilters({ rankCode })}
                options={[
                  all(j.allRanks),
                  ...MARITIME_RANKS.filter((r) => f.department === 'ALL' || r.department === f.department).map((r) => ({
                    value: r.code,
                    label: getRankName(r.code, language, { withShortCode: true }),
                  })),
                ]}
              />
            </Field>
            <Field label={c('vesselType')} style={styles.advField}>
              <Select
                label={c('vesselType')}
                value={f.vesselTypeCode}
                onChange={(vesselTypeCode) => p.onFilters({ vesselTypeCode })}
                options={[
                  all(j.allVesselTypes),
                  ...VESSEL_TYPES.map((v) => ({ value: v.code, label: getVesselTypeName(v.code, language) })),
                ]}
              />
            </Field>
            <Field label={labels.dwtLabel} style={styles.advField}>
              <Select
                label={labels.dwtLabel}
                value={f.dwtBand}
                onChange={(dwtBand) => p.onFilters({ dwtBand })}
                options={[all(labels.allDwt), ...DWT_BANDS.map((b) => ({ value: b.code, label: b.label }))]}
              />
            </Field>
          </Row>
          <Row wrap gap={space.sm} style={{ justifyContent: 'space-between' }}>
            <Checkbox
              label={clean(extra.heroConsole.openGlobalQuickChip)}
              checked={f.openGlobalOnly}
              onToggle={() => p.onFilters({ openGlobalOnly: !f.openGlobalOnly })}
              style={{ flexShrink: 1, minWidth: 0 }}
            />
            <Row wrap gap={space.sm}>
              <Button
                kind="ghost"
                label={j.resetFilters}
                disabled={filterCount === 0}
                onPress={() => p.onFilters(EMPTY_FILTERS)}
              />
              <Button label={labels.applyAndSearchBtn} onPress={() => submit()} />
            </Row>
          </Row>
        </View>
      )}
    </View>
  );
}

function SuggestRow({
  icon,
  label,
  onPress,
}: {
  icon: 'clock' | 'user' | 'anchor';
  label: string;
  onPress: () => void;
}) {
  const { color } = useTheme();
  const styles = useSearchPanelStyles(color);
  return (
    <Tap onPress={onPress} style={({ hovered }) => [styles.suggestRow, hovered && { backgroundColor: color.sunken }]}>
      <Icon name={icon} size={15} tone="inkMuted" />
      <T numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </T>
    </Tap>
  );
}

function useSearchPanelStyles(color: ColorPalette) {
  return useMemo(
    () =>
      StyleSheet.create({
        bar: {
          flexDirection: 'row',
          alignItems: 'center',
          minWidth: 0,
          maxWidth: '100%',
          backgroundColor: color.surface,
          borderWidth: 1,
          borderColor: color.lineStrong,
          borderRadius: radius.lg,
        },
        segment: {
          flexDirection: 'row',
          alignItems: 'center',
          minWidth: 0,
          gap: 10,
          minHeight: 54,
          paddingLeft: 16,
          paddingRight: 8,
        },
        vRule: { width: 1, height: 28, backgroundColor: color.line },
        hRule: { height: 1, backgroundColor: color.line },
        suggest: {
          position: 'absolute',
          top: '100%',
          marginTop: 4,
          left: 0,
          right: 0,
          zIndex: 30,
          backgroundColor: color.surface,
          borderWidth: 1,
          borderColor: color.line,
          borderRadius: radius.lg,
          padding: space.sm,
          gap: space.sm,
        },
        suggestRow: {
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          minHeight: 40,
          paddingHorizontal: 10,
          borderRadius: radius.md,
        },
        advanced: {
          gap: space.lg,
          minWidth: 0,
          maxWidth: '100%',
          padding: space.lg,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: color.line,
          backgroundColor: color.surface,
          zIndex: -2,
        },
        advField: { flexGrow: 1, flexShrink: 1, flexBasis: 190, minWidth: 0 },
      }),
    [color],
  );
}
