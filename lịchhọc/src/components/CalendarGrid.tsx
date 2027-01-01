import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AlertTriangle, Check, Plus } from 'lucide-react';
import { StickerBadge } from './StickerBadge';
import {
  GRID_END_HOUR,
  GRID_START_HOUR,
  SESSION_ATTENDANCE_META,
  STUDENT_PROGRESS_META,
  TOTAL_GRID_MINUTES,
  WEEKDAY_FULL_LABELS,
  WEEKDAY_SHORT_LABELS,
  buildCustomHexStyle,
  computeConflictIds,
  computeDaySummary,
  formatISODate,
  formatShortDate,
  getDayPeriodsForRole,
  getEventColorOption,
  getEventDurationMinutes,
  getMonthGridDates,
  getWeekDates,
  isTodayISO,
  layoutDayEvents,
  pad2,
  resolveSessionAttendance,
  resolveStudentProgress,
  timeToMinutes,
} from '../engine/scheduleEngine';
import { isPresetDark, resolveSubjectLockedColor } from '../engine/themePresets';
import type {
  CardStyle,
  RoleConfig,
  ScheduleEvent,
  SubjectColorLockMap,
  ThemePresetId,
  ViewMode,
} from '../types/schedule';

interface CalendarGridProps {
  viewMode: ViewMode;
  anchorDate: Date;
  events: ScheduleEvent[];
  roleConfig: RoleConfig;
  onSelectEvent: (event: ScheduleEvent) => void;
  onCreateAtSlot: (dateISO: string, startTime: string) => void;
  onToggleStudyComplete: (eventId: string) => void;
  onSelectDateInWeek: (date: Date) => void;
  readOnly?: boolean;
  hasWallpaper?: boolean;
  activePreset?: ThemePresetId | null;
  cardStyle?: CardStyle;
  subjectColorLocks?: SubjectColorLockMap;
  glassEnabled?: boolean;
  glassOpacity?: number;
}

const HOUR_ROW_HEIGHT = 56; // px per hour on desktop/tablet
const HOURS = Array.from(
  { length: GRID_END_HOUR - GRID_START_HOUR },
  (_, idx) => GRID_START_HOUR + idx
);

function getNowOffsetPercent(): number | null {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const startMin = GRID_START_HOUR * 60;
  const endMin = GRID_END_HOUR * 60;
  if (minutes < startMin || minutes > endMin) return null;
  return ((minutes - startMin) / TOTAL_GRID_MINUTES) * 100;
}

function getNightCardClass(event: ScheduleEvent, isCancelled: boolean): string {
  if (isCancelled) return ' night-card-cancelled';
  if (event.layer === 'study_block') return ' night-card-study';
  if (event.category === 'extra') return ' night-card-extra';
  return ' night-card-official';
}

const COLOR_ACCENT_HEX: Record<string, string> = {
  mint: '#10b981',
  sky: '#0ea5e9',
  lavender: '#8b5cf6',
  peach: '#f97316',
  butter: '#eab308',
  pink: '#ec4899',
  slate: '#64748b',
  teal: '#14b8a6',
  blue: '#2563eb',
  indigo: '#6366f1',
  amber: '#d97706',
};

const COLOR_SURFACE_HEX: Record<string, string> = {
  mint: '#e5f7ee',
  sky: '#e6f1fe',
  lavender: '#efeafd',
  peach: '#ffede1',
  butter: '#fff7d6',
  pink: '#fce8f0',
  slate: '#eef2f6',
  teal: '#e2f6f4',
  blue: '#dbeafe',
  indigo: '#e0e7ff',
  amber: '#fef3c7',
};

