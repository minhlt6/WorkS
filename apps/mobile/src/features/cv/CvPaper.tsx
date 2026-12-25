import { createContext, memo, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, Text, View, type TextProps, type TextStyle } from 'react-native';
import {
  CV_THEME_PALETTES,
  getLocalizedCvSectionLabels,
  localizeCvDocumentForDisplay,
  type CvPersonalFieldKey,
  type CvSectionKey,
  type SeafarerCvDocument,
} from '@crewlink/maritime-constants';
import { useI18n, useLanguageStore } from '../../store/language.store';
import { fontFor, type Weight } from '../../ui';

/** Bề rộng thiết kế của tờ A4; CvPreview thu phóng theo khung chứa. */
export const PAPER_WIDTH = 760;
const PAPER_MIN_HEIGHT = 1075;

const Accent = createContext('#111827');

function P({ size = 12, weight = 400, tone = '#374151', style, ...rest }: TextProps & { size?: number; weight?: Weight; tone?: string }) {
  const language = useLanguageStore((s) => s.language);
  return (
    <Text
      {...rest}
      style={[{ fontSize: size, lineHeight: size * 1.5, color: tone }, fontFor(weight, language), style as TextStyle]}
    />
  );
}

function Section({ title, center, children }: { title: string; center?: boolean; children: ReactNode }) {
  const accent = useContext(Accent);
  return (
    <View style={{ gap: 9 }}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: center ? '#CBD5E1' : accent, paddingBottom: 4 }}>
        <P size={12.5} weight={700} tone={accent} style={center && { textAlign: 'center' }}>
          {title}
        </P>
      </View>
      {children}
    </View>
  );
}

interface Entry {
  id: string;
  title: string;
  sub?: string;
  period?: string;
  body?: string;
}

function EntryRow({ entry, dateLeft }: { entry: Entry; dateLeft: boolean }) {
  const text = (
    <View style={{ flex: 1, gap: 1 }}>
      <P size={12.5} weight={700} tone="#111827">
        {entry.title}
      </P>
      {entry.sub ? <P weight={500}>{entry.sub}</P> : null}
      {entry.body ? <P>{entry.body}</P> : null}
    </View>
  );
  const period = (
    <P size={11.5} weight={500} tone="#4B5563" style={dateLeft ? { width: 124 } : { maxWidth: 170, textAlign: 'right' }}>
      {entry.period}
    </P>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      {dateLeft && period}
      {text}
      {!dateLeft && period}
    </View>
  );
}

const join = (...parts: (string | undefined)[]) => parts.filter((p) => p?.trim()).join(' • ');

