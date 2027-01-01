import {
  CARD_STYLE_ORDER,
  DEFAULT_GLASS_OPACITY,
  PRESET_PREFS_STORAGE_KEY,
  SUBJECT_COLOR_LOCKS_STORAGE_KEY,
  THEME_PRESETS,
  clampGlassOpacity,
  isValidCardStyle,
  loadSubjectColorLocks,
  loadThemePreferences,
} from '../engine/themePresets';
import {
  STORAGE_KEY as LEGACY_SCHEDULE_STORAGE_KEY,
  SCHEMA_VERSION,
  createInitialState,
  loadScheduleState as loadLegacyScheduleState,
  ROLE_ORDER,
} from '../engine/scheduleEngine';
import {
  DEFAULT_OVERLAY_STRENGTH,
  DEFAULT_WALLPAPER_BY_MODE,
  WALLPAPER_STORAGE_KEY as LEGACY_WALLPAPER_STORAGE_KEY,
  blobToDataUrl,
  clampOverlayStrength,
  clampWallpaperBlur,
  clampWallpaperOpacity,
  compressStickerToBlob,
  compressWallpaperToBlob,
  dataUrlToBlob,
  formatStorageErrorMessage,
  isQuotaExceededError,
  isSafeImageDataUrl,
  loadWallpaperConfig as loadLegacyWallpaperConfig,
} from '../engine/mediaUtils';
import { DEFAULT_BANK_INFO } from '../engine/tuitionEngine';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  MAX_AUDIO_ASSET_BYTES,
  audioDataUrlToBlob,
  isSafeAudioDataUrl,
  normalizeNotificationSettings,
} from '../audio/soundEngine';
import type {
  AppTheme,
  AttendanceStatus,
  AudioAssetMeta,
  BankInfo,
  CardStyle,
  ColorMode,
  EffectiveColorMode,
  GlassConfig,
  NotificationSettings,
  ScheduleCategory,
  ScheduleEvent,
  ScheduleState,
  SessionAttendanceStatus,
  StudentProgressStatus,
  SubjectColorLockMap,
  ThemePresetId,
  TuitionProfile,
  WallpaperByMode,
  WallpaperConfig,
  WorkspaceRole,
} from '../types/schedule';

// --- Exact localStorage keys (ONLY these 4 keys are retained) ---
export const LOCAL_SCHEMA_VERSION = 1;
export const LS_SCHEMA_VERSION_KEY = 'tutornote.schemaVersion';
export const LS_ACTIVE_ROLE_KEY = 'tutornote.activeRole';
export const LS_UI_PREFS_KEY = 'tutornote.uiPrefs';
export const LS_ONBOARDING_DONE_KEY = 'tutornote.onboardingDone';

// Legacy keys cleaned up after one-time migration
const LEGACY_LOCAL_KEYS = [
  'lichhoc_schedule_state_v1',
  'lichhoc_wallpaper_v1',
  'lichhoc_theme_v1',
  'lichhoc_ui_settings_v1',
  PRESET_PREFS_STORAGE_KEY,
  SUBJECT_COLOR_LOCKS_STORAGE_KEY,
  'lichhoc_onboarding_v1',
];

// --- Exact IndexedDB database & 6 object stores (v2 adds audioAssets) ---
export const IDB_NAME = 'TutorNoteDB';
export const IDB_VERSION = 2;
const LEGACY_IDB_NAME = 'lichhoc_local_db';

export const STORE_SCHEDULES = 'schedules';
export const STORE_STUDENTS = 'students';
export const STORE_ATTENDANCE_LOGS = 'attendanceLogs';
export const STORE_INVOICES = 'invoices';
export const STORE_MEDIA_BLOBS = 'mediaBlobs';
export const STORE_AUDIO_ASSETS = 'audioAssets';

const WORKSPACE_META_ID = 'workspace_meta';
const BILLING_SETTINGS_ID = 'billing_settings';
export const WALLPAPER_BLOB_ID = 'wallpaper';
export const WALLPAPER_LIGHT_BLOB_ID = 'wallpaper:light';
export const WALLPAPER_DARK_BLOB_ID = 'wallpaper:dark';

export interface UiPrefsPayload {
  themeId: AppTheme;
  presetId: ThemePresetId | null;
  cardStyle: CardStyle;
  colorMode?: ColorMode;
  wallpaperByMode?: WallpaperByMode;
  overlayStrength?: number; // 0.45 to 0.85
  glassEnabled: boolean;
  glassOpacity: number;
  glassByPreset: Partial<Record<string, GlassConfig>>;
  showPresetBackground: boolean;
  subjectColorLocks: SubjectColorLockMap;
  notifications?: NotificationSettings;
}

export interface UiSettingsSnapshot extends UiPrefsPayload {
  schemaVersion: number;
  activeRole: WorkspaceRole;
  onboardingDone: boolean;
}

export interface StorageResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  quotaExceeded?: boolean;
}

export interface MediaBlobRecord {
  id: string;
  kind: 'wallpaper' | 'sticker';
  blob: Blob;
  mime: string;
  size: number;
  updatedAt: string;
  meta?: {
    opacity?: number;
    blur?: number;
  };
}

export interface AudioAssetRecord extends AudioAssetMeta {
  blob: Blob;
}

interface WorkspaceMetaRecord {
  id: typeof WORKSPACE_META_ID;
  schemaVersion: number;
  activeRole: WorkspaceRole;
  activeCategories: Record<ScheduleCategory, boolean>;
  hideCancelled: boolean;
  isSampleData: boolean;
  updatedAt: string;
}

interface BillingSettingsRecord {
  id: typeof BILLING_SETTINGS_ID;
  chargeUnexcused: boolean;
  bankInfo: BankInfo;
  updatedAt: string;
}

interface InvoicePaidRecord {
  id: string;
  paid: boolean;
  updatedAt: string;
}

interface StudentStoreRecord {
  id: string;
  kind: 'tuition_profile' | 'event_student';
  profile?: TuitionProfile;
  name?: string;
  eventId?: string;
  updatedAt: string;
}

interface AttendanceLogRecord {
  id: string;
  eventId: string;
  date: string;
  kind: 'session' | 'student' | 'student_progress';
  studentId?: string;
  status: SessionAttendanceStatus | AttendanceStatus | StudentProgressStatus;
  updatedAt: string;
}

export interface HydratedWorkspaceResult {
  state: ScheduleState;
  wallpaper: WallpaperConfig | null;
  migratedFromLegacy: boolean;
  usingIndexedDB: boolean;
  storageWarning?: string;
}

// --- In-memory ObjectURL cache for zero-copy Blob rendering ---
const blobUrlCache = new Map<string, string>();
const urlToBlobKey = new Map<string, string>();

export function registerBlobUrl(key: string, blob: Blob): string {
  const previous = blobUrlCache.get(key);
  if (previous) {
    urlToBlobKey.delete(previous);
    URL.revokeObjectURL(previous);
  }
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(key, url);
  urlToBlobKey.set(url, key);
  return url;
}

export function getCachedBlobUrl(key: string): string | undefined {
  return blobUrlCache.get(key);
}

export function getBlobKeyForUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  return urlToBlobKey.get(url);
}

export function revokeBlobUrl(key: string): void {
  const existing = blobUrlCache.get(key);
  if (!existing) return;
  urlToBlobKey.delete(existing);
  blobUrlCache.delete(key);
  URL.revokeObjectURL(existing);
}

