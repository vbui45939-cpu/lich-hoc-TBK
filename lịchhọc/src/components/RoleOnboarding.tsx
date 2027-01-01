import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  Database,
  Monitor,
  Moon,
  Palette,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  BUILT_IN_WALLPAPERS,
  DEFAULT_DARK_WALLPAPER,
  DEFAULT_LIGHT_WALLPAPER,
  DEFAULT_OVERLAY_STRENGTH,
} from '../engine/mediaUtils';
import {
  loadActiveRoleFromStorage,
  loadOnboardingDone,
  saveOnboardingState,
} from '../storage/localStore';
import { PresetLibrary } from './PresetLibrary';
import type {
  ColorMode,
  EffectiveColorMode,
  ThemePresetId,
  WallpaperByMode,
  WorkspaceRole,
} from '../types/schedule';

interface OnboardingPreference {
  remembered: boolean;
  role: WorkspaceRole;
}

export function loadOnboardingPreference(): OnboardingPreference | null {
  const remembered = loadOnboardingDone();
  const role = loadActiveRoleFromStorage();
  if (!remembered || !role) return null;
  return { remembered: true, role };
}

export function saveOnboardingPreference(role: WorkspaceRole, remembered: boolean): void {
  saveOnboardingState(role, remembered);
}

interface RoleCardMeta {
  id: WorkspaceRole;
  title: string;
  description: string;
  highlights: string[];
  icon: typeof Building2;
  iconBgClass: string;
  iconTextClass: string;
  darkIconBgClass: string;
  darkIconTextClass: string;
  hoverBorderClass: string;
  ctaHoverClass: string;
}

const ROLE_CARDS: RoleCardMeta[] = [
  {
    id: 'center',
    title: 'Trung tâm / Gia sư chuyên nghiệp',
    description:
      'Quản lý nhiều lớp, điểm danh, học phí và báo cáo phụ huynh.',
    highlights: [
      'Điểm danh theo buổi và theo từng học sinh',
      'Quản lý học sinh, tự tính học phí theo tháng',
      'Tạo phiếu học phí in ấn & chia sẻ lịch chỉ xem',
    ],
    icon: Building2,
    iconBgClass: 'bg-blue-50 border-blue-200/80',
    iconTextClass: 'text-blue-700',
    darkIconBgClass: 'bg-sky-500/15 border-sky-400/30',
    darkIconTextClass: 'text-sky-300',
    hoverBorderClass: 'hover:border-blue-500 hover:ring-blue-500/15',
    ctaHoverClass: 'group-hover:text-blue-600',
  },
  {
    id: 'freelance',
    title: 'Dạy tự do (1-1 / Nhóm nhỏ)',
    description:
      'Gọn nhẹ, chỉ cần lịch dạy, điểm danh nhanh và tính buổi.',
    highlights: [
      'Giao diện tối giản cho lớp kèm 1-1 & nhóm nhỏ',
      'Điểm danh nhanh và ghi chú bài tập từng buổi',
      'Theo dõi học phí linh hoạt theo buổi hoặc giờ',
    ],
    icon: Briefcase,
    iconBgClass: 'bg-sky-50 border-sky-200/80',
    iconTextClass: 'text-sky-700',
    darkIconBgClass: 'bg-cyan-500/15 border-cyan-400/30',
    darkIconTextClass: 'text-cyan-300',
    hoverBorderClass: 'hover:border-sky-500 hover:ring-sky-500/15',
    ctaHoverClass: 'group-hover:text-sky-600',
  },
  {
    id: 'student',
    title: 'Học sinh / Tự học',
    description:
      'Thời khóa biểu cá nhân, xếp ca tự học, tick hoàn thành và theo dõi Streak.',
    highlights: [
      'Ẩn hoàn toàn học phí để tập trung học tập',
      'Phân tách rõ lịch chính khóa và khối tự học',
      'Tick hoàn thành, dời lịch và giữ chuỗi ngày học',
    ],
    icon: BookOpen,
    iconBgClass: 'bg-amber-50 border-amber-200/80',
    iconTextClass: 'text-amber-700',
    darkIconBgClass: 'bg-amber-500/15 border-amber-400/30',
    darkIconTextClass: 'text-amber-300',
    hoverBorderClass: 'hover:border-amber-500 hover:ring-amber-500/20',
    ctaHoverClass: 'group-hover:text-amber-600',
  },
];

