import type {
  AttendanceCounts,
  AttendanceStatus,
  DayPeriod,
  DaySummary,
  EventColor,
  EventColorOption,
  PositionedEvent,
  RangeStats,
  RecurrenceOptions,
  RoleConfig,
  ScheduleCategory,
  ScheduleEvent,
  ScheduleState,
  SessionAttendanceStatus,
  StudentProgressStatus,
  StudentRecord,
  StudentWeekSummary,
  WorkspaceRole,
} from '../types/schedule';

export const STORAGE_KEY = 'lichhoc_schedule_state_v1';
export const SCHEMA_VERSION = 1;

export const GRID_START_HOUR = 6; // 06:00
export const GRID_END_HOUR = 22; // 22:00 (06:00 → 22:00)
export const TOTAL_GRID_MINUTES = (GRID_END_HOUR - GRID_START_HOUR) * 60; // 960 minutes

export const DAY_PERIODS_TEACHER: DayPeriod[] = [
  {
    id: 'morning',
    label: 'Sáng',
    startHour: 6,
    endHour: 12,
    bandBgLight: 'rgba(254, 243, 199, 0.16)',
    bandBgDark: 'rgba(251, 191, 36, 0.05)',
    badgeClassLight: 'bg-amber-50/90 text-amber-800 border-amber-200/80',
    badgeClassDark: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
  },
  {
    id: 'afternoon',
    label: 'Chiều',
    startHour: 12,
    endHour: 18,
    bandBgLight: 'rgba(224, 242, 254, 0.18)',
    bandBgDark: 'rgba(56, 189, 248, 0.05)',
    badgeClassLight: 'bg-sky-50/90 text-sky-800 border-sky-200/80',
    badgeClassDark: 'bg-sky-500/15 text-sky-200 border-sky-400/30',
  },
  {
    id: 'evening',
    label: 'Tối',
    startHour: 18,
    endHour: 22,
    bandBgLight: 'rgba(237, 233, 254, 0.2)',
    bandBgDark: 'rgba(129, 140, 248, 0.08)',
    badgeClassLight: 'bg-indigo-50/90 text-indigo-800 border-indigo-200/80',
    badgeClassDark: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/35',
  },
];

export const DAY_PERIODS_STUDENT: DayPeriod[] = [
  {
    id: 'morning',
    label: 'Sáng',
    startHour: 6,
    endHour: 11,
    bandBgLight: 'rgba(254, 243, 199, 0.16)',
    bandBgDark: 'rgba(251, 191, 36, 0.05)',
    badgeClassLight: 'bg-amber-50/90 text-amber-800 border-amber-200/80',
    badgeClassDark: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
  },
  {
    id: 'noon',
    label: 'Trưa',
    startHour: 11,
    endHour: 14,
    bandBgLight: 'rgba(254, 226, 226, 0.14)',
    bandBgDark: 'rgba(251, 146, 60, 0.06)',
    badgeClassLight: 'bg-orange-50/90 text-orange-800 border-orange-200/80',
    badgeClassDark: 'bg-orange-500/15 text-orange-200 border-orange-400/30',
  },
  {
    id: 'afternoon',
    label: 'Chiều',
    startHour: 14,
    endHour: 18,
    bandBgLight: 'rgba(224, 242, 254, 0.18)',
    bandBgDark: 'rgba(56, 189, 248, 0.05)',
    badgeClassLight: 'bg-sky-50/90 text-sky-800 border-sky-200/80',
    badgeClassDark: 'bg-sky-500/15 text-sky-200 border-sky-400/30',
  },
  {
    id: 'evening',
    label: 'Tối',
    startHour: 18,
    endHour: 22,
    bandBgLight: 'rgba(237, 233, 254, 0.2)',
    bandBgDark: 'rgba(129, 140, 248, 0.08)',
    badgeClassLight: 'bg-indigo-50/90 text-indigo-800 border-indigo-200/80',
    badgeClassDark: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/35',
  },
];

export function getDayPeriodsForRole(role: WorkspaceRole): DayPeriod[] {
  return role === 'student' ? DAY_PERIODS_STUDENT : DAY_PERIODS_TEACHER;
}

export const ROLE_CONFIGS: Record<WorkspaceRole, RoleConfig> = {
  center: {
    id: 'center',
    label: 'Trung tâm / Gia sư',
    shortLabel: 'Trung tâm',
    description: 'Đầy đủ lớp học, điểm danh & học phí',
    showAttendance: true,
    showTuition: true,
    showStudentRoster: true,
    categoryLabels: {
      official: 'Lịch chính khóa',
      extra: 'Học thêm',
      self_study: 'Tự học',
    },
  },
  freelance: {
    id: 'freelance',
    label: 'Dạy tự do',
    shortLabel: 'Dạy tự do',
    description: 'Gọn nhẹ cho lớp 1-1, nhóm nhỏ & học phí',
    showAttendance: false,
    showTuition: true,
    showStudentRoster: false,
    categoryLabels: {
      official: 'Lịch chính khóa',
      extra: 'Học thêm',
      self_study: 'Tự học',
    },
  },
  student: {
    id: 'student',
    label: 'Học sinh / Tự học',
    shortLabel: 'Học sinh',
    description: 'Tập trung thời khóa biểu & mục tiêu tự học',
    showAttendance: false,
    showTuition: false,
    showStudentRoster: false,
    categoryLabels: {
      official: 'Lịch chính khóa',
      extra: 'Học thêm',
      self_study: 'Tự học',
    },
  },
};

export const ROLE_ORDER: WorkspaceRole[] = ['center', 'freelance', 'student'];
export const CATEGORY_ORDER: ScheduleCategory[] = ['official', 'extra', 'self_study'];

export const DEFAULT_ACTIVE_CATEGORIES: Record<ScheduleCategory, boolean> = {
  official: true,
  extra: true,
  self_study: true,
};

export const WEEKDAY_SHORT_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const WEEKDAY_FULL_LABELS = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'Chủ nhật',
];

export const EVENT_COLOR_ORDER: EventColor[] = [
  'mint',
  'sky',
  'lavender',
  'peach',
  'butter',
  'pink',
  'slate',
  'teal',
];

