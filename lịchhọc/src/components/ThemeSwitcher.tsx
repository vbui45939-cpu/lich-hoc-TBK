import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  Image,
  ImagePlus,
  Lock,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  clampWallpaperBlur,
  clampWallpaperOpacity,
} from '../engine/mediaUtils';
import { compressAndSaveWallpaper } from '../storage/localStore';
import {
  CARD_STYLE_META,
  CARD_STYLE_ORDER,
  DEFAULT_GLASS_OPACITY,
  DEFAULT_SUBJECT_LOCK_SWATCHES,
  MAX_GLASS_OPACITY,
  MIN_GLASS_OPACITY,
  clampGlassOpacity,
  isPresetDark,
  normalizeSubjectKey,
  THEME_PRESETS,
} from '../engine/themePresets';
import { PresetLibrary } from './PresetLibrary';
import type {
  AppTheme,
  CardStyle,
  SubjectColorLockMap,
  ThemePresetId,
  WallpaperConfig,
} from '../types/schedule';

export const THEME_STORAGE_KEY = 'lichhoc_theme_v1';

interface ThemeOption {
  id: AppTheme;
  label: string;
  description: string;
  previewDots: [string, string, string];
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'pastel',
    label: 'Pastel Cute',
    description: 'Nền kem dịu mắt, bo tròn mềm mại',
    previewDots: ['#FFF3CC', '#E5F7EE', '#E6F1FE'],
  },
  {
    id: 'minimal',
    label: 'Sáng Tối Giản',
    description: 'Trắng sạch sẽ, tương phản rõ nét',
    previewDots: ['#FFFFFF', '#E2E8F0', '#1D4ED8'],
  },
  {
    id: 'focus',
    label: 'Xanh Dịu (Focus)',
    description: 'Tông xanh mát nhẹ, tập trung lâu dài',
    previewDots: ['#EBF3F8', '#B8D8E8', '#0F766E'],
  },
];

export function loadSavedTheme(): AppTheme {
  if (typeof window === 'undefined') return 'pastel';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'pastel' || raw === 'minimal' || raw === 'focus') {
      return raw;
    }
    return 'pastel';
  } catch {
    return 'pastel';
  }
}

export function saveThemePreference(theme: AppTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}