interface RoleOnboardingProps {
  currentRole: WorkspaceRole;
  initialRemembered: boolean;
  canCancel?: boolean;
  hasSampleData?: boolean;
  eventCount?: number;
  activePreset?: ThemePresetId | null;
  colorMode?: ColorMode;
  effectiveColorMode?: EffectiveColorMode;
  wallpaperByMode?: WallpaperByMode;
  overlayStrength?: number;
  activeWallpaperSrc?: string | null;
  onChangeColorMode?: (mode: ColorMode) => void;
  onSelectBuiltInWallpaper?: (src: string, recommendedMode: EffectiveColorMode) => void;
  onApplyPreset?: (presetId: ThemePresetId) => void;
  onSelectRole: (role: WorkspaceRole, remember: boolean) => void;
  onCancel?: () => void;
  onLoadSampleData?: () => void;
  onClearAllData?: () => void;
}

export function RoleOnboarding({
  currentRole,
  initialRemembered,
  canCancel = false,
  hasSampleData = false,
  eventCount = 0,
  activePreset = 'garden',
  colorMode = 'light',
  effectiveColorMode = 'light',
  wallpaperByMode,
  overlayStrength = DEFAULT_OVERLAY_STRENGTH,
  activeWallpaperSrc,
  onChangeColorMode,
  onSelectBuiltInWallpaper,
  onApplyPreset,
  onSelectRole,
  onCancel,
  onLoadSampleData,
  onClearAllData,
}: RoleOnboardingProps) {
  const [rememberChoice, setRememberChoice] = useState<boolean>(initialRemembered);
  const dark = effectiveColorMode === 'dark';

  const resolvedBgSrc =
    activeWallpaperSrc === undefined
      ? dark
        ? DEFAULT_DARK_WALLPAPER
        : DEFAULT_LIGHT_WALLPAPER
      : activeWallpaperSrc;

  // Keep watercolor artwork vivid while honoring overlayStrength (0.45–0.85) for legible copy
  const scrimAlpha = dark
    ? Math.max(0.12, Math.min(0.56, overlayStrength - 0.28))
    : Math.max(0.06, Math.min(0.42, overlayStrength - 0.38));

  const currentModeWallpaperRef = wallpaperByMode?.[effectiveColorMode];

  return (
    <div
      data-onboarding-mode={effectiveColorMode}
      className={`onboarding-root min-h-screen flex flex-col relative overflow-x-hidden tn-page-enter transition-colors duration-300 ${
        dark ? 'bg-[#0b1120] text-slate-100' : 'bg-[#f6f8fc] text-slate-900'
      }`}
    >
      {/* Full-bleed Watercolor Background Layer for Trang đầu */}
      {resolvedBgSrc && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <img
            src={resolvedBgSrc}
            alt=""
            className="w-full h-full object-cover object-center transition-opacity duration-500"
          />
          <div
            className="absolute inset-0 transition-colors duration-300"
            style={{
              backgroundColor: dark
                ? `rgba(11, 17, 32, ${scrimAlpha.toFixed(2)})`
                : `rgba(248, 250, 252, ${scrimAlpha.toFixed(2)})`,
            }}
          />
        </div>
      )}

      {/* Minimal Top Bar */}
      <header className="relative z-10 max-w-5xl w-full mx-auto px-5 sm:px-8 pt-6 sm:pt-8 flex flex-wrap items-center justify-between gap-3">
        <div
          className={`text-xl font-bold tracking-tight select-none ${
            dark ? 'text-white' : 'text-slate-900'
          }`}
        >
          Lịch<span className={dark ? 'text-sky-400' : 'text-blue-700'}>Học</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Quick 3 built-in background thumbnails */}
          {onSelectBuiltInWallpaper && (
            <div
              style={{ borderColor: 'var(--onboarding-glass-border)' }}
              className={`inline-flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md ${
                dark ? 'bg-slate-900/40' : 'bg-white/55'
              }`}
              aria-label="Chọn nhanh hình nền trang đầu"
            >
              {BUILT_IN_WALLPAPERS.map((opt) => {
                const isSelected =
                  (currentModeWallpaperRef ?? resolvedBgSrc) === opt.src;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectBuiltInWallpaper(opt.src, opt.recommendedMode)}
                    title={`Nền ${opt.label}`}
                    aria-pressed={isSelected}
                    className={`w-7 h-5 rounded-md overflow-hidden border transition-all cursor-pointer shrink-0 ${
                      isSelected
                        ? dark
                          ? 'border-sky-400 ring-1 ring-sky-400/60 scale-105'
                          : 'border-blue-600 ring-1 ring-blue-500/40 scale-105'
                        : dark
                        ? 'border-white/20 opacity-75 hover:opacity-100'
                        : 'border-slate-300/80 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img src={opt.src} alt={opt.label} className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Landing-only Light / Dark / System mode segmented toggle */}
          {onChangeColorMode && (
            <div
              style={{ borderColor: 'var(--onboarding-glass-border)' }}
              className={`inline-flex items-center gap-0.5 p-0.5 rounded-xl border backdrop-blur-md ${
                dark ? 'bg-slate-900/42' : 'bg-white/58'
              }`}
              role="group"
              aria-label="Chế độ Sáng tối trang đầu"
            >
              {(
                [
                  { id: 'light', label: 'Sáng', Icon: Sun },
                  { id: 'dark', label: 'Tối', Icon: Moon },
                  { id: 'system', label: 'Hệ thống', Icon: Monitor },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = colorMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeColorMode(id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? dark
                          ? 'bg-sky-500 text-slate-950 shadow-xs'
                          : 'bg-blue-600 text-white shadow-xs'
                        : dark
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {canCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              style={{ borderColor: 'var(--onboarding-glass-border)' }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border backdrop-blur-md rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                dark
                  ? 'bg-slate-900/45 text-slate-200 hover:text-white hover:bg-slate-800/70'
                  : 'bg-white/62 text-slate-700 hover:text-slate-900 hover:bg-white/85'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại lịch hiện tại
            </button>
          )}
        </div>
      </header>

      {/* Main Centered Content */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 sm:py-14 flex flex-col justify-center">
        <div className="text-center max-w-2xl mx-auto mb-9 sm:mb-11">
          <div className="w-10 h-1 rounded-full bg-amber-400 mx-auto mb-5" aria-hidden="true" />
          <h1
            className={`text-2xl sm:text-4xl font-bold tracking-tight leading-tight ${
              dark ? 'text-white' : 'text-slate-900'
            }`}
          >
            Bạn muốn dùng lịch học với vai trò nào?
          </h1>
          <p
            className={`text-sm sm:text-base mt-3 leading-relaxed ${
              dark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            Chọn không gian phù hợp để mở thẳng lưới lịch tuần của bạn. Toàn bộ dữ liệu được lưu
            sẵn trên trình duyệt và không bị mất khi đổi chế độ.
          </p>
        </div>

        {/* 3 Role Selection Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {ROLE_CARDS.map((card) => {
            const Icon = card.icon;
            const isRecent = canCancel && card.id === currentRole;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectRole(card.id, rememberChoice)}
                style={{
                  borderColor: isRecent ? undefined : 'var(--onboarding-glass-border)',
                }}
                className={`group text-left rounded-2xl border backdrop-blur-md p-6 sm:p-7 flex flex-col h-full shadow-[0_8px_32px_rgba(15,23,42,0.06)] ring-4 ring-transparent transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 cursor-pointer ${
                  dark
                    ? isRecent
                      ? 'bg-slate-900/34 border-sky-400/75 ring-sky-400/15'
                      : 'bg-slate-900/24 hover:bg-slate-900/40'
                    : isRecent
                    ? 'bg-white/40 border-blue-400/80 ring-blue-500/10'
                    : 'bg-white/28 hover:bg-white/48'
                } ${card.hoverBorderClass}`}
              >
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div
                    className={`w-12 h-12 rounded-xl border backdrop-blur-sm flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      dark ? card.darkIconBgClass : `${card.iconBgClass} bg-opacity-70`
                    }`}
                  >
                    <Icon
                      className={`w-6 h-6 ${dark ? card.darkIconTextClass : card.iconTextClass}`}
                    />
                  </div>
                  {isRecent && (
                    <span
                      className={`text-[11px] font-semibold pt-1 whitespace-nowrap ${
                        dark ? 'text-sky-300' : 'text-blue-700'
                      }`}
                    >
                      Đang dùng
                    </span>
                  )}
                </div>

                <h2
                  className={`text-lg font-bold leading-snug tracking-tight ${
                    dark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {card.title}
                </h2>
                <p
                  className={`text-sm leading-relaxed mt-2 ${
                    dark ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {card.description}
                </p>

                <ul
                  style={{ borderColor: 'var(--onboarding-glass-border)' }}
                  className={`mt-5 pt-4 border-t flex flex-col gap-2 text-xs ${
                    dark ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {card.highlights.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          dark ? card.darkIconTextClass : card.iconTextClass
                        }`}
                      />
                      <span className="leading-snug">{line}</span>
                    </li>
                  ))}
                </ul>

                <div
                  className={`mt-auto pt-6 flex items-center justify-between text-xs font-semibold transition-colors ${
                    dark ? 'text-slate-100' : 'text-slate-800'
                  } ${card.ctaHoverClass}`}
                >
                  <span>Bắt đầu với chế độ này</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Optional Theme Presets quick picker (with 6 featured cards using new artwork on landing page) */}
        {onApplyPreset && (
          <section
            style={{ borderColor: 'var(--onboarding-glass-border)' }}
            className="mt-10 pt-8 border-t"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-4">
              <div
                className={`flex items-center gap-2 text-sm font-bold ${
                  dark ? 'text-white' : 'text-slate-900'
                }`}
              >
                <Palette
                  className={`w-4 h-4 shrink-0 ${dark ? 'text-sky-400' : 'text-blue-700'}`}
                />
                <span>Chọn nhanh chủ đề giao diện (tùy chọn)</span>
              </div>
              <span className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                Có thể đổi bất kỳ lúc nào trong menu Đổi giao diện
              </span>
            </div>
            <PresetLibrary
              activePreset={activePreset}
              onApplyPreset={onApplyPreset}
              layout="onboarding"
            />
          </section>
        )}

        {/* Remember Choice Checkbox & Hint */}
        <div className="mt-8 sm:mt-10 flex flex-col items-center gap-2.5 text-center">
          <label
            className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg cursor-pointer select-none text-xs sm:text-sm backdrop-blur-sm transition-colors ${
              dark
                ? 'text-slate-200 hover:bg-white/10'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            <input
              type="checkbox"
              checked={rememberChoice}
              onChange={(e) => setRememberChoice(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <span className="font-medium">Ghi nhớ lựa chọn lần sau</span>
          </label>
          <p className={`text-xs ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
            Muốn đổi vai trò sau khi vào lịch, hãy nhấn{' '}
            <span className={`font-semibold ${dark ? 'text-white' : 'text-slate-800'}`}>
              Trang đầu
            </span>{' '}
            trên thanh trên cùng.
          </p>

          {/* Opt-in Sample Data Control */}
          {(onLoadSampleData || onClearAllData) && (
            <div
              style={{ borderColor: 'var(--onboarding-glass-border)' }}
              className="mt-2 pt-4 border-t flex flex-wrap items-center justify-center gap-3 text-xs"
            >
              {hasSampleData ? (
                <>
                  <span className={dark ? 'text-slate-300' : 'text-slate-600'}>
                    Đang nạp dữ liệu mẫu để xem thử.
                  </span>
                  {onClearAllData && (
                    <button
                      type="button"
                      onClick={onClearAllData}
                      className={`inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer ${
                        dark
                          ? 'text-rose-400 hover:text-rose-300'
                          : 'text-rose-600 hover:text-rose-700'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa toàn bộ dữ liệu mẫu
                    </button>
                  )}
                </>
              ) : eventCount === 0 && onLoadSampleData ? (
                <button
                  type="button"
                  onClick={onLoadSampleData}
                  style={{ borderColor: 'var(--onboarding-glass-border)' }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium backdrop-blur-sm transition-colors cursor-pointer ${
                    dark
                      ? 'text-slate-200 bg-slate-900/35 hover:bg-slate-900/65 hover:text-sky-300'
                      : 'text-slate-700 bg-white/48 hover:bg-white/78 hover:text-blue-700'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  Nạp dữ liệu mẫu để xem thử
                </button>
              ) : null}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