export const EVENT_COLOR_OPTIONS: Record<EventColor, EventColorOption> = {
  mint: {
    id: 'mint',
    label: 'Xanh bạc hà',
    swatchClass: 'bg-[#A6E3C3] border border-[#6CC297]',
    solidClass: 'bg-[#E5F7EE] text-[#174D34] border border-[#8AD4B0] shadow-xs hover:bg-[#D7F2E5]',
    solidTextMuted: 'text-[#2D6E50]',
    badgeClass: 'bg-[#C4EDD9] text-[#165236]',
    dashedClass: 'border-[1.5px] border-dashed border-[#6EC49B] bg-[#EEFAF4] text-[#174D34] study-block-surface shadow-xs hover:bg-[#E2F6EC]',
    dashedTextMuted: 'text-[#2D6E50]',
    monthSolidClass: 'bg-[#DFF4EA] text-[#174D34] border border-[#96DAB8] hover:bg-[#CEEEDB]',
    monthDashedClass: 'border border-dashed border-[#6EC49B] bg-[#EEFAF4] text-[#174D34] hover:bg-[#E2F6EC]',
    mobileBarClass: 'bg-[#6CC297]',
  },
  sky: {
    id: 'sky',
    label: 'Xanh da trời',
    swatchClass: 'bg-[#A9D1FA] border border-[#6DA8EB]',
    solidClass: 'bg-[#E6F1FE] text-[#16406E] border border-[#8FC0F3] shadow-xs hover:bg-[#D8EAFC]',
    solidTextMuted: 'text-[#2A5E96]',
    badgeClass: 'bg-[#C8E2FC] text-[#154275]',
    dashedClass: 'border-[1.5px] border-dashed border-[#74ADEB] bg-[#F0F6FF] text-[#16406E] study-block-surface shadow-xs hover:bg-[#E4EFFD]',
    dashedTextMuted: 'text-[#2A5E96]',
    monthSolidClass: 'bg-[#E0EEFD] text-[#16406E] border border-[#96C4F4] hover:bg-[#CFE4FC]',
    monthDashedClass: 'border border-dashed border-[#74ADEB] bg-[#F0F6FF] text-[#16406E] hover:bg-[#E4EFFD]',
    mobileBarClass: 'bg-[#6DA8EB]',
  },
  lavender: {
    id: 'lavender',
    label: 'Tím lavender',
    swatchClass: 'bg-[#D2BEF8] border border-[#A585EA]',
    solidClass: 'bg-[#F0EAFE] text-[#43267F] border border-[#C5AFF3] shadow-xs hover:bg-[#E7DDFD]',
    solidTextMuted: 'text-[#5E3FA0]',
    badgeClass: 'bg-[#DFD2FC] text-[#432482]',
    dashedClass: 'border-[1.5px] border-dashed border-[#A88AEB] bg-[#F5F1FE] text-[#43267F] study-block-surface shadow-xs hover:bg-[#ECE4FD]',
    dashedTextMuted: 'text-[#5E3FA0]',
    monthSolidClass: 'bg-[#EBE2FE] text-[#43267F] border border-[#C5AFF3] hover:bg-[#DFD2FC]',
    monthDashedClass: 'border border-dashed border-[#A88AEB] bg-[#F5F1FE] text-[#43267F] hover:bg-[#ECE4FD]',
    mobileBarClass: 'bg-[#A585EA]',
  },
  peach: {
    id: 'peach',
    label: 'Cam đào',
    swatchClass: 'bg-[#F9C6AC] border border-[#EA956C]',
    solidClass: 'bg-[#FEEDE4] text-[#753013] border border-[#F1B696] shadow-xs hover:bg-[#FDE2D4]',
    solidTextMuted: 'text-[#964622]',
    badgeClass: 'bg-[#FAD5C0] text-[#7A3111]',
    dashedClass: 'border-[1.5px] border-dashed border-[#EB9D76] bg-[#FFF4EE] text-[#753013] study-block-surface shadow-xs hover:bg-[#FDE9DE]',
    dashedTextMuted: 'text-[#964622]',
    monthSolidClass: 'bg-[#FDE6DA] text-[#753013] border border-[#F1B696] hover:bg-[#FAD5C0]',
    monthDashedClass: 'border border-dashed border-[#EB9D76] bg-[#FFF4EE] text-[#753013] hover:bg-[#FDE9DE]',
    mobileBarClass: 'bg-[#EA956C]',
  },
  butter: {
    id: 'butter',
    label: 'Vàng bơ',
    swatchClass: 'bg-[#F7DC88] border border-[#E1B640]',
    solidClass: 'bg-[#FFF6D6] text-[#664B07] border border-[#EBCA6D] shadow-xs hover:bg-[#FFF0BD]',
    solidTextMuted: 'text-[#87650F]',
    badgeClass: 'bg-[#FBE9AD] text-[#694C05]',
    dashedClass: 'border-[1.5px] border-dashed border-[#E2BA48] bg-[#FFF9E3] text-[#664B07] study-block-surface shadow-xs hover:bg-[#FFF2C4]',
    dashedTextMuted: 'text-[#87650F]',
    monthSolidClass: 'bg-[#FFF2C7] text-[#664B07] border border-[#EBCA6D] hover:bg-[#FBE9AD]',
    monthDashedClass: 'border border-dashed border-[#E2BA48] bg-[#FFF9E3] text-[#664B07] hover:bg-[#FFF2C4]',
    mobileBarClass: 'bg-[#E1B640]',
  },
  pink: {
    id: 'pink',
    label: 'Hồng phấn',
    swatchClass: 'bg-[#F6BDD5] border border-[#E486AF]',
    solidClass: 'bg-[#FDE9F2] text-[#762146] border border-[#EEACC8] shadow-xs hover:bg-[#FADCE9]',
    solidTextMuted: 'text-[#993560]',
    badgeClass: 'bg-[#F8D0E2] text-[#7D2148]',
    dashedClass: 'border-[1.5px] border-dashed border-[#E48FB5] bg-[#FEF2F7] text-[#762146] study-block-surface shadow-xs hover:bg-[#FBE4EF]',
    dashedTextMuted: 'text-[#993560]',
    monthSolidClass: 'bg-[#FCE1EE] text-[#762146] border border-[#EEACC8] hover:bg-[#F8D0E2]',
    monthDashedClass: 'border border-dashed border-[#E48FB5] bg-[#FEF2F7] text-[#762146] hover:bg-[#FBE4EF]',
    mobileBarClass: 'bg-[#E486AF]',
  },
  slate: {
    id: 'slate',
    label: 'Xám dịu',
    swatchClass: 'bg-[#CBD5E1] border border-[#94A3B8]',
    solidClass: 'bg-[#EFF3F7] text-[#2B3748] border border-[#BEC8D6] shadow-xs hover:bg-[#E4EAF1]',
    solidTextMuted: 'text-[#4E5E74]',
    badgeClass: 'bg-[#DCE3EC] text-[#334155]',
    dashedClass: 'border-[1.5px] border-dashed border-[#9AA8BA] bg-[#F5F7FA] text-[#2B3748] study-block-surface shadow-xs hover:bg-[#EAEEF4]',
    dashedTextMuted: 'text-[#4E5E74]',
    monthSolidClass: 'bg-[#E9EEF4] text-[#2B3748] border border-[#BEC8D6] hover:bg-[#DCE3EC]',
    monthDashedClass: 'border border-dashed border-[#9AA8BA] bg-[#F5F7FA] text-[#2B3748] hover:bg-[#EAEEF4]',
    mobileBarClass: 'bg-[#94A3B8]',
  },
  teal: {
    id: 'teal',
    label: 'Xanh ngọc',
    swatchClass: 'bg-[#9CE0DC] border border-[#59B9B3]',
    solidClass: 'bg-[#E2F7F6] text-[#11504C] border border-[#7ED0CB] shadow-xs hover:bg-[#D2F0EE]',
    solidTextMuted: 'text-[#236E69]',
    badgeClass: 'bg-[#C1EAE7] text-[#104E4A]',
    dashedClass: 'border-[1.5px] border-dashed border-[#5EBDB7] bg-[#ECF9F8] text-[#11504C] study-block-surface shadow-xs hover:bg-[#DDF4F3]',
    dashedTextMuted: 'text-[#236E69]',
    monthSolidClass: 'bg-[#DAF3F1] text-[#11504C] border border-[#7ED0CB] hover:bg-[#C1EAE7]',
    monthDashedClass: 'border border-dashed border-[#5EBDB7] bg-[#ECF9F8] text-[#11504C] hover:bg-[#DDF4F3]',
    mobileBarClass: 'bg-[#59B9B3]',
  },
  // Legacy color aliases (backward compatible with saved data)
  blue: {
    id: 'blue',
    label: 'Xanh da trời',
    swatchClass: 'bg-[#A9D1FA] border border-[#6DA8EB]',
    solidClass: 'bg-[#E6F1FE] text-[#16406E] border border-[#8FC0F3] shadow-xs hover:bg-[#D8EAFC]',
    solidTextMuted: 'text-[#2A5E96]',
    badgeClass: 'bg-[#C8E2FC] text-[#154275]',
    dashedClass: 'border-[1.5px] border-dashed border-[#74ADEB] bg-[#F0F6FF] text-[#16406E] study-block-surface shadow-xs hover:bg-[#E4EFFD]',
    dashedTextMuted: 'text-[#2A5E96]',
    monthSolidClass: 'bg-[#E0EEFD] text-[#16406E] border border-[#96C4F4] hover:bg-[#CFE4FC]',
    monthDashedClass: 'border border-dashed border-[#74ADEB] bg-[#F0F6FF] text-[#16406E] hover:bg-[#E4EFFD]',
    mobileBarClass: 'bg-[#6DA8EB]',
  },
  indigo: {
    id: 'indigo',
    label: 'Tím lavender',
    swatchClass: 'bg-[#D2BEF8] border border-[#A585EA]',
    solidClass: 'bg-[#F0EAFE] text-[#43267F] border border-[#C5AFF3] shadow-xs hover:bg-[#E7DDFD]',
    solidTextMuted: 'text-[#5E3FA0]',
    badgeClass: 'bg-[#DFD2FC] text-[#432482]',
    dashedClass: 'border-[1.5px] border-dashed border-[#A88AEB] bg-[#F5F1FE] text-[#43267F] study-block-surface shadow-xs hover:bg-[#ECE4FD]',
    dashedTextMuted: 'text-[#5E3FA0]',
    monthSolidClass: 'bg-[#EBE2FE] text-[#43267F] border border-[#C5AFF3] hover:bg-[#DFD2FC]',
    monthDashedClass: 'border border-dashed border-[#A88AEB] bg-[#F5F1FE] text-[#43267F] hover:bg-[#ECE4FD]',
    mobileBarClass: 'bg-[#A585EA]',
  },
  amber: {
    id: 'amber',
    label: 'Vàng bơ',
    swatchClass: 'bg-[#F7DC88] border border-[#E1B640]',
    solidClass: 'bg-[#FFF6D6] text-[#664B07] border border-[#EBCA6D] shadow-xs hover:bg-[#FFF0BD]',
    solidTextMuted: 'text-[#87650F]',
    badgeClass: 'bg-[#FBE9AD] text-[#694C05]',
    dashedClass: 'border-[1.5px] border-dashed border-[#E2BA48] bg-[#FFF9E3] text-[#664B07] study-block-surface shadow-xs hover:bg-[#FFF2C4]',
    dashedTextMuted: 'text-[#87650F]',
    monthSolidClass: 'bg-[#FFF2C7] text-[#664B07] border border-[#EBCA6D] hover:bg-[#FBE9AD]',
    monthDashedClass: 'border border-dashed border-[#E2BA48] bg-[#FFF9E3] text-[#664B07] hover:bg-[#FFF2C4]',
    mobileBarClass: 'bg-[#E1B640]',
  },
};

export interface StickerOption {
  emoji: string;
  label: string;
}

