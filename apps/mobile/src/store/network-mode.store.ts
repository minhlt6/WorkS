import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import type { ApplyToJobInput } from '@crewlink/shared-types';

const NETWORK_MODE_STORAGE_KEY = 'crewlink_at_sea_mode_v1';
const QUEUED_APPLICATIONS_STORAGE_KEY = 'crewlink_queued_apps_v1';

export type SubmissionStepCode =
  | 'SAVED_LOCAL'
  | 'QUEUED_FOR_SIGNAL'
  | 'SENDING'
  | 'SERVER_RECEIVED'
  | 'EMPLOYER_VIEWED';

export interface QueuedOfflineApplication {
  queueId: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  payload: ApplyToJobInput;
  queuedAt: string;
  lastAttemptAt?: string | null;
  lastErrorVi?: string | null;
}

export interface ApplicationSubmissionTrace {
  jobId: string;
  step: SubmissionStepCode;
  updatedAt: string;
  applicationId?: string;
  errorVi?: string | null;
}

function readBoolSync(key: string): boolean {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(key) === 'true';
    } catch {
      return false;
    }
  }
  return false;
}

function readQueueSync(): QueuedOfflineApplication[] {
  if (Platform.OS === 'web') {
    try {
      const raw = globalThis.localStorage?.getItem(QUEUED_APPLICATIONS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as QueuedOfflineApplication[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function persistString(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Ignore web storage quota error
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Ignore native SecureStore error
  }
}

async function loadString(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

interface NetworkModeState {
  /** Chế độ Mạng Biển (VSAT / Starlink tiết kiệm từng MB) */
  atSeaMode: boolean;
  isHydrated: boolean;
  /** Đánh dấu khi đã tạm hoãn tự tải gói cập nhật OTA để tiết kiệm data tàu */
  otaDeferredByAtSea: boolean;
  /** Hàng đợi đơn ứng tuyển đã lưu máy chờ gửi khi có sóng */
  queuedApplications: QueuedOfflineApplication[];
  /** Trạng thái trung thực 4 bước của từng đơn ứng tuyển */
  submissionTraces: Record<string, ApplicationSubmissionTrace>;
  isFlushingQueue: boolean;

  setAtSeaMode: (enabled: boolean) => Promise<void>;
  toggleAtSeaMode: () => Promise<void>;
  setOtaDeferredByAtSea: (deferred: boolean) => void;
  setSubmissionTrace: (jobId: string, step: SubmissionStepCode, extra?: { applicationId?: string; errorVi?: string | null }) => void;
  enqueueOfflineApplication: (entry: Omit<QueuedOfflineApplication, 'queueId' | 'queuedAt'>) => Promise<QueuedOfflineApplication>;
  removeQueuedApplication: (queueId: string) => Promise<void>;
  markQueueAttemptError: (queueId: string, errorVi: string) => Promise<void>;
  setFlushingQueue: (flushing: boolean) => void;
  hydrateNetworkMode: () => Promise<void>;
}

const initialQueue = readQueueSync();
const initialTraces: Record<string, ApplicationSubmissionTrace> = {};
for (const item of initialQueue) {
  initialTraces[item.jobId] = {
    jobId: item.jobId,
    step: 'QUEUED_FOR_SIGNAL',
    updatedAt: item.queuedAt,
    errorVi: item.lastErrorVi ?? null,
  };
}

export const useNetworkModeStore = create<NetworkModeState>((set, get) => ({
  atSeaMode: readBoolSync(NETWORK_MODE_STORAGE_KEY),
  isHydrated: Platform.OS === 'web',
  otaDeferredByAtSea: false,
  queuedApplications: initialQueue,
  submissionTraces: initialTraces,
  isFlushingQueue: false,

  setAtSeaMode: async (enabled) => {
    set((s) => ({
      atSeaMode: enabled,
      otaDeferredByAtSea: enabled ? s.otaDeferredByAtSea : false,
    }));
    await persistString(NETWORK_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
  },

  toggleAtSeaMode: async () => {
    await get().setAtSeaMode(!get().atSeaMode);
  },

  setOtaDeferredByAtSea: (deferred) => {
    set({ otaDeferredByAtSea: deferred });
  },

  setSubmissionTrace: (jobId, step, extra) => {
    set((s) => ({
      submissionTraces: {
        ...s.submissionTraces,
        [jobId]: {
          jobId,
          step,
          updatedAt: new Date().toISOString(),
          applicationId: extra?.applicationId ?? s.submissionTraces[jobId]?.applicationId,
          errorVi: extra?.errorVi ?? null,
        },
      },
    }));
  },

  enqueueOfflineApplication: async (entry) => {
    const now = new Date().toISOString();
    const existing = get().queuedApplications.find((q) => q.jobId === entry.jobId);
    const created: QueuedOfflineApplication = {
      queueId: existing?.queueId ?? `qapp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      jobId: entry.jobId,
      jobTitle: entry.jobTitle,
      companyName: entry.companyName,
      payload: entry.payload,
      queuedAt: now,
      lastAttemptAt: now,
      lastErrorVi: entry.lastErrorVi ?? null,
    };
    const nextQueue = [
      created,
      ...get().queuedApplications.filter((q) => q.jobId !== entry.jobId),
    ];
    set((s) => ({
      queuedApplications: nextQueue,
      submissionTraces: {
        ...s.submissionTraces,
        [entry.jobId]: {
          jobId: entry.jobId,
          step: 'QUEUED_FOR_SIGNAL',
          updatedAt: now,
          errorVi: entry.lastErrorVi ?? null,
        },
      },
    }));
    await persistString(QUEUED_APPLICATIONS_STORAGE_KEY, JSON.stringify(nextQueue));
    return created;
  },

  removeQueuedApplication: async (queueId) => {
    const nextQueue = get().queuedApplications.filter((q) => q.queueId !== queueId);
    set({ queuedApplications: nextQueue });
    await persistString(QUEUED_APPLICATIONS_STORAGE_KEY, JSON.stringify(nextQueue));
  },

  markQueueAttemptError: async (queueId, errorVi) => {
    const now = new Date().toISOString();
    const nextQueue = get().queuedApplications.map((q) =>
      q.queueId === queueId ? { ...q, lastAttemptAt: now, lastErrorVi: errorVi } : q,
    );
    set({ queuedApplications: nextQueue });
    await persistString(QUEUED_APPLICATIONS_STORAGE_KEY, JSON.stringify(nextQueue));
  },

  setFlushingQueue: (flushing) => set({ isFlushingQueue: flushing }),

  hydrateNetworkMode: async () => {
    const [rawMode, rawQueue] = await Promise.all([
      loadString(NETWORK_MODE_STORAGE_KEY),
      loadString(QUEUED_APPLICATIONS_STORAGE_KEY),
    ]);
    let parsedQueue: QueuedOfflineApplication[] = [];
    if (rawQueue) {
      try {
        const j = JSON.parse(rawQueue);
        if (Array.isArray(j)) parsedQueue = j as QueuedOfflineApplication[];
      } catch {
        parsedQueue = [];
      }
    }
    const traces: Record<string, ApplicationSubmissionTrace> = { ...get().submissionTraces };
    for (const item of parsedQueue) {
      traces[item.jobId] = {
        jobId: item.jobId,
        step: 'QUEUED_FOR_SIGNAL',
        updatedAt: item.queuedAt,
        errorVi: item.lastErrorVi ?? null,
      };
    }
    set({
      atSeaMode: rawMode === 'true',
      queuedApplications: parsedQueue,
      submissionTraces: traces,
      isHydrated: true,
    });
  },
}));

export function formatFileSizeShort(bytes?: number | null): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
