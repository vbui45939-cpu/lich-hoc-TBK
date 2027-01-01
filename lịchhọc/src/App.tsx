import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardPaste,
  Clock,
  Copy,
  Eye,
  ImageDown,
  Menu,
  Plus,
  Share2,
  Sparkles,
  VolumeX,
  X,
} from 'lucide-react';
import { BottomStatusBar } from './components/BottomStatusBar';
import { CalendarGrid } from './components/CalendarGrid';
import { DataBackupModal } from './components/DataBackupModal';
import { EventCreateModal } from './components/EventCreateModal';
import { EventDrawer } from './components/EventDrawer';
import { NotificationSettingsModal } from './components/NotificationSettingsModal';
import { QuickAttendanceModal } from './components/QuickAttendanceModal';
import { QuickImportModal } from './components/QuickImportModal';
import { ReadOnlyEventModal } from './components/ReadOnlyEventModal';
import {
  RoleOnboarding,
  loadOnboardingPreference,
  saveOnboardingPreference,
} from './components/RoleOnboarding';
import { ShareScheduleModal } from './components/ShareScheduleModal';
import {
  PageTransitionLayer,
  StickerRainOverlay,
  runWithViewTransition,
} from './components/PageTransitionLayer';
import { Sidebar } from './components/Sidebar';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  installAudioUnlockListener,
  isInQuietHours,
  normalizeNotificationSettings,
  playSound,
  sendBrowserNotification,
  stopAllSounds,
} from './audio/soundEngine';
import {
  clearAllDbStores,
  getAudioAssetBlob,
  hydrateWorkspace,
  listAudioAssetMetas,
  loadModeWallpaperBlobUrls,
  loadUiSettings,
  persistIncomingWallpaper,
  pruneOrphanedStickerBlobs,
  saveUiSettings,
  saveWorkspaceToDb,
  type ApplyBackupImportResult,
} from './storage/localStore';
import {
  DEFAULT_OVERLAY_STRENGTH,
  DEFAULT_WALLPAPER_BY_MODE,
  clampOverlayStrength,
  isBuiltInWallpaperSrc,
  isWallpaperBlobRef,
} from './engine/mediaUtils';
import {
  MAX_GLASS_OPACITY,
  MIN_GLASS_OPACITY,
  THEME_PRESETS,
  clampGlassOpacity,
  getGlassPresetKey,
  getPresetSuggestedStickers,
  isPresetDark,
  normalizeSubjectKey,
  resolveGlassConfig,
} from './engine/themePresets';
import { TuitionView } from './components/TuitionView';
import {
  CATEGORY_ORDER,
  ROLE_CONFIGS,
  addDays,
  addEventWithRecurrence,
  addMonths,
  buildOptInSampleEvents,
  computeAttendanceCounts,
  computeCategoryCounts,
  computeRangeStats,
  computeStudentWeekSummary,
  createInitialState,
  deleteEvent,
  deleteEventSeries,
  filterEventsByRoleAndCategories,
  formatISODate,
  formatMonthTitle,
  formatVND,
  formatWeekRange,
  getMonthGridDates,
  getWeekDates,
  resetScheduleState,
  toggleEventCompletion,
  toggleSessionTuition,
  toggleStudentTuition,
  updateEvent,
  updateSessionAttendance,
  updateStudentAttendance,
  updateStudentProgressStatus,
} from './engine/scheduleEngine';
import {
  DEFAULT_BANK_INFO,
  addTuitionProfile,
  buildDefaultTuitionProfiles,
  deleteTuitionProfile,
  updateTuitionProfile,
} from './engine/tuitionEngine';
import {
  decodeSharePayload,
  formatWeeklyShareText,
  sanitizeEventForShare,
  sharedEventToScheduleEvent,
  type SharedSchedulePayload,
} from './engine/scheduleUtilities';
import { exportWeeklySharePng } from './engine/shareImageRenderer';
import type {
  AppSection,
  AppTheme,
  AttendanceStatus,
  AudioAssetMeta,
  BankInfo,
  CardStyle,
  ColorMode,
  EffectiveColorMode,
  NotificationSettings,
  RecurrenceOptions,
  ScheduleCategory,
  ScheduleEvent,
  ScheduleState,
  SessionAttendanceStatus,
  ShareViewOptions,
  StudentProgressStatus,
  SubjectColorLockMap,
  ThemePreferences,
  ThemePresetId,
  TuitionProfile,
  ViewMode,
  WallpaperByMode,
  WallpaperConfig,
  WorkspaceRole,
} from './types/schedule';

function hydrateTuitionDefaults(state: ScheduleState): ScheduleState {
  return {
    ...state,
    tuitionProfiles: Array.isArray(state.tuitionProfiles)
      ? state.tuitionProfiles
      : [],
    chargeUnexcused: state.chargeUnexcused ?? false,
    invoicePaidMap: state.invoicePaidMap ?? {},
    bankInfo: state.bankInfo
      ? { ...DEFAULT_BANK_INFO, ...state.bankInfo }
      : { ...DEFAULT_BANK_INFO },
    isSampleData: Boolean(state.isSampleData),
  };
}