function hexToRgba(hex: string, alpha: number): string | undefined {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return undefined;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function getCardAccentHex(event: ScheduleEvent, lockedHex?: string | null): string {
  if (lockedHex) return lockedHex;
  if (event.customColor) return event.customColor;
  if (event.color && COLOR_ACCENT_HEX[event.color]) return COLOR_ACCENT_HEX[event.color];
  if (event.layer === 'study_block') return '#eab308';
  if (event.category === 'extra') return '#0ea5e9';
  return '#10b981';
}

function getEffectiveCardStyleClass(effectiveStyle: CardStyle): string {
  return effectiveStyle !== 'classic' ? ` card-style-${effectiveStyle}` : '';
}

function getCardInlineStyle(
  event: ScheduleEvent,
  effectiveStyle: CardStyle,
  isCancelled: boolean,
  isStudy: boolean,
  lockedHex?: string | null,
  glassEnabled = false,
  glassOpacity = 70,
  isDark = false
): CSSProperties | undefined {
  const effectiveHex = lockedHex ?? event.customColor;
  const baseCustom = !isCancelled ? buildCustomHexStyle(effectiveHex, isStudy) : undefined;
  const accent = getCardAccentHex(event, lockedHex);
  const cardAlpha = Math.min(0.95, Math.max(0.46, glassOpacity / 100 + 0.08));

  if (effectiveStyle === 'minimal-border') {
    return {
      ...baseCustom,
      backgroundColor: undefined,
      borderColor: undefined,
      color: undefined,
      ['--card-accent' as string]: accent,
    };
  }
  if (
    effectiveStyle === 'neon-dark' ||
    effectiveStyle === 'ticket' ||
    effectiveStyle === 'sticky-note' ||
    effectiveStyle === 'aura' ||
    effectiveStyle === 'glass' ||
    effectiveStyle === 'capsule'
  ) {
    return {
      ['--card-accent' as string]: accent,
    };
  }

  if (glassEnabled && !isCancelled) {
    const sourceBg =
      effectiveHex && /^#[0-9a-fA-F]{6}$/.test(effectiveHex.trim())
        ? effectiveHex
        : !isDark
        ? (event.color && COLOR_SURFACE_HEX[event.color]) || (isStudy ? '#fff7d6' : event.category === 'extra' ? '#e6f1fe' : '#e5f7ee')
        : undefined;
    const rgbaBg = sourceBg ? hexToRgba(sourceBg, cardAlpha) : undefined;
    if (rgbaBg) {
      return {
        ...baseCustom,
        backgroundColor: rgbaBg,
      };
    }
  }

  return baseCustom;
}

function getClassCardStyle(
  event: ScheduleEvent,
  hasConflict: boolean,
  roleConfig: RoleConfig,
  isDark = false,
  lockedHex?: string | null
): string {
  const opt = getEventColorOption(event);
  const conflictRing = hasConflict ? ' ring-2 ring-rose-400/90 border-rose-400' : '';
  const isStudent = roleConfig.id === 'student';
  const hasCustom = Boolean(lockedHex ?? event.customColor);
  const isCancelled =
    !isStudent && event.layer === 'class_session' && resolveSessionAttendance(event) === 'cancelled';

  if (isDark && !hasCustom) {
    const muted = isStudent
      ? resolveStudentProgress(event) === 'skipped'
        ? ' opacity-55'
        : resolveStudentProgress(event) === 'done'
        ? ' opacity-90'
        : ''
      : event.layer === 'study_block' && event.completed
      ? ' opacity-75'
      : '';
    const borderShape = event.layer === 'study_block' ? 'border-[1.5px] border-dashed' : 'border';
    return `${borderShape} shadow-xs${getNightCardClass(event, isCancelled)}${muted}${conflictRing}`;
  }

  if (isStudent) {
    const prog = resolveStudentProgress(event);
    const muted = prog === 'skipped' ? ' opacity-55' : prog === 'done' ? ' opacity-90' : '';
    if (hasCustom) {
      return `${event.layer === 'study_block' ? 'border-[1.5px] border-dashed' : 'border'} shadow-xs${muted}${conflictRing}`;
    }
    if (event.layer === 'study_block') {
      return `${opt.dashedClass}${muted}${conflictRing}`;
    }
    return `${opt.solidClass}${muted}${conflictRing}`;
  }

  if (isCancelled) {
    return `bg-[#F7EEF0] text-[#7D4750] border border-[#E5C9CE] hover:bg-[#F1E2E5] shadow-xs${conflictRing}`;
  }

  if (hasCustom) {
    const doneOpacity = event.layer === 'study_block' && event.completed ? ' opacity-75' : '';
    return `${event.layer === 'study_block' ? 'border-[1.5px] border-dashed' : 'border'} shadow-xs${doneOpacity}${conflictRing}`;
  }

  if (event.layer === 'study_block') {
    const doneOpacity = event.completed ? ' opacity-75' : '';
    return `${opt.dashedClass}${doneOpacity}${conflictRing}`;
  }
  return `${opt.solidClass}${conflictRing}`;
}

function getCardBadgeMeta(
  event: ScheduleEvent,
  isCancelled: boolean,
  lockedHex?: string | null
): { label: string; className: string } {
  if (isCancelled) {
    return {
      label: 'Đã hủy',
      className: 'bg-[#EED3D8] text-[#7D3C47]',
    };
  }
  const opt = getEventColorOption(event);
  const badgeColor =
    lockedHex || event.customColor ? 'bg-white/75 text-slate-800' : opt.badgeClass;
  if (event.layer === 'study_block') {
    return { label: 'Tự học', className: badgeColor };
  }
  if (event.category === 'extra') {
    return { label: 'Học thêm', className: badgeColor };
  }
  return { label: 'Chính khóa', className: badgeColor };
}

function getMonthBarStyle(
  event: ScheduleEvent,
  hasConflict: boolean,
  roleConfig: RoleConfig,
  isDark = false,
  lockedHex?: string | null
): string {
  const opt = getEventColorOption(event);
  const conflictRing = hasConflict ? ' ring-1 ring-rose-500' : '';
  const isStudent = roleConfig.id === 'student';
  const hasCustom = Boolean(lockedHex ?? event.customColor);
  const isCancelled =
    !isStudent && event.layer === 'class_session' && resolveSessionAttendance(event) === 'cancelled';

  if (isDark && !hasCustom) {
    if (isCancelled) {
      return `border line-through night-card-cancelled${conflictRing}`;
    }
    if (isStudent && resolveStudentProgress(event) === 'skipped') {
      return `bg-white/10 text-indigo-200/70 line-through border border-white/15${conflictRing}`;
    }
    return `${event.layer === 'study_block' ? 'border border-dashed' : 'border'}${getNightCardClass(event, false)}${conflictRing}`;
  }

  if (isCancelled) {
    return `bg-[#F7EEF0] text-[#7D4750] line-through border border-[#E5C9CE]${conflictRing}`;
  }
  if (isStudent && resolveStudentProgress(event) === 'skipped') {
    return `bg-slate-100 text-slate-500 line-through border border-slate-200${conflictRing}`;
  }
  if (hasCustom) {
    return `${event.layer === 'study_block' ? 'border border-dashed' : 'border'}${conflictRing}`;
  }
  if (event.layer === 'study_block') {
    return `${opt.monthDashedClass}${conflictRing}`;
  }
  return `${opt.monthSolidClass}${conflictRing}`;
}

function getTuitionStatusLabel(event: ScheduleEvent, roleConfig: RoleConfig): string | null {
  if (!roleConfig.showTuition || event.layer !== 'class_session' || event.billable === false) {
    return null;
  }
  if (roleConfig.showStudentRoster && event.students && event.students.length > 0) {
    const paidCount = event.students.filter((s) => s.tuitionPaid).length;
    if (paidCount === event.students.length) return 'Đã thu đủ';
    return `Thu ${paidCount}/${event.students.length}`;
  }
  if (event.feePerSession) {
    return event.tuitionPaid ? 'Đã thu' : 'Chưa thu';
  }
  return null;
}

export function CalendarGrid({
  viewMode,
  anchorDate,
  events,
  roleConfig,
  onSelectEvent,
  onCreateAtSlot,
  onToggleStudyComplete,
  onSelectDateInWeek,
  readOnly = false,
  hasWallpaper = false,
  activePreset = 'matcha',
  cardStyle = 'classic',
  subjectColorLocks,
  glassEnabled = true,
  glassOpacity = 70,
}: CalendarGridProps) {
  const isDark = isPresetDark(activePreset);
  const weekScrollRef = useRef<HTMLDivElement | null>(null);
  const [mobileDayIndex, setMobileDayIndex] = useState<number>(() => {
    const todayDay = new Date().getDay();
    return todayDay === 0 ? 6 : todayDay - 1;
  });
  const [mobileFullWeekScroll, setMobileFullWeekScroll] = useState(false);
  const [selectedMonthISO, setSelectedMonthISO] = useState<string>(() =>
    formatISODate(anchorDate)
  );
  const dayPeriods = useMemo(() => getDayPeriodsForRole(roleConfig.id), [roleConfig.id]);

  // Reset scroll to the start of the 06:00–22:00 day timeline when switching roles or modes
  useEffect(() => {
    if (viewMode !== 'week') return;
    if (weekScrollRef.current) {
      weekScrollRef.current.scrollTop = 0;
    }
  }, [viewMode, roleConfig.id]);

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const eventsByDate = useMemo(() => {
    const map = new Map<string, ScheduleEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const conflictIds = useMemo(() => computeConflictIds(events), [events]);
  const nowPercent = useMemo(() => getNowOffsetPercent(), []);
  const gridHeightPx = HOURS.length * HOUR_ROW_HEIGHT;

  if (viewMode === 'month') {
    const monthCells = getMonthGridDates(anchorDate);
    const activeDayISO = monthCells.some((c) => formatISODate(c.date) === selectedMonthISO)
      ? selectedMonthISO
      : formatISODate(anchorDate);
    const activeDayEvents = eventsByDate.get(activeDayISO) ?? [];
    const activeDaySummary = computeDaySummary(events, activeDayISO);

    return (
      <div
        className={`border rounded-2xl shadow-sm overflow-hidden tn-view-enter ${
          glassEnabled ? 'glass-grid-shell' : 'theme-card'
        }`}
      >
        {/* Weekday header */}
        <div className="grid grid-cols-7 border-b border-[var(--theme-border)] theme-soft">
          {WEEKDAY_SHORT_LABELS.map((short, idx) => (
            <div
              key={short}
              className="py-2.5 px-2 text-center text-xs font-semibold theme-text-muted"
            >
              <span className="hidden sm:inline">{WEEKDAY_FULL_LABELS[idx]}</span>
              <span className="sm:hidden">{short}</span>
            </div>
          ))}
        </div>

        {/* Month grid cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-[var(--theme-border)] border-b border-[var(--theme-border)] sm:border-b-0">
          {monthCells.map(({ date, inCurrentMonth }) => {
            const iso = formatISODate(date);
            const today = isTodayISO(iso);
            const dayEvents = eventsByDate.get(iso) ?? [];
            const summary = computeDaySummary(events, iso);
            const isSelected = iso === activeDayISO;
            const visibleEvents = dayEvents.slice(0, 3);
            const hiddenCount = dayEvents.length - visibleEvents.length;

            return (
              <div
                key={iso}
                onClick={() => setSelectedMonthISO(iso)}
                className={`min-h-[78px] sm:min-h-[124px] p-1.5 sm:p-2 flex flex-col cursor-pointer transition-colors ${
                  inCurrentMonth
                    ? glassEnabled
                      ? isDark
                        ? 'glass-grid-col hover:bg-white/8'
                        : 'glass-grid-col hover:bg-white/55'
                      : isDark
                      ? 'bg-[var(--theme-surface)] hover:bg-white/5'
                      : 'bg-[var(--theme-surface)] hover:bg-slate-50/60'
                    : isDark
                    ? 'bg-black/20 text-indigo-300/50'
                    : 'bg-slate-50/45 text-slate-400'
                } ${isSelected ? 'ring-1 ring-inset ring-[var(--theme-accent)]/70' : ''}`}
              >
                {/* Date number + jump to week button */}
                <div className="flex items-center justify-between gap-1 mb-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDateInWeek(date);
                    }}
                    title="Chuyển sang xem tuần chứa ngày này"
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums transition-colors ${
                      today
                        ? 'theme-accent-btn'
                        : inCurrentMonth
                        ? isDark
                          ? 'text-indigo-100 hover:bg-white/10'
                          : 'text-slate-800 hover:bg-blue-100 hover:text-blue-800'
                        : 'text-slate-400 hover:bg-slate-200/30'
                    }`}
                  >
                    {date.getDate()}
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCreateAtSlot(iso, '09:00');
                      }}
                      title="Thêm lịch ngày này"
                      className="hidden sm:flex w-5 h-5 items-center justify-center rounded text-slate-400 hover:text-blue-700 hover:bg-blue-50 opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Mobile compact bar indicators */}
                <div className="sm:hidden flex flex-wrap gap-1 mt-0.5">
                  {dayEvents.slice(0, 4).map((ev) => {
                    const barLockedHex = resolveSubjectLockedColor(ev.subject, subjectColorLocks);
                    const useLocked = Boolean(barLockedHex && !conflictIds.has(ev.id));
                    return (
                      <span
                        key={ev.id}
                        style={useLocked ? { backgroundColor: barLockedHex! } : undefined}
                        className={`h-1.5 flex-1 min-w-[10px] max-w-[20px] rounded-full ${
                          conflictIds.has(ev.id)
                            ? 'bg-rose-500'
                            : useLocked
                            ? ''
                            : getEventColorOption(ev).mobileBarClass
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Desktop event list */}
                <div className="hidden sm:flex flex-col gap-1 flex-1 min-w-0">
                  {visibleEvents.map((ev) => {
                    const hasConflict = conflictIds.has(ev.id);
                    const isTeacherClass =
                      roleConfig.id !== 'student' && ev.layer === 'class_session';
                    const attMeta = isTeacherClass
                      ? SESSION_ATTENDANCE_META[resolveSessionAttendance(ev)]
                      : null;
                    const isCancelledBar =
                      roleConfig.id !== 'student' &&
                      ev.layer === 'class_session' &&
                      resolveSessionAttendance(ev) === 'cancelled';
                    const barLockedHex = resolveSubjectLockedColor(ev.subject, subjectColorLocks);
                    const effectiveBarHex = barLockedHex ?? ev.customColor;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectEvent(ev);
                        }}
                        style={
                          !isCancelledBar
                            ? buildCustomHexStyle(effectiveBarHex, ev.layer === 'study_block')
                            : undefined
                        }
                        className={`w-full text-left px-1.5 py-0.5 rounded-md text-[11px] leading-snug truncate transition-colors flex items-center gap-1 ${getMonthBarStyle(
                          ev,
                          hasConflict,
                          roleConfig,
                          isDark,
                          barLockedHex
                        )}`}
                      >
                        {attMeta && (
                          <span
                            title={attMeta.label}
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${attMeta.dotClass}`}
                          />
                        )}
                        <span className="font-mono text-[10px] tabular-nums opacity-90 shrink-0">
                          {ev.startTime}
                        </span>
                        <span className="font-medium truncate flex-1">{ev.title}</span>
                        <StickerBadge
                          emoji={ev.sticker}
                          customSticker={ev.customSticker}
                          sizeClass="text-[11px]"
                          imgSizeClass="w-3.5 h-3.5"
                        />
                      </button>
                    );
                  })}
                  {hiddenCount > 0 && (
                    <span className="text-[10px] font-medium text-slate-500 px-1 tabular-nums">
                      +{hiddenCount} lịch khác
                    </span>
                  )}
                </div>

                {/* Daily summary footer */}
                {summary.sessionCount > 0 && (
                  <div className="mt-auto pt-1.5 flex items-center justify-between text-[10px] text-slate-500 tabular-nums border-t border-slate-100/80">
                    <span>{summary.sessionCount}b</span>
                    <span className="font-medium text-slate-700">{summary.totalHoursLabel}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Selected day detail list (especially helpful on mobile & quick month scanning) */}
        <div className="p-4 bg-slate-50/50 border-t border-slate-200 sm:hidden">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Ngày {activeDayISO.split('-').reverse().join('/')}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {activeDaySummary.sessionCount} buổi · {activeDaySummary.totalHoursLabel}
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onCreateAtSlot(activeDayISO, '09:00')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm lịch
              </button>
            )}
          </div>

          {activeDayEvents.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Không có buổi học hay khối tự học nào trong ngày này.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {activeDayEvents.map((ev) => {
                const tuitionLabel = readOnly ? null : getTuitionStatusLabel(ev, roleConfig);
                const hasConflict = conflictIds.has(ev.id);
                const isCancelledDay =
                  roleConfig.id !== 'student' &&
                  ev.layer === 'class_session' &&
                  resolveSessionAttendance(ev) === 'cancelled';
                const dayLockedHex = resolveSubjectLockedColor(ev.subject, subjectColorLocks);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    style={
                      !isCancelledDay
                        ? buildCustomHexStyle(
                            dayLockedHex ?? ev.customColor,
                            ev.layer === 'study_block'
                          )
                        : undefined
                    }
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors ${getClassCardStyle(
                      ev,
                      hasConflict,
                      roleConfig,
                      isDark,
                      dayLockedHex
                    )}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs opacity-90 tabular-nums font-mono">
                      <span>
                        {ev.startTime} – {ev.endTime}
                      </span>
                      <span className="font-sans font-medium inline-flex items-center gap-1">
                        {hasConflict && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-rose-100 bg-rose-600/90 px-1.5 py-0.5 rounded">
                            Trùng giờ
                          </span>
                        )}
                        {tuitionLabel}
                      </span>
                    </div>
                    <div className="text-sm font-semibold mt-0.5 leading-snug">{ev.title}</div>
                    {ev.layer === 'study_block' && ev.goal && (
                      <div className="text-xs opacity-80 mt-0.5 line-clamp-1">{ev.goal}</div>
                    )}
                    {ev.layer === 'class_session' && ev.location && (
                      <div className="text-xs opacity-80 mt-0.5 truncate">{ev.location}</div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- WEEK VIEW ---
  const renderEventCard = (
    event: ScheduleEvent,
    durationMinutes: number,
    compactColumns: boolean,
    hasConflict: boolean
  ) => {
    const isStudy = event.layer === 'study_block';
    const isUltraShort = durationMinutes < 60;
    const isShort = durationMinutes <= 60;
    const isStudent = roleConfig.id === 'student';
    const tuitionLabel = readOnly ? null : getTuitionStatusLabel(event, roleConfig);
    const colorOpt = getEventColorOption(event);

    const attStatus = !readOnly && !isStudent && !isStudy ? resolveSessionAttendance(event) : null;
    const isCancelled = attStatus === 'cancelled';
    const attMeta = attStatus ? SESSION_ATTENDANCE_META[attStatus] : null;
    const progStatus = !readOnly && isStudent ? resolveStudentProgress(event) : null;
    const progMeta = progStatus ? STUDENT_PROGRESS_META[progStatus] : null;
    const lockedHex = resolveSubjectLockedColor(event.subject, subjectColorLocks);
    const hasEffectiveCustom = Boolean(lockedHex ?? event.customColor);
    const badgeMeta = getCardBadgeMeta(event, isCancelled, lockedHex);
    const effectiveStyle: CardStyle = event.cardStyle ?? cardStyle;
    const styleClass = getEffectiveCardStyleClass(effectiveStyle);
    const cardInline = getCardInlineStyle(
      event,
      effectiveStyle,
      isCancelled,
      isStudy,
      lockedHex,
      glassEnabled,
      glassOpacity,
      isDark
    );
    const hasCustomStyleOverride = effectiveStyle !== 'classic';
    const isDarkCard =
      effectiveStyle === 'neon-dark' ||
      (isDark &&
        !hasEffectiveCustom &&
        effectiveStyle !== 'minimal-border' &&
        effectiveStyle !== 'brutalist' &&
        effectiveStyle !== 'ticket' &&
        effectiveStyle !== 'sticky-note');

    const mutedTextClass =
      effectiveStyle === 'neon-dark' ||
      effectiveStyle === 'brutalist' ||
      effectiveStyle === 'ticket' ||
      effectiveStyle === 'sticky-note' ||
      effectiveStyle === 'aura'
        ? 'card-muted-override'
        : isDark && !hasEffectiveCustom && effectiveStyle === 'classic'
        ? 'night-card-muted'
        : isCancelled
        ? 'text-[#965C66]'
        : hasEffectiveCustom
        ? 'opacity-80'
        : isStudy
        ? colorOpt.dashedTextMuted
        : colorOpt.solidTextMuted;

    const strikeClass =
      !readOnly &&
      (isCancelled ||
        (isStudent && progStatus === 'skipped') ||
        (isStudy && event.completed))
        ? 'line-through opacity-75'
        : '';

    const badgeSurfaceClass =
      effectiveStyle === 'neon-dark'
        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
        : effectiveStyle === 'brutalist'
        ? 'bg-slate-900 text-white'
        : effectiveStyle === 'ticket'
        ? 'bg-[#efe1ba] text-[#5c451f]'
        : effectiveStyle === 'sticky-note'
        ? 'bg-white/75 text-rose-900'
        : effectiveStyle === 'aura'
        ? 'bg-white/70 text-rose-900'
        : effectiveStyle === 'capsule'
        ? isDark
          ? 'bg-purple-500/35 text-purple-100'
          : 'bg-white/75 text-purple-900'
        : isDark && !hasEffectiveCustom && !hasCustomStyleOverride
        ? 'night-card-badge'
        : badgeMeta.className;

    const baseCardClasses = getClassCardStyle(event, hasConflict, roleConfig, isDark, lockedHex);

    // Auto-compact single-line layout for cards strictly under 60 minutes
    if (isUltraShort) {
      return (
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onSelectEvent(event);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onSelectEvent(event);
            }
          }}
          style={cardInline}
          title={`${event.startTime}–${event.endTime} · ${event.title}`}
          className={`h-full w-full rounded-lg px-2 py-0.5 flex items-center justify-between gap-1.5 overflow-hidden cursor-pointer transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] focus-visible:ring-offset-1 ${
            glassEnabled ? 'glass-event-card ' : ''
          }${baseCardClasses}${styleClass}${hasConflict ? ' ring-2 ring-rose-400/90' : ''}`}
        >
          {effectiveStyle === 'sticky-note' && (
            <span aria-hidden="true" className="sticky-washi-tape" />
          )}
          <div className="flex items-center gap-1 min-w-0 flex-1">
            <span
              className={`font-mono text-[10px] leading-none tabular-nums shrink-0 ${mutedTextClass}`}
            >
              {event.startTime}
            </span>
            <span className={`text-[10.5px] font-semibold leading-none truncate ${strikeClass}`}>
              · {event.title}
            </span>
          </div>
          {hasConflict && (
            <AlertTriangle className="w-2.5 h-2.5 text-rose-500 shrink-0" />
          )}
          {!readOnly && !hasConflict && attMeta && (
            <span
              title={`Điểm danh: ${attMeta.label}`}
              className={`w-2 h-2 rounded-full shrink-0 ${attMeta.dotClass}`}
            />
          )}
        </div>
      );
    }

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onSelectEvent(event);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onSelectEvent(event);
          }
        }}
        style={cardInline}
        className={`h-full w-full rounded-xl px-2.5 py-1.5 flex flex-col overflow-hidden cursor-pointer relative transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] focus-visible:ring-offset-1 ${
          glassEnabled ? 'glass-event-card ' : ''
        }${baseCardClasses}${styleClass}${hasConflict ? ' ring-2 ring-rose-400/90' : ''}`}
      >
        {/* Card-style decorative elements */}
        {effectiveStyle === 'sticky-note' && (
          <span aria-hidden="true" className="sticky-washi-tape" />
        )}
        {effectiveStyle === 'ticket' && !compactColumns && (
          <span
            aria-hidden="true"
            className="card-decor-only pointer-events-none absolute top-2 bottom-2 right-8 border-r border-dashed border-[#c9b382]/80"
          />
        )}
        {effectiveStyle === 'capsule' && !isShort && (
          <div
            aria-hidden="true"
            className="card-decor-only flex items-center gap-1 mb-1 opacity-75"
          >
            <div className="h-[2px] flex-1 rounded-full bg-current opacity-30" />
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            <div className="h-[2px] w-4 rounded-full bg-current opacity-20" />
          </div>
        )}

        {/* Top row: time, conflict indicator, attendance dot or completion checkbox */}
        <div className="flex items-start justify-between gap-1 min-w-0">
          <div className="flex items-center gap-1 min-w-0">
            <span
              className={`font-mono text-[10px] leading-tight tabular-nums whitespace-nowrap ${mutedTextClass}`}
            >
              {event.startTime}–{event.endTime}
            </span>
            {hasConflict && (
              <span
                title="Trùng khung giờ với lịch khác"
                className={`inline-flex items-center gap-0.5 text-[9px] font-semibold leading-none shrink-0 ${
                  isDarkCard ? 'text-rose-300' : 'text-rose-700'
                }`}
              >
                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                {!compactColumns && 'Trùng'}
              </span>
            )}
          </div>

          {!readOnly &&
            (isStudent ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStudyComplete(event.id);
                }}
                aria-label={
                  progStatus === 'done' ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'
                }
                className={`w-4 h-4 rounded-md shrink-0 flex items-center justify-center border transition-colors cursor-pointer ${
                  progStatus === 'done'
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-slate-400/70 bg-white/80 hover:bg-white text-transparent'
                }`}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </button>
            ) : isStudy ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStudyComplete(event.id);
                }}
                aria-label={event.completed ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                className={`w-4 h-4 rounded-md shrink-0 flex items-center justify-center border transition-colors cursor-pointer ${
                  event.completed
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-amber-500/80 bg-white/80 hover:bg-amber-100 text-transparent'
                }`}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </button>
            ) : (
              attMeta && (
                <span
                  title={`Điểm danh: ${attMeta.label}`}
                  className={`w-2.5 h-2.5 rounded-full shrink-0 mt-0.5 ring-1 ring-white/80 ${attMeta.dotClass}`}
                />
              )
            ))}
        </div>

        {/* Middle/Bottom row: Title + inner badge on left, Sticker emoji on right */}
        <div className="flex items-center justify-between gap-1.5 min-w-0 flex-1 mt-0.5">
          <div className="flex flex-col min-w-0 flex-1 h-full justify-between">
            <div
              className={`text-[12px] font-semibold leading-snug ${
                compactColumns || isShort ? 'line-clamp-1' : 'line-clamp-2'
              } ${strikeClass}`}
            >
              {event.title}
            </div>

            {!isShort && (
              <div className="flex items-center gap-1.5 mt-auto pt-1 min-w-0">
                <span
                  className={`inline-block px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold leading-none whitespace-nowrap shrink-0 ${badgeSurfaceClass}`}
                >
                  {readOnly
                    ? isStudy
                      ? 'Tự học'
                      : event.category === 'extra'
                      ? 'Học thêm'
                      : 'Chính khóa'
                    : isStudent && progStatus && progStatus !== 'pending' && progMeta
                    ? progMeta.label
                    : badgeMeta.label}
                </span>
                {tuitionLabel && !isCancelled && !compactColumns && (
                  <span className={`text-[9.5px] truncate ${mutedTextClass}`}>
                    {tuitionLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          {!compactColumns && (
            <StickerBadge
              emoji={event.sticker}
              customSticker={event.customSticker}
              sizeClass={isShort ? 'text-base' : 'text-xl sm:text-[22px]'}
              imgSizeClass={isShort ? 'w-5 h-5' : 'w-7 h-7 sm:w-8 sm:h-8'}
            />
          )}
        </div>
      </div>
    );
  };

  const renderDesktopWeekGrid = (forceHorizontalScroll: boolean) => (
    <div
      className={`border rounded-2xl shadow-sm overflow-hidden flex flex-col ${
        glassEnabled
          ? 'glass-grid-shell'
          : hasWallpaper
          ? isDark
            ? 'bg-slate-900/72 border-[var(--theme-border)]'
            : 'bg-white/65 border-[var(--theme-border)]'
          : 'theme-card border-[var(--theme-border)]'
      } ${forceHorizontalScroll ? '' : 'hidden md:flex'}`}
    >
      <div
        ref={weekScrollRef}
        className="overflow-auto max-h-[calc(100vh-11rem)] min-h-[460px] calendar-scroll"
      >
        <div className="min-w-[850px]">
          {/* Sticky 7-day header with centered day name + date + session/hours summary */}
          <div className="grid grid-cols-[78px_repeat(7,minmax(0,1fr))] border-b border-[var(--theme-border)] theme-soft sticky top-0 z-20 glass-grid-header-cell">
            <div className="border-r border-[var(--theme-border)] flex flex-col items-center justify-end pb-2 text-[10px] font-mono theme-text-muted opacity-80 glass-grid-header-cell leading-tight">
              <span>Buổi</span>
              <span className="text-[9px] opacity-75">06–22h</span>
            </div>
            {weekDates.map((date, idx) => {
              const iso = formatISODate(date);
              const today = isTodayISO(iso);
              const summary = computeDaySummary(events, iso);
              return (
                <div
                  key={iso}
                  className={`py-2.5 px-1.5 text-center border-r last:border-r-0 border-[var(--theme-border)] relative glass-grid-header-cell ${
                    today ? (glassEnabled ? 'glass-grid-col-today' : 'bg-[var(--theme-today-bg)]') : ''
                  }`}
                >
                  <div
                    className={`text-[11px] font-bold uppercase tracking-wide leading-tight ${
                      today ? 'text-[var(--theme-accent)]' : 'theme-text'
                    }`}
                  >
                    {WEEKDAY_FULL_LABELS[idx]} ({pad2(date.getDate())})
                  </div>
                  <div
                    className={`mt-0.5 text-[10.5px] font-medium tabular-nums leading-tight ${
                      summary.sessionCount > 0 ? 'theme-text-muted' : 'theme-text-muted opacity-70'
                    }`}
                  >
                    {summary.sessionCount > 0
                      ? `${summary.sessionCount} buổi · ${summary.totalHoursLabel}`
                      : 'Trống'}
                  </div>
                  {summary.conflictCount > 0 && (
                    <div className="text-[9.5px] font-semibold text-rose-600 leading-tight mt-0.5">
                      Trùng {summary.conflictCount}
                    </div>
                  )}
                  {today && (
                    <div
                      aria-hidden="true"
                      className="absolute bottom-0 left-3 right-3 h-[2.5px] bg-amber-400 rounded-full"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Time grid body (06:00 → 22:00 grouped by day periods) */}
          <div
            className="grid grid-cols-[78px_repeat(7,minmax(0,1fr))] relative"
            style={{ height: `${gridHeightPx}px` }}
          >
            {/* Subtle horizontal period bands across the whole grid */}
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none z-0">
              {dayPeriods.map((period, pIdx) => {
                const topPx = (period.startHour - GRID_START_HOUR) * HOUR_ROW_HEIGHT;
                const heightPx = (period.endHour - period.startHour) * HOUR_ROW_HEIGHT;
                return (
                  <div
                    key={period.id}
                    style={{
                      top: `${topPx}px`,
                      height: `${heightPx}px`,
                      backgroundColor: isDark ? period.bandBgDark : period.bandBgLight,
                    }}
                    className={`absolute left-0 right-0 ${
                      pIdx > 0
                        ? isDark
                          ? 'border-t border-dashed border-white/20'
                          : 'border-t border-dashed border-slate-400/45'
                        : ''
                    }`}
                  />
                );
              })}
            </div>

            {/* Left hour + day-period axis */}
            <div
              className={`relative z-10 border-r border-[var(--theme-border)] select-none ${
                glassEnabled
                  ? 'glass-grid-hour-axis'
                  : isDark
                  ? 'bg-black/15'
                  : 'bg-slate-50/40'
              }`}
            >
              {dayPeriods.map((period) => {
                const topPx = (period.startHour - GRID_START_HOUR) * HOUR_ROW_HEIGHT;
                const heightPx = (period.endHour - period.startHour) * HOUR_ROW_HEIGHT;
                return (
                  <div
                    key={period.id}
                    style={{ top: `${topPx + 6}px`, height: `${heightPx - 12}px` }}
                    className="absolute left-1 flex items-start pointer-events-none"
                  >
                    <span
                      className={`text-[9.5px] font-bold tracking-tight px-1.5 py-0.5 rounded-md border leading-none ${
                        isDark ? period.badgeClassDark : period.badgeClassLight
                      }`}
                    >
                      {period.label}
                    </span>
                  </div>
                );
              })}
              {HOURS.map((hour, idx) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_ROW_HEIGHT}px` }}
                  className="relative pr-1.5 text-right"
                >
                  <span
                    className={`font-mono text-[10px] theme-text-muted tabular-nums block ${
                      idx === 0 ? 'pt-1' : '-translate-y-2'
                    }`}
                  >
                    {pad2(hour)}:00
                  </span>
                </div>
              ))}
            </div>

            {/* 7 day columns */}
            {weekDates.map((date) => {
              const iso = formatISODate(date);
              const today = isTodayISO(iso);
              const dayEvents = eventsByDate.get(iso) ?? [];
              const positioned = layoutDayEvents(dayEvents);

              return (
                <div
                  key={iso}
                  className={`relative border-r last:border-r-0 border-[var(--theme-border)] ${
                    glassEnabled
                      ? today
                        ? 'glass-grid-col-today'
                        : 'glass-grid-col'
                      : today
                      ? hasWallpaper
                        ? 'bg-[var(--theme-today-bg)]/45'
                        : 'bg-[var(--theme-today-bg)]/35'
                      : hasWallpaper
                      ? isDark
                        ? 'bg-slate-900/45'
                        : 'bg-white/45'
                      : 'bg-[var(--theme-surface)]'
                  }`}
                >
                  {/* Hour slots (clickable only when editable) */}
                  {HOURS.map((hour) =>
                    readOnly ? (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_ROW_HEIGHT}px` }}
                        className="w-full block border-b border-[var(--theme-grid-line)] glass-grid-slot"
                      />
                    ) : (
                      <button
                        key={hour}
                        type="button"
                        onClick={() => onCreateAtSlot(iso, `${pad2(hour)}:00`)}
                        aria-label={`Thêm lịch ngày ${formatShortDate(date)} lúc ${pad2(hour)}:00`}
                        style={{ height: `${HOUR_ROW_HEIGHT}px` }}
                        className="w-full block border-b border-[var(--theme-grid-line)] glass-grid-slot hover:bg-[var(--theme-accent-soft)]/50 transition-colors cursor-cell group text-left"
                      />
                    )
                  )}

                  {/* Current time indicator line */}
                  {today && nowPercent !== null && (
                    <div
                      aria-hidden="true"
                      className="absolute left-0 right-0 z-10 pointer-events-none flex items-center"
                      style={{ top: `${nowPercent}%` }}
                    >
                      <span className="w-2 h-2 rounded-full bg-amber-500 -ml-1 shrink-0" />
                      <div className="h-[1.5px] bg-amber-500 flex-1" />
                    </div>
                  )}

                  {/* Event blocks */}
                  {positioned.map((pos) => {
                    const topGap = 2;
                    const sideGap = 3;
                    return (
                      <div
                        key={pos.event.id}
                        className="absolute z-10"
                        style={{
                          top: `calc(${pos.topPercent}% + ${topGap}px)`,
                          height: `calc(${pos.heightPercent}% - ${topGap * 2}px)`,
                          left: `calc(${pos.leftPercent}% + ${sideGap}px)`,
                          width: `calc(${pos.widthPercent}% - ${sideGap * 2}px)`,
                        }}
                      >
                        {renderEventCard(
                          pos.event,
                          pos.durationMinutes,
                          pos.totalColumns > 1,
                          pos.hasConflict
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  // Mobile Day-Focused View (with quick toggle to full 7-day horizontal scroll)
  const safeDayIdx = Math.min(Math.max(mobileDayIndex, 0), 6);
  const mobileDate = weekDates[safeDayIdx];
  const mobileDateISO = formatISODate(mobileDate);
  const mobileDayEvents = eventsByDate.get(mobileDateISO) ?? [];
  const mobileDaySummary = computeDaySummary(events, mobileDateISO);

  return (
    <div className="flex flex-col gap-3 tn-view-enter">
      {/* Mobile switcher bar (only visible on < md) */}
      <div className="md:hidden theme-card border rounded-2xl shadow-sm p-2">
        <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-[var(--theme-border)]">
          <span className="text-xs font-medium theme-text-muted">
            {WEEKDAY_FULL_LABELS[safeDayIdx]}, {formatShortDate(mobileDate)}
          </span>
          <button
            type="button"
            onClick={() => setMobileFullWeekScroll((v) => !v)}
            className="text-xs font-semibold text-[var(--theme-accent)] whitespace-nowrap"
          >
            {mobileFullWeekScroll ? 'Xem từng ngày' : 'Xem bảng 7 ngày'}
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {weekDates.map((date, idx) => {
            const iso = formatISODate(date);
            const today = isTodayISO(iso);
            const active = idx === safeDayIdx && !mobileFullWeekScroll;
            const summary = computeDaySummary(events, iso);

            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  setMobileDayIndex(idx);
                  setMobileFullWeekScroll(false);
                }}
                className={`flex flex-col items-center py-2 px-1 rounded-xl transition-colors min-h-[58px] ${
                  active
                    ? 'theme-accent-btn shadow-xs'
                    : today
                    ? 'bg-[var(--theme-today-bg)] theme-text'
                    : isDark
                    ? 'theme-text hover:bg-white/10'
                    : 'theme-text hover:bg-slate-100'
                }`}
              >
                <span className={`text-[10px] font-medium ${active ? 'opacity-85' : 'theme-text-muted'}`}>
                  {WEEKDAY_SHORT_LABELS[idx]}
                </span>
                <span className="text-sm font-semibold tabular-nums leading-tight mt-0.5">
                  {date.getDate()}
                </span>
                <span
                  className={`text-[10px] tabular-nums mt-0.5 ${
                    active ? 'opacity-90' : 'theme-text-muted'
                  }`}
                >
                  {summary.sessionCount > 0 ? summary.totalHoursLabel : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile single day agenda list */}
      {!mobileFullWeekScroll && (
        <div className="md:hidden theme-card border rounded-2xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--theme-border)] flex items-center justify-between theme-soft">
            <div className="tabular-nums">
              <div className="text-sm font-semibold theme-text">
                {mobileDaySummary.sessionCount} buổi · {mobileDaySummary.totalHoursLabel}
              </div>
              <div className="text-xs theme-text-muted">
                {mobileDaySummary.classCount} lớp cố định · {mobileDaySummary.studyCount} tự học
              </div>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onCreateAtSlot(mobileDateISO, '09:00')}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold theme-accent-btn rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm
              </button>
            )}
          </div>

          {mobileDayEvents.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-medium theme-text">Chưa có lịch trong ngày này</p>
              <p className="text-xs theme-text-muted mt-1">
                Nhấn nút &ldquo;Thêm&rdquo; để tạo buổi học hoặc khối tự học mới.
              </p>
            </div>
          ) : (
            <div className="p-3 flex flex-col gap-3.5">
              {dayPeriods.map((period, pIdx) => {
                const isFirst = pIdx === 0;
                const isLast = pIdx === dayPeriods.length - 1;
                const periodEvents = mobileDayEvents.filter((ev) => {
                  const startMins = timeToMinutes(ev.startTime);
                  const periodStart = period.startHour * 60;
                  const periodEnd = period.endHour * 60;
                  if (isFirst && startMins < periodEnd) return true;
                  if (isLast && startMins >= periodStart) return true;
                  return startMins >= periodStart && startMins < periodEnd;
                });
                if (periodEvents.length === 0) return null;
                return (
                  <div key={period.id} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span
                        className={`inline-flex items-center text-[10px] font-bold tracking-tight px-2 py-0.5 rounded-md border leading-none ${
                          isDark ? period.badgeClassDark : period.badgeClassLight
                        }`}
                      >
                        {period.label}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums theme-text-muted">
                        {String(period.startHour).padStart(2, '0')}:00–{String(period.endHour).padStart(2, '0')}:00 · {periodEvents.length} buổi
                      </span>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      {periodEvents.map((ev) => {
                        const isStudy = ev.layer === 'study_block';
                        const isStudent = roleConfig.id === 'student';
                        const tuitionLabel = readOnly ? null : getTuitionStatusLabel(ev, roleConfig);
                        const mins = getEventDurationMinutes(ev);
                        const hasConflict = conflictIds.has(ev.id);
                        const colorOpt = getEventColorOption(ev);
                        const attStatus = !readOnly && !isStudent && !isStudy ? resolveSessionAttendance(ev) : null;
                        const isCancelled = attStatus === 'cancelled';
                        const attMeta = attStatus ? SESSION_ATTENDANCE_META[attStatus] : null;
                        const progStatus = !readOnly && isStudent ? resolveStudentProgress(ev) : null;
                        const progMeta = progStatus ? STUDENT_PROGRESS_META[progStatus] : null;

                        const lockedHex = resolveSubjectLockedColor(ev.subject, subjectColorLocks);
                        const hasEffectiveCustom = Boolean(lockedHex ?? ev.customColor);
                        const badgeMeta = getCardBadgeMeta(ev, isCancelled, lockedHex);
                        const effectiveStyle: CardStyle = ev.cardStyle ?? cardStyle;
                        const styleClass = getEffectiveCardStyleClass(effectiveStyle);
                        const cardInline = getCardInlineStyle(
                          ev,
                          effectiveStyle,
                          isCancelled,
                          isStudy,
                          lockedHex,
                          glassEnabled,
                          glassOpacity,
                          isDark
                        );
                        const hasCustomStyleOverride = effectiveStyle !== 'classic';
                        const mutedMobileClass =
                          effectiveStyle === 'neon-dark' ||
                          effectiveStyle === 'brutalist' ||
                          effectiveStyle === 'ticket' ||
                          effectiveStyle === 'sticky-note' ||
                          effectiveStyle === 'aura'
                            ? 'card-muted-override'
                            : isDark && !hasEffectiveCustom && effectiveStyle === 'classic'
                            ? 'night-card-muted'
                            : isCancelled
                            ? 'text-[#965C66]'
                            : hasEffectiveCustom
                            ? 'opacity-80'
                            : isStudy
                            ? colorOpt.dashedTextMuted
                            : colorOpt.solidTextMuted;
                        const mobileBadgeClass =
                          effectiveStyle === 'neon-dark'
                            ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                            : effectiveStyle === 'brutalist'
                            ? 'bg-slate-900 text-white'
                            : effectiveStyle === 'ticket'
                            ? 'bg-[#efe1ba] text-[#5c451f]'
                            : effectiveStyle === 'sticky-note'
                            ? 'bg-white/75 text-rose-900'
                            : effectiveStyle === 'aura'
                            ? 'bg-white/70 text-rose-900'
                            : isDark && !hasEffectiveCustom && !hasCustomStyleOverride
                            ? 'night-card-badge'
                            : badgeMeta.className;

                        return (
                          <div
                            key={ev.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => onSelectEvent(ev)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectEvent(ev);
                              }
                            }}
                            style={cardInline}
                            className={`rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3 relative transition-colors cursor-pointer ${
                              glassEnabled ? 'glass-event-card ' : ''
                            }${getClassCardStyle(
                              ev,
                              hasConflict,
                              roleConfig,
                              isDark,
                              lockedHex
                            )}${styleClass}${hasConflict ? ' ring-2 ring-rose-400/90' : ''}`}
                          >
                            {effectiveStyle === 'sticky-note' && (
                              <span aria-hidden="true" className="sticky-washi-tape" />
                            )}
                            <div className="flex flex-col gap-1 min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`font-mono text-xs tabular-nums inline-flex items-center gap-1.5 ${mutedMobileClass}`}
                                >
                                  <span>
                                    {ev.startTime} – {ev.endTime} · {mins}p
                                  </span>
                                  {hasConflict && (
                                    <span className="font-sans text-[10px] font-semibold inline-flex items-center gap-0.5 text-rose-700">
                                      <AlertTriangle className="w-3 h-3" />
                                      Trùng giờ
                                    </span>
                                  )}
                                </span>
                                {!readOnly &&
                                  (isStudent || isStudy ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleStudyComplete(ev.id);
                                      }}
                                      className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border transition-colors ${
                                        ev.completed
                                          ? 'bg-emerald-500 border-emerald-500 text-white'
                                          : 'border-slate-400/70 bg-white/80 text-slate-800'
                                      }`}
                                    >
                                      <Check className="w-3 h-3" />
                                      {isStudent && progStatus && progStatus !== 'pending' && progMeta
                                        ? progMeta.label
                                        : ev.completed
                                        ? 'Xong'
                                        : 'Hoàn thành'}
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                                      {attMeta && (
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 ${attMeta.dotClass}`}
                                        />
                                      )}
                                      <span className={mutedMobileClass}>
                                        {attMeta ? attMeta.shortLabel : tuitionLabel}
                                      </span>
                                    </span>
                                  ))}
                              </div>
                              <div
                                className={`text-sm font-semibold leading-snug ${
                                  !readOnly &&
                                  (isCancelled ||
                                    (isStudent && progStatus === 'skipped') ||
                                    (isStudy && ev.completed))
                                    ? 'line-through opacity-75'
                                    : ''
                                }`}
                              >
                                {ev.title}
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${mobileBadgeClass}`}
                                >
                                  {badgeMeta.label}
                                </span>
                                <span className={`text-xs leading-snug truncate ${mutedMobileClass}`}>
                                  {readOnly
                                    ? [
                                        ev.location || (isStudy ? ev.goal : ev.subject),
                                        ev.homework?.trim() ? `BT: ${ev.homework.trim()}` : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')
                                    : isStudy
                                    ? ev.goal || 'Khối tự học cá nhân'
                                    : [ev.location || ev.subject, tuitionLabel].filter(Boolean).join(' · ')}
                                </span>
                              </div>
                            </div>
                            <StickerBadge
                              emoji={ev.sticker}
                              customSticker={ev.customSticker}
                              sizeClass="text-2xl"
                              imgSizeClass="w-8 h-8"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Desktop 7-day grid (and mobile scrollable grid when toggled) */}
      {mobileFullWeekScroll
        ? renderDesktopWeekGrid(true)
        : renderDesktopWeekGrid(false)}
    </div>
  );
}