export function revokeAllBlobUrls(): void {
  for (const url of blobUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  blobUrlCache.clear();
  urlToBlobKey.clear();
}

export function createStickerBlobKey(): string {
  return `sticker:${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isValidTheme(val: unknown): val is AppTheme {
  return val === 'pastel' || val === 'minimal' || val === 'focus';
}

function isValidRole(val: unknown): val is WorkspaceRole {
  return typeof val === 'string' && ROLE_ORDER.includes(val as WorkspaceRole);
}

export function cleanupLegacyLocalStorageKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_LOCAL_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors
  }
}

export function loadOnboardingDone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = window.localStorage.getItem(LS_ONBOARDING_DONE_KEY);
    if (val === 'true') return true;
    if (val === 'false') return false;
    // One-time fallback read from legacy onboarding key
    const legacy = window.localStorage.getItem('lichhoc_onboarding_v1');
    if (legacy) {
      const parsed = JSON.parse(legacy) as { remembered?: boolean };
      return parsed?.remembered === true;
    }
    return false;
  } catch {
    return false;
  }
}

export function saveOnboardingState(role: WorkspaceRole, remembered: boolean): StorageResult {
  if (typeof window === 'undefined') return { ok: true };
  try {
    window.localStorage.setItem(LS_SCHEMA_VERSION_KEY, String(LOCAL_SCHEMA_VERSION));
    window.localStorage.setItem(LS_ACTIVE_ROLE_KEY, role);
    window.localStorage.setItem(LS_ONBOARDING_DONE_KEY, remembered ? 'true' : 'false');
    window.localStorage.removeItem('lichhoc_onboarding_v1');
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: formatStorageErrorMessage(err, 'trạng thái mở đầu'),
    };
  }
}

export function loadActiveRoleFromStorage(): WorkspaceRole | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LS_ACTIVE_ROLE_KEY);
    if (isValidRole(raw)) return raw;
    const legacyOnboarding = window.localStorage.getItem('lichhoc_onboarding_v1');
    if (legacyOnboarding) {
      const parsed = JSON.parse(legacyOnboarding) as { role?: unknown };
      if (isValidRole(parsed?.role)) return parsed.role;
    }
    return null;
  } catch {
    return null;
  }
}

export function loadUiSettings(): UiSettingsSnapshot {
  let fallbackTheme: AppTheme = 'pastel';
  let fallbackRole: WorkspaceRole = 'student';
  let fallbackPrefs = loadThemePreferences();
  let fallbackLocks = loadSubjectColorLocks();

  if (typeof window !== 'undefined') {
    try {
      const storedRole = loadActiveRoleFromStorage();
      if (storedRole) fallbackRole = storedRole;

      const legacyTheme = window.localStorage.getItem('lichhoc_theme_v1');
      if (isValidTheme(legacyTheme)) fallbackTheme = legacyTheme;

      const legacyUnified = window.localStorage.getItem('lichhoc_ui_settings_v1');
      if (legacyUnified) {
        const parsed = JSON.parse(legacyUnified) as Partial<UiSettingsSnapshot>;
        if (isValidTheme(parsed.themeId)) fallbackTheme = parsed.themeId;
        if (isValidRole(parsed.activeRole)) fallbackRole = parsed.activeRole;
        if (parsed.subjectColorLocks && typeof parsed.subjectColorLocks === 'object') {
          fallbackLocks = parsed.subjectColorLocks as SubjectColorLockMap;
        }
        fallbackPrefs = {
          presetId:
            parsed.presetId === null
              ? null
              : parsed.presetId && parsed.presetId in THEME_PRESETS
              ? parsed.presetId
              : fallbackPrefs.presetId,
          cardStyle: isValidCardStyle(parsed.cardStyle) ? parsed.cardStyle : fallbackPrefs.cardStyle,
          showPresetBackground:
            typeof parsed.showPresetBackground === 'boolean'
              ? parsed.showPresetBackground
              : fallbackPrefs.showPresetBackground,
          glassEnabled:
            typeof parsed.glassEnabled === 'boolean'
              ? parsed.glassEnabled
              : fallbackPrefs.glassEnabled,
          glassOpacity: clampGlassOpacity(
            typeof parsed.glassOpacity === 'number'
              ? parsed.glassOpacity
              : fallbackPrefs.glassOpacity ?? DEFAULT_GLASS_OPACITY
          ),
          glassByPreset:
            parsed.glassByPreset && typeof parsed.glassByPreset === 'object'
              ? parsed.glassByPreset
              : fallbackPrefs.glassByPreset,
        };
      }
    } catch {
      // ignore read errors
    }
  }

  const defaults: UiSettingsSnapshot = {
    schemaVersion: LOCAL_SCHEMA_VERSION,
    themeId: fallbackTheme,
    presetId: fallbackPrefs.presetId,
    cardStyle: fallbackPrefs.cardStyle || CARD_STYLE_ORDER[0],
    colorMode: 'light',
    wallpaperByMode: { ...DEFAULT_WALLPAPER_BY_MODE },
    overlayStrength: DEFAULT_OVERLAY_STRENGTH,
    glassEnabled: fallbackPrefs.glassEnabled ?? true,
    glassOpacity: clampGlassOpacity(fallbackPrefs.glassOpacity ?? DEFAULT_GLASS_OPACITY),
    glassByPreset: fallbackPrefs.glassByPreset ?? {},
    showPresetBackground: fallbackPrefs.showPresetBackground !== false,
    subjectColorLocks: fallbackLocks,
    notifications: normalizeNotificationSettings(DEFAULT_NOTIFICATION_SETTINGS),
    activeRole: fallbackRole,
    onboardingDone: loadOnboardingDone(),
  };

  if (typeof window === 'undefined') return defaults;

  try {
    const rawPrefs = window.localStorage.getItem(LS_UI_PREFS_KEY);
    if (!rawPrefs) return defaults;
    const parsed = JSON.parse(rawPrefs) as Partial<UiPrefsPayload>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const validPresetId =
      parsed.presetId && parsed.presetId in THEME_PRESETS
        ? (parsed.presetId as ThemePresetId)
        : null;

    const glassByPreset: Partial<Record<string, GlassConfig>> = {};
    if (parsed.glassByPreset && typeof parsed.glassByPreset === 'object') {
      for (const [k, v] of Object.entries(parsed.glassByPreset)) {
        if (v && typeof v === 'object' && typeof v.enabled === 'boolean') {
          glassByPreset[k] = {
            enabled: v.enabled,
            opacity: clampGlassOpacity(v.opacity),
          };
        }
      }
    }

    const parsedColorMode: ColorMode =
      parsed.colorMode === 'light' ||
      parsed.colorMode === 'dark' ||
      parsed.colorMode === 'system'
        ? parsed.colorMode
        : defaults.colorMode!;

    const rawWpByMode =
      parsed.wallpaperByMode && typeof parsed.wallpaperByMode === 'object'
        ? parsed.wallpaperByMode
        : null;
    const parsedWallpaperByMode: WallpaperByMode = {
      light:
        rawWpByMode && (rawWpByMode.light === null || typeof rawWpByMode.light === 'string')
          ? rawWpByMode.light
          : DEFAULT_WALLPAPER_BY_MODE.light,
      dark:
        rawWpByMode && (rawWpByMode.dark === null || typeof rawWpByMode.dark === 'string')
          ? rawWpByMode.dark
          : DEFAULT_WALLPAPER_BY_MODE.dark,
    };

    return {
      schemaVersion: LOCAL_SCHEMA_VERSION,
      themeId: isValidTheme(parsed.themeId) ? parsed.themeId : defaults.themeId,
      presetId: parsed.presetId === null ? null : validPresetId ?? defaults.presetId,
      cardStyle: isValidCardStyle(parsed.cardStyle) ? parsed.cardStyle : defaults.cardStyle,
      colorMode: parsedColorMode,
      wallpaperByMode: parsedWallpaperByMode,
      overlayStrength: clampOverlayStrength(
        typeof parsed.overlayStrength === 'number'
          ? parsed.overlayStrength
          : defaults.overlayStrength!
      ),
      glassEnabled:
        typeof parsed.glassEnabled === 'boolean' ? parsed.glassEnabled : defaults.glassEnabled,
      glassOpacity: clampGlassOpacity(
        typeof parsed.glassOpacity === 'number' ? parsed.glassOpacity : defaults.glassOpacity
      ),
      glassByPreset,
      showPresetBackground:
        typeof parsed.showPresetBackground === 'boolean'
          ? parsed.showPresetBackground
          : defaults.showPresetBackground,
      subjectColorLocks:
        parsed.subjectColorLocks && typeof parsed.subjectColorLocks === 'object'
          ? (parsed.subjectColorLocks as SubjectColorLockMap)
          : defaults.subjectColorLocks,
      notifications: normalizeNotificationSettings(parsed.notifications),
      activeRole: loadActiveRoleFromStorage() ?? defaults.activeRole,
      onboardingDone: loadOnboardingDone(),
    };
  } catch {
    return defaults;
  }
}

export function saveUiSettings(settings: Omit<UiSettingsSnapshot, 'onboardingDone'> & { onboardingDone?: boolean }): StorageResult {
  if (typeof window === 'undefined') return { ok: true };
  try {
    const uiPrefs: UiPrefsPayload = {
      themeId: settings.themeId,
      presetId: settings.presetId,
      cardStyle: settings.cardStyle,
      colorMode: settings.colorMode ?? 'light',
      wallpaperByMode: settings.wallpaperByMode ?? { ...DEFAULT_WALLPAPER_BY_MODE },
      overlayStrength: clampOverlayStrength(settings.overlayStrength ?? DEFAULT_OVERLAY_STRENGTH),
      glassEnabled: settings.glassEnabled,
      glassOpacity: clampGlassOpacity(settings.glassOpacity),
      glassByPreset: settings.glassByPreset,
      showPresetBackground: settings.showPresetBackground,
      subjectColorLocks: settings.subjectColorLocks,
      notifications: normalizeNotificationSettings(settings.notifications),
    };
    window.localStorage.setItem(LS_SCHEMA_VERSION_KEY, String(LOCAL_SCHEMA_VERSION));
    window.localStorage.setItem(LS_ACTIVE_ROLE_KEY, settings.activeRole);
    window.localStorage.setItem(LS_UI_PREFS_KEY, JSON.stringify(uiPrefs));
    if (typeof settings.onboardingDone === 'boolean') {
      window.localStorage.setItem(
        LS_ONBOARDING_DONE_KEY,
        settings.onboardingDone ? 'true' : 'false'
      );
    } else if (window.localStorage.getItem(LS_ONBOARDING_DONE_KEY) === null) {
      window.localStorage.setItem(LS_ONBOARDING_DONE_KEY, loadOnboardingDone() ? 'true' : 'false');
    }
    // Strictly keep ONLY the 4 tutornote.* keys in localStorage
    cleanupLegacyLocalStorageKeys();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: formatStorageErrorMessage(err, 'cài đặt giao diện'),
    };
  }
}

// --- Native zero-dependency IndexedDB wrapper for TutorNoteDB (v1) ---
let dbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

export function openLocalDb(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error('Trình duyệt không hỗ trợ hoặc đang chặn IndexedDB.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    } catch (err) {
      dbPromise = null;
      reject(err);
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      const requiredStores = [
        STORE_SCHEDULES,
        STORE_STUDENTS,
        STORE_ATTENDANCE_LOGS,
        STORE_INVOICES,
        STORE_MEDIA_BLOBS,
        STORE_AUDIO_ASSETS,
      ];
      for (const storeName of requiredStores) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id' });
        }
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Không thể mở cơ sở dữ liệu TutorNoteDB.'));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('Cơ sở dữ liệu TutorNoteDB đang bị khóa bởi tab khác.'));
    };
  });

  return dbPromise;
}

function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Lỗi đọc store ${storeName}.`));
  });
}

function readById<T>(db: IDBDatabase, storeName: string, id: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error(`Lỗi đọc bản ghi ${id}.`));
  });
}

function putRecord<T>(db: IDBDatabase, storeName: string, record: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Lỗi ghi store ${storeName}.`));
    tx.onabort = () => reject(tx.error ?? new Error(`Giao dịch ghi ${storeName} bị hủy.`));
    tx.objectStore(storeName).put(record);
  });
}

function deleteRecord(db: IDBDatabase, storeName: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Lỗi xóa bản ghi ${id}.`));
    tx.onabort = () => reject(tx.error ?? new Error(`Giao dịch xóa ${id} bị hủy.`));
    tx.objectStore(storeName).delete(id);
  });
}

// Attempt one-time copy from the previous DB name (lichhoc_local_db) into TutorNoteDB if present
async function tryMigrateFromLegacyIdb(targetDb: IDBDatabase): Promise<boolean> {
  if (!isIndexedDBAvailable()) return false;
  try {
    const databasesApi = (window.indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string }>>;
    }).databases;
    if (typeof databasesApi === 'function') {
      const list = await databasesApi.call(window.indexedDB);
      if (!list.some((info) => info?.name === LEGACY_IDB_NAME)) {
        return false;
      }
    } else {
      return false;
    }

    const legacyDb = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = window.indexedDB.open(LEGACY_IDB_NAME, 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    const stores = [
      STORE_SCHEDULES,
      STORE_STUDENTS,
      STORE_ATTENDANCE_LOGS,
      STORE_INVOICES,
      STORE_MEDIA_BLOBS,
    ];
    let copiedAny = false;
    for (const storeName of stores) {
      if (!legacyDb.objectStoreNames.contains(storeName)) continue;
      const rows = await readAllFromStore<Record<string, unknown>>(legacyDb, storeName);
      if (rows.length === 0) continue;
      copiedAny = true;
      await new Promise<void>((resolve, reject) => {
        const tx = targetDb.transaction(storeName, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        const target = tx.objectStore(storeName);
        for (const row of rows) {
          target.put(row);
        }
      });
    }
    legacyDb.close();
    return copiedAny;
  } catch {
    return false;
  }
}

// --- Media Blob CRUD ---
export async function saveMediaBlob(
  id: string,
  kind: 'wallpaper' | 'sticker',
  blob: Blob,
  meta?: { opacity?: number; blur?: number }
): Promise<StorageResult<{ id: string; objectUrl: string; sizeKB: number }>> {
  try {
    const db = await openLocalDb();
    const record: MediaBlobRecord = {
      id,
      kind,
      blob,
      mime: blob.type || 'image/webp',
      size: blob.size,
      updatedAt: new Date().toISOString(),
      ...(meta ? { meta } : {}),
    };
    await putRecord(db, STORE_MEDIA_BLOBS, record);
    const objectUrl = registerBlobUrl(id, blob);
    return {
      ok: true,
      data: {
        id,
        objectUrl,
        sizeKB: Math.max(1, Math.round(blob.size / 1024)),
      },
    };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: formatStorageErrorMessage(err, kind === 'wallpaper' ? 'ảnh nền' : 'sticker'),
    };
  }
}