interface ThemeSwitcherProps {
  theme: AppTheme;
  activePreset: ThemePresetId | null;
  cardStyle: CardStyle;
  glassEnabled: boolean;
  glassOpacity: number;
  showPresetBackground: boolean;
  availableSubjects: string[];
  subjectColorLocks: SubjectColorLockMap;
  onChangeTheme: (theme: AppTheme) => void;
  onApplyPreset: (presetId: ThemePresetId) => void;
  onChangeCardStyle: (style: CardStyle) => void;
  onToggleGlass: () => void;
  onChangeGlassOpacity: (value: number) => void;
  onTogglePresetBackground: () => void;
  onSetSubjectColorLock: (subject: string, hex: string) => void;
  onRemoveSubjectColorLock: (subjectKey: string) => void;
  wallpaper: WallpaperConfig | null;
  onChangeWallpaper: (
    next: WallpaperConfig | null
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}

export function ThemeSwitcher({
  theme,
  activePreset,
  cardStyle,
  glassEnabled,
  glassOpacity,
  showPresetBackground,
  availableSubjects,
  subjectColorLocks,
  onChangeTheme,
  onApplyPreset,
  onChangeCardStyle,
  onToggleGlass,
  onChangeGlassOpacity,
  onTogglePresetBackground,
  onSetSubjectColorLock,
  onRemoveSubjectColorLock,
  wallpaper,
  onChangeWallpaper,
}: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(DEFAULT_SUBJECT_LOCK_SWATCHES[0].hex);
  const [wallpaperNotice, setWallpaperNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const dark = isPresetDark(activePreset);
  const currentLabel = activePreset
    ? THEME_PRESETS[activePreset].name
    : (THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[0]).label;

  const handleWallpaperFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setWallpaperNotice(null);
    const saved = await compressAndSaveWallpaper(
      file,
      wallpaper ? clampWallpaperOpacity(wallpaper.opacity) : 14,
      wallpaper ? clampWallpaperBlur(wallpaper.blur) : 2
    );
    setUploading(false);

    if (!saved.ok || !saved.data) {
      setWallpaperNotice({
        type: 'error',
        text: saved.error || 'Không thể lưu ảnh nền vào trình duyệt.',
      });
      return;
    }

    const applied = await onChangeWallpaper(saved.data.wallpaper);
    if (!applied.ok) {
      setWallpaperNotice({
        type: 'error',
        text: applied.error || 'Không thể cập nhật ảnh nền.',
      });
      return;
    }

    setWallpaperNotice({
      type: 'success',
      text: `Đã nén và lưu ảnh nền vào IndexedDB (~${saved.data.sizeKB} KB).`,
    });
  };

  const handleRemoveWallpaper = () => {
    void onChangeWallpaper(null);
    setWallpaperNotice({
      type: 'success',
      text: 'Đã xóa ảnh nền lịch.',
    });
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={`Đổi giao diện (hiện tại: ${currentLabel})`}
        className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold theme-card border rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          dark ? 'hover:bg-white/10' : 'hover:bg-slate-50'
        }`}
      >
        <Palette className="w-3.5 h-3.5 shrink-0 text-amber-400" />
        <span className="hidden lg:inline">Đổi giao diện</span>
      </button>

      {open && (
        <div
          role="menu"
          className={`theme-popover absolute right-0 mt-2 w-[320px] sm:w-[392px] max-h-[82vh] overflow-y-auto calendar-scroll border rounded-2xl shadow-xl p-3 z-50 flex flex-col gap-3 ${
            dark
              ? 'border-[var(--theme-border)] text-[var(--theme-text)]'
              : 'border-slate-200/90 text-slate-900'
          }`}
        >
          {/* Glassmorphism Toggle & Opacity Slider (0%–95%, saved per preset + global) */}
          <div
            className={`px-2.5 py-2 rounded-xl border flex flex-col gap-2 transition-colors ${
              glassEnabled
                ? dark
                  ? 'bg-cyan-500/12 border-cyan-400/40'
                  : 'bg-[var(--theme-accent-soft)]/75 border-[var(--theme-accent)]/35'
                : dark
                ? 'bg-white/5 border-white/10'
                : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">
                    Kính mờ (Trong suốt)
                  </div>
                  <div
                    className={`text-[10.5px] leading-tight mt-0.5 ${
                      dark ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {glassEnabled && glassOpacity === 0
                      ? 'Trong suốt hoàn toàn (0%) — lộ rõ ảnh nền phía sau'
                      : glassEnabled && glassOpacity <= 35
                      ? 'Độ mờ thấp: giảm blur thẻ nhỏ để cuộn mượt'
                      : 'Tự động lưu theo từng chủ đề đang dùng'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={glassEnabled}
                onChange={onToggleGlass}
                className="w-4 h-4 rounded accent-[var(--theme-accent)] cursor-pointer shrink-0"
              />
            </label>

            {glassEnabled && (
              <label className="flex flex-col gap-1 pt-0.5">
                <div
                  className={`flex items-center justify-between text-[11px] ${
                    dark ? 'text-indigo-100/90' : 'text-slate-600'
                  }`}
                >
                  <span>Độ mờ kính</span>
                  <span className="font-mono tabular-nums font-semibold theme-text">
                    {glassOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={MIN_GLASS_OPACITY}
                  max={MAX_GLASS_OPACITY}
                  step={1}
                  value={glassOpacity}
                  onChange={(e) => onChangeGlassOpacity(clampGlassOpacity(Number(e.target.value)))}
                  aria-label="Độ mờ kính"
                  className="w-full h-1.5 bg-slate-300/60 rounded-lg appearance-none cursor-pointer accent-[var(--theme-accent)]"
                />
                <div
                  className={`flex items-center justify-between text-[9.5px] font-mono ${
                    dark ? 'text-slate-400' : 'text-slate-400'
                  }`}
                >
                  <span>Trong ({MIN_GLASS_OPACITY}%)</span>
                  <span>Mặc định {DEFAULT_GLASS_OPACITY}%</span>
                  <span>Đục ({MAX_GLASS_OPACITY}%)</span>
                </div>
              </label>
            )}
          </div>

          {/* Toggle built-in preset artwork background */}
          {activePreset && THEME_PRESETS[activePreset]?.backgroundImage && (
            <label
              className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl border select-none transition-colors ${
                wallpaper ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              } ${
                dark
                  ? 'bg-white/5 border-white/10 hover:bg-white/10'
                  : 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Image className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">
                    Hình nền chủ đề mẫu
                  </div>
                  <div
                    className={`text-[10px] leading-tight mt-0.5 ${
                      dark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {wallpaper
                      ? 'Đang ưu tiên ảnh nền tự tải lên'
                      : 'Hiển thị tranh nền minh họa của chủ đề'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={showPresetBackground}
                disabled={Boolean(wallpaper)}
                onChange={onTogglePresetBackground}
                className="w-4 h-4 rounded accent-[var(--theme-accent)] cursor-pointer shrink-0 disabled:cursor-not-allowed"
              />
            </label>
          )}

          {/* 8 Schedule Card Styles selector */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span
                className={`text-[11px] font-semibold ${
                  dark ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Kiểu thẻ lịch (8 mẫu)
              </span>
              {cardStyle !== 'classic' && (
                <button
                  type="button"
                  onClick={() => onChangeCardStyle('classic')}
                  className="text-[10.5px] font-medium text-[var(--theme-accent)] hover:underline cursor-pointer"
                >
                  Đặt mặc định
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['classic', ...CARD_STYLE_ORDER] as CardStyle[]).map((styleId) => {
                const meta = CARD_STYLE_META[styleId];
                const active = cardStyle === styleId;

                const previewClass =
                  styleId === 'minimal-border'
                    ? 'bg-white text-slate-800 border border-slate-200 border-l-[3px] border-l-emerald-500 rounded-md'
                    : styleId === 'glass'
                    ? 'bg-gradient-to-br from-white/80 to-sky-100/70 text-slate-800 border border-white/90 shadow-xs rounded-lg'
                    : styleId === 'brutalist'
                    ? 'bg-amber-300 text-slate-900 border-[1.5px] border-slate-900 shadow-[2px_2px_0_0_#0f172a] rounded-md'
                    : styleId === 'ticket'
                    ? 'bg-[#fdf6e2] text-amber-950 border border-dashed border-[#c9b382] rounded-md'
                    : styleId === 'neon-dark'
                    ? 'bg-[#0f172a] text-cyan-100 border border-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.5)] rounded-md'
                    : styleId === 'sticky-note'
                    ? 'bg-[#fee2e2] text-rose-950 border border-[#f5b7bc] rounded-sm relative'
                    : styleId === 'capsule'
                    ? 'bg-[#f3e8ff] text-purple-950 border border-[#d8b4fe] rounded-full'
                    : styleId === 'aura'
                    ? 'bg-gradient-to-r from-[#ffedd5] via-[#ffe4e6] to-[#f3e8ff] text-rose-950 border border-rose-300 rounded-lg'
                    : 'bg-[#e6f7ee] text-emerald-950 border border-[#9fd9b8] rounded-lg';

                return (
                  <button
                    key={styleId}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeCardStyle(styleId)}
                    title={meta.description}
                    className={`p-1.5 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                      active
                        ? dark
                          ? 'bg-cyan-500/20 border-cyan-400 ring-1 ring-cyan-400/50'
                          : 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent)] ring-1 ring-[var(--theme-accent)]/35'
                        : dark
                        ? 'bg-white/5 border-white/10 hover:bg-white/10'
                        : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/80'
                    }`}
                  >
                    <div
                      className={`h-7 px-1.5 flex items-center justify-between gap-1 text-[8.5px] font-bold leading-none ${previewClass}`}
                    >
                      {styleId === 'sticky-note' && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 left-1/2 -translate-x-1/2 w-5 h-1.5 bg-white/80 border border-slate-300/60 rounded-[1px]"
                        />
                      )}
                      <span className="truncate">08:00</span>
                      {active && <Check className="w-2.5 h-2.5 shrink-0 stroke-[3]" />}
                    </div>
                    <span className="text-[10px] font-semibold leading-tight truncate px-0.5">
                      {meta.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6 Featured Preset Theme Cards */}
          <div
            className={`pt-2 border-t flex flex-col gap-2 ${
              dark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span
                className={`text-[11px] font-semibold ${
                  dark ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Thư viện chủ đề mẫu
              </span>
              <span
                className={`text-[10px] ${
                  dark ? 'text-slate-400' : 'text-slate-400'
                }`}
              >
                Áp dụng 1 chạm
              </span>
            </div>
            <PresetLibrary
              activePreset={activePreset}
              onApplyPreset={onApplyPreset}
              layout="menu"
            />
          </div>

          {/* Subject Color Locks (Optional cross-preset subject pinning) */}
          <div
            className={`pt-2 border-t flex flex-col gap-2 ${
              dark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                  dark ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                <Lock className="w-3 h-3 text-[var(--theme-accent)]" />
                Khóa màu theo môn
              </span>
              <span className="text-[10px] text-slate-400">
                {Object.keys(subjectColorLocks).length} môn đã ghim
              </span>
            </div>

            <p
              className={`text-[10.5px] leading-snug px-0.5 ${
                dark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Ghim 1 màu cố định cho từng môn (VD: Toán, Lý, Anh) để nhận diện lớp nhanh khi đổi preset.
            </p>

            {/* Quick add subject lock */}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newSubjectName.trim()) {
                    e.preventDefault();
                    onSetSubjectColorLock(newSubjectName.trim(), newSubjectColor);
                    setNewSubjectName('');
                  }
                }}
                placeholder="VD: Toán, Lý, Anh..."
                className={`flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-[var(--theme-accent)] ${
                  dark
                    ? 'bg-white/5 border-white/15 text-slate-100 placeholder:text-slate-400'
                    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                }`}
              />
              <input
                type="color"
                value={newSubjectColor}
                onChange={(e) => setNewSubjectColor(e.target.value)}
                aria-label="Chọn màu ghim cho môn"
                className="w-8 h-8 rounded-lg border border-slate-300/80 p-0.5 cursor-pointer bg-transparent shrink-0"
              />
              <button
                type="button"
                disabled={!newSubjectName.trim()}
                onClick={() => {
                  if (!newSubjectName.trim()) return;
                  onSetSubjectColorLock(newSubjectName.trim(), newSubjectColor);
                  setNewSubjectName('');
                }}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg theme-accent-btn disabled:opacity-40 cursor-pointer shrink-0"
                title="Ghim màu môn"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Suggested subjects from existing events (one-tap lock) */}
            {(() => {
              const unlockedSuggestions = availableSubjects.filter(
                (subj) => !subjectColorLocks[normalizeSubjectKey(subj)]
              );
              if (unlockedSuggestions.length === 0) return null;
              return (
                <div className="flex items-center gap-1 flex-wrap">
                  {unlockedSuggestions.slice(0, 6).map((subj, idx) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() =>
                        onSetSubjectColorLock(
                          subj,
                          DEFAULT_SUBJECT_LOCK_SWATCHES[idx % DEFAULT_SUBJECT_LOCK_SWATCHES.length].hex
                        )
                      }
                      className={`px-2 py-0.5 rounded-md border text-[10.5px] font-medium cursor-pointer transition-colors ${
                        dark
                          ? 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      + {subj}
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Active locked subjects */}
            {Object.keys(subjectColorLocks).length > 0 && (
              <div className="flex flex-col gap-1">
                {Object.entries(subjectColorLocks).map(([key, hex]) => {
                  const displayName =
                    availableSubjects.find((s) => normalizeSubjectKey(s) === key) || key;
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg border ${
                        dark
                          ? 'bg-white/5 border-white/10'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="color"
                          value={hex}
                          onChange={(e) => onSetSubjectColorLock(displayName, e.target.value)}
                          aria-label={`Đổi màu khóa cho môn ${displayName}`}
                          className="w-5 h-5 rounded border border-slate-300/70 p-0 cursor-pointer shrink-0 bg-transparent"
                        />
                        <span className="text-xs font-medium truncate">{displayName}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[10px] opacity-65 uppercase">
                          {hex}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveSubjectColorLock(key)}
                          title={`Bỏ khóa màu môn ${displayName}`}
                          className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Classic Base Themes */}
          <div
            className={`pt-2 border-t ${
              dark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            <div
              className={`px-0.5 pb-1 text-[11px] font-semibold ${
                dark ? 'text-indigo-200/80' : 'text-slate-500'
              }`}
            >
              Nền cơ bản
            </div>
            <div className="flex flex-col gap-0.5">
              {THEME_OPTIONS.map((opt) => {
                const active = activePreset === null && opt.id === theme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => onChangeTheme(opt.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                      active
                        ? dark
                          ? 'bg-cyan-500/20 text-white'
                          : 'bg-blue-50/80 text-slate-900'
                        : dark
                        ? 'hover:bg-white/5 text-indigo-100'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center -space-x-1 shrink-0">
                      {opt.previewDots.map((hex, i) => (
                        <span
                          key={i}
                          className="w-3.5 h-3.5 rounded-full border border-slate-300/80"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold leading-snug">{opt.label}</div>
                    </div>
                    {active && <Check className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wallpaper Settings */}
          <div
            className={`pt-2 border-t px-0.5 pb-1 flex flex-col gap-2.5 ${
              dark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[11px] font-semibold ${
                  dark ? 'text-indigo-200/80' : 'text-slate-500'
                }`}
              >
                Ảnh nền lịch
              </span>
              {wallpaper && (
                <button
                  type="button"
                  onClick={handleRemoveWallpaper}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Xóa ảnh nền
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleWallpaperFileChange}
              className="hidden"
            />

            <div className="flex items-center gap-2.5">
              {wallpaper ? (
                <div
                  className={`w-14 h-10 rounded-lg border overflow-hidden shrink-0 ${
                    dark ? 'border-white/15 bg-black/25' : 'border-slate-200 bg-slate-100'
                  }`}
                >
                  <img
                    src={wallpaper.dataUrl}
                    alt="Xem trước ảnh nền"
                    className="w-full h-full object-cover"
                    style={{
                      opacity: Math.max(0.25, wallpaper.opacity / 25),
                      filter: `blur(${Math.round(wallpaper.blur / 2)}px)`,
                    }}
                  />
                </div>
              ) : null}

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-dashed transition-colors cursor-pointer disabled:opacity-60 ${
                  dark
                    ? 'border-white/25 bg-white/5 hover:bg-white/10 text-indigo-50'
                    : 'border-slate-300 bg-slate-50 hover:bg-blue-50/50 hover:border-blue-300 text-slate-700'
                }`}
              >
                <ImagePlus className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                {uploading
                  ? 'Đang nén ảnh...'
                  : wallpaper
                  ? 'Đổi ảnh nền'
                  : 'Chọn ảnh từ máy'}
              </button>
            </div>

            <p
              className={`text-[10.5px] leading-snug ${
                dark ? 'text-indigo-200/60' : 'text-slate-400'
              }`}
            >
              Hỗ trợ JPG, PNG, WebP. Ảnh được tự động nén nhẹ để lưu an toàn.
            </p>

            {wallpaper && (
              <div className="flex flex-col gap-2 pt-0.5">
                <label className="flex flex-col gap-1">
                  <div
                    className={`flex items-center justify-between text-[11px] ${
                      dark ? 'text-indigo-100/85' : 'text-slate-600'
                    }`}
                  >
                    <span>Độ mờ (Opacity)</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {wallpaper.opacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={25}
                    step={1}
                    value={wallpaper.opacity}
                    onChange={(e) =>
                      onChangeWallpaper({
                        ...wallpaper,
                        opacity: clampWallpaperOpacity(Number(e.target.value)),
                      })
                    }
                    className="w-full h-1.5 bg-slate-300/60 rounded-lg appearance-none cursor-pointer accent-[var(--theme-accent)]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <div
                    className={`flex items-center justify-between text-[11px] ${
                      dark ? 'text-indigo-100/85' : 'text-slate-600'
                    }`}
                  >
                    <span>Làm mờ (Blur)</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {wallpaper.blur}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={wallpaper.blur}
                    onChange={(e) =>
                      onChangeWallpaper({
                        ...wallpaper,
                        blur: clampWallpaperBlur(Number(e.target.value)),
                      })
                    }
                    className="w-full h-1.5 bg-slate-300/60 rounded-lg appearance-none cursor-pointer accent-[var(--theme-accent)]"
                  />
                </label>
              </div>
            )}

            {wallpaperNotice && (
              <div
                className={`text-[11px] leading-snug px-2.5 py-1.5 rounded-lg border ${
                  wallpaperNotice.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                {wallpaperNotice.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
