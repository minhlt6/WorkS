import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import {
  getLifecycleDictionary,
  LEGAL_TERMS_CONTENT,
  PRIVACY_POLICY_CONTENT,
} from '@crewlink/maritime-constants';
import { Page } from '../src/features/shell/Page';
import { useI18n } from '../src/store/language.store';
import { Badge, Button, Card, Divider, Row, space, T, Tabs, useCopy } from '../src/ui';

type LegalTab = 'TERMS' | 'PRIVACY';

export default function LegalScreen() {
  const { language } = useI18n();
  const t = getLifecycleDictionary(language).legal;
  const c = useCopy();
  const [tab, setTab] = useState<LegalTab>('TERMS');

  const doc =
    tab === 'TERMS'
      ? LEGAL_TERMS_CONTENT[language] ?? LEGAL_TERMS_CONTENT.vi
      : PRIVACY_POLICY_CONTENT[language] ?? PRIVACY_POLICY_CONTENT.vi;

  return (
    <Page title={t.pageTitle} maxWidth={860}>
      <Row wrap style={{ justifyContent: 'space-between' }}>
        <Button
          kind="ghost"
          size="sm"
          icon="arrow-left"
          label={c('back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <Badge tone="ok" icon="shield" label={t.pdplBadge} />
      </Row>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'TERMS', label: t.tabTerms },
          { key: 'PRIVACY', label: t.tabPrivacy },
        ]}
      />

      <Card>
        <View style={{ gap: 6 }}>
          <T variant="h1">{doc.title}</T>
          <T variant="small" tone="inkMuted">
            {`${t.updatedPrefix} ${doc.updatedAt}`}
          </T>
          <T tone="inkSoft">{doc.summary}</T>
        </View>
        <Divider />
        <View style={{ gap: space.lg }}>
          {doc.sections.map((section) => (
            <View key={section.id} style={{ gap: 6 }}>
              <T variant="h3">{section.title}</T>
              <T style={{ lineHeight: 22 }}>{section.body}</T>
            </View>
          ))}
        </View>
      </Card>
    </Page>
  );
}