export const EVENT_STICKER_OPTIONS: StickerOption[] = [
  { emoji: '📐', label: 'Thước kẻ' },
  { emoji: '📚', label: 'Sách' },
  { emoji: '✏️', label: 'Bút chì' },
  { emoji: '🏆', label: 'Cúp' },
  { emoji: '🎯', label: 'Mục tiêu' },
  { emoji: '🐱', label: 'Mèo cười' },
  { emoji: '🚀', label: 'Tên lửa' },
  { emoji: '☁️', label: 'Đám mây' },
  { emoji: '💡', label: 'Bóng đèn' },
  { emoji: '💬', label: 'Thảo luận' },
  { emoji: '📝', label: 'Ghi chép' },
  { emoji: '⭐', label: 'Ngôi sao' },
  { emoji: '🔬', label: 'Khoa học' },
  { emoji: '🎨', label: 'Mỹ thuật' },
  { emoji: '🎵', label: 'Âm nhạc' },
  { emoji: '⏰', label: 'Nhắc giờ' },
];

export function resolveEventColor(event: Pick<ScheduleEvent, 'color' | 'layer' | 'category'>): EventColor {
  if (event.color && EVENT_COLOR_OPTIONS[event.color]) {
    if (event.color === 'blue') return 'sky';
    if (event.color === 'indigo') return 'lavender';
    if (event.color === 'amber') return 'butter';
    return event.color;
  }
  if (event.layer === 'study_block') return 'butter';
  if (event.category === 'extra') return 'sky';
  return 'mint';
}

export function getEventColorOption(event: Pick<ScheduleEvent, 'color' | 'layer' | 'category'>): EventColorOption {
  return EVENT_COLOR_OPTIONS[resolveEventColor(event)];
}

/**
 * Generates soft pastel inline colors when a user picks a custom hex color.
 */
export function buildCustomHexStyle(
  hex: string | undefined,
  isDashed: boolean
): { backgroundColor: string; borderColor: string; borderStyle: string; color: string } | undefined {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return undefined;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Soft pastel wash blended with white
  const bgR = Math.round(r * 0.22 + 255 * 0.78);
  const bgG = Math.round(g * 0.22 + 255 * 0.78);
  const bgB = Math.round(b * 0.22 + 255 * 0.78);
  // Stronger border tint
  const bdR = Math.round(r * 0.6 + 255 * 0.4);
  const bdG = Math.round(g * 0.6 + 255 * 0.4);
  const bdB = Math.round(b * 0.6 + 255 * 0.4);
  // Deep legible text derived from chosen hue
  const txR = Math.round(r * 0.45 + 15 * 0.55);
  const txG = Math.round(g * 0.45 + 23 * 0.55);
  const txB = Math.round(b * 0.45 + 42 * 0.55);

  return {
    backgroundColor: `rgb(${bgR}, ${bgG}, ${bgB})`,
    borderColor: `rgb(${bdR}, ${bdG}, ${bdB})`,
    borderStyle: isDashed ? 'dashed' : 'solid',
    color: `rgb(${txR}, ${txG}, ${txB})`,
  };
}

// --- Date & Time Utilities ---

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  const targetDay = next.getDate();
  next.setDate(1);
  next.setMonth(next.getMonth() + months);
  const daysInMonth = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(targetDay, daysInMonth));
  return next;
}

