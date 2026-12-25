'use client';

import { type FormEvent, memo, useCallback, useEffect, useState } from 'react';
import { RefreshCw, Save, Smartphone } from 'lucide-react';
import { type AppLanguage, getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { MobilePlatform } from '@crewlink/shared-types';
import {
  type AppVersionPolicyAdminDto,
  getAppVersionPolicy,
  updateAppVersionPolicy,
} from '@/lib/admin-api';

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    minVersion: string;
    latestVersion: string;
    otaChannel: string;
    storeUrl: string;
    releaseNotes: string;
    updatedAt: string;
    savedMsg: string;
    notConfigured: string;
  }
> = {
  vi: {
    title: 'Quản lý Chính sách Phiên bản & Cập nhật OTA (Android / iOS)',
    subtitle: 'Kiểm soát phiên bản Native tối thiểu (bắt buộc nâng cấp Store/APK) và kênh cập nhật nóng Expo OTA.',
    minVersion: 'Phiên bản Native tối thiểu',
    latestVersion: 'Phiên bản Native mới nhất',
    otaChannel: 'Kênh Expo OTA (Channel)',
    storeUrl: 'Đường dẫn Store / Tải APK',
    releaseNotes: 'Ghi chú phát hành (Release Notes)',
    updatedAt: 'Cập nhật lần cuối',
    savedMsg: 'Đã lưu chính sách OTA thành công',
    notConfigured: 'Chưa có cấu hình — điền thông số và lưu để khởi tạo',
  },
  en: {
    title: 'App Version Policy & OTA Channel Management (Android / iOS)',
    subtitle: 'Control minimum native app version (forced store/APK upgrade) and Expo OTA release channel.',
    minVersion: 'Min Native Version',
    latestVersion: 'Latest Native Version',
    otaChannel: 'Expo OTA Channel',
    storeUrl: 'Store / APK URL',
    releaseNotes: 'Release Notes',
    updatedAt: 'Last updated',
    savedMsg: 'OTA version policy saved',
    notConfigured: 'Not configured yet — fill fields and save to initialize',
  },
  zh: {
    title: '应用版本策略与 OTA 通道管理 (Android / iOS)',
    subtitle: '控制最低原生版本（强制升级商店/APK）与 Expo OTA 热更新通道。',
    minVersion: '最低原生版本',
    latestVersion: '最新原生版本',
    otaChannel: 'Expo OTA 通道',
    storeUrl: '商店 / APK 下载地址',
    releaseNotes: '发布说明',
    updatedAt: '最后更新时间',
    savedMsg: 'OTA 版本策略已保存',
    notConfigured: '尚未配置 — 填写后保存即可初始化',
  },
  ja: {
    title: 'アプリバージョン・OTA 配信ポリシー管理 (Android / iOS)',
    subtitle: '最小ネイティブバージョン（強制アップデート）と Expo OTA チャネルを設定します。',
    minVersion: '最小ネイティブバージョン',
    latestVersion: '最新ネイティブバージョン',
    otaChannel: 'Expo OTA チャネル',
    storeUrl: 'ストア / APK URL',
    releaseNotes: 'リリースノート',
    updatedAt: '最終更新日時',
    savedMsg: 'OTA ポリシーを保存しました',
    notConfigured: '未設定 — 入力して保存すると初期化されます',
  },
  ko: {
    title: '앱 버전 정책 및 OTA 채널 관리 (Android / iOS)',
    subtitle: '최소 네이티브 버전(스토어/APK 강제 업데이트) 및 Expo OTA 채널을 관리합니다.',
    minVersion: '최소 네이티브 버전',
    latestVersion: '최신 네이티브 버전',
    otaChannel: 'Expo OTA 채널',
    storeUrl: '스토어 / APK URL',
    releaseNotes: '릴리스 노트',
    updatedAt: '최종 업데이트',
    savedMsg: 'OTA 정책이 저장되었습니다',
    notConfigured: '아직 구성되지 않음 — 값을 입력하고 저장하세요',
  },
};

interface PolicyDraft {
  minNativeVersion: string;
  latestNativeVersion: string;
  otaChannel: string;
  storeOrApkUrl: string;
  releaseNotesVi: string;
}

const DEFAULT_DRAFT: PolicyDraft = {
  minNativeVersion: '1.0.0',
  latestNativeVersion: '1.0.0',
  otaChannel: 'production',
  storeOrApkUrl: '',
  releaseNotesVi: '',
};

