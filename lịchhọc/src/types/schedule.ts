export type WorkspaceRole = 'center' | 'freelance' | 'student';

export type AppSection = 'calendar' | 'tuition';

export type ViewMode = 'week' | 'month';

export type EventLayer = 'class_session' | 'study_block';

export type ScheduleCategory = 'official' | 'extra' | 'self_study';

export type AppTheme = 'pastel' | 'minimal' | 'focus';

export type ThemePresetId =
  // 6 featured presets
  | 'matcha'
  | 'midnight'
  | 'sakura'
  | 'solar'
  | 'ocean'
  | 'berry'
  // 4 fandom & adventure presets
  | 'grand-line'
  | 'crimson-web'
  | 'stark-titan'
  | 'cozy-chibi'
  // 4 anime & cartoon presets
  | 'spirit-ninja'
  | 'sky-castle'
  | 'cyber-mecha'
  | 'forest-cozy'
  // 4 cute mascot presets
  | 'mochi-cat'
  | 'cloud-shiba'
  | 'red-panda'
  | 'star-penguin'
  // 4 classic presets
  | 'cafe'
  | 'stem'
  | 'garden'
  | 'night_owl';

export type ThemePresetGroup = 'featured' | 'fandom' | 'anime' | 'mascot' | 'classic';

export type SubjectColorLockMap = Record<string, string>;

export type CardStyle =
  | 'classic'
  | 'minimal-border'
  | 'glass'
  | 'brutalist'
  | 'ticket'
  | 'neon-dark'
  | 'sticky-note'
  | 'capsule'
  | 'aura';

export interface GlassConfig {
  enabled: boolean;
  opacity: number; // 0 to 95 (%), default 70
}

export interface DayPeriod {
  id: 'morning' | 'noon' | 'afternoon' | 'evening';
  label: string;
  startHour: number;
  endHour: number;
  bandBgLight: string;
  bandBgDark: string;
  badgeClassLight: string;
  badgeClassDark: string;
}

export interface ThemePreferences {
  presetId: ThemePresetId | null;
  cardStyle: CardStyle;
  showPresetBackground?: boolean;
  glassEnabled?: boolean;
  glassOpacity?: number; // 0 to 95 (%), default 70
  glassByPreset?: Partial<Record<string, GlassConfig>>;
}

export type ColorMode = 'light' | 'dark' | 'system';

export type EffectiveColorMode = 'light' | 'dark';

export interface WallpaperByMode {
  light: string | null;
  dark: string | null;
}

export interface WallpaperConfig {
  dataUrl: string; // Rendered ObjectURL (blob:...) from IndexedDB or safe dataURL
  opacity: number; // 5 to 25 (%)
  blur: number; // 0 to 6 (px)
  blobKey?: string; // IndexedDB mediaBlobs key (e.g. 'wallpaper')
}

export type EventColor =
  | 'mint'
  | 'sky'
  | 'lavender'
  | 'peach'
  | 'butter'
  | 'pink'
  | 'slate'
  | 'teal'
  // Legacy IDs retained for backward compatibility with saved localStorage data
  | 'blue'
  | 'indigo'
  | 'amber';

export type ClassFormat = 'center_group' | 'one_on_one' | 'small_group' | 'school' | 'personal';

/**
 * Unified 5-state attendance status for teaching modes.
 * Legacy values ('late', 'absent') remain accepted in storage normalization.
 */
export type AttendanceStatus =
  | 'present'
  | 'excused'
  | 'unexcused'
  | 'cancelled'
  | 'unmarked'
  | 'late'
  | 'absent';

export type SessionAttendanceStatus =
  | 'present'
  | 'excused'
  | 'unexcused'
  | 'cancelled'
  | 'unmarked';

export type StudentProgressStatus = 'pending' | 'done' | 'rescheduled' | 'skipped';

export interface StudentRecord {
  id: string;
  name: string;
  attendance: AttendanceStatus;
  tuitionPaid: boolean;
  tuitionAmount: number;
}

export interface ScheduleEvent {
  id: string;
  title: string;
  subject: string;
  layer: EventLayer;
  category: ScheduleCategory;
  color?: EventColor;
  customColor?: string; // Optional user-picked hex color (e.g. #DCEEFB)
  sticker?: string; // Optional cute emoji sticker displayed on the right side of the card
  customSticker?: string; // Optional user-uploaded transparent PNG/WebP sticker (rendered ObjectURL or dataURL)
  customStickerId?: string; // Optional IndexedDB mediaBlobs key (e.g. 'sticker:...')
  cardStyle?: CardStyle; // Optional per-event override for global card style
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string; // Room or online meeting link
  goal?: string; // Short objective, used primarily for study_block
  notes?: string; // Session content notes
  homework?: string; // Homework assignment
  stuckNote?: string; // Single-line reflection: "Hôm nay vướng chỗ nào"
  completed?: boolean;
  studentProgressStatus?: StudentProgressStatus; // Student mode: done / rescheduled / skipped / pending
  sessionAttendance?: SessionAttendanceStatus; // Teacher modes: whole-session attendance status
  billable?: boolean; // Whether session is billable (default false for study_block & student mode)
  seriesId?: string; // Shared ID for weekly recurring sessions
  classFormat: ClassFormat;
  roles: WorkspaceRole[];
  // Teaching & Tuition metadata (hidden in 'student' role)
  feePerSession?: number;
  tuitionPaid?: boolean;
  students?: StudentRecord[];
  // Optional per-event notification overrides
  reminders?: number[]; // Minutes before start (e.g. [0, 15])
  soundId?: string; // Built-in sound id or custom audioAssets id
}