/** Tờ CV chỉ đọc, cùng bốn bố cục với bản in trong maritime-constants. */
export const CvPaper = memo(function CvPaper({ cv: raw }: { cv: SeafarerCvDocument }) {
  const { language, cvDict } = useI18n();
  const cv = useMemo(() => localizeCvDocumentForDisplay(raw, language), [raw, language]);
  const accent = (CV_THEME_PALETTES[cv.themeColor] ?? CV_THEME_PALETTES.CLASSIC_SLATE).primary;
  const labels = getLocalizedCvSectionLabels(cv.docLanguage, language);
  const c = cvDict.canvas;

  const harvard = cv.layoutStyle === 'ats-classic-clean';
  const starter = cv.layoutStyle === 'creative-card-accent';
  const elegant = cv.layoutStyle === 'topcv-modern-split';
  const dateLeft = !harvard;

  const hidden = (key: CvPersonalFieldKey) => (cv.hiddenPersonalFields ?? []).includes(key);
  const visible = (key: CvSectionKey) => !cv.hiddenSections.includes(key);
  const meta = (
    [
      ['dateOfBirth', c.dobLabel, cv.dateOfBirth],
      ['phone', c.phoneLabel, cv.phone],
      ['email', c.emailLabel, cv.email],
      ['addressText', c.addressLabel, cv.addressText],
      ['seamanBookNumber', c.seamanBookLabel, cv.seamanBookNumber],
      ['passportNumber', c.passportLabel, cv.passportNumber],
      ['expectedSalaryText', c.expectedSalaryLabel, cv.expectedSalaryText],
      ['availabilityText', c.availabilityLabel, cv.availabilityText],
    ] as [CvPersonalFieldKey, string, string][]
  )
    .filter(([key, , value]) => !hidden(key) && value.trim())
    .map(([, label, value]) => ({ label, value }))
    .concat((cv.customPersonalFields ?? []).filter((f) => f.label.trim() && f.value.trim()));

  const grade = hidden('certificateGradeText') ? '' : cv.certificateGradeText;

  const skills = cv.skills.map((s) => (
    <P key={s.id}>
      <P weight={700} tone="#111827">{`${s.categoryLabel}: `}</P>
      {s.contentText}
    </P>
  ));

  const renderSection = (key: CvSectionKey): ReactNode => {
    if (!visible(key)) return null;
    if (elegant && ['SUMMARY', 'EDUCATION', 'SKILLS'].includes(key)) return null;
    let content: ReactNode = null;
    switch (key) {
      case 'SUMMARY':
        content = cv.summaryText.trim() ? <P>{cv.summaryText}</P> : null;
        break;
      case 'EXPERIENCE':
        content = cv.experiences.length
          ? cv.experiences.map((e) => (
              <EntryRow
                key={e.id}
                dateLeft={dateLeft}
                entry={{
                  id: e.id,
                  title: e.vesselOrCompany,
                  sub: join(e.roleTitle, e.vesselSpecs),
                  period: e.periodText,
                  body: e.achievementsText,
                }}
              />
            ))
          : null;
        break;
      case 'CERTIFICATES':
        content = cv.certificates.length ? (
          <View>
            <CertRow
              head
              cells={[c.printCertColTitle, c.printCertColNumber, c.printCertColIssuer, c.printCertColExpiry]}
            />
            {cv.certificates.map((x) => (
              <CertRow key={x.id} cells={[x.title, x.certNumber, x.issuer, x.expiryText]} />
            ))}
          </View>
        ) : null;
        break;
      case 'EDUCATION':
        content = cv.educations.length
          ? cv.educations.map((e) => (
              <EntryRow
                key={e.id}
                dateLeft={dateLeft}
                entry={{ id: e.id, title: e.schoolName, sub: e.majorTitle, period: e.periodText, body: e.detailsText }}
              />
            ))
          : null;
        break;
      case 'SKILLS':
        content = cv.skills.length ? <View style={{ gap: 3 }}>{skills}</View> : null;
        break;
      case 'REFERENCES':
        content = cv.references.length
          ? cv.references.map((r) => (
              <View key={r.id}>
                <P>
                  <P weight={700} tone="#111827">
                    {r.contactName}
                  </P>
                  {r.roleAndCompany.trim() ? ` — ${r.roleAndCompany}` : ''}
                </P>
                <P size={11.5} tone="#6B7280">
                  {r.contactInfo}
                </P>
              </View>
            ))
          : null;
        break;
    }
    return content ? (
      <Section key={key} title={labels[key]} center={starter}>
        {content}
      </Section>
    ) : null;
  };

  const portrait = harvard ? null : (
    <View style={[styles.portrait, starter && styles.portraitRound]}>
      <P size={19} weight={600} tone="#6B7280">
        {cv.avatarInitialsOrUrl}
      </P>
    </View>
  );
  const metaGrid = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2 }}>
      {meta.map((m) => (
        <P key={m.label} size={11.5} style={elegant ? { width: '100%' } : { width: '47%' }}>
          <P size={11.5} weight={600} tone="#111827">{`${m.label}: `}</P>
          {m.value}
        </P>
      ))}
    </View>
  );

  return (
    <Accent.Provider value={accent}>
      <View style={styles.page}>
        <View
          style={[
            styles.head,
            harvard && { justifyContent: 'center', borderBottomColor: accent },
            elegant && { borderBottomWidth: 0, paddingBottom: 0 },
          ]}
        >
          {portrait}
          <View style={{ flex: 1, gap: 2 }}>
            <P size={23} weight={700} tone={accent} style={harvard && { textAlign: 'center' }}>
              {cv.fullName || c.fullNamePlaceholder}
            </P>
            <P size={14} weight={600} style={harvard && { textAlign: 'center' }}>
              {cv.targetPositionTitle}
            </P>
            {grade.trim() ? <P style={harvard && { textAlign: 'center' }}>{grade}</P> : null}
            {harvard ? (
              <P size={11.5} style={{ textAlign: 'center', marginTop: 4 }}>
                {meta.map((m) => `${m.label}: ${m.value}`).join('  •  ')}
              </P>
            ) : elegant ? (
              visible('SUMMARY') && cv.summaryText.trim() ? (
                <P style={{ marginTop: 6 }}>{cv.summaryText}</P>
              ) : null
            ) : (
              <View style={{ marginTop: 8 }}>{metaGrid}</View>
            )}
          </View>
        </View>

        {elegant && (
          <View style={styles.band}>
            <View style={{ flex: 1 }}>
              <Section title={labels.PERSONAL_INFO}>{metaGrid}</Section>
            </View>
            {visible('EDUCATION') && cv.educations.length > 0 && (
              <View style={{ flex: 1 }}>
                <Section title={labels.EDUCATION}>
                  {cv.educations.map((e) => (
                    <View key={e.id}>
                      <P weight={700} tone="#111827">
                        {e.schoolName}
                      </P>
                      <P size={11.5}>{join(e.majorTitle, e.periodText)}</P>
                      {e.detailsText.trim() ? <P size={11.5}>{e.detailsText}</P> : null}
                    </View>
                  ))}
                </Section>
              </View>
            )}
            {visible('SKILLS') && cv.skills.length > 0 && (
              <View style={{ flex: 1 }}>
                <Section title={labels.SKILLS}>{skills}</Section>
              </View>
            )}
          </View>
        )}

        {cv.sectionOrder.map(renderSection)}
        {(cv.customSections ?? [])
          .filter((s) => s.title.trim() && s.items.some((i) => i.title.trim() || i.descriptionText.trim()))
          .map((s) => (
            <Section key={s.id} title={s.title} center={starter}>
              {s.items.map((i) => (
                <EntryRow
                  key={i.id}
                  dateLeft={dateLeft}
                  entry={{ id: i.id, title: i.title, sub: i.subtitle, period: i.periodText, body: i.descriptionText }}
                />
              ))}
            </Section>
          ))}
      </View>
    </Accent.Provider>
  );
});

const CERT_COLS = [2.3, 1.2, 1.7, 0.95];

function CertRow({ cells, head }: { cells: string[]; head?: boolean }) {
  return (
    <View style={[styles.certRow, head && { borderBottomColor: '#9CA3AF' }]}>
      {cells.map((text, i) => (
        <P
          key={i}
          size={11.5}
          weight={head || i === 0 ? 600 : 400}
          tone={head || i === 0 ? '#111827' : '#374151'}
          style={{ flex: CERT_COLS[i] }}
        >
          {text}
        </P>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    width: PAPER_WIDTH,
    minHeight: PAPER_MIN_HEIGHT,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 50,
    paddingVertical: 46,
    gap: 18,
  },
  head: { flexDirection: 'row', gap: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#D1D5DB' },
  portrait: {
    width: 78,
    height: 104,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portraitRound: { height: 78, borderRadius: 39 },
  band: { flexDirection: 'row', gap: 18 },
  certRow: { flexDirection: 'row', gap: 10, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
});