export async function updateWallpaperBlobMeta(
  opacity: number,
  blur: number
): Promise<StorageResult> {
  try {
    const db = await openLocalDb();
    const existing = await readById<MediaBlobRecord>(db, STORE_MEDIA_BLOBS, WALLPAPER_BLOB_ID);
    if (!existing) return { ok: true };
    const updated: MediaBlobRecord = {
      ...existing,
      updatedAt: new Date().toISOString(),
      meta: {
        opacity: clampWallpaperOpacity(opacity),
        blur: clampWallpaperBlur(blur),
      },
    };
    await putRecord(db, STORE_MEDIA_BLOBS, updated);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: formatStorageErrorMessage(err, 'thông số ảnh nền'),
    };
  }
}

export async function getMediaBlob(id: string): Promise<MediaBlobRecord | null> {
  try {
    const db = await openLocalDb();
    return (await readById<MediaBlobRecord>(db, STORE_MEDIA_BLOBS, id)) ?? null;
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(id: string): Promise<StorageResult> {
  try {
    const db = await openLocalDb();
    await deleteRecord(db, STORE_MEDIA_BLOBS, id);
    revokeBlobUrl(id);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: formatStorageErrorMessage(err, 'tệp ảnh'),
    };
  }
}

// --- Audio Asset CRUD (TutorNoteDB v2 store: audioAssets, <= 2MB limit) ---
export function createAudioAssetId(source: 'upload' | 'recording'): string {
  const prefix = source === 'recording' ? 'rec' : 'aud';
  return `${prefix}:${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function toAudioAssetMeta(rec: AudioAssetRecord): AudioAssetMeta {
  return {
    id: rec.id,
    name: rec.name,
    mime: rec.mime,
    size: rec.size,
    ...(typeof rec.durationMs === 'number' ? { durationMs: rec.durationMs } : {}),
    source: rec.source,
    updatedAt: rec.updatedAt,
  };
}

export async function saveAudioAssetRecord(params: {
  id?: string;
  name: string;
  blob: Blob;
  source: 'upload' | 'recording';
  durationMs?: number;
}): Promise<StorageResult<AudioAssetMeta>> {
  const mime = (params.blob.type || 'audio/webm').toLowerCase();
  if (!mime.startsWith('audio/')) {
    return {
      ok: false,
      error: 'Chỉ hỗ trợ tệp âm thanh hợp lệ (MP3, WAV, OGG, M4A, WebM).',
    };
  }
  if (params.blob.size <= 0) {
    return {
      ok: false,
      error: 'Tệp âm thanh rỗng hoặc không hợp lệ.',
    };
  }
  if (params.blob.size > MAX_AUDIO_ASSET_BYTES) {
    return {
      ok: false,
      error: `Tệp âm thanh vượt giới hạn 2 MB (hiện tại ${(params.blob.size / (1024 * 1024)).toFixed(2)} MB). Vui lòng chọn tệp nhẹ hơn hoặc ghi âm ngắn hơn.`,
    };
  }

  try {
    const db = await openLocalDb();
    const record: AudioAssetRecord = {
      id: params.id || createAudioAssetId(params.source),
      name: params.name.trim() || (params.source === 'recording' ? 'Ghi âm ngắn' : 'Âm thanh riêng'),
      mime,
      size: params.blob.size,
      ...(typeof params.durationMs === 'number' ? { durationMs: Math.round(params.durationMs) } : {}),
      source: params.source,
      blob: params.blob,
      updatedAt: new Date().toISOString(),
    };
    await putRecord(db, STORE_AUDIO_ASSETS, record);
    return { ok: true, data: toAudioAssetMeta(record) };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: formatStorageErrorMessage(err, 'tệp âm thanh'),
    };
  }
}

export async function listAudioAssetMetas(): Promise<AudioAssetMeta[]> {
  try {
    const db = await openLocalDb();
    const rows = await readAllFromStore<AudioAssetRecord>(db, STORE_AUDIO_ASSETS);
    return rows
      .filter((r) => Boolean(r && typeof r.id === 'string' && r.blob))
      .map(toAudioAssetMeta)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function getAudioAssetBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openLocalDb();
    const rec = await readById<AudioAssetRecord>(db, STORE_AUDIO_ASSETS, id);
    return rec?.blob ?? null;
  } catch {
    return null;
  }
}

export async function deleteAudioAssetRecord(id: string): Promise<StorageResult> {
  try {
    const db = await openLocalDb();
    await deleteRecord(db, STORE_AUDIO_ASSETS, id);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: formatStorageErrorMessage(err, 'tệp âm thanh'),
    };
  }
}

export async function compressAndSaveWallpaper(
  file: File,
  opacity: number,
  blur: number
): Promise<StorageResult<{ wallpaper: WallpaperConfig; sizeKB: number }>> {
  const compressed = await compressWallpaperToBlob(file);
  if (!compressed.ok || !compressed.blob) {
    return {
      ok: false,
      error: compressed.error || 'Không thể nén ảnh nền.',
    };
  }

  const safeOpacity = clampWallpaperOpacity(opacity);
  const safeBlur = clampWallpaperBlur(blur);
  const saved = await saveMediaBlob(WALLPAPER_BLOB_ID, 'wallpaper', compressed.blob, {
    opacity: safeOpacity,
    blur: safeBlur,
  });

  if (!saved.ok || !saved.data) {
    return {
      ok: false,
      quotaExceeded: saved.quotaExceeded,
      error: saved.error || 'Không thể lưu ảnh nền vào TutorNoteDB.',
    };
  }

  return {
    ok: true,
    data: {
      wallpaper: {
        dataUrl: saved.data.objectUrl,
        opacity: safeOpacity,
        blur: safeBlur,
        blobKey: WALLPAPER_BLOB_ID,
      },
      sizeKB: saved.data.sizeKB,
    },
  };
}

export async function compressAndSaveModeWallpaper(
  file: File,
  targetModes: EffectiveColorMode[]
): Promise<StorageResult<{ blobKey: string; objectUrl: string; sizeKB: number }>> {
  const compressed = await compressWallpaperToBlob(file);
  if (!compressed.ok || !compressed.blob) {
    return {
      ok: false,
      error: compressed.error || 'Không thể nén ảnh nền.',
    };
  }

  let primaryKey = WALLPAPER_LIGHT_BLOB_ID;
  let primaryUrl = '';
  let sizeKB = Math.max(1, Math.round(compressed.blob.size / 1024));

  for (const mode of targetModes) {
    const blobKey = mode === 'dark' ? WALLPAPER_DARK_BLOB_ID : WALLPAPER_LIGHT_BLOB_ID;
    const saved = await saveMediaBlob(blobKey, 'wallpaper', compressed.blob, {
      opacity: 100,
      blur: 0,
    });
    if (!saved.ok || !saved.data) {
      return {
        ok: false,
        quotaExceeded: saved.quotaExceeded,
        error: saved.error || 'Không thể lưu ảnh nền vào TutorNoteDB.',
      };
    }
    primaryKey = blobKey;
    primaryUrl = saved.data.objectUrl;
    sizeKB = saved.data.sizeKB;
  }

  return {
    ok: true,
    data: { blobKey: primaryKey, objectUrl: primaryUrl, sizeKB },
  };
}

export async function loadModeWallpaperBlobUrls(): Promise<Partial<Record<string, string>>> {
  const out: Partial<Record<string, string>> = {};
  for (const key of [WALLPAPER_LIGHT_BLOB_ID, WALLPAPER_DARK_BLOB_ID, WALLPAPER_BLOB_ID]) {
    const rec = await getMediaBlob(key);
    if (rec?.blob) {
      out[key] = registerBlobUrl(key, rec.blob);
    }
  }
  return out;
}

export async function compressAndSaveSticker(
  file: File
): Promise<StorageResult<{ stickerKey: string; objectUrl: string; sizeKB: number }>> {
  const compressed = await compressStickerToBlob(file);
  if (!compressed.ok || !compressed.blob) {
    return {
      ok: false,
      error: compressed.error || 'Không thể nén sticker.',
    };
  }

  const stickerKey = createStickerBlobKey();
  const saved = await saveMediaBlob(stickerKey, 'sticker', compressed.blob);
  if (!saved.ok || !saved.data) {
    return {
      ok: false,
      quotaExceeded: saved.quotaExceeded,
      error: saved.error || 'Không thể lưu sticker vào TutorNoteDB.',
    };
  }

  return {
    ok: true,
    data: {
      stickerKey,
      objectUrl: saved.data.objectUrl,
      sizeKB: saved.data.sizeKB,
    },
  };
}

// --- Normalize & persist full workspace across 4 relational IndexedDB stores ---
function buildNormalizedRecords(state: ScheduleState) {
  const now = new Date().toISOString();

  const meta: WorkspaceMetaRecord = {
    id: WORKSPACE_META_ID,
    schemaVersion: LOCAL_SCHEMA_VERSION,
    activeRole: state.activeRole,
    activeCategories: state.activeCategories,
    hideCancelled: Boolean(state.hideCancelled),
    isSampleData: Boolean(state.isSampleData),
    updatedAt: now,
  };

  const eventRecords: Array<Record<string, unknown>> = [];
  const studentMap = new Map<string, StudentStoreRecord>();
  const attendanceRecords: AttendanceLogRecord[] = [];

  for (const profile of state.tuitionProfiles ?? []) {
    studentMap.set(`profile:${profile.id}`, {
      id: `profile:${profile.id}`,
      kind: 'tuition_profile',
      profile,
      updatedAt: now,
    });
  }

  for (const ev of state.events) {
    const resolvedBlobKey = ev.customStickerId || getBlobKeyForUrl(ev.customSticker);
    const storedEvent: ScheduleEvent = {
      ...ev,
      customStickerId: resolvedBlobKey || undefined,
      customSticker: resolvedBlobKey
        ? undefined
        : isSafeImageDataUrl(ev.customSticker)
        ? ev.customSticker
        : undefined,
    };
    eventRecords.push(storedEvent as unknown as Record<string, unknown>);

    if (ev.sessionAttendance) {
      attendanceRecords.push({
        id: `session:${ev.id}`,
        eventId: ev.id,
        date: ev.date,
        kind: 'session',
        status: ev.sessionAttendance,
        updatedAt: now,
      });
    }

    if (ev.studentProgressStatus) {
      attendanceRecords.push({
        id: `progress:${ev.id}`,
        eventId: ev.id,
        date: ev.date,
        kind: 'student_progress',
        status: ev.studentProgressStatus,
        updatedAt: now,
      });
    }

    for (const s of ev.students ?? []) {
      const sKey = `student:${s.id}`;
      if (!studentMap.has(sKey)) {
        studentMap.set(sKey, {
          id: sKey,
          kind: 'event_student',
          name: s.name,
          eventId: ev.id,
          updatedAt: now,
        });
      }
      attendanceRecords.push({
        id: `student:${ev.id}:${s.id}`,
        eventId: ev.id,
        date: ev.date,
        kind: 'student',
        studentId: s.id,
        status: s.attendance,
        updatedAt: now,
      });
    }
  }

  const billingSettings: BillingSettingsRecord = {
    id: BILLING_SETTINGS_ID,
    chargeUnexcused: Boolean(state.chargeUnexcused),
    bankInfo: state.bankInfo ? { ...DEFAULT_BANK_INFO, ...state.bankInfo } : { ...DEFAULT_BANK_INFO },
    updatedAt: now,
  };

  const invoiceRecords: InvoicePaidRecord[] = Object.entries(state.invoicePaidMap ?? {}).map(
    ([id, paid]) => ({
      id,
      paid: Boolean(paid),
      updatedAt: now,
    })
  );

  return {
    meta,
    eventRecords,
    studentRecords: Array.from(studentMap.values()),
    attendanceRecords,
    billingSettings,
    invoiceRecords,
  };
}

export async function saveWorkspaceToDb(state: ScheduleState): Promise<StorageResult> {
  try {
    const db = await openLocalDb();
    const {
      meta,
      eventRecords,
      studentRecords,
      attendanceRecords,
      billingSettings,
      invoiceRecords,
    } = buildNormalizedRecords(state);

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [STORE_SCHEDULES, STORE_STUDENTS, STORE_ATTENDANCE_LOGS, STORE_INVOICES],
        'readwrite'
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Không thể lưu dữ liệu vào TutorNoteDB.'));
      tx.onabort = () => reject(tx.error ?? new Error('Giao dịch lưu TutorNoteDB bị hủy.'));

      const schedulesStore = tx.objectStore(STORE_SCHEDULES);
      schedulesStore.clear();
      schedulesStore.put(meta);
      for (const rec of eventRecords) {
        schedulesStore.put(rec);
      }

      const studentsStore = tx.objectStore(STORE_STUDENTS);
      studentsStore.clear();
      for (const rec of studentRecords) {
        studentsStore.put(rec);
      }

      const attendanceStore = tx.objectStore(STORE_ATTENDANCE_LOGS);
      attendanceStore.clear();
      for (const rec of attendanceRecords) {
        attendanceStore.put(rec);
      }

      const invoicesStore = tx.objectStore(STORE_INVOICES);
      invoicesStore.clear();
      invoicesStore.put(billingSettings);
      for (const rec of invoiceRecords) {
        invoicesStore.put(rec);
      }
    });

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: formatStorageErrorMessage(err, 'lịch học'),
    };
  }
}

export async function pruneOrphanedStickerBlobs(events: ScheduleEvent[]): Promise<void> {
  try {
    const db = await openLocalDb();
    const allBlobs = await readAllFromStore<MediaBlobRecord>(db, STORE_MEDIA_BLOBS);
    const activeStickerIds = new Set<string>();
    for (const ev of events) {
      if (ev.customStickerId) activeStickerIds.add(ev.customStickerId);
      const fromUrl = getBlobKeyForUrl(ev.customSticker);
      if (fromUrl) activeStickerIds.add(fromUrl);
    }

    const orphanIds = allBlobs
      .filter((item) => item.kind === 'sticker' && !activeStickerIds.has(item.id))
      .map((item) => item.id);

    if (orphanIds.length === 0) return;

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA_BLOBS, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      const store = tx.objectStore(STORE_MEDIA_BLOBS);
      for (const id of orphanIds) {
        store.delete(id);
      }
    });

    for (const id of orphanIds) {
      revokeBlobUrl(id);
    }
  } catch {
    // Non-fatal cleanup
  }
}

export async function clearAllDbStores(): Promise<StorageResult> {
  try {
    const db = await openLocalDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [
          STORE_SCHEDULES,
          STORE_STUDENTS,
          STORE_ATTENDANCE_LOGS,
          STORE_INVOICES,
          STORE_MEDIA_BLOBS,
          STORE_AUDIO_ASSETS,
        ],
        'readwrite'
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Không thể xóa dữ liệu TutorNoteDB.'));
      tx.objectStore(STORE_SCHEDULES).clear();
      tx.objectStore(STORE_STUDENTS).clear();
      tx.objectStore(STORE_ATTENDANCE_LOGS).clear();
      tx.objectStore(STORE_INVOICES).clear();
      tx.objectStore(STORE_MEDIA_BLOBS).clear();
      tx.objectStore(STORE_AUDIO_ASSETS).clear();
    });
    revokeAllBlobUrls();
    cleanupLegacyLocalStorageKeys();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: formatStorageErrorMessage(err, 'dữ liệu cục bộ'),
    };
  }
}

// --- Convert imported/legacy dataUrls into IndexedDB Blobs ---
export async function persistIncomingWallpaper(
  incoming: WallpaperConfig | null | undefined
): Promise<StorageResult<WallpaperConfig | null>> {
  if (!incoming) {
    await deleteMediaBlob(WALLPAPER_BLOB_ID);
    return { ok: true, data: null };
  }
  const opacity = clampWallpaperOpacity(incoming.opacity);
  const blur = clampWallpaperBlur(incoming.blur);

  if (incoming.blobKey === WALLPAPER_BLOB_ID && getCachedBlobUrl(WALLPAPER_BLOB_ID)) {
    const metaRes = await updateWallpaperBlobMeta(opacity, blur);
    if (!metaRes.ok) {
      return { ok: false, quotaExceeded: metaRes.quotaExceeded, error: metaRes.error };
    }
    return {
      ok: true,
      data: {
        dataUrl: getCachedBlobUrl(WALLPAPER_BLOB_ID)!,
        opacity,
        blur,
        blobKey: WALLPAPER_BLOB_ID,
      },
    };
  }

  const blob = dataUrlToBlob(incoming.dataUrl);
  if (!blob) {
    return { ok: false, error: 'Định dạng ảnh nền không hợp lệ.' };
  }

  const saved = await saveMediaBlob(WALLPAPER_BLOB_ID, 'wallpaper', blob, { opacity, blur });
  if (!saved.ok || !saved.data) {
    return { ok: false, quotaExceeded: saved.quotaExceeded, error: saved.error };
  }

  return {
    ok: true,
    data: {
      dataUrl: saved.data.objectUrl,
      opacity,
      blur,
      blobKey: WALLPAPER_BLOB_ID,
    },
  };
}

export async function persistIncomingStickerDataUrls(
  events: ScheduleEvent[]
): Promise<{ events: ScheduleEvent[]; failedCount: number; error?: string; quotaExceeded?: boolean }> {
  const nextEvents: ScheduleEvent[] = [];
  let failedCount = 0;
  let lastError: string | undefined;
  let hitQuota = false;

  for (const ev of events) {
    if (!ev.customSticker || !isSafeImageDataUrl(ev.customSticker)) {
      nextEvents.push(ev);
      continue;
    }
    const blob = dataUrlToBlob(ev.customSticker);
    if (!blob) {
      nextEvents.push({ ...ev, customSticker: undefined, customStickerId: undefined });
      failedCount += 1;
      continue;
    }
    const stickerKey = ev.customStickerId || createStickerBlobKey();
    const saved = await saveMediaBlob(stickerKey, 'sticker', blob);
    if (!saved.ok || !saved.data) {
      failedCount += 1;
      lastError = saved.error;
      if (saved.quotaExceeded) hitQuota = true;
      nextEvents.push({ ...ev, customSticker: undefined, customStickerId: undefined });
      continue;
    }
    nextEvents.push({
      ...ev,
      customStickerId: stickerKey,
      customSticker: saved.data.objectUrl,
    });
  }

  return { events: nextEvents, failedCount, error: lastError, quotaExceeded: hitQuota };
}

// --- Hydrate workspace from TutorNoteDB (with one-time migration from legacy DB/localStorage) ---
export async function hydrateWorkspace(): Promise<HydratedWorkspaceResult> {
  const emptyState: ScheduleState = {
    ...createInitialState(),
    tuitionProfiles: [],
    chargeUnexcused: false,
    invoicePaidMap: {},
    bankInfo: { ...DEFAULT_BANK_INFO },
    isSampleData: false,
  };

  if (typeof window === 'undefined') {
    return { state: emptyState, wallpaper: null, migratedFromLegacy: false, usingIndexedDB: false };
  }

  let db: IDBDatabase;
  try {
    db = await openLocalDb();
  } catch (err) {
    // Graceful fallback if browser blocks IndexedDB (e.g. strict private browsing)
    const legacyState = loadLegacyScheduleState();
    const legacyWallpaper = loadLegacyWallpaperConfig();
    return {
      state: {
        ...emptyState,
        ...legacyState,
        tuitionProfiles: Array.isArray(legacyState.tuitionProfiles)
          ? legacyState.tuitionProfiles
          : [],
        bankInfo: legacyState.bankInfo
          ? { ...DEFAULT_BANK_INFO, ...legacyState.bankInfo }
          : { ...DEFAULT_BANK_INFO },
      },
      wallpaper: legacyWallpaper,
      migratedFromLegacy: false,
      usingIndexedDB: false,
      storageWarning:
        'Trình duyệt đang chặn IndexedDB (ví dụ chế độ ẩn danh). Dữ liệu sẽ chỉ lưu tạm trong phiên hiện tại — hãy xuất JSON sao lưu trước khi đóng tab.',
    };
  }

  try {
    let existingMeta = await readById<WorkspaceMetaRecord>(
      db,
      STORE_SCHEDULES,
      WORKSPACE_META_ID
    );
    let migratedFromLegacy = false;

    // 1. One-time migrate from previous IndexedDB name (lichhoc_local_db) into TutorNoteDB
    if (!existingMeta) {
      const migratedIdb = await tryMigrateFromLegacyIdb(db);
      if (migratedIdb) {
        migratedFromLegacy = true;
        existingMeta = await readById<WorkspaceMetaRecord>(
          db,
          STORE_SCHEDULES,
          WORKSPACE_META_ID
        );
      }
    }

    const hasLegacySchedule = Boolean(window.localStorage.getItem(LEGACY_SCHEDULE_STORAGE_KEY));
    const hasLegacyWallpaper = Boolean(window.localStorage.getItem(LEGACY_WALLPAPER_STORAGE_KEY));

    // 2. One-time migrate from legacy localStorage into TutorNoteDB
    if (!existingMeta && (hasLegacySchedule || hasLegacyWallpaper)) {
      const legacyState = loadLegacyScheduleState();
      const legacyWallpaper = loadLegacyWallpaperConfig();

      let storageWarning: string | undefined;
      let migratedWallpaper: WallpaperConfig | null = null;
      if (legacyWallpaper) {
        const wpRes = await persistIncomingWallpaper(legacyWallpaper);
        if (wpRes.ok && wpRes.data) {
          migratedWallpaper = wpRes.data;
        } else {
          storageWarning = wpRes.error;
        }
      }

      const stickerRes = await persistIncomingStickerDataUrls(legacyState.events ?? []);
      if (stickerRes.error && !storageWarning) {
        storageWarning = stickerRes.error;
      }

      const hydratedState: ScheduleState = {
        version: SCHEMA_VERSION,
        events: stickerRes.events,
        activeRole: legacyState.activeRole ?? loadActiveRoleFromStorage() ?? 'student',
        activeCategories: legacyState.activeCategories ?? {
          official: true,
          extra: true,
          self_study: true,
        },
        hideCancelled: Boolean(legacyState.hideCancelled),
        tuitionProfiles: Array.isArray(legacyState.tuitionProfiles)
          ? legacyState.tuitionProfiles
          : [],
        chargeUnexcused: Boolean(legacyState.chargeUnexcused),
        invoicePaidMap: legacyState.invoicePaidMap ?? {},
        bankInfo: legacyState.bankInfo
          ? { ...DEFAULT_BANK_INFO, ...legacyState.bankInfo }
          : { ...DEFAULT_BANK_INFO },
        isSampleData: Boolean(legacyState.isSampleData),
      };

      const saved = await saveWorkspaceToDb(hydratedState);
      if (saved.ok) {
        cleanupLegacyLocalStorageKeys();
      } else {
        storageWarning = saved.error;
      }

      return {
        state: hydratedState,
        wallpaper: migratedWallpaper,
        migratedFromLegacy: true,
        usingIndexedDB: true,
        storageWarning,
      };
    }

    // Ensure localStorage only keeps the 4 tutornote.* keys
    cleanupLegacyLocalStorageKeys();

    // Default empty state on fresh browser
    if (!existingMeta) {
      return {
        state: emptyState,
        wallpaper: null,
        migratedFromLegacy,
        usingIndexedDB: true,
      };
    }

    const [rawSchedules, rawStudents, rawInvoices, rawBlobs] = await Promise.all([
      readAllFromStore<Record<string, unknown>>(db, STORE_SCHEDULES),
      readAllFromStore<StudentStoreRecord>(db, STORE_STUDENTS),
      readAllFromStore<BillingSettingsRecord | InvoicePaidRecord>(db, STORE_INVOICES),
      readAllFromStore<MediaBlobRecord>(db, STORE_MEDIA_BLOBS),
    ]);

    const blobMap = new Map<string, MediaBlobRecord>();
    for (const rec of rawBlobs) {
      blobMap.set(rec.id, rec);
    }

    let wallpaper: WallpaperConfig | null = null;
    const wpBlob = blobMap.get(WALLPAPER_BLOB_ID);
    if (wpBlob && wpBlob.blob) {
      wallpaper = {
        dataUrl: registerBlobUrl(WALLPAPER_BLOB_ID, wpBlob.blob),
        opacity: clampWallpaperOpacity(wpBlob.meta?.opacity ?? 14),
        blur: clampWallpaperBlur(wpBlob.meta?.blur ?? 2),
        blobKey: WALLPAPER_BLOB_ID,
      };
    }

    const events: ScheduleEvent[] = [];
    for (const rec of rawSchedules) {
      if (rec.id === WORKSPACE_META_ID) continue;
      const ev = rec as unknown as ScheduleEvent;
      if (!ev || typeof ev.id !== 'string' || typeof ev.title !== 'string') continue;
      let resolvedSticker = ev.customSticker;
      if (ev.customStickerId) {
        const stickerBlob = blobMap.get(ev.customStickerId);
        if (stickerBlob?.blob) {
          resolvedSticker = registerBlobUrl(ev.customStickerId, stickerBlob.blob);
        }
      }
      events.push({
        ...ev,
        customSticker: resolvedSticker,
      });
    }

    const tuitionProfiles: TuitionProfile[] = [];
    for (const rec of rawStudents) {
      if (rec.kind === 'tuition_profile' && rec.profile) {
        tuitionProfiles.push(rec.profile);
      }
    }

    let chargeUnexcused = false;
    let bankInfo: BankInfo = { ...DEFAULT_BANK_INFO };
    const invoicePaidMap: Record<string, boolean> = {};
    for (const rec of rawInvoices) {
      if (rec.id === BILLING_SETTINGS_ID) {
        const bs = rec as BillingSettingsRecord;
        chargeUnexcused = Boolean(bs.chargeUnexcused);
        bankInfo = bs.bankInfo ? { ...DEFAULT_BANK_INFO, ...bs.bankInfo } : { ...DEFAULT_BANK_INFO };
      } else {
        const inv = rec as InvoicePaidRecord;
        invoicePaidMap[inv.id] = Boolean(inv.paid);
      }
    }

    return {
      state: {
        version: SCHEMA_VERSION,
        events,
        activeRole: existingMeta.activeRole ?? loadActiveRoleFromStorage() ?? 'student',
        activeCategories: existingMeta.activeCategories ?? {
          official: true,
          extra: true,
          self_study: true,
        },
        hideCancelled: Boolean(existingMeta.hideCancelled),
        tuitionProfiles,
        chargeUnexcused,
        invoicePaidMap,
        bankInfo,
        isSampleData: Boolean(existingMeta.isSampleData),
      },
      wallpaper,
      migratedFromLegacy,
      usingIndexedDB: true,
    };
  } catch (err) {
    return {
      state: emptyState,
      wallpaper: null,
      migratedFromLegacy: false,
      usingIndexedDB: true,
      storageWarning: formatStorageErrorMessage(err, 'dữ liệu TutorNoteDB'),
    };
  }
}

// --- Portable JSON Backup Export resolution (Blob -> base64 dataURL only when requested) ---
export async function resolveBackupPayloadForExport(
  state: ScheduleState,
  wallpaper: WallpaperConfig | null,
  options: { includeWallpaper: boolean; includeCustomStickers: boolean }
): Promise<{ state: ScheduleState; wallpaper: WallpaperConfig | null }> {
  let resolvedWallpaper: WallpaperConfig | null = null;
  if (options.includeWallpaper && wallpaper) {
    if (isSafeImageDataUrl(wallpaper.dataUrl)) {
      resolvedWallpaper = {
        dataUrl: wallpaper.dataUrl,
        opacity: clampWallpaperOpacity(wallpaper.opacity),
        blur: clampWallpaperBlur(wallpaper.blur),
      };
    } else {
      const wpRecord = await getMediaBlob(wallpaper.blobKey || WALLPAPER_BLOB_ID);
      if (wpRecord?.blob) {
        const dataUrl = await blobToDataUrl(wpRecord.blob);
        resolvedWallpaper = {
          dataUrl,
          opacity: clampWallpaperOpacity(wallpaper.opacity),
          blur: clampWallpaperBlur(wallpaper.blur),
        };
      }
    }
  }

  const resolvedEvents: ScheduleEvent[] = [];
  for (const ev of state.events) {
    if (!options.includeCustomStickers) {
      if (!ev.customSticker && !ev.customStickerId) {
        resolvedEvents.push(ev);
      } else {
        const { customSticker: _cs, customStickerId: _cid, ...rest } = ev;
        resolvedEvents.push(rest);
      }
      continue;
    }

    if (isSafeImageDataUrl(ev.customSticker)) {
      resolvedEvents.push({ ...ev, customStickerId: undefined });
      continue;
    }

    const blobKey = ev.customStickerId || getBlobKeyForUrl(ev.customSticker);
    if (blobKey) {
      const stickerRec = await getMediaBlob(blobKey);
      if (stickerRec?.blob) {
        const dataUrl = await blobToDataUrl(stickerRec.blob);
        resolvedEvents.push({
          ...ev,
          customSticker: dataUrl,
          customStickerId: undefined,
        });
        continue;
      }
    }

    const { customSticker: _cs, customStickerId: _cid, ...rest } = ev;
    resolvedEvents.push(rest);
  }

  return {
    state: { ...state, events: resolvedEvents },
    wallpaper: resolvedWallpaper,
  };
}

// --- TutorNote JSON Backup & Restore v1 (Export stats, strict validation, diff preview, merge/replace) ---

export interface StoreCountsSummary {
  schedules: number;
  students: number;
  attendanceLogs: number;
  invoices: number;
  mediaBlobCount: number;
  mediaBlobBytes: number;
  audioAssetCount: number;
  audioAssetBytes: number;
}

export interface BackupMediaWallpaper {
  dataUrl: string;
  opacity: number;
  blur: number;
  mime?: string;
}

export interface BackupMediaSticker {
  id: string;
  dataUrl: string;
  mime?: string;
}

export interface BackupMediaAudioAsset {
  id: string;
  name: string;
  mime: string;
  durationMs?: number;
  source: 'upload' | 'recording';
  dataUrl: string;
}

export interface TutorNoteBackupFile {
  schemaVersion: number;
  exportedAt: string;
  uiPrefs: UiPrefsPayload & {
    activeRole?: WorkspaceRole;
    activeCategories?: Record<ScheduleCategory, boolean>;
    hideCancelled?: boolean;
  };
  data: {
    schedules: ScheduleEvent[];
    students: StudentStoreRecord[];
    attendanceLogs: AttendanceLogRecord[];
    invoices: Array<BillingSettingsRecord | InvoicePaidRecord>;
  };
  media?: {
    wallpaper?: BackupMediaWallpaper | null;
    stickers?: BackupMediaSticker[];
    audioAssets?: BackupMediaAudioAsset[];
  };
}

export interface BackupDiffRow {
  key: 'schedules' | 'students' | 'attendanceLogs' | 'invoices';
  label: string;
  current: number;
  incoming: number;
  added: number;
  duplicate: number;
}

export interface BackupDiffSummary {
  rows: BackupDiffRow[];
  totalCurrent: number;
  totalIncoming: number;
  totalAdded: number;
  totalDuplicate: number;
}

export interface TutorNoteBackupParseResult {
  ok: boolean;
  error?: string;
  backup?: TutorNoteBackupFile;
  skippedInvalidSchedules: number;
  hasWallpaper: boolean;
  stickerCount: number;
  audioAssetCount: number;
}

export interface ApplyBackupImportResult {
  ok: boolean;
  state: ScheduleState;
  wallpaper: WallpaperConfig | null;
  uiSettings: UiSettingsSnapshot | null;
  audioAssets?: AudioAssetMeta[];
  addedTotal: number;
  updatedTotal: number;
  warning?: string;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function computeStoreCountsFromState(
  state: ScheduleState,
  wallpaper: WallpaperConfig | null,
  mediaStats?: { count: number; bytes: number },
  audioStats?: { count: number; bytes: number }
): StoreCountsSummary {
  const normalized = buildNormalizedRecords(state);
  const invoiceCount = normalized.invoiceRecords.length;
  let fallbackCount = wallpaper ? 1 : 0;
  let fallbackBytes = 0;

  if (wallpaper?.dataUrl && isSafeImageDataUrl(wallpaper.dataUrl)) {
    fallbackBytes += Math.round((wallpaper.dataUrl.length * 3) / 4);
  }
  const seenStickers = new Set<string>();
  for (const ev of state.events) {
    if (ev.customSticker && isSafeImageDataUrl(ev.customSticker)) {
      if (!seenStickers.has(ev.customSticker)) {
        seenStickers.add(ev.customSticker);
        fallbackCount += 1;
        fallbackBytes += Math.round((ev.customSticker.length * 3) / 4);
      }
    } else if (ev.customStickerId && !seenStickers.has(ev.customStickerId)) {
      seenStickers.add(ev.customStickerId);
      fallbackCount += 1;
    }
  }

  return {
    schedules: normalized.eventRecords.length,
    students: normalized.studentRecords.length,
    attendanceLogs: normalized.attendanceRecords.length,
    invoices: invoiceCount,
    mediaBlobCount: mediaStats ? mediaStats.count : fallbackCount,
    mediaBlobBytes: mediaStats ? mediaStats.bytes : fallbackBytes,
    audioAssetCount: audioStats ? audioStats.count : 0,
    audioAssetBytes: audioStats ? audioStats.bytes : 0,
  };
}

export async function getDbBackupStats(
  state: ScheduleState,
  wallpaper: WallpaperConfig | null
): Promise<StoreCountsSummary> {
  try {
    const db = await openLocalDb();
    const [rawBlobs, rawAudios] = await Promise.all([
      readAllFromStore<MediaBlobRecord>(db, STORE_MEDIA_BLOBS),
      readAllFromStore<AudioAssetRecord>(db, STORE_AUDIO_ASSETS),
    ]);
    const totalBytes = rawBlobs.reduce(
      (sum, rec) => sum + (rec.size || rec.blob?.size || 0),
      0
    );
    const totalAudioBytes = rawAudios.reduce(
      (sum, rec) => sum + (rec.size || rec.blob?.size || 0),
      0
    );
    return computeStoreCountsFromState(
      state,
      wallpaper,
      { count: rawBlobs.length, bytes: totalBytes },
      { count: rawAudios.length, bytes: totalAudioBytes }
    );
  } catch {
    return computeStoreCountsFromState(state, wallpaper);
  }
}

export async function buildTutorNoteBackupJson(
  state: ScheduleState,
  wallpaper: WallpaperConfig | null,
  includeMedia: boolean,
  includeAudioAssets = false
): Promise<{ json: string; filename: string; sizeBytes: number; counts: StoreCountsSummary }> {
  const uiSettings = loadUiSettings();
  const normalized = buildNormalizedRecords(state);

  const sanitizedSchedules: ScheduleEvent[] = state.events.map((ev) => {
    if (includeMedia) {
      return { ...ev };
    }
    const { customSticker: _cs, customStickerId: _cid, ...rest } = ev;
    return rest;
  });

  const payload: TutorNoteBackupFile = {
    schemaVersion: LOCAL_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    uiPrefs: {
      themeId: uiSettings.themeId,
      presetId: uiSettings.presetId,
      cardStyle: uiSettings.cardStyle,
      colorMode: uiSettings.colorMode ?? 'light',
      wallpaperByMode: uiSettings.wallpaperByMode ?? { ...DEFAULT_WALLPAPER_BY_MODE },
      overlayStrength: clampOverlayStrength(
        uiSettings.overlayStrength ?? DEFAULT_OVERLAY_STRENGTH
      ),
      glassEnabled: uiSettings.glassEnabled,
      glassOpacity: uiSettings.glassOpacity,
      glassByPreset: uiSettings.glassByPreset,
      showPresetBackground: uiSettings.showPresetBackground,
      subjectColorLocks: uiSettings.subjectColorLocks,
      notifications: normalizeNotificationSettings(uiSettings.notifications),
      activeRole: state.activeRole,
      activeCategories: state.activeCategories,
      hideCancelled: Boolean(state.hideCancelled),
    },
    data: {
      schedules: sanitizedSchedules,
      students: normalized.studentRecords,
      attendanceLogs: normalized.attendanceRecords,
      invoices: [normalized.billingSettings, ...normalized.invoiceRecords],
    },
  };

  if (includeMedia) {
    let backupWallpaper: BackupMediaWallpaper | null = null;
    const backupStickers: BackupMediaSticker[] = [];
    const seenStickerIds = new Set<string>();

    // Only convert Blobs to base64 when includeMedia === true
    if (wallpaper) {
      if (isSafeImageDataUrl(wallpaper.dataUrl)) {
        backupWallpaper = {
          dataUrl: wallpaper.dataUrl,
          opacity: clampWallpaperOpacity(wallpaper.opacity),
          blur: clampWallpaperBlur(wallpaper.blur),
        };
      } else {
        const wpRecord = await getMediaBlob(wallpaper.blobKey || WALLPAPER_BLOB_ID);
        if (wpRecord?.blob) {
          const dataUrl = await blobToDataUrl(wpRecord.blob);
          backupWallpaper = {
            dataUrl,
            opacity: clampWallpaperOpacity(wallpaper.opacity),
            blur: clampWallpaperBlur(wallpaper.blur),
            mime: wpRecord.mime || wpRecord.blob.type || 'image/webp',
          };
        }
      }
    }

    for (let i = 0; i < sanitizedSchedules.length; i += 1) {
      const ev = sanitizedSchedules[i];
      if (isSafeImageDataUrl(ev.customSticker)) {
        const stickerId = ev.customStickerId || `sticker:${ev.id}`;
        if (!seenStickerIds.has(stickerId)) {
          seenStickerIds.add(stickerId);
          backupStickers.push({ id: stickerId, dataUrl: ev.customSticker! });
        }
        sanitizedSchedules[i] = {
          ...ev,
          customStickerId: stickerId,
          customSticker: undefined,
        };
        continue;
      }

      const blobKey = ev.customStickerId || getBlobKeyForUrl(ev.customSticker);
      if (blobKey) {
        if (!seenStickerIds.has(blobKey)) {
          const stickerRec = await getMediaBlob(blobKey);
          if (stickerRec?.blob) {
            const dataUrl = await blobToDataUrl(stickerRec.blob);
            seenStickerIds.add(blobKey);
            backupStickers.push({
              id: blobKey,
              dataUrl,
              mime: stickerRec.mime || stickerRec.blob.type || 'image/webp',
            });
          }
        }
        sanitizedSchedules[i] = {
          ...ev,
          customStickerId: seenStickerIds.has(blobKey) ? blobKey : undefined,
          customSticker: undefined,
        };
      }
    }

    if (backupWallpaper || backupStickers.length > 0) {
      payload.media = {
        ...(payload.media ?? {}),
        ...(backupWallpaper ? { wallpaper: backupWallpaper } : {}),
        ...(backupStickers.length > 0 ? { stickers: backupStickers } : {}),
      };
    }
  }

  // Only convert audioAssets Blobs to base64 when includeAudioAssets === true
  if (includeAudioAssets) {
    try {
      const db = await openLocalDb();
      const rawAudios = await readAllFromStore<AudioAssetRecord>(db, STORE_AUDIO_ASSETS);
      const backupAudios: BackupMediaAudioAsset[] = [];
      for (const rec of rawAudios) {
        if (!rec.blob || rec.blob.size > MAX_AUDIO_ASSET_BYTES) continue;
        const dataUrl = await blobToDataUrl(rec.blob);
        backupAudios.push({
          id: rec.id,
          name: rec.name,
          mime: rec.mime || rec.blob.type || 'audio/webm',
          ...(typeof rec.durationMs === 'number' ? { durationMs: rec.durationMs } : {}),
          source: rec.source,
          dataUrl,
        });
      }
      if (backupAudios.length > 0) {
        payload.media = {
          ...(payload.media ?? {}),
          audioAssets: backupAudios,
        };
      }
    } catch {
      // Skip audioAssets cleanly if IndexedDB unavailable
    }
  }

  const json = JSON.stringify(payload, null, 2);
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const filename = `tutornote-backup-${yyyy}-${mm}-${dd}.json`;
  const sizeBytes = new Blob([json]).size;

  const counts = await getDbBackupStats(state, wallpaper);
  return { json, filename, sizeBytes, counts };
}

function isValidScheduleRecord(item: unknown): item is ScheduleEvent {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return false;
  if (typeof r.title !== 'string' || !r.title.trim()) return false;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return false;
  if (typeof r.startTime !== 'string' || !/^\d{2}:\d{2}$/.test(r.startTime)) return false;
  if (typeof r.endTime !== 'string' || !/^\d{2}:\d{2}$/.test(r.endTime)) return false;
  return true;
}

export function parseAndValidateTutorNoteBackup(rawText: string): TutorNoteBackupParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Tệp JSON rỗng. Vui lòng chọn tệp sao lưu hợp lệ.',
      skippedInvalidSchedules: 0,
      hasWallpaper: false,
      stickerCount: 0,
      audioAssetCount: 0,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Tệp không phải JSON hợp lệ (lỗi cú pháp). Vui lòng kiểm tra lại tệp đã chọn.',
      skippedInvalidSchedules: 0,
      hasWallpaper: false,
      stickerCount: 0,
      audioAssetCount: 0,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Cấu trúc tệp sao lưu không hợp lệ (gốc phải là đối tượng JSON).',
      skippedInvalidSchedules: 0,
      hasWallpaper: false,
      stickerCount: 0,
      audioAssetCount: 0,
    };
  }

  const root = parsed as Record<string, unknown>;
  if (
    typeof root.schemaVersion !== 'number' ||
    !Number.isInteger(root.schemaVersion) ||
    root.schemaVersion < 1
  ) {
    return {
      ok: false,
      error: 'Thiếu hoặc sai trường schemaVersion (phải là số nguyên dương).',
      skippedInvalidSchedules: 0,
      hasWallpaper: false,
      stickerCount: 0,
      audioAssetCount: 0,
    };
  }

  if (!root.data || typeof root.data !== 'object' || Array.isArray(root.data)) {
    return {
      ok: false,
      error: 'Thiếu đối tượng data chứa các bảng dữ liệu (schedules, students, attendanceLogs, invoices).',
      skippedInvalidSchedules: 0,
      hasWallpaper: false,
      stickerCount: 0,
      audioAssetCount: 0,
    };
  }

  const data = root.data as Record<string, unknown>;
  const arrayKeys = ['schedules', 'students', 'attendanceLogs', 'invoices'] as const;
  for (const key of arrayKeys) {
    if (!Array.isArray(data[key])) {
      return {
        ok: false,
        error: `Trường data.${key} không hợp lệ (phải là một mảng dữ liệu).`,
        skippedInvalidSchedules: 0,
        hasWallpaper: false,
        stickerCount: 0,
        audioAssetCount: 0,
      };
    }
  }

  const rawSchedules = data.schedules as unknown[];
  const validSchedules: ScheduleEvent[] = [];
  let skippedInvalidSchedules = 0;
  for (const item of rawSchedules) {
    if (isValidScheduleRecord(item)) {
      validSchedules.push(item);
    } else {
      skippedInvalidSchedules += 1;
    }
  }

  if (rawSchedules.length > 0 && validSchedules.length === 0) {
    return {
      ok: false,
      error: 'Không có bản ghi lịch học hợp lệ nào trong data.schedules (thiếu id, title, date hoặc khung giờ HH:MM).',
      skippedInvalidSchedules,
      hasWallpaper: false,
      stickerCount: 0,
      audioAssetCount: 0,
    };
  }

  const validStudents = (data.students as unknown[]).filter(
    (item): item is StudentStoreRecord =>
      Boolean(item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string')
  );
  const validAttendanceLogs = (data.attendanceLogs as unknown[]).filter(
    (item): item is AttendanceLogRecord =>
      Boolean(item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string')
  );
  const validInvoices = (data.invoices as unknown[]).filter(
    (item): item is BillingSettingsRecord | InvoicePaidRecord =>
      Boolean(item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string')
  );

  let cleanMedia: TutorNoteBackupFile['media'] | undefined;
  let hasWallpaper = false;
  let stickerCount = 0;
  let audioAssetCount = 0;

  if (root.media && typeof root.media === 'object' && !Array.isArray(root.media)) {
    const rawMedia = root.media as Record<string, unknown>;
    const nextMedia: NonNullable<TutorNoteBackupFile['media']> = {};

    if (rawMedia.wallpaper && typeof rawMedia.wallpaper === 'object') {
      const wp = rawMedia.wallpaper as Record<string, unknown>;
      if (isSafeImageDataUrl(wp.dataUrl as string | undefined)) {
        nextMedia.wallpaper = {
          dataUrl: wp.dataUrl as string,
          opacity: clampWallpaperOpacity(typeof wp.opacity === 'number' ? wp.opacity : 14),
          blur: clampWallpaperBlur(typeof wp.blur === 'number' ? wp.blur : 2),
          ...(typeof wp.mime === 'string' ? { mime: wp.mime } : {}),
        };
        hasWallpaper = true;
      }
    }

    if (Array.isArray(rawMedia.stickers)) {
      const validStickers: BackupMediaSticker[] = [];
      for (const s of rawMedia.stickers) {
        if (
          s &&
          typeof s === 'object' &&
          typeof (s as { id?: unknown }).id === 'string' &&
          isSafeImageDataUrl((s as { dataUrl?: string }).dataUrl)
        ) {
          validStickers.push({
            id: (s as { id: string }).id,
            dataUrl: (s as { dataUrl: string }).dataUrl,
            ...(typeof (s as { mime?: unknown }).mime === 'string'
              ? { mime: (s as { mime: string }).mime }
              : {}),
          });
        }
      }
      if (validStickers.length > 0) {
        nextMedia.stickers = validStickers;
        stickerCount = validStickers.length;
      }
    }

    if (Array.isArray(rawMedia.audioAssets)) {
      const validAudios: BackupMediaAudioAsset[] = [];
      for (const a of rawMedia.audioAssets) {
        if (!a || typeof a !== 'object') continue;
        const rec = a as Record<string, unknown>;
        if (
          typeof rec.id === 'string' &&
          rec.id.trim() &&
          typeof rec.name === 'string' &&
          isSafeAudioDataUrl(rec.dataUrl)
        ) {
          validAudios.push({
            id: rec.id,
            name: rec.name,
            mime: typeof rec.mime === 'string' ? rec.mime : 'audio/webm',
            ...(typeof rec.durationMs === 'number' ? { durationMs: rec.durationMs } : {}),
            source: rec.source === 'recording' ? 'recording' : 'upload',
            dataUrl: rec.dataUrl,
          });
        }
      }
      if (validAudios.length > 0) {
        nextMedia.audioAssets = validAudios;
        audioAssetCount = validAudios.length;
      }
    }

    if (hasWallpaper || stickerCount > 0 || audioAssetCount > 0) {
      cleanMedia = nextMedia;
    }
  }

  const rawUiPrefs =
    root.uiPrefs && typeof root.uiPrefs === 'object' && !Array.isArray(root.uiPrefs)
      ? (root.uiPrefs as Record<string, unknown>)
      : {};

  const currentUi = loadUiSettings();
  const parsedGlassByPreset: Partial<Record<string, GlassConfig>> = {};
  if (rawUiPrefs.glassByPreset && typeof rawUiPrefs.glassByPreset === 'object') {
    for (const [k, v] of Object.entries(rawUiPrefs.glassByPreset as Record<string, unknown>)) {
      if (
        v &&
        typeof v === 'object' &&
        typeof (v as { enabled?: unknown }).enabled === 'boolean' &&
        typeof (v as { opacity?: unknown }).opacity === 'number'
      ) {
        parsedGlassByPreset[k] = {
          enabled: (v as { enabled: boolean }).enabled,
          opacity: clampGlassOpacity((v as { opacity: number }).opacity),
        };
      }
    }
  }

  const uiPrefs: TutorNoteBackupFile['uiPrefs'] = {
    themeId: isValidTheme(rawUiPrefs.themeId) ? rawUiPrefs.themeId : currentUi.themeId,
    presetId:
      rawUiPrefs.presetId === null
        ? null
        : typeof rawUiPrefs.presetId === 'string' && rawUiPrefs.presetId in THEME_PRESETS
        ? (rawUiPrefs.presetId as ThemePresetId)
        : currentUi.presetId,
    cardStyle: isValidCardStyle(rawUiPrefs.cardStyle)
      ? rawUiPrefs.cardStyle
      : currentUi.cardStyle,
    colorMode:
      rawUiPrefs.colorMode === 'light' ||
      rawUiPrefs.colorMode === 'dark' ||
      rawUiPrefs.colorMode === 'system'
        ? rawUiPrefs.colorMode
        : currentUi.colorMode ?? 'light',
    wallpaperByMode:
      rawUiPrefs.wallpaperByMode && typeof rawUiPrefs.wallpaperByMode === 'object'
        ? {
            light:
              (rawUiPrefs.wallpaperByMode as Record<string, unknown>).light === null ||
              typeof (rawUiPrefs.wallpaperByMode as Record<string, unknown>).light === 'string'
                ? ((rawUiPrefs.wallpaperByMode as Record<string, unknown>).light as string | null)
                : DEFAULT_WALLPAPER_BY_MODE.light,
            dark:
              (rawUiPrefs.wallpaperByMode as Record<string, unknown>).dark === null ||
              typeof (rawUiPrefs.wallpaperByMode as Record<string, unknown>).dark === 'string'
                ? ((rawUiPrefs.wallpaperByMode as Record<string, unknown>).dark as string | null)
                : DEFAULT_WALLPAPER_BY_MODE.dark,
          }
        : currentUi.wallpaperByMode ?? { ...DEFAULT_WALLPAPER_BY_MODE },
    overlayStrength: clampOverlayStrength(
      typeof rawUiPrefs.overlayStrength === 'number'
        ? rawUiPrefs.overlayStrength
        : currentUi.overlayStrength ?? DEFAULT_OVERLAY_STRENGTH
    ),
    glassEnabled:
      typeof rawUiPrefs.glassEnabled === 'boolean'
        ? rawUiPrefs.glassEnabled
        : currentUi.glassEnabled,
    glassOpacity: clampGlassOpacity(
      typeof rawUiPrefs.glassOpacity === 'number'
        ? rawUiPrefs.glassOpacity
        : currentUi.glassOpacity
    ),
    glassByPreset:
      Object.keys(parsedGlassByPreset).length > 0
        ? parsedGlassByPreset
        : currentUi.glassByPreset,
    showPresetBackground:
      typeof rawUiPrefs.showPresetBackground === 'boolean'
        ? rawUiPrefs.showPresetBackground
        : currentUi.showPresetBackground,
    subjectColorLocks:
      rawUiPrefs.subjectColorLocks && typeof rawUiPrefs.subjectColorLocks === 'object'
        ? (rawUiPrefs.subjectColorLocks as SubjectColorLockMap)
        : currentUi.subjectColorLocks,
    notifications: rawUiPrefs.notifications
      ? normalizeNotificationSettings(rawUiPrefs.notifications)
      : normalizeNotificationSettings(currentUi.notifications),
    ...(isValidRole(rawUiPrefs.activeRole) ? { activeRole: rawUiPrefs.activeRole } : {}),
    ...(rawUiPrefs.activeCategories && typeof rawUiPrefs.activeCategories === 'object'
      ? {
          activeCategories: rawUiPrefs.activeCategories as Record<ScheduleCategory, boolean>,
        }
      : {}),
    ...(typeof rawUiPrefs.hideCancelled === 'boolean'
      ? { hideCancelled: rawUiPrefs.hideCancelled }
      : {}),
  };

  return {
    ok: true,
    backup: {
      schemaVersion: root.schemaVersion,
      exportedAt:
        typeof root.exportedAt === 'string' ? root.exportedAt : new Date().toISOString(),
      uiPrefs,
      data: {
        schedules: validSchedules,
        students: validStudents,
        attendanceLogs: validAttendanceLogs,
        invoices: validInvoices,
      },
      ...(cleanMedia ? { media: cleanMedia } : {}),
    },
    skippedInvalidSchedules,
    hasWallpaper,
    stickerCount,
    audioAssetCount,
  };
}

function diffIdSets(currentIds: Set<string>, incomingIds: string[]): { added: number; duplicate: number } {
  let added = 0;
  let duplicate = 0;
  const seenIncoming = new Set<string>();
  for (const id of incomingIds) {
    if (seenIncoming.has(id)) continue;
    seenIncoming.add(id);
    if (currentIds.has(id)) {
      duplicate += 1;
    } else {
      added += 1;
    }
  }
  return { added, duplicate };
}

export function computeBackupDiff(
  currentState: ScheduleState,
  backup: TutorNoteBackupFile
): BackupDiffSummary {
  const currNorm = buildNormalizedRecords(currentState);

  const currScheduleIds = new Set(currNorm.eventRecords.map((r) => String(r.id)));
  const currStudentIds = new Set(currNorm.studentRecords.map((r) => r.id));
  const currAttendanceIds = new Set(currNorm.attendanceRecords.map((r) => r.id));
  const currInvoiceIds = new Set(currNorm.invoiceRecords.map((r) => r.id));

  const incomingInvoicesOnly = backup.data.invoices.filter((r) => r.id !== BILLING_SETTINGS_ID);

  const schedDiff = diffIdSets(currScheduleIds, backup.data.schedules.map((r) => r.id));
  const studDiff = diffIdSets(currStudentIds, backup.data.students.map((r) => r.id));
  const attDiff = diffIdSets(currAttendanceIds, backup.data.attendanceLogs.map((r) => r.id));
  const invDiff = diffIdSets(currInvoiceIds, incomingInvoicesOnly.map((r) => r.id));

  const rows: BackupDiffRow[] = [
    {
      key: 'schedules',
      label: 'Lịch học (schedules)',
      current: currNorm.eventRecords.length,
      incoming: backup.data.schedules.length,
      added: schedDiff.added,
      duplicate: schedDiff.duplicate,
    },
    {
      key: 'students',
      label: 'Học sinh & Hồ sơ (students)',
      current: currNorm.studentRecords.length,
      incoming: backup.data.students.length,
      added: studDiff.added,
      duplicate: studDiff.duplicate,
    },
    {
      key: 'attendanceLogs',
      label: 'Điểm danh (attendanceLogs)',
      current: currNorm.attendanceRecords.length,
      incoming: backup.data.attendanceLogs.length,
      added: attDiff.added,
      duplicate: attDiff.duplicate,
    },
    {
      key: 'invoices',
      label: 'Hóa đơn học phí (invoices)',
      current: currNorm.invoiceRecords.length,
      incoming: incomingInvoicesOnly.length,
      added: invDiff.added,
      duplicate: invDiff.duplicate,
    },
  ];

  return {
    rows,
    totalCurrent: rows.reduce((s, r) => s + r.current, 0),
    totalIncoming: rows.reduce((s, r) => s + r.incoming, 0),
    totalAdded: rows.reduce((s, r) => s + r.added, 0),
    totalDuplicate: rows.reduce((s, r) => s + r.duplicate, 0),
  };
}

export async function applyBackupImport(
  currentState: ScheduleState,
  currentWallpaper: WallpaperConfig | null,
  backup: TutorNoteBackupFile,
  mode: 'merge' | 'replace',
  options: { includeMedia: boolean; includeAudioAssets?: boolean; usingIndexedDB: boolean }
): Promise<ApplyBackupImportResult> {
  const diff = computeBackupDiff(currentState, backup);
  let warning: string | undefined;

  // 1. Restore media (wallpaper + custom stickers) when included
  let nextWallpaper: WallpaperConfig | null = mode === 'replace' ? null : currentWallpaper;
  const stickerUrlById = new Map<string, string>();

  if (options.includeMedia && backup.media) {
    if (backup.media.wallpaper && isSafeImageDataUrl(backup.media.wallpaper.dataUrl)) {
      if (options.usingIndexedDB) {
        const wpRes = await persistIncomingWallpaper({
          dataUrl: backup.media.wallpaper.dataUrl,
          opacity: backup.media.wallpaper.opacity,
          blur: backup.media.wallpaper.blur,
        });
        if (wpRes.ok && wpRes.data) {
          nextWallpaper = wpRes.data;
        } else if (wpRes.error) {
          warning = wpRes.error;
        }
      } else {
        // Session-only memory fallback when IndexedDB is blocked
        nextWallpaper = {
          dataUrl: backup.media.wallpaper.dataUrl,
          opacity: backup.media.wallpaper.opacity,
          blur: backup.media.wallpaper.blur,
        };
      }
    } else if (mode === 'replace' && options.usingIndexedDB) {
      await deleteMediaBlob(WALLPAPER_BLOB_ID);
      nextWallpaper = null;
    }

    for (const sticker of backup.media.stickers ?? []) {
      if (!isSafeImageDataUrl(sticker.dataUrl)) continue;
      if (options.usingIndexedDB) {
        const blob = dataUrlToBlob(sticker.dataUrl);
        if (blob) {
          const saved = await saveMediaBlob(sticker.id, 'sticker', blob);
          if (saved.ok && saved.data) {
            stickerUrlById.set(sticker.id, saved.data.objectUrl);
          } else if (saved.error && !warning) {
            warning = saved.error;
          }
        }
      } else {
        stickerUrlById.set(sticker.id, sticker.dataUrl);
      }
    }
  } else if (mode === 'replace' && options.usingIndexedDB && !options.includeMedia) {
    await deleteMediaBlob(WALLPAPER_BLOB_ID);
    nextWallpaper = null;
  }

  // 1b. Restore custom audioAssets when included
  let restoredAudioAssets: AudioAssetMeta[] | undefined;
  if (options.includeAudioAssets && options.usingIndexedDB && backup.media?.audioAssets) {
    if (mode === 'replace') {
      try {
        const db = await openLocalDb();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_AUDIO_ASSETS, 'readwrite');
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.objectStore(STORE_AUDIO_ASSETS).clear();
        });
      } catch {
        // Non-fatal
      }
    }
    for (const audioItem of backup.media.audioAssets) {
      const blob = audioDataUrlToBlob(audioItem.dataUrl);
      if (!blob) continue;
      const saved = await saveAudioAssetRecord({
        id: audioItem.id,
        name: audioItem.name,
        blob,
        source: audioItem.source,
        durationMs: audioItem.durationMs,
      });
      if (!saved.ok && saved.error && !warning) {
        warning = saved.error;
      }
    }
    restoredAudioAssets = await listAudioAssetMetas();
  }

  // 2. Map schedules with resolved sticker URLs
  const incomingSchedules: ScheduleEvent[] = backup.data.schedules.map((ev) => {
    if (!options.includeMedia) {
      const { customSticker: _cs, customStickerId: _cid, ...rest } = ev;
      return rest;
    }
    if (ev.customStickerId && stickerUrlById.has(ev.customStickerId)) {
      return {
        ...ev,
        customSticker: stickerUrlById.get(ev.customStickerId),
      };
    }
    if (ev.customSticker && isSafeImageDataUrl(ev.customSticker)) {
      return ev;
    }
    return ev;
  });

  // 3. Reconstruct tuition profiles from students array
  const incomingProfiles: TuitionProfile[] = [];
  for (const rec of backup.data.students) {
    if (rec.kind === 'tuition_profile' && rec.profile && typeof rec.profile.id === 'string') {
      incomingProfiles.push(rec.profile);
    }
  }

  // 4. Reconstruct billing settings & invoicePaidMap from invoices array
  let incomingChargeUnexcused: boolean | undefined;
  let incomingBankInfo: BankInfo | undefined;
  const incomingInvoiceMap: Record<string, boolean> = {};
  for (const rec of backup.data.invoices) {
    if (rec.id === BILLING_SETTINGS_ID) {
      const bs = rec as BillingSettingsRecord;
      incomingChargeUnexcused = Boolean(bs.chargeUnexcused);
      if (bs.bankInfo && typeof bs.bankInfo === 'object') {
        incomingBankInfo = { ...DEFAULT_BANK_INFO, ...bs.bankInfo };
      }
    } else {
      const inv = rec as InvoicePaidRecord;
      incomingInvoiceMap[inv.id] = Boolean(inv.paid);
    }
  }

  // 5. Merge or Replace by id
  let finalEvents: ScheduleEvent[];
  let finalProfiles: TuitionProfile[];
  let finalInvoiceMap: Record<string, boolean>;

  if (mode === 'replace') {
    finalEvents = incomingSchedules;
    finalProfiles = incomingProfiles;
    finalInvoiceMap = incomingInvoiceMap;
  } else {
    const eventMap = new Map<string, ScheduleEvent>();
    for (const ev of currentState.events) eventMap.set(ev.id, ev);
    for (const ev of incomingSchedules) eventMap.set(ev.id, ev);
    finalEvents = Array.from(eventMap.values());

    const profileMap = new Map<string, TuitionProfile>();
    for (const p of currentState.tuitionProfiles ?? []) profileMap.set(p.id, p);
    for (const p of incomingProfiles) profileMap.set(p.id, p);
    finalProfiles = Array.from(profileMap.values());

    finalInvoiceMap = {
      ...(currentState.invoicePaidMap ?? {}),
      ...incomingInvoiceMap,
    };
  }

  // 6. Overlay attendanceLogs onto final events for consistency when importing standalone logs
  const attendanceByEvent = new Map<string, AttendanceLogRecord[]>();
  for (const log of backup.data.attendanceLogs) {
    if (!log.eventId) continue;
    const list = attendanceByEvent.get(log.eventId) ?? [];
    list.push(log);
    attendanceByEvent.set(log.eventId, list);
  }
  finalEvents = finalEvents.map((ev) => {
    const logs = attendanceByEvent.get(ev.id);
    if (!logs || logs.length === 0) return ev;
    let nextEv = ev;
    for (const log of logs) {
      if (log.kind === 'session') {
        nextEv = { ...nextEv, sessionAttendance: log.status as SessionAttendanceStatus };
      } else if (log.kind === 'student_progress') {
        nextEv = { ...nextEv, studentProgressStatus: log.status as StudentProgressStatus };
      } else if (log.kind === 'student' && log.studentId && Array.isArray(nextEv.students)) {
        nextEv = {
          ...nextEv,
          students: nextEv.students.map((s) =>
            s.id === log.studentId ? { ...s, attendance: log.status as AttendanceStatus } : s
          ),
        };
      }
    }
    return nextEv;
  });

  const nextActiveRole = backup.uiPrefs.activeRole ?? currentState.activeRole;
  const nextState: ScheduleState = {
    version: SCHEMA_VERSION,
    events: finalEvents,
    activeRole: mode === 'replace' ? nextActiveRole : currentState.activeRole,
    activeCategories:
      mode === 'replace' && backup.uiPrefs.activeCategories
        ? backup.uiPrefs.activeCategories
        : currentState.activeCategories,
    hideCancelled:
      mode === 'replace' && typeof backup.uiPrefs.hideCancelled === 'boolean'
        ? backup.uiPrefs.hideCancelled
        : Boolean(currentState.hideCancelled),
    tuitionProfiles: finalProfiles,
    chargeUnexcused:
      incomingChargeUnexcused !== undefined
        ? incomingChargeUnexcused
        : Boolean(currentState.chargeUnexcused),
    invoicePaidMap: finalInvoiceMap,
    bankInfo:
      mode === 'replace'
        ? incomingBankInfo ?? { ...DEFAULT_BANK_INFO }
        : incomingBankInfo ?? currentState.bankInfo ?? { ...DEFAULT_BANK_INFO },
    isSampleData: false,
  };

  // 7. Save uiPrefs into the 4 localStorage keys
  const nextUiSnapshot: UiSettingsSnapshot = {
    schemaVersion: LOCAL_SCHEMA_VERSION,
    themeId: backup.uiPrefs.themeId,
    presetId: backup.uiPrefs.presetId,
    cardStyle: backup.uiPrefs.cardStyle,
    colorMode: backup.uiPrefs.colorMode ?? 'light',
    wallpaperByMode: backup.uiPrefs.wallpaperByMode ?? { ...DEFAULT_WALLPAPER_BY_MODE },
    overlayStrength: clampOverlayStrength(
      backup.uiPrefs.overlayStrength ?? DEFAULT_OVERLAY_STRENGTH
    ),
    glassEnabled: backup.uiPrefs.glassEnabled,
    glassOpacity: clampGlassOpacity(backup.uiPrefs.glassOpacity),
    glassByPreset: backup.uiPrefs.glassByPreset,
    showPresetBackground: backup.uiPrefs.showPresetBackground,
    subjectColorLocks: backup.uiPrefs.subjectColorLocks,
    notifications: normalizeNotificationSettings(backup.uiPrefs.notifications),
    activeRole: nextState.activeRole,
    onboardingDone: loadOnboardingDone(),
  };
  saveUiSettings(nextUiSnapshot);

  // 8. Persist to TutorNoteDB when IndexedDB is available
  if (options.usingIndexedDB) {
    const dbRes = await saveWorkspaceToDb(nextState);
    if (!dbRes.ok && dbRes.error) {
      warning = warning ?? dbRes.error;
    }
    if (mode === 'replace') {
      void pruneOrphanedStickerBlobs(finalEvents);
    }
  } else if (!warning) {
    warning = 'Trình duyệt đang chặn IndexedDB — dữ liệu chỉ được áp dụng tạm trong phiên hiện tại.';
  }

  return {
    ok: true,
    state: nextState,
    wallpaper: nextWallpaper,
    uiSettings: nextUiSnapshot,
    audioAssets: restoredAudioAssets,
    addedTotal: diff.totalAdded,
    updatedTotal: diff.totalDuplicate,
    warning,
  };
}