/** Returns Monday 12:00 local time for the week containing `date`. */
export function getWeekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function getWeekDates(anchorDate: Date): Date[] {
  const start = getWeekStart(anchorDate);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Returns 35 or 42 dates (Monday-first grid) covering the month of `anchorDate`. */
export function getMonthGridDates(anchorDate: Date): { date: Date; inCurrentMonth: boolean }[] {
  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth();
  const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
  const lastOfMonth = new Date(year, month + 1, 0, 12, 0, 0, 0);

  const gridStart = getWeekStart(firstOfMonth);
  const lastWeekStart = getWeekStart(lastOfMonth);
  const gridEnd = addDays(lastWeekStart, 6);

  const result: { date: Date; inCurrentMonth: boolean }[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    result.push({
      date: new Date(cursor),
      inCurrentMonth: cursor.getMonth() === month,
    });
    cursor = addDays(cursor, 1);
  }
  return result;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isTodayISO(iso: string): boolean {
  return iso === formatISODate(new Date());
}

export function formatWeekRange(anchorDate: Date): string {
  const dates = getWeekDates(anchorDate);
  const start = dates[0];
  const end = dates[6];

  const startDay = pad2(start.getDate());
  const endDay = pad2(end.getDate());
  const startMonth = pad2(start.getMonth() + 1);
  const endMonth = pad2(end.getMonth() + 1);
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();

  if (startYear === endYear && startMonth === endMonth) {
    return `${startDay} – ${endDay} tháng ${Number(endMonth)}, ${endYear}`;
  }
  if (startYear === endYear) {
    return `${startDay}/${startMonth} – ${endDay}/${endMonth}, ${endYear}`;
  }
  return `${startDay}/${startMonth}/${startYear} – ${endDay}/${endMonth}/${endYear}`;
}

export function formatMonthTitle(anchorDate: Date): string {
  return `Tháng ${anchorDate.getMonth() + 1}, ${anchorDate.getFullYear()}`;
}

export function formatShortDate(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function getEventDurationMinutes(event: Pick<ScheduleEvent, 'startTime' | 'endTime'>): number {
  return Math.max(15, timeToMinutes(event.endTime) - timeToMinutes(event.startTime));
}

export function formatHours(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  if (hours === 0) return '0 giờ';
  if (Number.isInteger(hours)) return `${hours} giờ`;
  return `${hours.toFixed(1).replace('.', ',')} giờ`;
}

export function formatHoursCompact(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  if (hours === 0) return '0g';
  if (Number.isInteger(hours)) return `${hours}g`;
  return `${hours.toFixed(1).replace('.', ',')}g`;
}

export function formatVND(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

// --- Filtering & Summaries ---

export const SESSION_ATTENDANCE_ORDER: SessionAttendanceStatus[] = [
  'present',
  'excused',
  'unexcused',
  'cancelled',
  'unmarked',
];

export const SESSION_ATTENDANCE_META: Record<
  SessionAttendanceStatus,
  {
    label: string;
    shortLabel: string;
    dotClass: string;
    activeBtnClass: string;
    chipClass: string;
    cardBadgeClass: string;
  }
> = {
  present: {
    label: 'Có mặt',
    shortLabel: 'Có mặt',
    dotClass: 'bg-emerald-500',
    activeBtnClass: 'bg-emerald-600 border-emerald-600 text-white',
    chipClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cardBadgeClass: 'text-emerald-100',
  },
  excused: {
    label: 'Vắng có phép',
    shortLabel: 'Có phép',
    dotClass: 'bg-amber-400',
    activeBtnClass: 'bg-amber-500 border-amber-500 text-white',
    chipClass: 'bg-amber-50 text-amber-900 border-amber-300',
    cardBadgeClass: 'text-amber-100',
  },
  unexcused: {
    label: 'Vắng không phép',
    shortLabel: 'Không phép',
    dotClass: 'bg-rose-500',
    activeBtnClass: 'bg-rose-600 border-rose-600 text-white',
    chipClass: 'bg-rose-50 text-rose-800 border-rose-200',
    cardBadgeClass: 'text-rose-100',
  },
  cancelled: {
    label: 'Đã hủy',
    shortLabel: 'Đã hủy',
    dotClass: 'bg-slate-400',
    activeBtnClass: 'bg-slate-600 border-slate-600 text-white',
    chipClass: 'bg-slate-100 text-slate-700 border-slate-300',
    cardBadgeClass: 'text-slate-200',
  },
  unmarked: {
    label: 'Chưa điểm danh',
    shortLabel: 'Chưa ĐD',
    dotClass: 'bg-white border border-slate-400',
    activeBtnClass: 'bg-blue-700 border-blue-700 text-white',
    chipClass: 'bg-slate-50 text-slate-600 border-slate-200',
    cardBadgeClass: 'text-blue-100/80',
  },
};

export const STUDENT_PROGRESS_ORDER: Exclude<StudentProgressStatus, 'pending'>[] = [
  'done',
  'rescheduled',
  'skipped',
];

export const STUDENT_PROGRESS_META: Record<
  StudentProgressStatus,
  {
    label: string;
    activeBtnClass: string;
    chipClass: string;
    dotClass: string;
  }
> = {
  done: {
    label: 'Hoàn thành',
    activeBtnClass: 'bg-emerald-600 border-emerald-600 text-white',
    chipClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  rescheduled: {
    label: 'Dời lịch',
    activeBtnClass: 'bg-amber-500 border-amber-500 text-white',
    chipClass: 'bg-amber-50 text-amber-900 border-amber-300',
    dotClass: 'bg-amber-400',
  },
  skipped: {
    label: 'Bỏ qua',
    activeBtnClass: 'bg-slate-600 border-slate-600 text-white',
    chipClass: 'bg-slate-100 text-slate-700 border-slate-300',
    dotClass: 'bg-slate-400',
  },
  pending: {
    label: 'Chưa xong',
    activeBtnClass: 'bg-blue-700 border-blue-700 text-white',
    chipClass: 'bg-slate-50 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-300',
  },
};

export function resolveSessionAttendance(
  event: Pick<ScheduleEvent, 'sessionAttendance' | 'students'>
): SessionAttendanceStatus {
  if (event.sessionAttendance) return event.sessionAttendance;
  if (event.students && event.students.length > 0) {
    if (event.students.every((s) => s.attendance === 'cancelled')) return 'cancelled';
    if (event.students.every((s) => s.attendance === 'unmarked')) return 'unmarked';
    if (event.students.some((s) => s.attendance === 'unexcused' || s.attendance === 'absent')) {
      return 'unexcused';
    }
    if (event.students.some((s) => s.attendance === 'excused')) return 'excused';
    return 'present';
  }
  return 'unmarked';
}

export function resolveStudentProgress(
  event: Pick<ScheduleEvent, 'studentProgressStatus' | 'completed'>
): StudentProgressStatus {
  if (event.studentProgressStatus) return event.studentProgressStatus;
  return event.completed ? 'done' : 'pending';
}

export function filterEventsByRoleAndCategories(
  events: ScheduleEvent[],
  role: WorkspaceRole,
  activeCategories: Record<ScheduleCategory, boolean>,
  hideCancelled = false
): ScheduleEvent[] {
  return events
    .filter((event) => {
      if (!event.roles.includes(role)) return false;
      if (!activeCategories[event.category]) return false;
      if (
        hideCancelled &&
        role !== 'student' &&
        event.layer === 'class_session' &&
        resolveSessionAttendance(event) === 'cancelled'
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    });
}

export function computeAttendanceCounts(
  events: ScheduleEvent[],
  dateISOs: string[]
): AttendanceCounts {
  const dateSet = new Set(dateISOs);
  const counts: AttendanceCounts = {
    present: 0,
    excused: 0,
    unexcused: 0,
    cancelled: 0,
    unmarked: 0,
  };
  for (const ev of events) {
    if (!dateSet.has(ev.date)) continue;
    if (ev.layer !== 'class_session') continue;
    const status = resolveSessionAttendance(ev);
    counts[status] += 1;
  }
  return counts;
}

export function computeStudyStreak(
  allEvents: ScheduleEvent[],
  role: WorkspaceRole = 'student'
): { streakDays: number; completedToday: boolean } {
  const completedDates = new Set<string>();
  for (const ev of allEvents) {
    if (!ev.roles.includes(role)) continue;
    if (resolveStudentProgress(ev) === 'done') {
      completedDates.add(ev.date);
    }
  }

  const today = new Date();
  const todayISO = formatISODate(today);
  const completedToday = completedDates.has(todayISO);

  let streakDays = 0;
  let cursor = completedToday ? today : addDays(today, -1);

  while (completedDates.has(formatISODate(cursor))) {
    streakDays += 1;
    cursor = addDays(cursor, -1);
    if (streakDays > 365) break;
  }

  return { streakDays, completedToday };
}

export function computeStudentWeekSummary(
  visibleEvents: ScheduleEvent[],
  allEvents: ScheduleEvent[],
  weekISOs: string[]
): StudentWeekSummary {
  const dateSet = new Set(weekISOs);
  let total = 0;
  let done = 0;
  let rescheduled = 0;
  let skipped = 0;
  let pending = 0;

  for (const ev of visibleEvents) {
    if (!dateSet.has(ev.date)) continue;
    total += 1;
    const st = resolveStudentProgress(ev);
    if (st === 'done') done += 1;
    else if (st === 'rescheduled') rescheduled += 1;
    else if (st === 'skipped') skipped += 1;
    else pending += 1;
  }

  const { streakDays, completedToday } = computeStudyStreak(allEvents, 'student');

  return {
    total,
    done,
    rescheduled,
    skipped,
    pending,
    streakDays,
    completedToday,
  };
}

export function updateSessionAttendance(
  events: ScheduleEvent[],
  eventId: string,
  status: SessionAttendanceStatus
): ScheduleEvent[] {
  return events.map((ev) =>
    ev.id === eventId ? { ...ev, sessionAttendance: status } : ev
  );
}

export function updateStudentProgressStatus(
  events: ScheduleEvent[],
  eventId: string,
  status: StudentProgressStatus
): ScheduleEvent[] {
  return events.map((ev) =>
    ev.id === eventId
      ? {
          ...ev,
          studentProgressStatus: status,
          completed: status === 'done',
        }
      : ev
  );
}

export function eventsOverlap(
  a: Pick<ScheduleEvent, 'date' | 'startTime' | 'endTime'>,
  b: Pick<ScheduleEvent, 'date' | 'startTime' | 'endTime'>
): boolean {
  if (a.date !== b.date) return false;
  const startA = timeToMinutes(a.startTime);
  const endA = timeToMinutes(a.endTime);
  const startB = timeToMinutes(b.startTime);
  const endB = timeToMinutes(b.endTime);
  return startA < endB && startB < endA;
}

export function computeConflictIds(events: ScheduleEvent[]): Set<string> {
  const byDate = new Map<string, ScheduleEvent[]>();
  for (const ev of events) {
    const list = byDate.get(ev.date) ?? [];
    list.push(ev);
    byDate.set(ev.date, list);
  }

  const conflictIds = new Set<string>();
  for (const dayList of byDate.values()) {
    for (let i = 0; i < dayList.length; i += 1) {
      for (let j = i + 1; j < dayList.length; j += 1) {
        if (eventsOverlap(dayList[i], dayList[j])) {
          conflictIds.add(dayList[i].id);
          conflictIds.add(dayList[j].id);
        }
      }
    }
  }
  return conflictIds;
}

export function detectConflictsForEvent(
  events: ScheduleEvent[],
  candidate: Pick<ScheduleEvent, 'date' | 'startTime' | 'endTime' | 'roles'>,
  excludeId?: string
): ScheduleEvent[] {
  if (timeToMinutes(candidate.endTime) <= timeToMinutes(candidate.startTime)) {
    return [];
  }
  return events.filter((ev) => {
    if (excludeId && ev.id === excludeId) return false;
    if (ev.date !== candidate.date) return false;
    // Check overlap only if they share at least one visible role
    const sharesRole = candidate.roles.some((r) => ev.roles.includes(r));
    if (!sharesRole) return false;
    return eventsOverlap(ev, candidate);
  });
}

export function computeDaySummary(events: ScheduleEvent[], dateISO: string): DaySummary {
  const dayEvents = events.filter((e) => e.date === dateISO);
  let classCount = 0;
  let studyCount = 0;
  let totalMinutes = 0;
  const conflictSet = computeConflictIds(dayEvents);

  for (const e of dayEvents) {
    if (e.layer === 'class_session') classCount += 1;
    else studyCount += 1;
    totalMinutes += getEventDurationMinutes(e);
  }

  return {
    date: dateISO,
    sessionCount: dayEvents.length,
    classCount,
    studyCount,
    totalMinutes,
    totalHoursLabel: formatHoursCompact(totalMinutes),
    conflictCount: conflictSet.size,
  };
}

export function computeRangeStats(
  events: ScheduleEvent[],
  dateISOs: string[],
  role: WorkspaceRole
): RangeStats {
  const dateSet = new Set(dateISOs);
  const scoped = events.filter((e) => dateSet.has(e.date));
  const conflictSet = computeConflictIds(scoped);

  let classSessions = 0;
  let studyBlocks = 0;
  let completedStudyBlocks = 0;
  let totalMinutes = 0;
  let tuitionCollected = 0;
  let tuitionPending = 0;
  let attendancePresent = 0;
  let attendanceLate = 0;
  let attendanceAbsent = 0;
  let attendanceTotal = 0;

  for (const e of scoped) {
    totalMinutes += getEventDurationMinutes(e);
    const isBillable = e.layer === 'class_session' && e.billable !== false;

    if (e.layer === 'class_session') {
      classSessions += 1;
      if (role === 'center' && e.students && e.students.length > 0) {
        for (const s of e.students) {
          if (s.attendance === 'cancelled' || s.attendance === 'unmarked') {
            if (isBillable && s.attendance !== 'cancelled') {
              if (s.tuitionPaid) tuitionCollected += s.tuitionAmount;
              else tuitionPending += s.tuitionAmount;
            }
            continue;
          }
          attendanceTotal += 1;
          if (s.attendance === 'present') attendancePresent += 1;
          else if (s.attendance === 'late' || s.attendance === 'excused') attendanceLate += 1;
          else attendanceAbsent += 1;

          if (isBillable) {
            if (s.tuitionPaid) tuitionCollected += s.tuitionAmount;
            else tuitionPending += s.tuitionAmount;
          }
        }
      } else if (isBillable && (role === 'freelance' || role === 'center') && e.feePerSession) {
        if (e.tuitionPaid) tuitionCollected += e.feePerSession;
        else tuitionPending += e.feePerSession;
      }
    } else {
      studyBlocks += 1;
      if (e.completed) completedStudyBlocks += 1;
    }
  }

  return {
    totalSessions: scoped.length,
    classSessions,
    studyBlocks,
    completedStudyBlocks,
    totalMinutes,
    totalHoursLabel: formatHours(totalMinutes),
    tuitionCollected,
    tuitionPending,
    attendancePresent,
    attendanceLate,
    attendanceAbsent,
    attendanceTotal,
    conflictSessions: conflictSet.size,
  };
}

export function computeCategoryCounts(
  events: ScheduleEvent[],
  role: WorkspaceRole,
  dateISOs: string[]
): Record<ScheduleCategory, number> {
  const dateSet = new Set(dateISOs);
  const counts: Record<ScheduleCategory, number> = {
    official: 0,
    extra: 0,
    self_study: 0,
  };

  for (const e of events) {
    if (!e.roles.includes(role)) continue;
    if (!dateSet.has(e.date)) continue;
    counts[e.category] += 1;
  }
  return counts;
}

/**
 * Packs overlapping events within a single day into clean side-by-side columns
 * for rendering on the 00:00 → 23:59 vertical timeline, and flags time conflicts.
 */
export function layoutDayEvents(dayEvents: ScheduleEvent[]): PositionedEvent[] {
  if (dayEvents.length === 0) return [];

  const gridStartMin = GRID_START_HOUR * 60;
  const gridEndMin = GRID_END_HOUR * 60;
  const conflictIds = computeConflictIds(dayEvents);

  const sorted = [...dayEvents].sort((a, b) => {
    const startDiff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (startDiff !== 0) return startDiff;
    return timeToMinutes(b.endTime) - timeToMinutes(a.endTime);
  });

  // Group into connected overlap clusters
  const clusters: ScheduleEvent[][] = [];
  let currentCluster: ScheduleEvent[] = [];
  let clusterEnd = -1;

  for (const event of sorted) {
    const start = Math.max(gridStartMin, timeToMinutes(event.startTime));
    const end = Math.min(gridEndMin, Math.max(start + 15, timeToMinutes(event.endTime)));

    if (currentCluster.length === 0 || start < clusterEnd) {
      currentCluster.push(event);
      clusterEnd = Math.max(clusterEnd, end);
    } else {
      clusters.push(currentCluster);
      currentCluster = [event];
      clusterEnd = end;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: PositionedEvent[] = [];

  for (const cluster of clusters) {
    const columnEnds: number[] = [];
    const assignments: { event: ScheduleEvent; col: number }[] = [];

    for (const event of cluster) {
      const start = Math.max(gridStartMin, timeToMinutes(event.startTime));
      const end = Math.min(gridEndMin, Math.max(start + 15, timeToMinutes(event.endTime)));

      let placedCol = columnEnds.findIndex((colEnd) => start >= colEnd);
      if (placedCol === -1) {
        placedCol = columnEnds.length;
        columnEnds.push(end);
      } else {
        columnEnds[placedCol] = end;
      }
      assignments.push({ event, col: placedCol });
    }

    const totalCols = Math.max(1, columnEnds.length);

    for (const { event, col } of assignments) {
      const rawStart = timeToMinutes(event.startTime);
      const rawEnd = timeToMinutes(event.endTime);
      const clampedStart = Math.max(gridStartMin, rawStart);
      const clampedEnd = Math.min(gridEndMin, Math.max(clampedStart + 30, rawEnd));

      const topPercent = ((clampedStart - gridStartMin) / TOTAL_GRID_MINUTES) * 100;
      const heightPercent = ((clampedEnd - clampedStart) / TOTAL_GRID_MINUTES) * 100;

      positioned.push({
        event,
        topPercent,
        heightPercent,
        leftPercent: (col / totalCols) * 100,
        widthPercent: 100 / totalCols,
        columnIndex: col,
        totalColumns: totalCols,
        durationMinutes: Math.max(15, rawEnd - rawStart),
        hasConflict: conflictIds.has(event.id),
      });
    }
  }

  return positioned;
}

// --- Pure State Mutation Helpers ---

export function createEventId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createSeriesId(): string {
  return `ser_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getSeriesCount(events: ScheduleEvent[], seriesId?: string): number {
  if (!seriesId) return 0;
  return events.filter((ev) => ev.seriesId === seriesId).length;
}

export function addEvent(events: ScheduleEvent[], newEvent: Omit<ScheduleEvent, 'id'>): ScheduleEvent[] {
  return [...events, { ...newEvent, id: createEventId() }];
}

export function addEventWithRecurrence(
  events: ScheduleEvent[],
  newEvent: Omit<ScheduleEvent, 'id'>,
  recurrence?: RecurrenceOptions
): ScheduleEvent[] {
  const weeks = recurrence?.repeatWeekly ? Math.max(2, Math.min(16, recurrence.repeatWeeks)) : 1;
  if (weeks <= 1) {
    return addEvent(events, newEvent);
  }
  const seriesId = createSeriesId();
  const baseDate = parseISODate(newEvent.date);
  const copies: ScheduleEvent[] = Array.from({ length: weeks }, (_, idx) => ({
    ...newEvent,
    id: `${createEventId()}_${idx}`,
    seriesId,
    date: formatISODate(addDays(baseDate, idx * 7)),
  }));
  return [...events, ...copies];
}

export function updateEvent(
  events: ScheduleEvent[],
  eventId: string,
  patch: Partial<ScheduleEvent>
): ScheduleEvent[] {
  return events.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev));
}

export function deleteEvent(events: ScheduleEvent[], eventId: string): ScheduleEvent[] {
  return events.filter((ev) => ev.id !== eventId);
}

export function deleteEventSeries(events: ScheduleEvent[], seriesId: string): ScheduleEvent[] {
  return events.filter((ev) => ev.seriesId !== seriesId);
}

export function toggleEventCompletion(events: ScheduleEvent[], eventId: string): ScheduleEvent[] {
  return events.map((ev) =>
    ev.id === eventId ? { ...ev, completed: !ev.completed } : ev
  );
}

export function updateStudentAttendance(
  events: ScheduleEvent[],
  eventId: string,
  studentId: string,
  attendance: AttendanceStatus
): ScheduleEvent[] {
  return events.map((ev) => {
    if (ev.id !== eventId || !ev.students) return ev;
    return {
      ...ev,
      students: ev.students.map((s) => (s.id === studentId ? { ...s, attendance } : s)),
    };
  });
}

export function toggleStudentTuition(
  events: ScheduleEvent[],
  eventId: string,
  studentId: string
): ScheduleEvent[] {
  return events.map((ev) => {
    if (ev.id !== eventId || !ev.students) return ev;
    return {
      ...ev,
      students: ev.students.map((s) =>
        s.id === studentId ? { ...s, tuitionPaid: !s.tuitionPaid } : s
      ),
    };
  });
}

export function toggleSessionTuition(events: ScheduleEvent[], eventId: string): ScheduleEvent[] {
  return events.map((ev) => {
    if (ev.id !== eventId) return ev;
    const nextPaid = !ev.tuitionPaid;
    return {
      ...ev,
      tuitionPaid: nextPaid,
      students: ev.students?.map((s) => ({ ...s, tuitionPaid: nextPaid })),
    };
  });
}

// --- Sample Data Generator (anchored to current week) ---

function makeStudents(
  prefix: string,
  names: string[],
  tuitionAmount: number,
  statuses: AttendanceStatus[],
  paidFlags: boolean[]
): StudentRecord[] {
  return names.map((name, idx) => ({
    id: `${prefix}_st_${idx}`,
    name,
    attendance: statuses[idx] ?? 'present',
    tuitionPaid: paidFlags[idx] ?? false,
    tuitionAmount,
  }));
}

export function buildSampleEvents(anchorDate: Date = new Date()): ScheduleEvent[] {
  const monday = getWeekStart(anchorDate);
  const d = (offsetDays: number) => formatISODate(addDays(monday, offsetDays));

  const coreWeekEvents: ScheduleEvent[] = [
    // --- THỨ 2 (offset 0) ---
    {
      id: 'sample_mon_official_1',
      title: 'Toán 12A — Hàm số & cực trị',
      subject: 'Toán học',
      layer: 'class_session',
      category: 'official',
      date: d(0),
      startTime: '08:00',
      endTime: '09:30',
      location: 'Phòng 204 · Cơ sở Q3',
      notes: 'Ôn tập bảng biến thiên và 10 bài toán tham số m.',
      classFormat: 'center_group',
      roles: ['center', 'student'],
      feePerSession: 1200000,
      tuitionPaid: true,
      students: makeStudents(
        'mon1',
        ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Hà My', 'Phạm Gia Huy', 'Đỗ Thu Trang', 'Vũ Hoàng Nam'],
        200000,
        ['present', 'present', 'late', 'present', 'present', 'present'],
        [true, true, true, false, true, true]
      ),
    },
    {
      id: 'sample_mon_study_1',
      title: 'Ôn tập chuyên đề chương 1',
      subject: 'Toán học',
      layer: 'study_block',
      category: 'self_study',
      date: d(0),
      startTime: '10:00',
      endTime: '11:30',
      location: 'Bàn làm việc',
      goal: 'Hoàn thiện 25 câu trắc nghiệm + đáp án chi tiết',
      completed: true,
      classFormat: 'personal',
      roles: ['center', 'freelance', 'student'],
    },
    {
      id: 'sample_mon_freelance_1',
      title: 'Kèm 1-1 Tiếng Anh · Bảo Ngọc',
      subject: 'Tiếng Anh',
      layer: 'class_session',
      category: 'official',
      date: d(0),
      startTime: '14:00',
      endTime: '15:30',
      location: 'Zoom trực tuyến',
      notes: 'Luyện Speaking Part 2 chủ đề Education & Work.',
      classFormat: 'one_on_one',
      roles: ['freelance'],
      feePerSession: 350000,
      tuitionPaid: true,
    },
    {
      id: 'sample_mon_extra_1',
      title: 'Luyện thi IELTS 6.5 — Writing',
      subject: 'Tiếng Anh',
      layer: 'class_session',
      category: 'extra',
      date: d(0),
      startTime: '18:00',
      endTime: '19:45',
      location: 'Phòng 102 · Cơ sở Q1',
      notes: 'Sửa bài Task 1 dạng biểu đồ cột kết hợp.',
      classFormat: 'center_group',
      roles: ['center', 'student'],
      feePerSession: 1500000,
      tuitionPaid: false,
      students: makeStudents(
        'mon2',
        ['Hoàng Thảo Vy', 'Bùi Đức Anh', 'Ngô Phương Linh', 'Phan Tuấn Kiệt', 'Đặng Khánh An'],
        300000,
        ['present', 'present', 'present', 'absent', 'present'],
        [true, true, false, false, true]
      ),
    },
    {
      id: 'sample_mon_study_2',
      title: 'Ôn từ vựng học thuật Unit 4',
      subject: 'Tiếng Anh',
      layer: 'study_block',
      category: 'self_study',
      date: d(0),
      startTime: '20:15',
      endTime: '21:30',
      location: 'Tại nhà',
      goal: 'Thuộc 30 collocations và viết 5 câu ví dụ',
      completed: false,
      classFormat: 'personal',
      roles: ['student'],
    },

    // --- THỨ 3 (offset 1) ---
    {
      id: 'sample_tue_official_1',
      title: 'Ngữ văn 11 — Nghị luận xã hội',
      subject: 'Ngữ văn',
      layer: 'class_session',
      category: 'official',
      date: d(1),
      startTime: '07:30',
      endTime: '09:00',
      location: 'Phòng 301',
      notes: 'Phân tích cấu trúc đoạn văn 200 chữ đạt điểm tối đa.',
      classFormat: 'school',
      roles: ['student', 'center'],
      feePerSession: 900000,
      tuitionPaid: true,
      students: makeStudents(
        'tue1',
        ['Lâm Gia Bảo', 'Trịnh Ngọc Hân', 'Hồ Minh Khôi', 'Mai Thanh Trúc'],
        225000,
        ['present', 'present', 'present', 'present'],
        [true, true, true, true]
      ),
    },
    {
      id: 'sample_tue_freelance_1',
      title: 'Nhóm nhỏ Toán 9 (3 học viên)',
      subject: 'Toán học',
      layer: 'class_session',
      category: 'extra',
      date: d(1),
      startTime: '15:30',
      endTime: '17:00',
      location: 'Nhà riêng · Phú Nhuận',
      notes: 'Hệ phương trình bậc nhất hai ẩn & bài toán chuyển động.',
      classFormat: 'small_group',
      roles: ['freelance', 'center'],
      feePerSession: 540000,
      tuitionPaid: false,
      students: makeStudents(
        'tue2',
        ['Nguyễn Gia Hưng', 'Trần Bảo Châu', 'Lê Đức Minh'],
        180000,
        ['present', 'present', 'late'],
        [true, false, false]
      ),
    },
    {
      id: 'sample_tue_study_1',
      title: 'Chữa bài tập & cập nhật nhận xét',
      subject: 'Tổng hợp',
      layer: 'study_block',
      category: 'self_study',
      date: d(1),
      startTime: '19:00',
      endTime: '20:30',
      location: 'Bàn làm việc',
      goal: 'Gửi phiếu báo tiến độ tuần cho phụ huynh nhóm Toán 9',
      completed: false,
      classFormat: 'personal',
      roles: ['center', 'freelance'],
    },
    {
      id: 'sample_tue_study_student',
      title: 'Giải 2 đề trắc nghiệm Vật lý',
      subject: 'Vật lý',
      layer: 'study_block',
      category: 'self_study',
      date: d(1),
      startTime: '19:30',
      endTime: '21:15',
      location: 'Bàn học',
      goal: 'Bấm giờ 40 phút/đề, ghi chú lỗi sai chương Dao động cơ',
      completed: false,
      classFormat: 'personal',
      roles: ['student'],
    },

    // --- THỨ 4 (offset 2) ---
    {
      id: 'sample_wed_official_1',
      title: 'Vật lý 12 — Sóng cơ học',
      subject: 'Vật lý',
      layer: 'class_session',
      category: 'official',
      date: d(2),
      startTime: '08:30',
      endTime: '10:00',
      location: 'Phòng 204 · Cơ sở Q3',
      notes: 'Thí nghiệm giao thoa sóng và công thức cực đại, cực tiểu.',
      classFormat: 'center_group',
      roles: ['center', 'student'],
      feePerSession: 1000000,
      tuitionPaid: true,
      students: makeStudents(
        'wed1',
        ['Đinh Hoàng Long', 'Võ Tuyết Nhi', 'Cao Nhật Minh', 'Phùng Quỳnh Chi', 'Dương Trọng Tín'],
        200000,
        ['present', 'late', 'present', 'present', 'present'],
        [true, true, false, true, true]
      ),
    },
    {
      id: 'sample_wed_study_1',
      title: 'Tổng hợp sơ đồ tư duy Sóng cơ',
      subject: 'Vật lý',
      layer: 'study_block',
      category: 'self_study',
      date: d(2),
      startTime: '13:30',
      endTime: '15:00',
      location: 'Thư viện',
      goal: 'Hệ thống 12 công thức trọng tâm lên 1 trang A4',
      completed: true,
      classFormat: 'personal',
      roles: ['student', 'center'],
    },
    {
      id: 'sample_wed_freelance_1',
      title: 'Kèm 1-1 Lập trình Python · Minh Quân',
      subject: 'Tin học',
      layer: 'class_session',
      category: 'official',
      date: d(2),
      startTime: '17:30',
      endTime: '19:00',
      location: 'Google Meet',
      notes: 'Làm quen hàm, danh sách và dự án quản lý chi tiêu nhỏ.',
      classFormat: 'one_on_one',
      roles: ['freelance'],
      feePerSession: 400000,
      tuitionPaid: true,
    },
    {
      id: 'sample_wed_extra_1',
      title: 'Toán tư duy nâng cao 12',
      subject: 'Toán học',
      layer: 'class_session',
      category: 'extra',
      date: d(2),
      startTime: '19:30',
      endTime: '21:00',
      location: 'Phòng 105 · Cơ sở Q1',
      notes: 'Kỹ thuật ghép trục giải nhanh câu hỏi vận dụng cao.',
      classFormat: 'center_group',
      roles: ['center', 'student'],
      feePerSession: 1250000,
      tuitionPaid: false,
      students: makeStudents(
        'wed2',
        ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Đỗ Thu Trang', 'Tô Đức Thịnh', 'Lê Hải Yến'],
        250000,
        ['present', 'present', 'present', 'present', 'absent'],
        [true, false, true, false, false]
      ),
    },

    // --- THỨ 5 (offset 3) ---
    {
      id: 'sample_thu_official_1',
      title: 'Hóa học 11 — Cân bằng hóa học',
      subject: 'Hóa học',
      layer: 'class_session',
      category: 'official',
      date: d(3),
      startTime: '09:00',
      endTime: '10:30',
      location: 'Phòng Lab 02',
      notes: 'Nguyên lý chuyển dịch Le Chatelier và bài tập tính hằng số Kc.',
      classFormat: 'school',
      roles: ['center', 'student'],
      feePerSession: 880000,
      tuitionPaid: true,
      students: makeStudents(
        'thu1',
        ['Nguyễn Hoàng Lan', 'Phạm Duy Khánh', 'Lê Thảo Nguyên', 'Trần Hữu Phước'],
        220000,
        ['present', 'present', 'present', 'present'],
        [true, true, true, true]
      ),
    },
    {
      id: 'sample_thu_freelance_1',
      title: 'Kèm 1-1 Tiếng Anh · Gia Khiêm',
      subject: 'Tiếng Anh',
      layer: 'class_session',
      category: 'official',
      date: d(3),
      startTime: '14:00',
      endTime: '15:30',
      location: 'Quán học yên tĩnh · Bình Thạnh',
      notes: 'Chữa bài Reading Passage 2 & rèn tốc độ scanning.',
      classFormat: 'one_on_one',
      roles: ['freelance'],
      feePerSession: 350000,
      tuitionPaid: false,
    },
    {
      id: 'sample_thu_study_1',
      title: 'Chuẩn bị slide bài giảng tuần sau',
      subject: 'Toán học',
      layer: 'study_block',
      category: 'self_study',
      date: d(3),
      startTime: '16:00',
      endTime: '17:30',
      location: 'Bàn làm việc',
      goal: 'Thiết kế 15 slide chuyên đề Logarit & ví dụ minh họa',
      completed: false,
      classFormat: 'personal',
      roles: ['center', 'freelance'],
    },
    {
      id: 'sample_thu_extra_1',
      title: 'Luyện đề Tiếng Anh giao tiếp',
      subject: 'Tiếng Anh',
      layer: 'class_session',
      category: 'extra',
      date: d(3),
      startTime: '18:30',
      endTime: '20:00',
      location: 'Online · Phòng 03',
      notes: 'Thảo luận nhóm nhỏ về công nghệ trong học tập.',
      classFormat: 'small_group',
      roles: ['freelance', 'student'],
      feePerSession: 450000,
      tuitionPaid: true,
    },

    // --- THỨ 6 (offset 4) ---
    {
      id: 'sample_fri_official_1',
      title: 'Toán 12A — Lũy thừa & Logarit',
      subject: 'Toán học',
      layer: 'class_session',
      category: 'official',
      date: d(4),
      startTime: '08:00',
      endTime: '09:30',
      location: 'Phòng 204 · Cơ sở Q3',
      notes: 'Biến đổi logarit nâng cao và giải phương trình cơ bản.',
      classFormat: 'center_group',
      roles: ['center', 'student'],
      feePerSession: 1200000,
      tuitionPaid: true,
      students: makeStudents(
        'fri1',
        ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Hà My', 'Phạm Gia Huy', 'Đỗ Thu Trang', 'Vũ Hoàng Nam'],
        200000,
        ['present', 'present', 'present', 'present', 'late', 'present'],
        [true, true, true, true, false, true]
      ),
    },
    {
      id: 'sample_fri_study_1',
      title: 'Tự ôn tập đề cương giữa kỳ',
      subject: 'Hóa học',
      layer: 'study_block',
      category: 'self_study',
      date: d(4),
      startTime: '10:30',
      endTime: '12:00',
      location: 'Phòng tự học',
      goal: 'Hoàn thành phần câu hỏi lý thuyết chương 1 & 2',
      completed: false,
      classFormat: 'personal',
      roles: ['student'],
    },
    {
      id: 'sample_fri_extra_1',
      title: 'Nhóm nhỏ Lý 12 (2 học viên)',
      subject: 'Vật lý',
      layer: 'class_session',
      category: 'extra',
      date: d(4),
      startTime: '16:30',
      endTime: '18:00',
      location: 'Google Meet',
      notes: 'Tổng ôn bài toán con lắc lò xo treo thẳng đứng.',
      classFormat: 'small_group',
      roles: ['freelance', 'center'],
      feePerSession: 420000,
      tuitionPaid: true,
      students: makeStudents(
        'fri2',
        ['Võ Tuyết Nhi', 'Cao Nhật Minh'],
        210000,
        ['present', 'present'],
        [true, true]
      ),
    },
    {
      id: 'sample_fri_study_2',
      title: 'Đọc sách phương pháp sư phạm',
      subject: 'Phát triển',
      layer: 'study_block',
      category: 'self_study',
      date: d(4),
      startTime: '20:00',
      endTime: '21:15',
      location: 'Tại nhà',
      goal: 'Đọc xong chương 3: Kỹ thuật đặt câu hỏi gợi mở',
      completed: false,
      classFormat: 'personal',
      roles: ['center', 'freelance'],
    },

    // --- THỨ 7 (offset 5) ---
    {
      id: 'sample_sat_extra_1',
      title: 'Lớp chuyên đề Toán trắc nghiệm',
      subject: 'Toán học',
      layer: 'class_session',
      category: 'extra',
      date: d(5),
      startTime: '08:30',
      endTime: '10:30',
      location: 'Phòng lớn A1 · Cơ sở Q3',
      notes: 'Thi thử 50 câu trong 90 phút và chữa nhanh 15 câu khó.',
      classFormat: 'center_group',
      roles: ['center', 'student'],
      feePerSession: 1500000,
      tuitionPaid: false,
      students: makeStudents(
        'sat1',
        ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Hà My', 'Bùi Đức Anh', 'Hoàng Thảo Vy', 'Phan Tuấn Kiệt'],
        250000,
        ['present', 'present', 'present', 'absent', 'present', 'late'],
        [true, true, false, false, true, false]
      ),
    },
    {
      id: 'sample_sat_freelance_1',
      title: 'Kèm 1-1 Tiếng Anh · Bảo Ngọc',
      subject: 'Tiếng Anh',
      layer: 'class_session',
      category: 'official',
      date: d(5),
      startTime: '14:00',
      endTime: '15:30',
      location: 'Zoom trực tuyến',
      notes: 'Thi thử Listening Full Test & phân tích bẫy phát âm.',
      classFormat: 'one_on_one',
      roles: ['freelance'],
      feePerSession: 350000,
      tuitionPaid: false,
    },
    {
      id: 'sample_sat_study_1',
      title: 'Tự học đọc hiểu & ghi chú flashcard',
      subject: 'Tiếng Anh',
      layer: 'study_block',
      category: 'self_study',
      date: d(5),
      startTime: '16:00',
      endTime: '17:30',
      location: 'Quán cà phê sách',
      goal: 'Ôn lại 60 thẻ từ vựng chủ đề Science & Environment',
      completed: false,
      classFormat: 'personal',
      roles: ['student'],
    },

    // --- CHỦ NHẬT (offset 6) ---
    {
      id: 'sample_sun_study_1',
      title: 'Lên kế hoạch tuần mới & mục tiêu',
      subject: 'Tổng hợp',
      layer: 'study_block',
      category: 'self_study',
      date: d(6),
      startTime: '09:30',
      endTime: '11:00',
      location: 'Bàn làm việc',
      goal: 'Rà soát lịch dạy tuần tới, xác nhận học phí tháng',
      completed: false,
      classFormat: 'personal',
      roles: ['center', 'freelance', 'student'],
    },
    {
      id: 'sample_sun_extra_1',
      title: 'Câu lạc bộ Tiếng Anh cuối tuần',
      subject: 'Tiếng Anh',
      layer: 'class_session',
      category: 'extra',
      date: d(6),
      startTime: '15:30',
      endTime: '17:00',
      location: 'Sảnh sinh hoạt · Cơ sở Q1',
      notes: 'Thuyết trình ngắn 3 phút theo nhóm đôi.',
      classFormat: 'center_group',
      roles: ['center', 'student', 'freelance'],
      feePerSession: 600000,
      tuitionPaid: true,
      students: makeStudents(
        'sun1',
        ['Ngô Phương Linh', 'Đặng Khánh An', 'Nguyễn Gia Hưng'],
        200000,
        ['present', 'present', 'present'],
        [true, true, true]
      ),
    },
  ];

  // Add repeating classes in adjacent weeks (-1, +1, +2) so Month view and week navigation feel alive
  const recurringOffsets = [-7, 7, 14];
  const adjacentEvents: ScheduleEvent[] = [];

  for (const shift of recurringOffsets) {
    adjacentEvents.push(
      {
        id: `adj_${shift}_mon`,
        title: 'Toán 12A — Hàm số & cực trị',
        subject: 'Toán học',
        layer: 'class_session',
        category: 'official',
        seriesId: 'series_toan12a_mon',
        billable: true,
        date: d(0 + shift),
        startTime: '08:00',
        endTime: '09:30',
        location: 'Phòng 204 · Cơ sở Q3',
        notes: 'Luyện bài tập nâng cao và kiểm tra nhanh đầu giờ.',
        homework: 'Làm bài tập tự luyện trang 18–20.',
        classFormat: 'center_group',
        roles: ['center', 'student'],
        feePerSession: 1200000,
        tuitionPaid: shift < 0,
        students: makeStudents(
          `adj_${shift}_m`,
          ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Hà My', 'Phạm Gia Huy'],
          300000,
          ['present', 'present', 'present', shift < 0 ? 'present' : 'late'],
          [shift < 0, shift < 0, true, false]
        ),
      },
      {
        id: `adj_${shift}_wed`,
        title: 'Kèm 1-1 Tiếng Anh · Bảo Ngọc',
        subject: 'Tiếng Anh',
        layer: 'class_session',
        category: 'official',
        seriesId: 'series_baongoc_1on1',
        billable: true,
        date: d(2 + shift),
        startTime: '14:00',
        endTime: '15:30',
        location: 'https://zoom.us/j/lichhoc-baongoc',
        notes: 'Ôn Speaking Part 3 & chữa bài viết.',
        homework: 'Ghi âm 2 phút trả lời câu hỏi Part 2.',
        classFormat: 'one_on_one',
        roles: ['freelance'],
        feePerSession: 350000,
        tuitionPaid: shift < 0,
      },
      {
        id: `adj_${shift}_thu`,
        title: 'Luyện thi IELTS 6.5 — Listening',
        subject: 'Tiếng Anh',
        layer: 'class_session',
        category: 'extra',
        seriesId: 'series_ielts_65',
        billable: true,
        date: d(3 + shift),
        startTime: '18:00',
        endTime: '19:30',
        location: 'Phòng 102 · Cơ sở Q1',
        notes: 'Luyện Section 3 & 4 dạng điền từ.',
        classFormat: 'center_group',
        roles: ['center', 'student'],
        feePerSession: 1000000,
        tuitionPaid: shift < 0,
        students: makeStudents(
          `adj_${shift}_t`,
          ['Hoàng Thảo Vy', 'Bùi Đức Anh', 'Ngô Phương Linh', 'Phan Tuấn Kiệt'],
          250000,
          ['present', 'present', 'present', 'present'],
          [true, shift < 0, true, false]
        ),
      },
      {
        id: `adj_${shift}_fri`,
        title: 'Tự ôn chuyên đề trọng tâm',
        subject: 'Toán học',
        layer: 'study_block',
        category: 'self_study',
        seriesId: 'series_self_weekly_fri',
        billable: false,
        date: d(4 + shift),
        startTime: '19:30',
        endTime: '21:00',
        location: 'Tại nhà',
        goal: 'Hoàn thành 1 đề tổng hợp và ghi chú công thức khó nhớ',
        completed: shift < 0,
        classFormat: 'personal',
        roles: ['center', 'freelance', 'student'],
      }
    );
  }

  const todayISO = formatISODate(new Date());
  const yesterdayISO = formatISODate(addDays(new Date(), -1));
  const twoDaysAgoISO = formatISODate(addDays(new Date(), -2));

  const enriched = [...coreWeekEvents, ...adjacentEvents].map((ev) => {
    // Give opt-in sample events harmonious pastel colors and study stickers
    const subjectSticker =
      ev.subject === 'Toán học'
        ? '📐'
        : ev.subject === 'Tiếng Anh'
        ? ev.category === 'extra'
          ? '💬'
          : '🐱'
        : ev.subject === 'Ngữ văn'
        ? '📚'
        : ev.subject === 'Vật lý'
        ? '🔬'
        : ev.subject === 'Hóa học'
        ? '⭐'
        : ev.subject === 'Tin học'
        ? '🚀'
        : ev.layer === 'study_block'
        ? '🎯'
        : '✏️';

    const sampleColor: EventColor =
      ev.layer === 'study_block'
        ? ev.subject === 'Ngữ văn'
          ? 'lavender'
          : 'butter'
        : ev.subject === 'Toán học'
        ? 'mint'
        : ev.subject === 'Ngữ văn'
        ? 'lavender'
        : ev.subject === 'Vật lý'
        ? 'teal'
        : ev.subject === 'Hóa học'
        ? 'pink'
        : ev.category === 'extra'
        ? 'peach'
        : 'sky';

    const base: ScheduleEvent = {
      ...ev,
      color: ev.color ?? sampleColor,
      sticker: ev.sticker ?? (ev.id === 'sample_fri_extra_1' ? '☁️' : subjectSticker),
      billable: ev.billable ?? ev.layer === 'class_session',
    };

    if (ev.id === 'sample_mon_official_1') {
      return {
        ...base,
        seriesId: 'series_toan12a_mon',
        billable: true,
        sessionAttendance: 'present' as SessionAttendanceStatus,
        studentProgressStatus: 'done' as StudentProgressStatus,
        completed: true,
        homework: 'Hoàn thành 10 bài toán tìm tham số m trong phiếu số 03.',
        stuckNote: 'Hai bạn còn nhầm dấu khi xét cực trị hàm bậc 4.',
      };
    }
    if (ev.id === 'sample_mon_freelance_1') {
      return {
        ...base,
        seriesId: 'series_baongoc_1on1',
        billable: true,
        sessionAttendance: 'present' as SessionAttendanceStatus,
        location: 'https://zoom.us/j/lichhoc-baongoc',
      };
    }
    if (ev.id === 'sample_sat_freelance_1') {
      return {
        ...base,
        seriesId: 'series_baongoc_1on1',
        billable: true,
        sessionAttendance: 'unmarked' as SessionAttendanceStatus,
        location: 'https://zoom.us/j/lichhoc-baongoc',
      };
    }
    if (ev.id === 'sample_mon_extra_1') {
      return {
        ...base,
        color: 'peach' as EventColor,
        sticker: '🏆',
        seriesId: 'series_ielts_65',
        billable: true,
        sessionAttendance: 'unexcused' as SessionAttendanceStatus,
        homework: 'Viết lại thân bài 1 & 2 theo cấu trúc đã sửa.',
      };
    }
    if (ev.id === 'sample_tue_official_1') {
      return {
        ...base,
        color: 'lavender' as EventColor,
        sticker: '📚',
        sessionAttendance: 'present' as SessionAttendanceStatus,
        studentProgressStatus: 'done' as StudentProgressStatus,
        completed: true,
      };
    }
    if (ev.id === 'sample_wed_official_1') {
      return {
        ...base,
        sessionAttendance: 'excused' as SessionAttendanceStatus,
        studentProgressStatus: 'done' as StudentProgressStatus,
        completed: true,
      };
    }
    if (ev.id === 'sample_fri_extra_1') {
      return {
        ...base,
        sticker: '☁️',
        sessionAttendance: 'cancelled' as SessionAttendanceStatus,
      };
    }
    if (ev.id === 'sample_thu_extra_1') {
      return {
        ...base,
        sessionAttendance: 'excused' as SessionAttendanceStatus,
        studentProgressStatus: 'rescheduled' as StudentProgressStatus,
      };
    }
    if (
      ev.roles.includes('student') &&
      (ev.date === todayISO || ev.date === yesterdayISO || ev.date === twoDaysAgoISO)
    ) {
      return {
        ...base,
        studentProgressStatus: 'done' as StudentProgressStatus,
        completed: true,
        sessionAttendance: ev.layer === 'class_session' ? ('present' as SessionAttendanceStatus) : undefined,
      };
    }
    if (ev.completed) {
      return {
        ...base,
        studentProgressStatus: 'done' as StudentProgressStatus,
      };
    }
    return base;
  });

  return enriched;
}

// --- LocalStorage Persistence ---

export function createInitialState(): ScheduleState {
  return {
    version: SCHEMA_VERSION,
    events: [],
    activeRole: 'center',
    activeCategories: { ...DEFAULT_ACTIVE_CATEGORIES },
    hideCancelled: false,
    tuitionProfiles: [],
    chargeUnexcused: false,
    invoicePaidMap: {},
    isSampleData: false,
  };
}

/**
 * Explicitly opt-in sample data generator.
 * Never called automatically on mount, first load, or role switch.
 */
export function buildOptInSampleEvents(): ScheduleEvent[] {
  return buildSampleEvents(new Date());
}

function normalizeLoadedEvents(events: ScheduleEvent[]): ScheduleEvent[] {
  return events.map((ev) => {
    const inferredSeriesId =
      ev.seriesId ??
      (ev.id === 'sample_mon_official_1' || ev.id.endsWith('_mon')
        ? 'series_toan12a_mon'
        : ev.id === 'sample_mon_extra_1' || ev.id.endsWith('_thu')
        ? 'series_ielts_65'
        : ev.id === 'sample_mon_freelance_1' ||
          ev.id === 'sample_sat_freelance_1' ||
          ev.id.endsWith('_wed')
        ? 'series_baongoc_1on1'
        : ev.id.endsWith('_fri') && ev.id.startsWith('adj_')
        ? 'series_self_weekly_fri'
        : undefined);

    const normalizedStudents = ev.students?.map((s) => ({
      ...s,
      attendance: s.attendance === 'absent' ? ('unexcused' as AttendanceStatus) : s.attendance,
    }));

    return {
      ...ev,
      seriesId: inferredSeriesId,
      students: normalizedStudents,
      sessionAttendance:
        ev.sessionAttendance ??
        (ev.layer === 'class_session' ? undefined : undefined),
      studentProgressStatus:
        ev.studentProgressStatus ?? (ev.completed ? 'done' : 'pending'),
      billable:
        ev.billable !== undefined
          ? ev.billable
          : ev.layer === 'class_session' && Boolean(ev.feePerSession),
    };
  });
}

export function loadScheduleState(): ScheduleState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialState();
      saveScheduleState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<ScheduleState>;
    if (!parsed || parsed.version !== SCHEMA_VERSION || !Array.isArray(parsed.events)) {
      const fresh = createInitialState();
      saveScheduleState(fresh);
      return fresh;
    }
    const activeRole: WorkspaceRole =
      parsed.activeRole && ROLE_ORDER.includes(parsed.activeRole)
        ? parsed.activeRole
        : 'center';

    return {
      version: SCHEMA_VERSION,
      events: normalizeLoadedEvents(parsed.events),
      activeRole,
      activeCategories: {
        official: parsed.activeCategories?.official ?? true,
        extra: parsed.activeCategories?.extra ?? true,
        self_study: parsed.activeCategories?.self_study ?? true,
      },
      hideCancelled: Boolean(parsed.hideCancelled),
      tuitionProfiles: Array.isArray(parsed.tuitionProfiles)
        ? parsed.tuitionProfiles
        : [],
      chargeUnexcused:
        typeof parsed.chargeUnexcused === 'boolean'
          ? parsed.chargeUnexcused
          : false,
      invoicePaidMap:
        parsed.invoicePaidMap && typeof parsed.invoicePaidMap === 'object'
          ? parsed.invoicePaidMap
          : {},
      bankInfo:
        parsed.bankInfo && typeof parsed.bankInfo === 'object'
          ? parsed.bankInfo
          : undefined,
      isSampleData: Boolean(parsed.isSampleData),
    };
  } catch {
    return createInitialState();
  }
}

export function saveScheduleState(state: ScheduleState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetScheduleState(): ScheduleState {
  const fresh = createInitialState();
  saveScheduleState(fresh);
  return fresh;
}