export default function App() {
  const [savedOnboarding] = useState(() => loadOnboardingPreference());
  const [initialUiSettings] = useState(() => loadUiSettings());
  const [scheduleState, setScheduleState] = useState<ScheduleState>(() => {
    const empty = hydrateTuitionDefaults(createInitialState());
    return {
      ...empty,
      activeRole: savedOnboarding?.remembered
        ? savedOnboarding.role
        : initialUiSettings.activeRole,
    };
  });
  const [dbReady, setDbReady] = useState(false);
  const [usingIndexedDB, setUsingIndexedDB] = useState(true);
  const usingIndexedDBRef = useRef(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !savedOnboarding?.remembered
  );
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState<boolean>(
    () => Boolean(savedOnboarding?.remembered)
  );
  const [activeSection, setActiveSection] = useState<AppSection>('calendar');
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickPanelOpen, setQuickPanelOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [quickImportOpen, setQuickImportOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [emptyBannerDismissed, setEmptyBannerDismissed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [theme, setTheme] = useState<AppTheme>(() => initialUiSettings.themeId);
  const [themePrefs, setThemePrefs] = useState<ThemePreferences>(() => ({
    presetId: initialUiSettings.presetId,
    cardStyle: initialUiSettings.cardStyle,
    showPresetBackground: initialUiSettings.showPresetBackground,
    glassEnabled: initialUiSettings.glassEnabled,
    glassOpacity: initialUiSettings.glassOpacity,
    glassByPreset: initialUiSettings.glassByPreset,
  }));
  const [wallpaper, setWallpaper] = useState<WallpaperConfig | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>(
    () => initialUiSettings.colorMode ?? 'light'
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [wallpaperByMode, setWallpaperByMode] = useState<WallpaperByMode>(() =>
    initialUiSettings.wallpaperByMode
      ? {
          light: initialUiSettings.wallpaperByMode.light,
          dark: initialUiSettings.wallpaperByMode.dark,
        }
      : { ...DEFAULT_WALLPAPER_BY_MODE }
  );
  const [overlayStrength, setOverlayStrength] = useState<number>(() =>
    clampOverlayStrength(initialUiSettings.overlayStrength ?? DEFAULT_OVERLAY_STRENGTH)
  );
  const [modeWallpaperUrls, setModeWallpaperUrls] = useState<Partial<Record<string, string>>>({});
  const [subjectColorLocks, setSubjectColorLocks] = useState<SubjectColorLockMap>(
    () => initialUiSettings.subjectColorLocks
  );
  const [notificationModalOpen, setNotificationModalOpen] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() =>
    normalizeNotificationSettings(initialUiSettings.notifications ?? DEFAULT_NOTIFICATION_SETTINGS)
  );
  const [audioAssets, setAudioAssets] = useState<AudioAssetMeta[]>([]);
  const [activeReminder, setActiveReminder] = useState<{
    eventId: string;
    title: string;
    subtitle: string;
    soundId: string;
  } | null>(null);
  const firedRemindersRef = useRef<Set<string>>(new Set());
  const snoozedRemindersRef = useRef<
    Array<{ key: string; eventId: string; title: string; subtitle: string; soundId: string; triggerAt: number }>
  >([]);

  // Read-only Share Mode (either local preview or external #share= link)
  const [externalSharePayload, setExternalSharePayload] =
    useState<SharedSchedulePayload | null>(() => {
      if (typeof window === 'undefined') return null;
      const hash = window.location.hash;
      if (!hash.startsWith('#share=')) return null;
      return decodeSharePayload(hash.slice('#share='.length));
    });
  const [localReadOnlyMode, setLocalReadOnlyMode] = useState(false);
  const [readOnlyEvent, setReadOnlyEvent] = useState<ScheduleEvent | null>(null);
  const [copiedReadOnlyText, setCopiedReadOnlyText] = useState(false);
  const [exportingReadOnlyPng, setExportingReadOnlyPng] = useState(false);
  const [navDirection, setNavDirection] = useState<'none' | 'prev' | 'next'>('none');
  const [stickerBurstKey, setStickerBurstKey] = useState(0);
  const [shareOptions, setShareOptions] = useState<ShareViewOptions>({
    showClassOrTeacher: true,
    showHomeworkAndGoal: true,
    keepBackgroundAndGlass: true,
    includeCancelled: false,
  });

  const isReadOnlyMode = Boolean(externalSharePayload) || localReadOnlyMode;

  const [createModalState, setCreateModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    eventId: string | null;
    initialDate?: string;
    initialStartTime?: string;
  }>({
    open: false,
    mode: 'create',
    eventId: null,
  });

  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    eventId: string | null;
  }>({
    open: false,
    eventId: null,
  });

  // Hydrate workspace from IndexedDB on mount (with automatic one-time migration from legacy localStorage)
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const hydrated = await hydrateWorkspace();
      if (cancelled) return;
      usingIndexedDBRef.current = hydrated.usingIndexedDB;
      setUsingIndexedDB(hydrated.usingIndexedDB);
      const nextState = hydrateTuitionDefaults(hydrated.state);
      const roleFromOnboarding = savedOnboarding?.remembered
        ? savedOnboarding.role
        : nextState.activeRole;
      setScheduleState({ ...nextState, activeRole: roleFromOnboarding });
      setWallpaper(hydrated.wallpaper);
      if (hydrated.usingIndexedDB) {
        const [metas, wpUrls] = await Promise.all([
          listAudioAssetMetas(),
          loadModeWallpaperBlobUrls(),
        ]);
        if (!cancelled) {
          setAudioAssets(metas);
          setModeWallpaperUrls(wpUrls);
        }
      }
      setDbReady(true);
      if (hydrated.storageWarning) {
        showToast(hydrated.storageWarning);
      } else if (hydrated.migratedFromLegacy) {
        showToast('Đã chuyển dữ liệu cũ sang bộ nhớ cục bộ IndexedDB an toàn.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [savedOnboarding]);

  // Unlock Web Audio autoplay on first user gesture
  useEffect(() => {
    return installAudioUnlockListener();
  }, []);

  // Persist workspace data changes to IndexedDB ONLY after initial hydration finishes
  useEffect(() => {
    if (!dbReady) return;
    if (!usingIndexedDBRef.current) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void saveWorkspaceToDb(scheduleState).then((res) => {
        if (!cancelled && !res.ok && res.error) {
          showToast(res.error);
        }
      });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [scheduleState, dbReady]);

  // Listen to OS color scheme changes when landing colorMode === 'system'
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveColorMode: EffectiveColorMode =
    colorMode === 'dark'
      ? 'dark'
      : colorMode === 'light'
      ? 'light'
      : systemPrefersDark
      ? 'dark'
      : 'light';

  const activeModeWallpaperSrc = useMemo(() => {
    const ref = wallpaperByMode[effectiveColorMode];
    if (ref === null) return null;
    if (isWallpaperBlobRef(ref)) return modeWallpaperUrls[ref] ?? null;
    if (isBuiltInWallpaperSrc(ref)) return ref;
    return null;
  }, [wallpaperByMode, effectiveColorMode, modeWallpaperUrls]);

  // Sync theme attribute to DOM
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const glassConfig = useMemo(
    () => resolveGlassConfig(themePrefs, themePrefs.presetId, theme),
    [themePrefs, theme]
  );
  const isLowGlassPerfMode = glassConfig.enabled && glassConfig.opacity <= 35;
  const computedShellBlur = !glassConfig.enabled
    ? 0
    : isLowGlassPerfMode
    ? 3
    : Math.round(10 + ((100 - glassConfig.opacity) / 100) * 8);
  const computedCardBlur =
    !glassConfig.enabled || isLowGlassPerfMode
      ? 0
      : Math.round(6 + ((100 - glassConfig.opacity) / 100) * 6);

  useEffect(() => {
    if (themePrefs.presetId) {
      document.documentElement.setAttribute('data-preset', themePrefs.presetId);
    } else {
      document.documentElement.removeAttribute('data-preset');
    }
    document.documentElement.setAttribute('data-card-style', themePrefs.cardStyle);
    document.documentElement.removeAttribute('data-compact');
    document.documentElement.setAttribute(
      'data-glass',
      glassConfig.enabled ? 'true' : 'false'
    );
    document.documentElement.setAttribute(
      'data-glass-low',
      isLowGlassPerfMode ? 'true' : 'false'
    );
    document.documentElement.style.setProperty(
      '--glass-alpha',
      (glassConfig.enabled ? glassConfig.opacity / 100 : 1).toFixed(2)
    );
    document.documentElement.style.setProperty(
      '--glass-shell-blur',
      `${computedShellBlur}px`
    );
    document.documentElement.style.setProperty(
      '--glass-card-blur',
      `${computedCardBlur}px`
    );
    const saveRes = saveUiSettings({
      schemaVersion: 1,
      themeId: theme,
      presetId: themePrefs.presetId,
      cardStyle: themePrefs.cardStyle,
      colorMode,
      wallpaperByMode,
      overlayStrength,
      glassEnabled: themePrefs.glassEnabled ?? glassConfig.enabled,
      glassOpacity: themePrefs.glassOpacity ?? glassConfig.opacity,
      glassByPreset: themePrefs.glassByPreset ?? {},
      showPresetBackground: themePrefs.showPresetBackground !== false,
      subjectColorLocks,
      notifications: notificationSettings,
      activeRole: scheduleState.activeRole,
    });
    if (!saveRes.ok && saveRes.error) {
      showToast(saveRes.error);
    }
  }, [
    theme,
    themePrefs,
    colorMode,
    wallpaperByMode,
    overlayStrength,
    glassConfig,
    isLowGlassPerfMode,
    computedShellBlur,
    computedCardBlur,
    subjectColorLocks,
    notificationSettings,
    scheduleState.activeRole,
  ]);

  // Reminder ticker (checks every 15s for upcoming events & snoozed reminders)
  useEffect(() => {
    if (!dbReady || isReadOnlyMode || !notificationSettings.enabled) return;

    const triggerReminder = (payload: {
      tag: string;
      eventId: string;
      title: string;
      subtitle: string;
      soundId: string;
    }) => {
      sendBrowserNotification(payload.title, payload.subtitle, payload.tag);
      const quietNow = isInQuietHours(new Date(), notificationSettings.quietHours);
      if (!notificationSettings.muted && !quietNow) {
        void playSound(payload.soundId, notificationSettings.volume, getAudioAssetBlob);
      }
      setActiveReminder({
        eventId: payload.eventId,
        title: payload.title,
        subtitle: payload.subtitle,
        soundId: payload.soundId,
      });
    };

    const checkReminders = () => {
      const now = new Date();
      const nowMs = now.getTime();

      // 1. Fire any due snoozed reminders
      if (snoozedRemindersRef.current.length > 0) {
        const remaining: typeof snoozedRemindersRef.current = [];
        for (const snoozed of snoozedRemindersRef.current) {
          if (snoozed.triggerAt <= nowMs) {
            triggerReminder({
              tag: `tutornote-snooze-${snoozed.key}-${Math.floor(nowMs / 60000)}`,
              eventId: snoozed.eventId,
              title: snoozed.title,
              subtitle: `Nhắc lại: ${snoozed.subtitle}`,
              soundId: snoozed.soundId,
            });
          } else {
            remaining.push(snoozed);
          }
        }
        snoozedRemindersRef.current = remaining;
      }

      // 2. Check today's scheduled events
      const todayISO = formatISODate(now);
      for (const ev of scheduleState.events) {
        if (ev.date !== todayISO) continue;
        if (ev.sessionAttendance === 'cancelled') continue;
        if (!ev.roles.includes(scheduleState.activeRole)) continue;

        const leadMinutesList = Array.isArray(ev.reminders)
          ? ev.reminders
          : notificationSettings.defaultReminders;
        if (leadMinutesList.length === 0) continue;

        const [hh, mm] = ev.startTime.split(':').map(Number);
        if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;
        const startDate = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          hh,
          mm,
          0,
          0
        );
        const startMs = startDate.getTime();

        for (const offsetMin of leadMinutesList) {
          const triggerMs = startMs - offsetMin * 60_000;
          const diffMs = nowMs - triggerMs;
          // Fire within a 90-second window after trigger time, deduped per event+date+offset
          if (diffMs >= 0 && diffMs < 90_000) {
            const tag = `tutornote-${ev.id}-${ev.date}-${offsetMin}`;
            if (firedRemindersRef.current.has(tag)) continue;
            firedRemindersRef.current.add(tag);

            const soundId =
              ev.soundId || notificationSettings.soundByCategory[ev.category] || 'library-bell';
            const whenLabel =
              offsetMin === 0 ? 'Bắt đầu ngay bây giờ' : `Sắp bắt đầu sau ${offsetMin} phút`;
            triggerReminder({
              tag,
              eventId: ev.id,
              title: ev.title,
              subtitle: `${whenLabel} (${ev.startTime}–${ev.endTime})${ev.location ? ` · ${ev.location}` : ''}`,
              soundId,
            });
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 15_000);
    return () => window.clearInterval(timer);
  }, [dbReady, isReadOnlyMode, notificationSettings, scheduleState.events, scheduleState.activeRole]);

  // Listen for hash changes if user pastes a #share= link
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#share=')) {
        const decoded = decodeSharePayload(hash.slice('#share='.length));
        if (decoded) {
          setExternalSharePayload(decoded);
          setReadOnlyEvent(null);
        }
      } else {
        setExternalSharePayload(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const roleConfig = ROLE_CONFIGS[scheduleState.activeRole];
  const hideCancelled = Boolean(scheduleState.hideCancelled);
  const tuitionProfiles = scheduleState.tuitionProfiles ?? [];
  const chargeUnexcused = Boolean(scheduleState.chargeUnexcused);
  const invoicePaidMap = scheduleState.invoicePaidMap ?? {};
  const bankInfo = scheduleState.bankInfo ?? DEFAULT_BANK_INFO;

  // Ensure student role never stays on tuition view
  const effectiveSection: AppSection =
    scheduleState.activeRole === 'student' ? 'calendar' : activeSection;

  // Events filtered by role + category (BEFORE hideCancelled)
  const roleCategoryEvents = useMemo(
    () =>
      filterEventsByRoleAndCategories(
        scheduleState.events,
        scheduleState.activeRole,
        scheduleState.activeCategories,
        false
      ),
    [scheduleState.events, scheduleState.activeRole, scheduleState.activeCategories]
  );

  // Events actually displayed on the CalendarGrid
  const visibleEvents = useMemo(
    () =>
      filterEventsByRoleAndCategories(
        scheduleState.events,
        scheduleState.activeRole,
        scheduleState.activeCategories,
        hideCancelled
      ),
    [
      scheduleState.events,
      scheduleState.activeRole,
      scheduleState.activeCategories,
      hideCancelled,
    ]
  );

  const activeRangeISOs = useMemo(() => {
    if (viewMode === 'week') {
      return getWeekDates(anchorDate).map((d) => formatISODate(d));
    }
    return getMonthGridDates(anchorDate)
      .filter((c) => c.inCurrentMonth)
      .map((c) => formatISODate(c.date));
  }, [viewMode, anchorDate]);

  const weekISOs = useMemo(
    () => getWeekDates(anchorDate).map((d) => formatISODate(d)),
    [anchorDate]
  );

  const activeRangeEvents = useMemo(() => {
    const dateSet = new Set(activeRangeISOs);
    return roleCategoryEvents.filter((e) => dateSet.has(e.date));
  }, [roleCategoryEvents, activeRangeISOs]);

  const categoryCounts = useMemo(
    () =>
      computeCategoryCounts(
        scheduleState.events,
        scheduleState.activeRole,
        activeRangeISOs
      ),
    [scheduleState.events, scheduleState.activeRole, activeRangeISOs]
  );

  const attendanceCounts = useMemo(
    () => computeAttendanceCounts(roleCategoryEvents, activeRangeISOs),
    [roleCategoryEvents, activeRangeISOs]
  );

  const studentSummary = useMemo(
    () => computeStudentWeekSummary(roleCategoryEvents, scheduleState.events, weekISOs),
    [roleCategoryEvents, scheduleState.events, weekISOs]
  );

  const stats = useMemo(
    () => computeRangeStats(visibleEvents, activeRangeISOs, scheduleState.activeRole),
    [visibleEvents, activeRangeISOs, scheduleState.activeRole]
  );

  const drawerEvent = useMemo(
    () =>
      drawerState.eventId
        ? scheduleState.events.find((e) => e.id === drawerState.eventId) ?? null
        : null,
    [drawerState.eventId, scheduleState.events]
  );

  const modalEvent = useMemo(
    () =>
      createModalState.eventId
        ? scheduleState.events.find((e) => e.id === createModalState.eventId) ?? null
        : null,
    [createModalState.eventId, scheduleState.events]
  );

  const availableSubjects = useMemo(() => {
    const seen = new Map<string, string>();
    for (const ev of scheduleState.events) {
      const label = ev.subject?.trim();
      if (!label) continue;
      const key = normalizeSubjectKey(label);
      if (key && !seen.has(key)) {
        seen.set(key, label);
      }
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [scheduleState.events]);

  const rangeTitle =
    viewMode === 'week'
      ? formatWeekRange(anchorDate)
      : formatMonthTitle(anchorDate);

  // Navigation handlers with directional slide & safe View Transition support
  const handlePrev = () => {
    setNavDirection('prev');
    runWithViewTransition(() => {
      setAnchorDate((prev) =>
        viewMode === 'week' ? addDays(prev, -7) : addMonths(prev, -1)
      );
    });
  };

  const handleNext = () => {
    setNavDirection('next');
    runWithViewTransition(() => {
      setAnchorDate((prev) =>
        viewMode === 'week' ? addDays(prev, 7) : addMonths(prev, 1)
      );
    });
  };

  const handleToday = () => {
    setNavDirection('none');
    runWithViewTransition(() => {
      setAnchorDate(new Date());
    });
  };

  const handleSelectDateInWeek = (date: Date) => {
    setNavDirection('none');
    runWithViewTransition(() => {
      setAnchorDate(date);
      setViewMode('week');
    });
  };

  const activePresetStickers = useMemo(
    () => getPresetSuggestedStickers(themePrefs.presetId),
    [themePrefs.presetId]
  );

  const triggerPageTransition = (update: () => void, withStickerRain = true) => {
    if (withStickerRain) {
      setStickerBurstKey((prev) => prev + 1);
    }
    runWithViewTransition(update);
  };

  // Role, onboarding, filter & toggle handlers
  const handleCompleteOnboarding = (role: WorkspaceRole, remember: boolean) => {
    saveOnboardingPreference(role, remember);
    triggerPageTransition(() => {
      setScheduleState((prev) => ({ ...prev, activeRole: role }));
      setActiveSection('calendar');
      setViewMode('week');
      setDrawerState({ open: false, eventId: null });
      setHasEnteredWorkspace(true);
      setShowOnboarding(false);
    });
  };

  const handleOpenRoleSwitcher = () => {
    setMobileMenuOpen(false);
    triggerPageTransition(() => {
      setDrawerState({ open: false, eventId: null });
      setShowOnboarding(true);
    });
  };

  const handleChangeSection = (nextSection: AppSection) => {
    if (nextSection === activeSection) return;
    triggerPageTransition(() => {
      setActiveSection(nextSection);
    });
  };

  const handleChangeViewMode = (nextMode: ViewMode) => {
    if (nextMode === viewMode) return;
    setNavDirection('none');
    runWithViewTransition(() => {
      setViewMode(nextMode);
    });
  };

  const handleToggleCategory = (category: ScheduleCategory) => {
    setScheduleState((prev) => ({
      ...prev,
      activeCategories: {
        ...prev.activeCategories,
        [category]: !prev.activeCategories[category],
      },
    }));
  };

  const handleToggleHideCancelled = () => {
    setScheduleState((prev) => ({
      ...prev,
      hideCancelled: !prev.hideCancelled,
    }));
  };

  const handleLoadSampleData = () => {
    setScheduleState((prev) => ({
      ...prev,
      events: buildOptInSampleEvents(),
      tuitionProfiles: buildDefaultTuitionProfiles(),
      invoicePaidMap: {},
      isSampleData: true,
    }));
    setAnchorDate(new Date());
    setDrawerState({ open: false, eventId: null });
    setEmptyBannerDismissed(false);
    showToast('Đã nạp dữ liệu mẫu để xem thử.');
  };

  const handleClearAllData = () => {
    const emptyBase = resetScheduleState();
    setScheduleState((prev) => ({
      ...emptyBase,
      activeRole: prev.activeRole,
      bankInfo: prev.bankInfo ?? { ...DEFAULT_BANK_INFO },
    }));
    setWallpaper(null);
    setAudioAssets([]);
    setDrawerState({ open: false, eventId: null });
    setEmptyBannerDismissed(false);
    void clearAllDbStores().then((res) => {
      if (!res.ok && res.error) {
        showToast(res.error);
      } else {
        showToast('Đã xóa dữ liệu và đưa lịch về trạng thái trống.');
      }
    });
  };

  // Theme Preset & Card Style handlers
  const handleApplyPreset = (presetId: ThemePresetId) => {
    const preset = THEME_PRESETS[presetId];
    setTheme(preset.baseTheme);
    setThemePrefs((prev) => ({
      ...prev,
      presetId,
      cardStyle: preset.defaultCardStyle ?? prev.cardStyle,
    }));
    showToast(`Đã áp dụng chủ đề "${preset.name}".`);
  };

  const handleChangeBaseTheme = (nextTheme: AppTheme) => {
    setTheme(nextTheme);
    setThemePrefs((prev) => ({ ...prev, presetId: null }));
  };

  // Landing-page-only Light / Dark & quick wallpaper handlers
  const handleChangeColorMode = (nextMode: ColorMode) => {
    setColorMode(nextMode);
  };

  const handleSelectOnboardingWallpaper = (
    src: string,
    recommendedMode: EffectiveColorMode
  ) => {
    setWallpaperByMode((prev) => ({ ...prev, [recommendedMode]: src }));
    setColorMode(recommendedMode);
  };

  const handleChangeCardStyle = (nextStyle: CardStyle) => {
    setThemePrefs((prev) => ({ ...prev, cardStyle: nextStyle }));
  };

  const handleToggleGlass = () => {
    setThemePrefs((prev) => {
      const current = resolveGlassConfig(prev, prev.presetId, theme);
      const nextEnabled = !current.enabled;
      const key = getGlassPresetKey(prev.presetId, theme);
      return {
        ...prev,
        glassEnabled: nextEnabled,
        glassOpacity: current.opacity,
        glassByPreset: {
          ...(prev.glassByPreset ?? {}),
          [key]: { enabled: nextEnabled, opacity: current.opacity },
        },
      };
    });
  };

  const handleChangeGlassOpacity = (rawValue: number) => {
    const nextOpacity = clampGlassOpacity(rawValue);
    setThemePrefs((prev) => {
      const key = getGlassPresetKey(prev.presetId, theme);
      return {
        ...prev,
        glassEnabled: true,
        glassOpacity: nextOpacity,
        glassByPreset: {
          ...(prev.glassByPreset ?? {}),
          [key]: { enabled: true, opacity: nextOpacity },
        },
      };
    });
  };

  const handleTogglePresetBackground = () => {
    setThemePrefs((prev) => ({
      ...prev,
      showPresetBackground: prev.showPresetBackground === false ? true : false,
    }));
  };

  const handleSetSubjectColorLock = (subject: string, hex: string) => {
    const key = normalizeSubjectKey(subject);
    if (!key) return;
    setSubjectColorLocks((prev) => ({ ...prev, [key]: hex }));
    showToast(`Đã khóa màu cho môn "${subject.trim()}".`);
  };

  const handleRemoveSubjectColorLock = (subjectKey: string) => {
    setSubjectColorLocks((prev) => {
      if (!(subjectKey in prev)) return prev;
      const next = { ...prev };
      delete next[subjectKey];
      return next;
    });
  };

  // Wallpaper handler backed by IndexedDB mediaBlobs with quota error handling
  const handleChangeWallpaper = async (
    next: WallpaperConfig | null
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await persistIncomingWallpaper(next);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    setWallpaper(res.data ?? null);
    return { ok: true };
  };

  // Backup / Quick Import / Share handlers
  const handleBackupImported = (
    result: ApplyBackupImportResult,
    mode: 'merge' | 'replace'
  ) => {
    const nextState = hydrateTuitionDefaults(result.state);
    setScheduleState(nextState);
    setWallpaper(result.wallpaper);

    if (result.uiSettings) {
      setTheme(result.uiSettings.themeId);
      setThemePrefs({
        presetId: result.uiSettings.presetId,
        cardStyle: result.uiSettings.cardStyle,
        showPresetBackground: result.uiSettings.showPresetBackground,
        glassEnabled: result.uiSettings.glassEnabled,
        glassOpacity: result.uiSettings.glassOpacity,
        glassByPreset: result.uiSettings.glassByPreset,
      });
      if (result.uiSettings.colorMode) {
        setColorMode(result.uiSettings.colorMode);
      }
      if (result.uiSettings.wallpaperByMode) {
        setWallpaperByMode({
          light: result.uiSettings.wallpaperByMode.light,
          dark: result.uiSettings.wallpaperByMode.dark,
        });
      }
      if (typeof result.uiSettings.overlayStrength === 'number') {
        setOverlayStrength(clampOverlayStrength(result.uiSettings.overlayStrength));
      }
      setSubjectColorLocks(result.uiSettings.subjectColorLocks);
      if (result.uiSettings.notifications) {
        setNotificationSettings(normalizeNotificationSettings(result.uiSettings.notifications));
      }
      if (nextState.activeRole === 'student') {
        setActiveSection('calendar');
      }
    }
    if (result.audioAssets) {
      setAudioAssets(result.audioAssets);
    }
    void loadModeWallpaperBlobUrls().then((urls) => setModeWallpaperUrls(urls));

    setDrawerState({ open: false, eventId: null });
    if (result.warning) {
      showToast(result.warning);
      return;
    }
    showToast(
      mode === 'replace'
        ? `Đã khôi phục toàn bộ ${nextState.events.length} buổi học từ bản sao lưu.`
        : `Đã gộp dữ liệu: +${result.addedTotal} mục mới, cập nhật ${result.updatedTotal} mục trùng id.`
    );
  };

  const handleQuickImportEvents = (createdEvents: ScheduleEvent[]) => {
    setScheduleState((prev) => ({
      ...prev,
      events: [...prev.events, ...createdEvents],
    }));
    showToast(`Đã thêm nhanh ${createdEvents.length} buổi vào thời khóa biểu.`);
  };

  const handleExitReadOnly = () => {
    triggerPageTransition(() => {
      setLocalReadOnlyMode(false);
      setReadOnlyEvent(null);
      if (externalSharePayload) {
        setExternalSharePayload(null);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    });
  };

  // Tuition Profile & Billing handlers
  const handleToggleChargeUnexcused = () => {
    setScheduleState((prev) => ({
      ...prev,
      chargeUnexcused: !prev.chargeUnexcused,
    }));
  };

  const handleToggleInvoicePaid = (invoiceKey: string, currentPaid: boolean) => {
    setScheduleState((prev) => ({
      ...prev,
      invoicePaidMap: {
        ...(prev.invoicePaidMap ?? {}),
        [invoiceKey]: !currentPaid,
      },
    }));
  };

  const handleAddProfile = (payload: Omit<TuitionProfile, 'id'>) => {
    setScheduleState((prev) => ({
      ...prev,
      tuitionProfiles: addTuitionProfile(prev.tuitionProfiles ?? [], payload),
    }));
  };

  const handleUpdateProfile = (id: string, patch: Partial<TuitionProfile>) => {
    setScheduleState((prev) => ({
      ...prev,
      tuitionProfiles: updateTuitionProfile(prev.tuitionProfiles ?? [], id, patch),
    }));
  };

  const handleDeleteProfile = (id: string) => {
    setScheduleState((prev) => ({
      ...prev,
      tuitionProfiles: deleteTuitionProfile(prev.tuitionProfiles ?? [], id),
    }));
  };

  const handleUpdateBankInfo = (next: BankInfo) => {
    setScheduleState((prev) => ({
      ...prev,
      bankInfo: next,
    }));
  };

  // Event CRUD handlers
  const handleOpenCreate = (dateISO?: string, startTime?: string) => {
    setCreateModalState({
      open: true,
      mode: 'create',
      eventId: null,
      initialDate: dateISO || formatISODate(anchorDate),
      initialStartTime: startTime || '09:00',
    });
  };

  const handleSelectEvent = (event: ScheduleEvent) => {
    setDrawerState({
      open: true,
      eventId: event.id,
    });
  };

  const handleOpenFullEdit = (event: ScheduleEvent) => {
    setDrawerState({ open: false, eventId: null });
    setCreateModalState({
      open: true,
      mode: 'edit',
      eventId: event.id,
    });
  };

  const handleSaveEvent = (
    payload: Omit<ScheduleEvent, 'id'>,
    existingId?: string,
    recurrence?: RecurrenceOptions
  ) => {
    setScheduleState((prev) => ({
      ...prev,
      events: existingId
        ? updateEvent(prev.events, existingId, payload)
        : addEventWithRecurrence(prev.events, payload, recurrence),
    }));
  };

  const handleQuickUpdate = (eventId: string, patch: Partial<ScheduleEvent>) => {
    setScheduleState((prev) => ({
      ...prev,
      events: updateEvent(prev.events, eventId, patch),
    }));
  };

  const handleDeleteSingle = (eventId: string) => {
    setScheduleState((prev) => {
      const nextEvents = deleteEvent(prev.events, eventId);
      void pruneOrphanedStickerBlobs(nextEvents);
      return {
        ...prev,
        events: nextEvents,
      };
    });
  };

  const handleDeleteSeries = (seriesId: string) => {
    setScheduleState((prev) => {
      const nextEvents = deleteEventSeries(prev.events, seriesId);
      void pruneOrphanedStickerBlobs(nextEvents);
      return {
        ...prev,
        events: nextEvents,
      };
    });
  };

  const handleToggleStudyComplete = (eventId: string) => {
    setScheduleState((prev) => {
      const target = prev.events.find((e) => e.id === eventId);
      if (!target) return prev;
      const nextStatus: StudentProgressStatus = target.completed ? 'pending' : 'done';
      return {
        ...prev,
        events:
          prev.activeRole === 'student'
            ? updateStudentProgressStatus(prev.events, eventId, nextStatus)
            : toggleEventCompletion(prev.events, eventId),
      };
    });
  };

  const handleUpdateSessionAttendance = (
    eventId: string,
    status: SessionAttendanceStatus
  ) => {
    setScheduleState((prev) => ({
      ...prev,
      events: updateSessionAttendance(prev.events, eventId, status),
    }));
  };

  const handleUpdateStudentProgress = (
    eventId: string,
    status: StudentProgressStatus
  ) => {
    setScheduleState((prev) => ({
      ...prev,
      events: updateStudentProgressStatus(prev.events, eventId, status),
    }));
  };

  const handleUpdateStudentAttendance = (
    eventId: string,
    studentId: string,
    status: AttendanceStatus
  ) => {
    setScheduleState((prev) => ({
      ...prev,
      events: updateStudentAttendance(prev.events, eventId, studentId, status),
    }));
  };

  const handleToggleStudentTuition = (eventId: string, studentId: string) => {
    setScheduleState((prev) => ({
      ...prev,
      events: toggleStudentTuition(prev.events, eventId, studentId),
    }));
  };

  const handleToggleSessionTuition = (eventId: string) => {
    setScheduleState((prev) => ({
      ...prev,
      events: toggleSessionTuition(prev.events, eventId),
    }));
  };

  const isStudentMode = scheduleState.activeRole === 'student';

  // --- Dedicated Read-Only Share View (hides edit/delete, tuition, private notes) ---
  if (isReadOnlyMode) {
    const shareAnchor = externalSharePayload
      ? (() => {
          const [y, m, d] = externalSharePayload.weekStartISO.split('-').map(Number);
          return new Date(y, m - 1, d);
        })()
      : anchorDate;
    const shareWeekDates = getWeekDates(shareAnchor);
    const shareRangeTitle = formatWeekRange(shareAnchor);
    const effectiveShareOpts: ShareViewOptions = externalSharePayload?.options
      ? {
          showClassOrTeacher: externalSharePayload.options.showClassOrTeacher !== false,
          showHomeworkAndGoal: externalSharePayload.options.showHomeworkAndGoal !== false,
          keepBackgroundAndGlass: externalSharePayload.options.keepBackgroundAndGlass !== false,
          includeCancelled: Boolean(externalSharePayload.options.includeCancelled),
        }
      : shareOptions;

    const rawShareEvents = externalSharePayload
      ? externalSharePayload.events.map(sharedEventToScheduleEvent)
      : visibleEvents.filter((e) => {
          if (!shareWeekDates.some((d) => formatISODate(d) === e.date)) return false;
          if (!effectiveShareOpts.includeCancelled && e.sessionAttendance === 'cancelled') {
            return false;
          }
          return true;
        });

    const shareEvents = externalSharePayload
      ? rawShareEvents
      : rawShareEvents.map((ev) =>
          sharedEventToScheduleEvent(
            sanitizeEventForShare(ev, {
              showClassOrTeacher: effectiveShareOpts.showClassOrTeacher,
              showHomeworkAndGoal: effectiveShareOpts.showHomeworkAndGoal,
            })
          )
        );

    const shareHeaderLabel = externalSharePayload
      ? externalSharePayload.label
      : `Thời khóa biểu · ${roleConfig.label}`;

    const useReadOnlyGlass = effectiveShareOpts.keepBackgroundAndGlass && glassConfig.enabled;
    const readOnlyPresetConfig = themePrefs.presetId ? THEME_PRESETS[themePrefs.presetId] : null;
    const showReadOnlyPresetBg = Boolean(
      effectiveShareOpts.keepBackgroundAndGlass &&
        !wallpaper &&
        themePrefs.showPresetBackground !== false &&
        readOnlyPresetConfig?.backgroundImage
    );

    const handleCopySummary = async () => {
      const text = formatWeeklyShareText(rawShareEvents, shareWeekDates, shareRangeTitle, {
        showClassOrTeacher: effectiveShareOpts.showClassOrTeacher,
        showHomeworkAndGoal: effectiveShareOpts.showHomeworkAndGoal,
        includeCancelled: effectiveShareOpts.includeCancelled,
      });
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedReadOnlyText(true);
      showToast('Đã copy tóm tắt lịch tuần gửi Zalo / Messenger.');
      window.setTimeout(() => setCopiedReadOnlyText(false), 1800);
    };

    const handleExportReadOnlyPng = async () => {
      setExportingReadOnlyPng(true);
      try {
        const res = await exportWeeklySharePng({
          events: rawShareEvents,
          weekDates: shareWeekDates,
          rangeLabel: shareRangeTitle,
          roleLabel: roleConfig.label,
          shareOptions: effectiveShareOpts,
          isDarkTheme: isPresetDark(themePrefs.presetId),
        });
        showToast(
          res.ok
            ? `Đã xuất ảnh ${res.filename}`
            : res.error || 'Trình duyệt chặn chụp DOM/Canvas. Hãy dùng Copy gửi Zalo.'
        );
      } finally {
        setExportingReadOnlyPng(false);
      }
    };

    return (
      <>
        <div
          data-theme={effectiveShareOpts.keepBackgroundAndGlass ? theme : 'minimal'}
          data-preset={effectiveShareOpts.keepBackgroundAndGlass ? themePrefs.presetId ?? undefined : undefined}
          data-card-style={themePrefs.cardStyle}
          data-glass={useReadOnlyGlass ? 'true' : 'false'}
          data-glass-low={isLowGlassPerfMode ? 'true' : 'false'}
          style={
            {
              '--glass-alpha': (useReadOnlyGlass ? glassConfig.opacity / 100 : 1).toFixed(2),
              '--glass-shell-blur': `${useReadOnlyGlass ? computedShellBlur : 0}px`,
              '--glass-card-blur': `${useReadOnlyGlass ? computedCardBlur : 0}px`,
            } as CSSProperties
          }
          className="min-h-screen flex flex-col theme-canvas theme-text tn-page-enter relative"
        >
          {effectiveShareOpts.keepBackgroundAndGlass && wallpaper ? (
            <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0 overflow-hidden no-print">
              <img
                src={wallpaper.dataUrl}
                alt=""
                className="w-full h-full object-cover scale-105"
                style={{ opacity: wallpaper.opacity / 100, filter: `blur(${wallpaper.blur}px)` }}
              />
            </div>
          ) : (
            showReadOnlyPresetBg &&
            readOnlyPresetConfig?.backgroundImage && (
              <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0 overflow-hidden no-print">
                <img
                  src={readOnlyPresetConfig.backgroundImage}
                  alt=""
                  className="w-full h-full object-cover"
                  style={{ opacity: readOnlyPresetConfig.backgroundOpacity ?? 0.54 }}
                />
              </div>
            )
          )}

        <header className="sticky top-0 z-30 theme-header backdrop-blur-sm border-b px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0 theme-text">
              Lịch<span className="text-[var(--theme-accent)]">Học</span>
            </span>
            <span aria-hidden="true" className="opacity-35">·</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)] truncate">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{shareHeaderLabel} (Chỉ xem)</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!externalSharePayload && (
              <div className="hidden sm:flex items-center border border-[var(--theme-border)] rounded-lg theme-soft p-0.5">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Tuần trước"
                  className="p-1.5 rounded-md theme-text-muted hover:bg-white/70"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleToday}
                  className="px-2 py-1 text-xs font-semibold theme-text hover:bg-white/70 rounded-md whitespace-nowrap"
                >
                  Hôm nay
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Tuần sau"
                  className="p-1.5 rounded-md theme-text-muted hover:bg-white/70"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={exportingReadOnlyPng}
              onClick={() => void handleExportReadOnlyPng()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold theme-card border hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <ImageDown className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              <span className="hidden md:inline">Xuất PNG</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedReadOnlyText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="hidden sm:inline text-emerald-800">Đã copy</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Copy gửi Zalo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExitReadOnly}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {externalSharePayload ? 'Mở quản lý lịch' : 'Thoát xem'}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1440px] w-full mx-auto p-3 sm:p-5 lg:p-6 flex flex-col gap-3 sm:gap-4 relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs theme-text-muted px-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm sm:text-base font-semibold theme-text tabular-nums">
                Tuần {shareRangeTitle}
              </h1>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span className="tabular-nums">{shareEvents.length} buổi</span>
            </div>
            <span>
              Nhấp vào từng buổi để xem chi tiết
            </span>
          </div>

          <PageTransitionLayer
            viewKey={`read-only-${formatISODate(shareAnchor)}`}
            slideDirection={navDirection}
          >
            <CalendarGrid
              viewMode="week"
              anchorDate={shareAnchor}
              events={shareEvents}
              roleConfig={ROLE_CONFIGS.student}
              onSelectEvent={(ev) => setReadOnlyEvent(ev)}
              onCreateAtSlot={() => {}}
              onToggleStudyComplete={() => {}}
              onSelectDateInWeek={() => {}}
              readOnly
              hasWallpaper={Boolean(effectiveShareOpts.keepBackgroundAndGlass && (wallpaper || showReadOnlyPresetBg))}
              activePreset={effectiveShareOpts.keepBackgroundAndGlass ? themePrefs.presetId : null}
              cardStyle={themePrefs.cardStyle}
              subjectColorLocks={subjectColorLocks}
              glassEnabled={useReadOnlyGlass}
              glassOpacity={glassConfig.opacity}
            />
          </PageTransitionLayer>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] theme-text-muted px-1 pt-1">
            <span>
              Chế độ chỉ xem: đã ẩn toàn bộ nút thêm/sửa/xóa, điểm danh, học phí/QR và ghi chú riêng tư.
            </span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-2.5 rounded-sm bg-blue-700" />
                Buổi học
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-2.5 rounded-sm bg-amber-50 border border-dashed border-amber-500" />
                Tự học
              </span>
            </div>
          </div>
        </main>

        <ReadOnlyEventModal
          open={Boolean(readOnlyEvent)}
          event={readOnlyEvent}
          showClassOrTeacher={effectiveShareOpts.showClassOrTeacher}
          showHomeworkAndGoal={effectiveShareOpts.showHomeworkAndGoal}
          onClose={() => setReadOnlyEvent(null)}
        />
        </div>
        <StickerRainOverlay burstKey={stickerBurstKey} stickers={activePresetStickers} />
      </>
    );
  }

  // --- Initial / Switcher Onboarding Screen ---
  if (showOnboarding) {
    return (
      <>
        <RoleOnboarding
          currentRole={scheduleState.activeRole}
          initialRemembered={Boolean(loadOnboardingPreference()?.remembered ?? true)}
          canCancel={hasEnteredWorkspace}
          hasSampleData={Boolean(scheduleState.isSampleData)}
          eventCount={scheduleState.events.length}
          activePreset={themePrefs.presetId}
          colorMode={colorMode}
          effectiveColorMode={effectiveColorMode}
          wallpaperByMode={wallpaperByMode}
          overlayStrength={overlayStrength}
          activeWallpaperSrc={activeModeWallpaperSrc}
          onChangeColorMode={handleChangeColorMode}
          onSelectBuiltInWallpaper={handleSelectOnboardingWallpaper}
          onApplyPreset={handleApplyPreset}
          onSelectRole={handleCompleteOnboarding}
          onCancel={() => triggerPageTransition(() => setShowOnboarding(false))}
          onLoadSampleData={handleLoadSampleData}
          onClearAllData={handleClearAllData}
        />
        <StickerRainOverlay burstKey={stickerBurstKey} stickers={activePresetStickers} />
      </>
    );
  }

  const isDarkTheme = isPresetDark(themePrefs.presetId);
  const activePresetConfig = themePrefs.presetId ? THEME_PRESETS[themePrefs.presetId] : null;
  const showPresetBgImage = Boolean(
    !wallpaper &&
      themePrefs.showPresetBackground !== false &&
      activePresetConfig?.backgroundImage
  );
  const hasAnyBackground = Boolean(wallpaper) || showPresetBgImage;

  const wallpaperScrimClass =
    themePrefs.presetId === 'midnight'
      ? 'bg-[#0b1120]/50'
      : themePrefs.presetId === 'night_owl'
      ? 'bg-[#12102b]/48'
      : themePrefs.presetId === 'crimson-web'
      ? 'bg-[#0f172a]/50'
      : themePrefs.presetId === 'cyber-mecha'
      ? 'bg-[#0f172a]/48'
      : themePrefs.presetId === 'grand-line'
      ? 'bg-[#f8f4eb]/36'
      : themePrefs.presetId === 'stark-titan'
      ? 'bg-[#e2e8f0]/38'
      : themePrefs.presetId === 'cozy-chibi'
      ? 'bg-[#fffbf0]/32'
      : themePrefs.presetId === 'spirit-ninja'
      ? 'bg-[#f4fbf2]/34'
      : themePrefs.presetId === 'sky-castle'
      ? 'bg-[#eef6fe]/32'
      : themePrefs.presetId === 'forest-cozy'
      ? 'bg-[#f4f7f0]/36'
      : themePrefs.presetId === 'mochi-cat'
      ? 'bg-[#fff8eb]/32'
      : themePrefs.presetId === 'cloud-shiba'
      ? 'bg-[#e0f2fe]/32'
      : themePrefs.presetId === 'red-panda'
      ? 'bg-[#fcf9f2]/32'
      : themePrefs.presetId === 'star-penguin'
      ? 'bg-[#e0f7fa]/32'
      : themePrefs.presetId === 'matcha'
      ? 'bg-[#f4faf4]/34'
      : themePrefs.presetId === 'sakura'
      ? 'bg-[#fff5f8]/34'
      : themePrefs.presetId === 'solar'
      ? 'bg-[#fffde8]/36'
      : themePrefs.presetId === 'ocean'
      ? 'bg-[#e6f3fd]/36'
      : themePrefs.presetId === 'berry'
      ? 'bg-[#f8effb]/34'
      : themePrefs.presetId === 'cafe'
      ? 'bg-[#f8efe3]/34'
      : themePrefs.presetId === 'stem'
      ? 'bg-[#eef6fe]/32'
      : themePrefs.presetId === 'garden'
      ? 'bg-[#f2faf4]/32'
      : theme === 'focus'
      ? 'bg-[#e9f2f7]/34'
      : theme === 'minimal'
      ? 'bg-white/36'
      : 'bg-[#fffaf0]/30';

  return (
    <>
      <div
        data-theme={theme}
        data-preset={themePrefs.presetId ?? undefined}
        data-card-style={themePrefs.cardStyle}
        data-glass={glassConfig.enabled ? 'true' : 'false'}
        data-glass-low={isLowGlassPerfMode ? 'true' : 'false'}
        style={
          {
            '--glass-alpha': (glassConfig.enabled ? glassConfig.opacity / 100 : 1).toFixed(2),
            '--glass-shell-blur': `${computedShellBlur}px`,
            '--glass-card-blur': `${computedCardBlur}px`,
          } as CSSProperties
        }
        className="min-h-screen flex flex-col theme-canvas theme-text relative tn-page-enter"
      >
        {/* Custom Wallpaper or Built-in Preset Artwork Layer with Theme-Aware Readability Scrim */}
        {wallpaper ? (
          <div
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none z-0 overflow-hidden no-print"
          >
            <img
              src={wallpaper.dataUrl}
              alt=""
              className="w-full h-full object-cover scale-105 transition-all duration-200"
              style={{
                opacity: wallpaper.opacity / 100,
                filter: `blur(${wallpaper.blur}px)`,
              }}
            />
            <div className={`absolute inset-0 ${wallpaperScrimClass}`} />
          </div>
        ) : (
          showPresetBgImage &&
          activePresetConfig?.backgroundImage && (
            <div
              aria-hidden="true"
              className="fixed inset-0 pointer-events-none z-0 overflow-hidden no-print"
            >
              <img
                src={activePresetConfig.backgroundImage}
                alt=""
                className="w-full h-full object-cover transition-opacity duration-300"
                style={{
                  opacity: activePresetConfig.backgroundOpacity ?? 0.58,
                }}
              />
              <div className={`absolute inset-0 ${wallpaperScrimClass}`} />
            </div>
          )
        )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 theme-header backdrop-blur-sm border-b px-3 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 no-print">
        {/* Left Zone: Brand wordmark + mobile menu trigger + Trang đầu */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu bộ lọc"
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (activeSection !== 'calendar') {
                handleChangeSection('calendar');
              }
              handleToday();
            }}
            className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0 theme-text"
          >
            Lịch<span className="text-[var(--theme-accent)]">Học</span>
          </a>
          <button
            type="button"
            onClick={handleOpenRoleSwitcher}
            title="Quay lại trang đầu để đổi chế độ"
            className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold theme-card border rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 ml-0.5 sm:ml-1 cursor-pointer ${
              isDarkTheme ? 'hover:bg-white/10' : 'hover:bg-slate-50'
            }`}
          >
            <ArrowLeft className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline">Trang đầu</span>
          </button>
        </div>

        {/* Center Zone: Week/Month navigation (calendar section) or section label */}
        {effectiveSection === 'calendar' ? (
          <div className="hidden md:flex items-center gap-3 lg:gap-4 min-w-0">
            <div className="flex items-center border border-[var(--theme-border)] rounded-lg theme-soft p-0.5 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                aria-label={viewMode === 'week' ? 'Tuần trước' : 'Tháng trước'}
                className={`p-1.5 rounded-md theme-text-muted transition-colors ${
                  isDarkTheme ? 'hover:bg-white/10 hover:text-white' : 'hover:bg-white hover:text-slate-900'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className={`px-2.5 py-1 text-xs font-semibold theme-text rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isDarkTheme ? 'hover:bg-white/10' : 'hover:bg-white hover:text-[var(--theme-accent)]'
                }`}
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label={viewMode === 'week' ? 'Tuần sau' : 'Tháng sau'}
                className={`p-1.5 rounded-md theme-text-muted transition-colors ${
                  isDarkTheme ? 'hover:bg-white/10 hover:text-white' : 'hover:bg-white hover:text-slate-900'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <h1 className="text-sm lg:text-base font-semibold theme-text tabular-nums whitespace-nowrap truncate">
              {rangeTitle}
            </h1>

            {/* View Mode Switcher */}
            <div className={`flex items-center gap-0.5 p-0.5 rounded-lg shrink-0 ${isDarkTheme ? 'bg-white/10' : 'theme-soft border border-[var(--theme-border)]'}`}>
              <button
                type="button"
                onClick={() => handleChangeViewMode('week')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'week'
                    ? 'theme-card text-[var(--theme-accent)] shadow-xs'
                    : 'theme-text-muted hover:opacity-100'
                }`}
              >
                Tuần
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('month')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'month'
                    ? 'theme-card text-[var(--theme-accent)] shadow-xs'
                    : 'theme-text-muted hover:opacity-100'
                }`}
              >
                Tháng
              </button>
            </div>
          </div>
        ) : (
          <div className="hidden md:flex items-center gap-2 text-sm font-semibold theme-text">
            <span>Học sinh &amp; Học phí</span>
            <span aria-hidden="true" className="opacity-35">·</span>
            <span className="theme-text-muted font-medium">{roleConfig.label}</span>
          </div>
        )}

        {/* Right Zone: Attendance / Student progress button + Primary CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {effectiveSection === 'calendar' && (
            <div className={`flex md:hidden items-center gap-0.5 p-0.5 rounded-lg ${isDarkTheme ? 'bg-white/10' : 'theme-soft border border-[var(--theme-border)]'}`}>
              <button
                type="button"
                onClick={() => handleChangeViewMode('week')}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'week'
                    ? 'theme-card text-[var(--theme-accent)] shadow-xs'
                    : 'theme-text-muted'
                }`}
              >
                Tuần
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('month')}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'month'
                    ? 'theme-card text-[var(--theme-accent)] shadow-xs'
                    : 'theme-text-muted'
                }`}
              >
                Tháng
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setQuickImportOpen(true)}
            title="Nhập nhanh TKB từ văn bản hoặc Excel"
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold theme-card border rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkTheme ? 'hover:bg-white/10' : 'hover:bg-slate-50'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
            <span className="hidden xl:inline">Nhập nhanh TKB</span>
          </button>

          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            title="Chia sẻ TKB (chỉ xem)"
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold theme-card border rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkTheme ? 'hover:bg-white/10' : 'hover:bg-slate-50'
            }`}
          >
            <Share2 className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
            <span className="hidden 2xl:inline">Chia sẻ TKB</span>
          </button>

          {/* Glassmorphism quick toggle + compact opacity slider (full control also in Đổi giao diện) */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border shadow-xs transition-colors shrink-0 ${
              glassConfig.enabled
                ? isDarkTheme
                  ? 'theme-card border-cyan-400/45'
                  : 'theme-card border-[var(--theme-accent)]/40'
                : 'theme-card'
            }`}
          >
            <button
              type="button"
              onClick={handleToggleGlass}
              aria-pressed={glassConfig.enabled}
              title={
                glassConfig.enabled
                  ? `Đang bật Kính mờ (${glassConfig.opacity}%) — bấm để tắt`
                  : 'Bật hiệu ứng Kính mờ trong suốt'
              }
              className={`inline-flex items-center gap-1 px-2 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                glassConfig.enabled ? 'text-[var(--theme-accent)]' : 'theme-text-muted'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline font-mono tabular-nums text-[11px]">
                {glassConfig.enabled ? `${glassConfig.opacity}%` : 'Tắt'}
              </span>
            </button>
            {glassConfig.enabled && (
              <div className="hidden 2xl:flex items-center pr-2.5 gap-1.5">
                <input
                  type="range"
                  min={MIN_GLASS_OPACITY}
                  max={MAX_GLASS_OPACITY}
                  step={1}
                  value={glassConfig.opacity}
                  onChange={(e) => handleChangeGlassOpacity(Number(e.target.value))}
                  aria-label="Độ mờ kính trên thanh công cụ"
                  title={`Độ mờ kính: ${glassConfig.opacity}%`}
                  className="w-16 h-1.5 bg-slate-300/60 rounded-lg appearance-none cursor-pointer accent-[var(--theme-accent)]"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setNotificationModalOpen(true)}
            title={
              notificationSettings.enabled
                ? notificationSettings.muted
                  ? 'Thông báo nhắc lịch (đang tắt tiếng)'
                  : 'Cài đặt thông báo & âm thanh nhắc lịch'
                : 'Thông báo nhắc lịch (đang tắt)'
            }
            aria-label="Thông báo & âm thanh"
            className={`inline-flex items-center justify-center p-2 text-xs font-semibold theme-card border rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer ${
              isDarkTheme ? 'hover:bg-white/10' : 'hover:bg-slate-50'
            }`}
          >
            {!notificationSettings.enabled ? (
              <BellOff className="w-3.5 h-3.5 theme-text-muted" />
            ) : notificationSettings.muted ? (
              <VolumeX className="w-3.5 h-3.5 text-amber-500" />
            ) : (
              <Bell className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
            )}
          </button>

          <ThemeSwitcher
            theme={theme}
            activePreset={themePrefs.presetId}
            cardStyle={themePrefs.cardStyle}
            glassEnabled={glassConfig.enabled}
            glassOpacity={glassConfig.opacity}
            showPresetBackground={themePrefs.showPresetBackground !== false}
            availableSubjects={availableSubjects}
            subjectColorLocks={subjectColorLocks}
            onChangeTheme={handleChangeBaseTheme}
            onApplyPreset={handleApplyPreset}
            onChangeCardStyle={handleChangeCardStyle}
            onToggleGlass={handleToggleGlass}
            onChangeGlassOpacity={handleChangeGlassOpacity}
            onTogglePresetBackground={handleTogglePresetBackground}
            onSetSubjectColorLock={handleSetSubjectColorLock}
            onRemoveSubjectColorLock={handleRemoveSubjectColorLock}
            wallpaper={wallpaper}
            onChangeWallpaper={handleChangeWallpaper}
          />

          <button
            type="button"
            onClick={() => setQuickPanelOpen(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold theme-card border rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkTheme ? 'hover:bg-white/10' : 'hover:bg-slate-50'
            }`}
          >
            {isStudentMode ? (
              <>
                <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden sm:inline">Tiến độ</span>
              </>
            ) : (
              <>
                <ClipboardCheck className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span className="hidden sm:inline">Điểm danh</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreate()}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold theme-accent-btn rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Thêm lịch</span>
            <span className="sm:hidden">Thêm</span>
          </button>
        </div>
      </header>

      {/* Main Layout: Desktop Sidebar + Main Viewport */}
      <div className="flex-1 flex min-h-0 relative z-10">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block sticky top-16 h-[calc(100vh-4rem)] no-print">
          <Sidebar
            activeRole={scheduleState.activeRole}
            activeSection={effectiveSection}
            activePreset={themePrefs.presetId}
            activeCategories={scheduleState.activeCategories}
            categoryCounts={categoryCounts}
            stats={stats}
            viewMode={viewMode}
            onChangeSection={handleChangeSection}
            onToggleCategory={handleToggleCategory}
            isSampleData={Boolean(scheduleState.isSampleData)}
            totalEventCount={scheduleState.events.length}
            onLoadSampleData={handleLoadSampleData}
            onClearAllData={handleClearAllData}
            onOpenBackup={() => setBackupModalOpen(true)}
            onOpenQuickImport={() => setQuickImportOpen(true)}
            onOpenShare={() => setShareModalOpen(true)}
          />
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/40 backdrop-blur-[1px] no-print"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="w-[290px] max-w-[85vw] h-full theme-sidebar shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <Sidebar
                activeRole={scheduleState.activeRole}
                activeSection={effectiveSection}
                activePreset={themePrefs.presetId}
                activeCategories={scheduleState.activeCategories}
                categoryCounts={categoryCounts}
                stats={stats}
                viewMode={viewMode}
                onChangeSection={handleChangeSection}
                onToggleCategory={handleToggleCategory}
                isSampleData={Boolean(scheduleState.isSampleData)}
                totalEventCount={scheduleState.events.length}
                onLoadSampleData={handleLoadSampleData}
                onClearAllData={handleClearAllData}
                onOpenBackup={() => setBackupModalOpen(true)}
                onOpenQuickImport={() => setQuickImportOpen(true)}
                onOpenShare={() => setShareModalOpen(true)}
                onCloseMobile={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-6 flex flex-col gap-3 sm:gap-4">
          {/* Mobile/Tablet Section Toggle Bar (< lg) — role switching is done from Trang đầu */}
          {!isStudentMode && (
            <div className="lg:hidden grid grid-cols-2 gap-1 p-1 theme-card border rounded-xl no-print">
              <button
                type="button"
                onClick={() => handleChangeSection('calendar')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  effectiveSection === 'calendar'
                    ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] border border-[var(--theme-border)]'
                    : 'theme-text-muted border border-transparent'
                }`}
              >
                Lịch dạy
              </button>
              <button
                type="button"
                onClick={() => handleChangeSection('tuition')}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  effectiveSection === 'tuition'
                    ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] border border-[var(--theme-border)]'
                    : 'theme-text-muted border border-transparent'
                }`}
              >
                Học sinh &amp; Học phí
              </button>
            </div>
          )}

          <PageTransitionLayer
            viewKey={`${scheduleState.activeRole}-${effectiveSection}`}
            className="flex flex-col gap-3 sm:gap-4"
          >
          {effectiveSection === 'tuition' && !isStudentMode ? (
            <TuitionView
              activeRole={scheduleState.activeRole}
              anchorDate={anchorDate}
              onChangeAnchorDate={setAnchorDate}
              events={scheduleState.events}
              profiles={tuitionProfiles}
              chargeUnexcused={chargeUnexcused}
              invoicePaidMap={invoicePaidMap}
              bankInfo={bankInfo}
              onToggleChargeUnexcused={handleToggleChargeUnexcused}
              onToggleInvoicePaid={handleToggleInvoicePaid}
              onAddProfile={handleAddProfile}
              onUpdateProfile={handleUpdateProfile}
              onDeleteProfile={handleDeleteProfile}
              onUpdateBankInfo={handleUpdateBankInfo}
            />
          ) : (
            <>
              {/* Mobile date navigation bar (< md) */}
              <div className="md:hidden flex items-center justify-between gap-2 theme-card border rounded-xl px-2.5 py-2">
                <h1 className="text-sm font-semibold theme-text tabular-nums truncate">
                  {rangeTitle}
                </h1>
                <div className="flex items-center border border-[var(--theme-border)] rounded-lg theme-soft p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Trước"
                    className="p-1.5 rounded theme-text-muted hover:bg-white/60"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToday}
                    className="px-2 py-1 text-[11px] font-semibold theme-text hover:bg-white/60 rounded whitespace-nowrap"
                  >
                    Hôm nay
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Sau"
                    className="p-1.5 rounded theme-text-muted hover:bg-white/60"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Mobile category filter strip (< lg) */}
              <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {CATEGORY_ORDER.map((cat) => {
                  const active = scheduleState.activeCategories[cat];
                  const swatch =
                    cat === 'official'
                      ? 'bg-[#A6E3C3] border border-[#6CC297]'
                      : cat === 'extra'
                      ? 'bg-[#A9D1FA] border border-[#6DA8EB]'
                      : 'bg-[#F7DC88] border border-[#E1B640]';
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleToggleCategory(cat)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white border-slate-300 text-slate-900'
                          : 'bg-slate-100 border-transparent text-slate-400'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-sm shrink-0 ${
                          active ? swatch : 'bg-slate-300'
                        }`}
                      />
                      {roleConfig.categoryLabels[cat]}
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {categoryCounts[cat]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Contextual workspace header strip (desktop clean metadata line) */}
              <div className="hidden lg:flex items-center justify-between gap-4 px-0.5">
                <div className="flex items-center gap-2 text-xs theme-text-muted min-w-0">
                  <span className="font-semibold theme-text">{roleConfig.label}</span>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="tabular-nums">
                    {stats.totalSessions} buổi ({stats.classSessions} cố định, {stats.studyBlocks} tự học)
                  </span>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="font-mono tabular-nums theme-text font-medium">
                    {stats.totalHoursLabel}
                  </span>
                  {roleConfig.showTuition && (
                    <>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span className="tabular-nums text-[var(--theme-accent)] font-medium">
                        Đã thu {formatVND(stats.tuitionCollected)}
                      </span>
                    </>
                  )}
                  {stats.conflictSessions > 0 && (
                    <>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span className="inline-flex items-center gap-1 text-rose-500 font-semibold tabular-nums">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {stats.conflictSessions} lịch trùng giờ
                      </span>
                    </>
                  )}
                </div>

                <div className="text-xs theme-text-muted whitespace-nowrap shrink-0">
                  Nhấp vào ô trống để thêm lịch nhanh
                </div>
              </div>

              {/* Compact collapsible Empty State banner when no sessions exist in current view */}
              {visibleEvents.filter((e) => activeRangeISOs.includes(e.date)).length === 0 &&
                !emptyBannerDismissed && (
                  <div className="theme-card border rounded-2xl shadow-sm px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-border)] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                        <CalendarDays className="w-4 h-4 text-[var(--theme-accent)]" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold theme-text leading-snug">
                          {scheduleState.events.length === 0
                            ? 'Lịch của bạn đang trống'
                            : `Chưa có lịch trong ${viewMode === 'week' ? 'tuần này' : 'tháng này'}`}
                        </h2>
                        <p className="text-xs theme-text-muted mt-0.5 leading-snug">
                          Nhấp trực tiếp vào ô giờ trên lưới lịch hoặc chọn thao tác nhanh bên cạnh để bắt đầu.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenCreate()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold theme-accent-btn rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Thêm buổi đầu tiên
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickImportOpen(true)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold theme-card border rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer ${
                          isDarkTheme ? 'hover:bg-white/10' : 'hover:bg-slate-50'
                        }`}
                      >
                        <ClipboardPaste className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        Nhập nhanh TKB
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmptyBannerDismissed(true)}
                        aria-label="Thu gọn gợi ý"
                        title="Thu gọn gợi ý"
                        className="p-1.5 theme-text-muted hover:opacity-100 rounded-lg transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

              {/* Calendar Grid Display Component with directional slide transitions */}
              <PageTransitionLayer
                viewKey={`${scheduleState.activeRole}-${viewMode}-${formatISODate(anchorDate)}`}
                slideDirection={navDirection}
              >
                <CalendarGrid
                  viewMode={viewMode}
                  anchorDate={anchorDate}
                  events={visibleEvents}
                  roleConfig={roleConfig}
                  onSelectEvent={handleSelectEvent}
                  onCreateAtSlot={(dateISO, startTime) => handleOpenCreate(dateISO, startTime)}
                  onToggleStudyComplete={handleToggleStudyComplete}
                  onSelectDateInWeek={handleSelectDateInWeek}
                  hasWallpaper={hasAnyBackground}
                  activePreset={themePrefs.presetId}
                  cardStyle={themePrefs.cardStyle}
                  subjectColorLocks={subjectColorLocks}
                  glassEnabled={glassConfig.enabled}
                  glassOpacity={glassConfig.opacity}
                />
              </PageTransitionLayer>

              {/* Bottom Status Bar */}
              <BottomStatusBar
                activeRole={scheduleState.activeRole}
                attendanceCounts={attendanceCounts}
                hideCancelled={hideCancelled}
                onToggleHideCancelled={handleToggleHideCancelled}
                studentSummary={studentSummary}
              />
            </>
          )}
          </PageTransitionLayer>
          {/* Small local-first browser storage reminder footer */}
          <footer className="text-xs theme-text-muted opacity-75 text-center px-2 pt-1 pb-2 no-print">
            Lưu cục bộ trên trình duyệt (Local-First) — dữ liệu không gửi lên máy chủ. Hãy xuất JSON trước khi xóa cache hoặc đổi máy.
          </footer>
        </main>
      </div>

      {/* Quick Attendance / Student Progress Modal */}
      <QuickAttendanceModal
        open={quickPanelOpen}
        activeRole={scheduleState.activeRole}
        roleConfig={roleConfig}
        events={activeRangeEvents}
        rangeTitle={rangeTitle}
        hideCancelled={hideCancelled}
        studentSummary={studentSummary}
        onToggleHideCancelled={handleToggleHideCancelled}
        onClose={() => setQuickPanelOpen(false)}
        onUpdateSessionAttendance={handleUpdateSessionAttendance}
        onUpdateStudentProgress={handleUpdateStudentProgress}
        onSelectEvent={handleSelectEvent}
      />

      {/* Create / Full Edit Modal */}
      <EventCreateModal
        open={createModalState.open}
        mode={createModalState.mode}
        event={modalEvent}
        allEvents={scheduleState.events}
        initialDate={createModalState.initialDate}
        initialStartTime={createModalState.initialStartTime}
        activeRole={scheduleState.activeRole}
        roleConfig={roleConfig}
        activePreset={themePrefs.presetId}
        globalCardStyle={themePrefs.cardStyle}
        notificationSettings={notificationSettings}
        audioAssets={audioAssets}
        onClose={() => setCreateModalState((prev) => ({ ...prev, open: false }))}
        onSave={handleSaveEvent}
      />

      {/* Right Slide-Over Drawer (Desktop) / Bottom Sheet (Mobile) */}
      <EventDrawer
        open={drawerState.open}
        event={drawerEvent}
        allEvents={scheduleState.events}
        activeRole={scheduleState.activeRole}
        roleConfig={roleConfig}
        activePreset={themePrefs.presetId}
        globalCardStyle={themePrefs.cardStyle}
        onClose={() => setDrawerState({ open: false, eventId: null })}
        onOpenFullEdit={handleOpenFullEdit}
        onQuickUpdate={handleQuickUpdate}
        onDeleteSingle={handleDeleteSingle}
        onDeleteSeries={handleDeleteSeries}
        onUpdateSessionAttendance={handleUpdateSessionAttendance}
        onUpdateStudentProgress={handleUpdateStudentProgress}
        onUpdateStudentAttendance={handleUpdateStudentAttendance}
        onToggleStudentTuition={handleToggleStudentTuition}
        onToggleSessionTuition={handleToggleSessionTuition}
      />

      {/* JSON Backup / Restore Modal */}
      <DataBackupModal
        open={backupModalOpen}
        state={scheduleState}
        wallpaper={wallpaper}
        usingIndexedDB={usingIndexedDB}
        onClose={() => setBackupModalOpen(false)}
        onBackupImported={handleBackupImported}
      />

      {/* Quick Text Timetable Import Modal */}
      <QuickImportModal
        open={quickImportOpen}
        anchorDate={anchorDate}
        activeRole={scheduleState.activeRole}
        activePreset={themePrefs.presetId}
        existingEvents={scheduleState.events}
        onClose={() => setQuickImportOpen(false)}
        onImportEvents={handleQuickImportEvents}
      />

      {/* Share Read-Only Timetable Modal */}
      <ShareScheduleModal
        open={shareModalOpen}
        anchorDate={anchorDate}
        events={visibleEvents}
        roleLabel={roleConfig.label}
        isDarkTheme={isDarkTheme}
        shareOptions={shareOptions}
        onChangeShareOptions={setShareOptions}
        onClose={() => setShareModalOpen(false)}
        onEnterReadOnlyView={(opts) => {
          triggerPageTransition(() => {
            setShareOptions(opts);
            setLocalReadOnlyMode(true);
          });
        }}
        onNotify={showToast}
      />

      {/* Notification & Audio Settings Modal */}
      <NotificationSettingsModal
        open={notificationModalOpen}
        settings={notificationSettings}
        audioAssets={audioAssets}
        roleConfig={roleConfig}
        usingIndexedDB={usingIndexedDB}
        onChangeSettings={setNotificationSettings}
        onAudioAssetsChange={setAudioAssets}
        onClose={() => setNotificationModalOpen(false)}
      />

      {/* In-app Reminder Toast with Snooze 5m & Mute */}
      {activeReminder && (
        <div
          role="alert"
          className="fixed bottom-5 right-4 sm:right-6 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700/80 p-3.5 no-print tn-modal-enter"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0 mt-0.5">
                <Bell className="w-4 h-4 text-blue-300" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold leading-snug truncate">
                  {activeReminder.title}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {activeReminder.subtitle}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopAllSounds();
                setActiveReminder(null);
              }}
              aria-label="Đóng nhắc lịch"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                stopAllSounds();
                snoozedRemindersRef.current.push({
                  key: activeReminder.eventId,
                  eventId: activeReminder.eventId,
                  title: activeReminder.title,
                  subtitle: activeReminder.subtitle,
                  soundId: activeReminder.soundId,
                  triggerAt: Date.now() + 5 * 60_000,
                });
                setActiveReminder(null);
                showToast('Đã hoãn nhắc lịch thêm 5 phút.');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <Clock className="w-3 h-3" />
              Hoãn 5 phút
            </button>
            <button
              type="button"
              onClick={() => {
                stopAllSounds();
                setNotificationSettings((prev) => ({ ...prev, muted: true }));
                setActiveReminder(null);
                showToast('Đã tắt tiếng chuông nhắc lịch.');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <VolumeX className="w-3 h-3" />
              Tắt tiếng
            </button>
          </div>
        </div>
      )}

      {/* Lightweight inline feedback toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-lg no-print flex items-center gap-2 max-w-[90vw]"
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
      </div>
      <StickerRainOverlay burstKey={stickerBurstKey} stickers={activePresetStickers} />
    </>
  );
}
