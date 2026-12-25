import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { CertVault } from '../../src/features/vault/CertVault';
import { MyCvs } from '../../src/features/vault/MyCvs';
import { ImportDialog } from '../../src/features/cv/ImportDialog';
import { Studio } from '../../src/features/cv/Studio';
import { TemplateDialog } from '../../src/features/cv/TemplateDialog';
import { RoleGuard } from '../../src/features/shell/guards';
import { Page } from '../../src/features/shell/Page';
import { useAuthStore } from '../../src/store/auth.store';
import { useI18n } from '../../src/store/language.store';
import { useSeafarerStore } from '../../src/store/seafarer.store';
import { Button, Card, clean, Empty, Loading, Notice, Tabs, useCopy } from '../../src/ui';

type Tab = 'MY_CVS' | 'CV_STUDIO' | 'OFFLINE_VAULT';

export default function VaultScreen() {
  return (
    <RoleGuard allow={['SEAFARER']}>
      <Vault />
    </RoleGuard>
  );
}

function Vault() {
  const params = useLocalSearchParams<{ mode?: string; tab?: string; cvId?: string; presetTemplateId?: string }>();
  const user = useAuthStore((s) => s.user);
  const { language, dict, cvDict, fmt } = useI18n();
  const st = cvDict.studio;
  const c = useCopy();
  const isVaultLoaded = useSeafarerStore((s) => s.isVaultLoaded);
  const loadVault = useSeafarerStore((s) => s.loadVault);
  const savedCvs = useSeafarerStore((s) => s.savedCvs);
  const activeCvId = useSeafarerStore((s) => s.activeCvId);
  const setActiveCv = useSeafarerStore((s) => s.setActiveCv);
  const createCvFromPreset = useSeafarerStore((s) => s.createCvFromPreset);
  const certCount = useSeafarerStore((s) => s.certificates.length);

  const [tab, setTab] = useState<Tab>('MY_CVS');
  const [preview, setPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const notify = useCallback((text: string) => setNotice(clean(text)), []);

  useEffect(() => {
    if (user && !isVaultLoaded) void loadVault(user.id);
  }, [isVaultLoaded, loadVault, user]);

  useEffect(() => {
    if (params.cvId) setActiveCv(params.cvId);
    const mode = (params.mode ?? params.tab ?? (params.cvId ? 'EDITOR' : '')).toUpperCase();
    switch (mode) {
      case 'PREVIEW':
      case 'EDITOR':
      case 'BASIC_INFO':
      case 'IMPORT':
        setTab('CV_STUDIO');
        setPreview(mode === 'PREVIEW');
        setImporting(mode === 'IMPORT');
        break;
      case 'TEMPLATES':
        setTab('MY_CVS');
        setTemplates(true);
        break;
      case 'MY_CVS':
        setTab('MY_CVS');
        break;
      case 'VAULT':
      case 'VAULT_AND_SEA':
        setTab('OFFLINE_VAULT');
        break;
    }
  }, [params.cvId, params.mode, params.tab, setActiveCv]);

  useEffect(() => setNotice(null), [language, tab]);

  const activeCv = savedCvs.find((d) => d.id === activeCvId) ?? savedCvs[0] ?? null;

  const openCv = (id: string) => {
    setActiveCv(id);
    setPreview(false);
    setTab('CV_STUDIO');
  };

  const createBlank = () => {
    const created = createCvFromPreset({
      templateId: 'preset-topcv-deck',
      layoutStyle: 'maritime-executive-header',
      themeColor: 'CLASSIC_SLATE',
      docLanguage: language === 'vi' ? 'VI' : 'EN',
      customPersonalFields: [],
      customSections: [],
      emptyContentSkeleton: true,
      clearExperiences: true,
      autoFillPersonal: true,
    });
    openCv(created.id);
  };

  return (
    <Page title={dict.header.navVault}>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'MY_CVS', testID: 'vault-tab-my-cvs', label: clean(fmt(st.tabMyCvs, { count: savedCvs.length })) },
          { key: 'CV_STUDIO', testID: 'vault-tab-cv-studio', label: clean(st.tabCvStudio) },
          {
            key: 'OFFLINE_VAULT',
            testID: 'vault-tab-offline-vault',
            label: clean(fmt(st.tabOfflineVault, { count: certCount })),
          },
        ]}
      />
      {notice && (
        <Notice tone="ok" onClose={() => setNotice(null)} closeLabel={dict.header.close}>
          {notice}
        </Notice>
      )}
      {!isVaultLoaded ? (
        <Loading />
      ) : tab === 'MY_CVS' ? (
        <MyCvs
          onNotice={notify}
          onOpenCv={openCv}
          onBlank={createBlank}
          onTemplates={() => setTemplates(true)}
          onImport={() => setImporting(true)}
        />
      ) : tab === 'OFFLINE_VAULT' ? (
        <CertVault onNotice={notify} />
      ) : activeCv ? (
        <Studio cv={activeCv} startInPreview={preview} onNotice={notify} onImport={() => setImporting(true)} />
      ) : (
        <Card>
          <Empty icon="file-text" title={c('emptyCvTitle')} sub={c('nothingToPreview')}>
            <Button testID="studio-empty-create-cv-btn" label={c('blankCv')} onPress={createBlank} />
            <Button kind="secondary" label={c('cvTemplates')} onPress={() => setTemplates(true)} />
          </Empty>
        </Card>
      )}

      <ImportDialog
        visible={importing}
        onClose={() => setImporting(false)}
        onDone={() => {
          setImporting(false);
          setPreview(false);
          setTab('CV_STUDIO');
        }}
      />
      <TemplateDialog
        visible={templates}
        initialTemplateId={params.presetTemplateId}
        onClose={() => setTemplates(false)}
        onCreated={() => {
          setTemplates(false);
          setPreview(false);
          setTab('CV_STUDIO');
        }}
      />
    </Page>
  );
}
