import { useState } from 'react';
import {
  CalendarDays,
  Check,
  ClipboardPaste,
  Database,
  FileJson,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORY_ORDER,
  ROLE_CONFIGS,
  formatVND,
} from '../engine/scheduleEngine';
import { getPresetConfig, isPresetDark } from '../engine/themePresets';
import type {
  AppSection,
  RangeStats,
  ScheduleCategory,
  ThemePresetId,
  ViewMode,
  WorkspaceRole,
} from '../types/schedule';

interface SidebarProps {
  activeRole: WorkspaceRole;
  activeSection: AppSection;
  activePreset?: ThemePresetId | null;
  activeCategories: Record<ScheduleCategory, boolean>;
  categoryCounts: Record<ScheduleCategory, number>;
  stats: RangeStats;
  viewMode: ViewMode;
  onChangeSection: (section: AppSection) => void;
  onToggleCategory: (category: ScheduleCategory) => void;
  isSampleData: boolean;
  totalEventCount: number;
  onLoadSampleData: () => void;
  onClearAllData: () => void;
  onOpenBackup: () => void;
  onOpenQuickImport: () => void;
  onOpenShare: () => void;
  onCloseMobile?: () => void;
}

function getCategorySwatchClass(category: ScheduleCategory, active: boolean): string {
  if (!active) return 'border border-slate-300 bg-slate-100';
  if (category === 'official') return 'bg-[#A6E3C3] border border-[#6CC297]';
  if (category === 'extra') return 'bg-[#A9D1FA] border border-[#6DA8EB]';
  return 'bg-[#FFF9E3] border border-dashed border-[#E2BA48]';
}