export const OtaPolicyPanel = memo(function OtaPolicyPanel({
  language,
}: {
  language: AppLanguage;
}) {
  const ext = getLifecycleDictionary(language).adminExtended;
  const copy = COPY[language] ?? COPY.vi;

  const [policies, setPolicies] = useState<Record<MobilePlatform, AppVersionPolicyAdminDto | null>>({
    android: null,
    ios: null,
  });
  const [drafts, setDrafts] = useState<Record<MobilePlatform, PolicyDraft>>({
    android: { ...DEFAULT_DRAFT },
    ios: { ...DEFAULT_DRAFT },
  });
  const [loading, setLoading] = useState(true);
  const [savingPlatform, setSavingPlatform] = useState<MobilePlatform | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notices, setNotices] = useState<Record<MobilePlatform, string | null>>({
    android: null,
    ios: null,
  });

  const loadPlatform = async (platform: MobilePlatform) => {
    try {
      const data = await getAppVersionPolicy(platform);
      return data;
    } catch {
      return null;
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [android, ios] = await Promise.all([
        loadPlatform('android'),
        loadPlatform('ios'),
      ]);
      setPolicies({ android, ios });
      setDrafts({
        android: android
          ? {
              minNativeVersion: android.minNativeVersion,
              latestNativeVersion: android.latestNativeVersion,
              otaChannel: android.otaChannel,
              storeOrApkUrl: android.storeOrApkUrl ?? '',
              releaseNotesVi: android.releaseNotesVi ?? '',
            }
          : { ...DEFAULT_DRAFT },
        ios: ios
          ? {
              minNativeVersion: ios.minNativeVersion,
              latestNativeVersion: ios.latestNativeVersion,
              otaChannel: ios.otaChannel,
              storeOrApkUrl: ios.storeOrApkUrl ?? '',
              releaseNotesVi: ios.releaseNotesVi ?? '',
            }
          : { ...DEFAULT_DRAFT },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải cấu hình OTA');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSave = async (e: FormEvent, platform: MobilePlatform) => {
    e.preventDefault();
    const draft = drafts[platform];
    setSavingPlatform(platform);
    setError(null);
    setNotices((prev) => ({ ...prev, [platform]: null }));
    try {
      const saved = await updateAppVersionPolicy(platform, {
        minNativeVersion: draft.minNativeVersion.trim(),
        latestNativeVersion: draft.latestNativeVersion.trim(),
        otaChannel: draft.otaChannel.trim() || 'production',
        storeOrApkUrl: draft.storeOrApkUrl.trim() || null,
        releaseNotesVi: draft.releaseNotesVi.trim() || null,
      });
      setPolicies((prev) => ({ ...prev, [platform]: saved }));
      setNotices((prev) => ({ ...prev, [platform]: copy.savedMsg }));
    } catch (err) {
      setError(err instanceof Error ? err.message : `Lưu cấu hình ${platform} thất bại`);
    } finally {
      setSavingPlatform(null);
    }
  };

  const platforms: MobilePlatform[] = ['android', 'ios'];

  return (
    <div className="space-y-4">
      <section className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div>
          <h2 className="text-base font-semibold">{copy.title}</h2>
          <p className="mt-0.5 text-xs text-ink-soft">{copy.subtitle}</p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadAll()}
          className="btn btn-secondary h-8 px-3 text-xs"
        >
          <RefreshCw size={14} aria-hidden className={loading ? 'animate-spin' : ''} />
        </button>
      </section>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-bg px-4 py-2.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {platforms.map((platform) => {
          const policy = policies[platform];
          const draft = drafts[platform];
          const saving = savingPlatform === platform;
          const notice = notices[platform];

          return (
            <form
              key={platform}
              data-testid={`admin-ota-form-${platform}`}
              onSubmit={(e) => void handleSave(e, platform)}
              className="panel space-y-4 p-5"
            >
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-shoal text-primary">
                    <Smartphone size={16} aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold uppercase">{platform}</h3>
                    <p className="text-xs text-ink-muted">
                      {policy
                        ? `${copy.updatedAt}: ${new Date(policy.updatedAt).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}`
                        : copy.notConfigured}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium">
                  <span>{copy.minVersion}</span>
                  <input
                    type="text"
                    required
                    data-testid={`admin-ota-min-${platform}`}
                    className="field h-9 text-xs"
                    value={draft.minNativeVersion}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [platform]: { ...draft, minNativeVersion: e.target.value },
                      }))
                    }
                  />
                </label>

                <label className="space-y-1 text-xs font-medium">
                  <span>{copy.latestVersion}</span>
                  <input
                    type="text"
                    required
                    data-testid={`admin-ota-latest-${platform}`}
                    className="field h-9 text-xs"
                    value={draft.latestNativeVersion}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [platform]: { ...draft, latestNativeVersion: e.target.value },
                      }))
                    }
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-medium">
                <span>{copy.otaChannel}</span>
                <input
                  type="text"
                  required
                  data-testid={`admin-ota-channel-${platform}`}
                  className="field h-9 text-xs"
                  value={draft.otaChannel}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [platform]: { ...draft, otaChannel: e.target.value },
                    }))
                  }
                />
              </label>

              <label className="block space-y-1 text-xs font-medium">
                <span>{copy.storeUrl}</span>
                <input
                  type="url"
                  data-testid={`admin-ota-url-${platform}`}
                  className="field h-9 text-xs"
                  value={draft.storeOrApkUrl}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [platform]: { ...draft, storeOrApkUrl: e.target.value },
                    }))
                  }
                  placeholder="https://..."
                />
              </label>

              <label className="block space-y-1 text-xs font-medium">
                <span>{copy.releaseNotes}</span>
                <textarea
                  rows={3}
                  data-testid={`admin-ota-notes-${platform}`}
                  className="field h-auto py-2 text-xs"
                  value={draft.releaseNotesVi}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [platform]: { ...draft, releaseNotesVi: e.target.value },
                    }))
                  }
                />
              </label>

              {notice && (
                <p role="status" className="rounded-md bg-ok-bg px-3 py-1.5 text-xs font-medium text-ok">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                data-testid={`admin-ota-save-${platform}`}
                className="btn btn-primary h-9 w-full text-xs"
              >
                <Save size={14} aria-hidden />
                {ext.savePolicyBtn} ({platform.toUpperCase()})
              </button>
            </form>
          );
        })}
      </div>
    </div>
  );
});