export type TuitionClassType = 'one_on_one' | 'group';

export type TuitionRateType = 'per_session' | 'per_hour';

export interface TuitionProfile {
  id: string;
  name: string;
  classType: TuitionClassType;
  rateType: TuitionRateType;
  unitRate: number; // VNĐ per session or per hour
  color: EventColor;
  matchKeyword?: string; // Optional keyword used to auto-match class_session titles
  roles: WorkspaceRole[]; // center / freelance
  phoneOrParent?: string;
  notes?: string;
}

export interface BankInfo {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface TuitionLineItem {
  eventId: string;
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  durationMinutes: number;
  attendance: SessionAttendanceStatus;
  amount: number;
  charged: boolean;
}

export interface TuitionMonthlySummary {
  profile: TuitionProfile;
  monthKey: string; // YYYY-MM
  items: TuitionLineItem[];
  presentCount: number;
  excusedCount: number;
  unexcusedCount: number;
  cancelledExcludedCount: number;
  unmarkedExcludedCount: number;
  chargedSessionCount: number;
  billableMinutes: number;
  totalAmount: number;
  paid: boolean;
}

export interface RecurrenceOptions {
  repeatWeekly: boolean;
  repeatWeeks: number;
}

export interface EventColorOption {
  id: EventColor;
  label: string;
  swatchClass: string;
  solidClass: string;
  solidTextMuted: string;
  badgeClass: string;
  dashedClass: string;
  dashedTextMuted: string;
  monthSolidClass: string;
  monthDashedClass: string;
  mobileBarClass: string;
}

export interface DaySummary {
  date: string;
  sessionCount: number;
  classCount: number;
  studyCount: number;
  totalMinutes: number;
  totalHoursLabel: string;
  conflictCount: number;
}

export interface PositionedEvent {
  event: ScheduleEvent;
  topPercent: number;
  heightPercent: number;
  leftPercent: number;
  widthPercent: number;
  columnIndex: number;
  totalColumns: number;
  durationMinutes: number;
  hasConflict: boolean;
}

export interface RangeStats {
  totalSessions: number;
  classSessions: number;
  studyBlocks: number;
  completedStudyBlocks: number;
  totalMinutes: number;
  totalHoursLabel: string;
  tuitionCollected: number;
  tuitionPending: number;
  attendancePresent: number;
  attendanceLate: number;
  attendanceAbsent: number;
  attendanceTotal: number;
  conflictSessions: number;
}

export interface AttendanceCounts {
  present: number;
  excused: number;
  unexcused: number;
  cancelled: number;
  unmarked: number;
}

export interface StudentWeekSummary {
  total: number;
  done: number;
  rescheduled: number;
  skipped: number;
  pending: number;
  streakDays: number;
  completedToday: boolean;
}

export interface RoleConfig {
  id: WorkspaceRole;
  label: string;
  shortLabel: string;
  description: string;
  showAttendance: boolean;
  showTuition: boolean;
  showStudentRoster: boolean;
  categoryLabels: Record<ScheduleCategory, string>;
}

export interface ScheduleState {
  version: number;
  events: ScheduleEvent[];
  activeRole: WorkspaceRole;
  activeCategories: Record<ScheduleCategory, boolean>;
  hideCancelled?: boolean;
  tuitionProfiles?: TuitionProfile[];
  chargeUnexcused?: boolean;
  invoicePaidMap?: Record<string, boolean>;
  bankInfo?: BankInfo;
  isSampleData?: boolean;
}

export interface ShareViewOptions {
  showClassOrTeacher: boolean;
  showHomeworkAndGoal: boolean;
  keepBackgroundAndGlass: boolean;
  includeCancelled: boolean;
}

export type BuiltInSoundId =
  | 'library-bell'
  | 'pastel-chime'
  | 'focus-pulse'
  | 'soft-marimba';

export interface QuietHoursConfig {
  enabled: boolean;
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface NotificationSettings {
  enabled: boolean;
  muted: boolean;
  volume: number; // 0 to 100
  defaultReminders: number[]; // Minutes before event start (0, 5, 15, 30, 60)
  soundByCategory: Record<ScheduleCategory, string>;
  quietHours: QuietHoursConfig;
}

export interface AudioAssetMeta {
  id: string;
  name: string;
  mime: string;
  size: number;
  durationMs?: number;
  source: 'upload' | 'recording';
  updatedAt: string;
}