export function Sidebar({
  activeRole,
  activeSection,
  activePreset = 'garden',
  activeCategories,
  categoryCounts,
  stats,
  viewMode,
  onChangeSection,
  onToggleCategory,
  isSampleData,
  totalEventCount,
  onLoadSampleData,
  onClearAllData,
  onOpenBackup,
  onOpenQuickImport,
  onOpenShare,
  onCloseMobile,
}: SidebarProps) {
  const [confirmAction, setConfirmAction] = useState<'none' | 'load_sample' | 'clear_all'>(
    'none'
  );
  const roleConfig = ROLE_CONFIGS[activeRole];
  const preset = getPresetConfig(activePreset);
  const dark = isPresetDark(activePreset);
  const periodLabel = viewMode === 'week' ? 'tuần này' : 'tháng này';
  const attendancePercent =
    stats.attendanceTotal > 0
      ? Math.round(((stats.attendancePresent + stats.attendanceLate) / stats.attendanceTotal) * 100)
      : 0;
  const studyPercent =
    stats.studyBlocks > 0
      ? Math.round((stats.completedStudyBlocks / stats.studyBlocks) * 100)
      : 0;
  const dividerClass = dark ? 'border-white/10' : 'border-slate-200';
  const sectionLabelClass = dark ? 'text-indigo-200/75' : 'text-slate-500';
  const bodyTextClass = dark ? 'text-indigo-100' : 'text-slate-700';
  const legendSwatches = preset?.legendSwatches ?? {
    official: { bg: '#E5F7EE', border: '#8AD4B0' },
    extra: { bg: '#E6F1FE', border: '#8FC0F3' },
    self_study: { bg: '#FFF9E3', border: '#E2BA48' },
  };

  return (
    <div className="h-full flex flex-col theme-sidebar border-r w-full lg:w-[268px] shrink-0">
      {/* Brand header inside sidebar on mobile drawer */}
      {onCloseMobile && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--theme-border)]">
          <span className="text-base font-bold tracking-tight text-slate-900">
            LịchHọc
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng thanh bên"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto calendar-scroll px-5 py-5 flex flex-col gap-6">
        {/* Section Menu (only visible in Center / Tutor and Freelance roles) */}
        {activeRole !== 'student' && (
          <section className={`pb-5 border-b ${dividerClass}`}>
            <h2 className={`text-xs font-semibold mb-2.5 ${sectionLabelClass}`}>
              Danh mục quản lý
            </h2>
            <nav className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  onChangeSection('calendar');
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  activeSection === 'calendar'
                    ? dark
                      ? 'bg-cyan-500/15 text-white border border-cyan-400/40 shadow-xs'
                      : 'bg-[var(--theme-accent-soft)] theme-text border border-[var(--theme-border)] shadow-xs'
                    : dark
                    ? 'text-indigo-200/80 hover:bg-white/5 hover:text-white border border-transparent'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 border border-transparent'
                }`}
              >
                <CalendarDays className="w-4 h-4 shrink-0 text-[var(--theme-accent)]" />
                Lịch dạy &amp; thời khóa biểu
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeSection('tuition');
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  activeSection === 'tuition'
                    ? dark
                      ? 'bg-cyan-500/15 text-white border border-cyan-400/40 shadow-xs'
                      : 'bg-[var(--theme-accent-soft)] theme-text border border-[var(--theme-border)] shadow-xs'
                    : dark
                    ? 'text-indigo-200/80 hover:bg-white/5 hover:text-white border border-transparent'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Users className="w-4 h-4 shrink-0 text-[var(--theme-accent)]" />
                Học sinh &amp; Học phí
              </button>
            </nav>
          </section>
        )}

        {/* Category Filter Toggles */}
        <section>
          <h2 className={`text-xs font-semibold mb-3 ${sectionLabelClass}`}>
            Bộ lọc lịch hiển thị
          </h2>
          <div className="flex flex-col gap-1.5">
            {CATEGORY_ORDER.map((cat) => {
              const active = activeCategories[cat];
              const count = categoryCounts[cat];
              const label = roleConfig.categoryLabels[cat];
              const sw = legendSwatches[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onToggleCategory(cat)}
                  aria-pressed={active}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors border cursor-pointer ${
                    active
                      ? dark
                        ? 'bg-white/8 border-white/15 text-indigo-50 font-medium hover:bg-white/12'
                        : 'bg-white/80 border-[var(--theme-border)] theme-text font-medium hover:bg-white'
                      : dark
                      ? 'bg-transparent border-transparent text-indigo-300/45 hover:bg-white/5'
                      : 'bg-transparent border-transparent text-slate-400 hover:bg-white/50 hover:text-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={
                        active
                          ? {
                              backgroundColor: sw.bg,
                              borderColor: sw.border,
                              borderStyle: cat === 'self_study' ? 'dashed' : 'solid',
                            }
                          : undefined
                      }
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        active ? '' : getCategorySwatchClass(cat, false)
                      }`}
                    >
                      {active && (
                        <Check
                          className={`w-2.5 h-2.5 stroke-[3] ${
                            dark ? 'text-white' : 'text-slate-800'
                          }`}
                        />
                      )}
                    </span>
                    <span className="truncate">{label}</span>
                  </span>
                  <span className={`font-mono text-[11px] tabular-nums ${sectionLabelClass}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Contextual Summary Metrics */}
        <section className={`pt-5 border-t ${dividerClass}`}>
          <h2 className={`text-xs font-semibold mb-3 ${sectionLabelClass}`}>
            Tổng quan {periodLabel}
          </h2>

          <dl className={`flex flex-col divide-y ${dark ? 'divide-white/10' : 'divide-slate-100'} text-xs`}>
            <div className="py-2.5 flex items-baseline justify-between gap-2">
              <dt className="theme-text-muted">Tổng thời lượng</dt>
              <dd className="font-semibold theme-text font-mono tabular-nums">
                {stats.totalHoursLabel}
              </dd>
            </div>
            <div className="py-2.5 flex items-baseline justify-between gap-2">
              <dt className="theme-text-muted">Số buổi hiển thị</dt>
              <dd className="text-right tabular-nums">
                <span className="font-semibold theme-text">{stats.totalSessions}</span>
                <span className="theme-text-muted opacity-80 block text-[11px]">
                  {stats.classSessions} cố định · {stats.studyBlocks} tự học
                </span>
              </dd>
            </div>

            {roleConfig.showAttendance && (
              <div className="py-2.5 flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="theme-text-muted">Chuyên cần điểm danh</dt>
                  <dd className="font-semibold theme-text font-mono tabular-nums">
                    {stats.attendanceTotal > 0 ? `${attendancePercent}%` : '—'}
                  </dd>
                </div>
                {stats.attendanceTotal > 0 && (
                  <>
                    <div className="w-full h-1.5 bg-slate-500/20 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--theme-accent)] rounded-full transition-all duration-200"
                        style={{ width: `${attendancePercent}%` }}
                      />
                    </div>
                    <p className="text-[11px] theme-text-muted tabular-nums">
                      {stats.attendancePresent} có mặt · {stats.attendanceLate} trễ ·{' '}
                      {stats.attendanceAbsent} vắng
                    </p>
                  </>
                )}
              </div>
            )}

            {roleConfig.showTuition && (
              <div className="py-2.5 flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="theme-text-muted">Học phí đã thu</dt>
                  <dd className="font-semibold text-[var(--theme-accent)] font-mono tabular-nums">
                    {formatVND(stats.tuitionCollected)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="theme-text-muted text-[11px]">Còn chờ thu</dt>
                  <dd className="font-medium text-amber-500 font-mono tabular-nums text-[11px]">
                    {formatVND(stats.tuitionPending)}
                  </dd>
                </div>
              </div>
            )}

            {activeRole === 'student' && (
              <div className="py-2.5 flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="theme-text-muted">Tiến độ tự học</dt>
                  <dd className="font-semibold text-amber-500 font-mono tabular-nums">
                    {stats.completedStudyBlocks}/{stats.studyBlocks} khối
                  </dd>
                </div>
                <div className="w-full h-1.5 bg-amber-500/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-200"
                    style={{ width: `${studyPercent}%` }}
                  />
                </div>
              </div>
            )}
          </dl>
        </section>

        {/* Visual Layer Legend */}
        <section className={`pt-5 border-t ${dividerClass}`}>
          <h2 className={`text-xs font-semibold mb-2.5 ${sectionLabelClass}`}>
            Chú thích lớp sự kiện
          </h2>
          <div className={`flex flex-col gap-2 text-[11px] ${bodyTextClass}`}>
            <div className="flex items-center gap-2.5">
              <span
                style={{
                  backgroundColor: legendSwatches.official.bg,
                  borderColor: legendSwatches.official.border,
                }}
                className="w-5 h-3.5 rounded-md border shrink-0"
              />
              <span>Buổi học/dạy cố định (chính khóa)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                style={{
                  backgroundColor: legendSwatches.extra.bg,
                  borderColor: legendSwatches.extra.border,
                }}
                className="w-5 h-3.5 rounded-md border shrink-0"
              />
              <span>Buổi học/dạy tăng cường (học thêm)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                style={{
                  backgroundColor: legendSwatches.self_study.bg,
                  borderColor: legendSwatches.self_study.border,
                }}
                className="w-5 h-3.5 rounded-md border border-dashed shrink-0"
              />
              <span>Khối tự học cá nhân (có mục tiêu)</span>
            </div>
          </div>
        </section>

        {/* Practical Data & Sharing Utilities */}
        <section className={`pt-5 border-t ${dividerClass}`}>
          <h2 className={`text-xs font-semibold mb-2.5 ${sectionLabelClass}`}>
            Tiện ích dữ liệu
          </h2>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onOpenQuickImport();
                onCloseMobile?.();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                dark
                  ? 'text-indigo-100 hover:bg-white/10'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-blue-800'
              }`}
            >
              <ClipboardPaste className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
              Nhập nhanh thời khóa biểu
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenShare();
                onCloseMobile?.();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                dark
                  ? 'text-indigo-100 hover:bg-white/10'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-blue-800'
              }`}
            >
              <Share2 className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
              Chia sẻ TKB (chỉ xem)
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenBackup();
                onCloseMobile?.();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                dark
                  ? 'text-indigo-100 hover:bg-white/10'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-blue-800'
              }`}
            >
              <FileJson className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
              Xuất / Nhập dữ liệu (JSON)
            </button>
          </div>
        </section>
      </div>

      {/* Footer actions: opt-in sample data & clear to empty */}
      <div className="px-5 py-3.5 border-t border-[var(--theme-border)] theme-soft flex flex-col gap-1.5">
        {confirmAction === 'load_sample' ? (
          <div className="flex flex-col gap-2 py-0.5">
            <span className="text-[11px] theme-text leading-snug">
              Nạp dữ liệu mẫu sẽ thay thế danh sách hiện tại để xem thử?
            </span>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmAction('none')}
                className="px-2 py-1 text-[11px] font-medium theme-text-muted hover:opacity-100 rounded cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadSampleData();
                  setConfirmAction('none');
                  onCloseMobile?.();
                }}
                className="px-2.5 py-1 text-[11px] font-semibold theme-accent-btn rounded transition-colors cursor-pointer"
              >
                Nạp mẫu
              </button>
            </div>
          </div>
        ) : confirmAction === 'clear_all' ? (
          <div className="flex flex-col gap-2 py-0.5">
            <span className={`text-[11px] leading-snug ${dark ? 'text-rose-300' : 'text-rose-700'}`}>
              {isSampleData
                ? 'Xóa toàn bộ dữ liệu mẫu và đưa lịch về trống?'
                : 'Xóa toàn bộ buổi học và hồ sơ hiện có về trống?'}
            </span>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmAction('none')}
                className="px-2 py-1 text-[11px] font-medium theme-text-muted hover:opacity-100 rounded cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmAction('none');
                  onCloseMobile?.();
                }}
                className="px-2.5 py-1 text-[11px] font-semibold bg-rose-600 text-white hover:bg-rose-700 rounded transition-colors cursor-pointer"
              >
                Xóa về trống
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                if (totalEventCount > 0 && !isSampleData) {
                  setConfirmAction('load_sample');
                } else {
                  onLoadSampleData();
                  onCloseMobile?.();
                }
              }}
              className={`w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-transparent transition-colors cursor-pointer ${
                dark
                  ? 'theme-text-muted hover:text-white hover:bg-white/10 hover:border-white/15'
                  : 'text-slate-600 hover:text-[var(--theme-accent)] hover:bg-white/75 hover:border-[var(--theme-border)]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Nạp dữ liệu mẫu
            </button>

            {(totalEventCount > 0 || isSampleData) && (
              <button
                type="button"
                onClick={() => setConfirmAction('clear_all')}
                className={`w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  dark
                    ? 'text-rose-300 hover:text-rose-200 hover:bg-rose-500/15'
                    : 'text-rose-600 hover:text-rose-700 hover:bg-rose-50/80'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isSampleData ? 'Xóa toàn bộ dữ liệu mẫu' : 'Xóa lịch về trống'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
