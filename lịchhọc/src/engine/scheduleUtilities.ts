import {
  ROLE_ORDER,
  SCHEMA_VERSION,
  WEEKDAY_FULL_LABELS,
  addDays,
  formatISODate,
  formatShortDate,
  getWeekDates,
  pad2,
  timeToMinutes,
} from './scheduleEngine';
import {
  MAX_STICKER_DATA_URL_BYTES,
  MAX_WALLPAPER_DATA_URL_BYTES,
  clampWallpaperBlur,
  clampWallpaperOpacity,
  isSafeImageDataUrl,
} from './mediaUtils';
import { getPresetDefaultColor, isValidCardStyle } from './themePresets';
import type {
  BankInfo,
  EventColor,
  EventLayer,
  ScheduleCategory,
  ScheduleEvent,
  ScheduleState,
  ThemePresetId,
  TuitionProfile,
  WallpaperConfig,
  WorkspaceRole,
} from '../types/schedule';

// --- Shared Vietnamese normalization ---

function stripAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const VALID_LAYERS: EventLayer[] = ['class_session', 'study_block'];
const VALID_CATEGORIES: ScheduleCategory[] = ['official', 'extra', 'self_study'];
const VALID_COLORS: EventColor[] = [
  'mint',
  'sky',
  'lavender',
  'peach',
  'butter',
  'pink',
  'slate',
  'teal',
  'blue',
  'indigo',
  'amber',
];

function isSafeString(value: unknown): value is string {
  return typeof value === 'string';
}

function sanitizeEvent(raw: unknown): ScheduleEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const title = isSafeString(obj.title) ? obj.title.trim() : '';
  const date = isSafeString(obj.date) ? obj.date.trim() : '';
  const startTime = isSafeString(obj.startTime) ? obj.startTime.trim() : '';
  const endTime = isSafeString(obj.endTime) ? obj.endTime.trim() : '';

  if (!title || !ISO_DATE_RE.test(date) || !TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
    return null;
  }
  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    return null;
  }

  const layer: EventLayer = VALID_LAYERS.includes(obj.layer as EventLayer)
    ? (obj.layer as EventLayer)
    : 'class_session';

  const category: ScheduleCategory = VALID_CATEGORIES.includes(obj.category as ScheduleCategory)
    ? (obj.category as ScheduleCategory)
    : layer === 'study_block'
    ? 'self_study'
    : 'official';

  const rolesRaw = Array.isArray(obj.roles)
    ? obj.roles.filter((r): r is WorkspaceRole => ROLE_ORDER.includes(r as WorkspaceRole))
    : [];
  const roles: WorkspaceRole[] = rolesRaw.length > 0 ? rolesRaw : ['center', 'freelance', 'student'];

  const color: EventColor | undefined = VALID_COLORS.includes(obj.color as EventColor)
    ? (obj.color as EventColor)
    : undefined;
  const customColor =
    isSafeString(obj.customColor) && /^#[0-9a-fA-F]{6}$/.test(obj.customColor.trim())
      ? obj.customColor.trim()
      : undefined;
  const sticker = isSafeString(obj.sticker) ? obj.sticker.trim() || undefined : undefined;
  const customSticker =
    isSafeImageDataUrl(obj.customSticker) && obj.customSticker.length <= MAX_STICKER_DATA_URL_BYTES
      ? obj.customSticker.trim()
      : undefined;
  const cardStyle = isValidCardStyle(obj.cardStyle) ? obj.cardStyle : undefined;

  const id =
    isSafeString(obj.id) && obj.id.trim().length > 0
      ? obj.id.trim()
      : `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    ...(obj as unknown as ScheduleEvent),
    id,
    title,
    subject: isSafeString(obj.subject) && obj.subject.trim() ? obj.subject.trim() : title,
    layer,
    category,
    color,
    customColor,
    cardStyle,
    sticker,
    customSticker,
    date,
    startTime,
    endTime,
    roles,
    classFormat:
      obj.classFormat === 'center_group' ||
      obj.classFormat === 'one_on_one' ||
      obj.classFormat === 'small_group' ||
      obj.classFormat === 'school' ||
      obj.classFormat === 'personal'
        ? obj.classFormat
        : layer === 'study_block'
        ? 'personal'
        : 'center_group',
    billable:
      typeof obj.billable === 'boolean'
        ? obj.billable
        : layer === 'class_session' && Boolean(obj.feePerSession),
  };
}

function sanitizeTuitionProfile(raw: unknown): TuitionProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = isSafeString(obj.name) ? obj.name.trim() : '';
  const unitRate = typeof obj.unitRate === 'number' && Number.isFinite(obj.unitRate) ? obj.unitRate : -1;
  if (!name || unitRate < 0) return null;

  const id =
    isSafeString(obj.id) && obj.id.trim().length > 0
      ? obj.id.trim()
      : `tp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const rolesRaw = Array.isArray(obj.roles)
    ? obj.roles.filter((r): r is WorkspaceRole => ROLE_ORDER.includes(r as WorkspaceRole))
    : [];

  return {
    id,
    name,
    classType: obj.classType === 'one_on_one' ? 'one_on_one' : 'group',
    rateType: obj.rateType === 'per_hour' ? 'per_hour' : 'per_session',
    unitRate,
    color: VALID_COLORS.includes(obj.color as EventColor) ? (obj.color as EventColor) : 'blue',
    matchKeyword: isSafeString(obj.matchKeyword) ? obj.matchKeyword.trim() || undefined : undefined,
    roles: rolesRaw.length > 0 ? rolesRaw : ['center', 'freelance'],
    phoneOrParent: isSafeString(obj.phoneOrParent) ? obj.phoneOrParent.trim() || undefined : undefined,
    notes: isSafeString(obj.notes) ? obj.notes.trim() || undefined : undefined,
  };
}

// --- 1. JSON Backup Export / Import ---

export interface BackupEnvelope extends ScheduleState {
  appName: string;
  exportedAt: string;
  wallpaper?: WallpaperConfig;
}

export interface BackupExportOptions {
  includeWallpaper?: boolean;
  includeCustomStickers?: boolean;
}

export interface BackupParseResult {
  ok: boolean;
  error?: string;
  state?: ScheduleState;
  wallpaper?: WallpaperConfig | null;
  hasWallpaperInFile?: boolean;
  customStickerCount?: number;
  exportedAt?: string;
  eventCount: number;
  profileCount: number;
  skippedEvents: number;
}

export function buildBackupJson(
  state: ScheduleState,
  wallpaper: WallpaperConfig | null = null,
  options: BackupExportOptions = {}
): string {
  const includeWallpaper = options.includeWallpaper ?? true;
  const includeCustomStickers = options.includeCustomStickers ?? true;

  const cleanedEvents = includeCustomStickers
    ? state.events
    : state.events.map((ev) => {
        if (!ev.customSticker) return ev;
        const { customSticker: _removed, ...rest } = ev;
        return rest;
      });

  const envelope: BackupEnvelope = {
    appName: 'LịchHọc',
    exportedAt: new Date().toISOString(),
    ...state,
    events: cleanedEvents,
    version: SCHEMA_VERSION,
    ...(includeWallpaper && wallpaper ? { wallpaper } : {}),
  };
  return JSON.stringify(envelope, null, 2);
}

export function downloadScheduleBackup(
  state: ScheduleState,
  wallpaper: WallpaperConfig | null = null,
  options: BackupExportOptions = {}
): string {
  const json = buildBackupJson(state, wallpaper, options);
  const dateStamp = formatISODate(new Date());
  const filename = `lichhoc-backup-${dateStamp}.json`;
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function parseAndValidateBackup(rawText: string): BackupParseResult {
  if (!rawText || !rawText.trim()) {
    return {
      ok: false,
      error: 'Tệp JSON trống. Vui lòng chọn tệp sao lưu hợp lệ.',
      eventCount: 0,
      profileCount: 0,
      skippedEvents: 0,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'Không đọc được định dạng JSON. Vui lòng kiểm tra lại tệp sao lưu.',
      eventCount: 0,
      profileCount: 0,
      skippedEvents: 0,
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      error: 'Cấu trúc tệp sao lưu không hợp lệ.',
      eventCount: 0,
      profileCount: 0,
      skippedEvents: 0,
    };
  }

  const data = parsed as Record<string, unknown>;
  if (!Array.isArray(data.events)) {
    return {
      ok: false,
      error: 'Tệp JSON thiếu danh sách buổi học (trường "events").',
      eventCount: 0,
      profileCount: 0,
      skippedEvents: 0,
    };
  }

  const sanitizedEvents: ScheduleEvent[] = [];
  let skippedEvents = 0;
  for (const item of data.events) {
    const clean = sanitizeEvent(item);
    if (clean) {
      sanitizedEvents.push(clean);
    } else {
      skippedEvents += 1;
    }
  }

  const activeRole: WorkspaceRole = ROLE_ORDER.includes(data.activeRole as WorkspaceRole)
    ? (data.activeRole as WorkspaceRole)
    : 'center';

  const catRaw =
    data.activeCategories && typeof data.activeCategories === 'object'
      ? (data.activeCategories as Record<string, unknown>)
      : {};

  const profilesRaw = Array.isArray(data.tuitionProfiles) ? data.tuitionProfiles : undefined;
  const sanitizedProfiles = profilesRaw
    ? profilesRaw
        .map((p) => sanitizeTuitionProfile(p))
        .filter((p): p is TuitionProfile => p !== null)
    : undefined;

  let bankInfo: BankInfo | undefined;
  if (data.bankInfo && typeof data.bankInfo === 'object') {
    const b = data.bankInfo as Record<string, unknown>;
    bankInfo = {
      bankName: isSafeString(b.bankName) ? b.bankName.trim() : '',
      accountNumber: isSafeString(b.accountNumber) ? b.accountNumber.trim() : '',
      accountHolder: isSafeString(b.accountHolder) ? b.accountHolder.trim() : '',
    };
  }

  let invoicePaidMap: Record<string, boolean> | undefined;
  if (data.invoicePaidMap && typeof data.invoicePaidMap === 'object') {
    invoicePaidMap = {};
    for (const [k, v] of Object.entries(data.invoicePaidMap as Record<string, unknown>)) {
      if (typeof v === 'boolean') {
        invoicePaidMap[k] = v;
      }
    }
  }

  const state: ScheduleState = {
    version: SCHEMA_VERSION,
    events: sanitizedEvents,
    activeRole,
    activeCategories: {
      official: typeof catRaw.official === 'boolean' ? catRaw.official : true,
      extra: typeof catRaw.extra === 'boolean' ? catRaw.extra : true,
      self_study: typeof catRaw.self_study === 'boolean' ? catRaw.self_study : true,
    },
    hideCancelled: typeof data.hideCancelled === 'boolean' ? data.hideCancelled : false,
    tuitionProfiles: sanitizedProfiles,
    chargeUnexcused: typeof data.chargeUnexcused === 'boolean' ? data.chargeUnexcused : undefined,
    invoicePaidMap,
    bankInfo,
  };

  let parsedWallpaper: WallpaperConfig | null = null;
  if (data.wallpaper && typeof data.wallpaper === 'object') {
    const wp = data.wallpaper as Record<string, unknown>;
    if (isSafeImageDataUrl(wp.dataUrl) && wp.dataUrl.length <= MAX_WALLPAPER_DATA_URL_BYTES) {
      parsedWallpaper = {
        dataUrl: wp.dataUrl,
        opacity: clampWallpaperOpacity(typeof wp.opacity === 'number' ? wp.opacity : 14),
        blur: clampWallpaperBlur(typeof wp.blur === 'number' ? wp.blur : 2),
      };
    }
  }

  const customStickerCount = sanitizedEvents.filter((e) => Boolean(e.customSticker)).length;

  return {
    ok: true,
    state,
    wallpaper: parsedWallpaper,
    hasWallpaperInFile: Boolean(parsedWallpaper),
    customStickerCount,
    exportedAt: isSafeString(data.exportedAt) ? data.exportedAt : undefined,
    eventCount: sanitizedEvents.length,
    profileCount: sanitizedProfiles?.length ?? 0,
    skippedEvents,
  };
}

export function mergeScheduleStates(
  current: ScheduleState,
  incoming: ScheduleState
): { state: ScheduleState; addedEvents: number; addedProfiles: number } {
  const existingEventIds = new Set(current.events.map((e) => e.id));
  const newEvents = incoming.events.filter((e) => !existingEventIds.has(e.id));

  const currentProfiles = current.tuitionProfiles ?? [];
  const existingProfileIds = new Set(currentProfiles.map((p) => p.id));
  const incomingProfiles = incoming.tuitionProfiles ?? [];
  const newProfiles = incomingProfiles.filter((p) => !existingProfileIds.has(p.id));

  return {
    state: {
      ...current,
      events: [...current.events, ...newEvents],
      tuitionProfiles: [...currentProfiles, ...newProfiles],
      invoicePaidMap: {
        ...(incoming.invoicePaidMap ?? {}),
        ...(current.invoicePaidMap ?? {}),
      },
    },
    addedEvents: newEvents.length,
    addedProfiles: newProfiles.length,
  };
}

// --- 2. Quick Text Timetable Parser ---

export interface QuickImportRow {
  lineNumber: number;
  raw: string;
  valid: boolean;
  error?: string;
  dayIndex?: number; // 0 = Thứ 2 ... 6 = Chủ nhật
  dateISO?: string;
  startTime?: string;
  endTime?: string;
  title?: string;
  subject?: string;
  category?: ScheduleCategory;
  layer?: EventLayer;
  location?: string;
  conflictWarning?: string;
}

export const QUICK_IMPORT_SAMPLE_TEXT = `Thứ 2 | 18:00-19:30 | Toán 11 | Học thêm
Thứ 4 | 20:00-21:00 | Giải 10 câu tích phân | Tự học
T6 | 07:30-09:00 | Đại số 10 | Chính khóa
Thứ 7 | 14:00-15:30 | Tiếng Anh giao tiếp | Học thêm | https://zoom.us/j/lop-anh`;

function parseVietnameseWeekday(token: string): number | null {
  const norm = stripAccents(token).replace(/\s+/g, '');
  if (norm === 't2' || norm === 'thu2' || norm === 'thuhai' || norm === '2' || norm === 'mon' || norm === 'monday') {
    return 0;
  }
  if (norm === 't3' || norm === 'thu3' || norm === 'thuba' || norm === '3' || norm === 'tue' || norm === 'tuesday') {
    return 1;
  }
  if (norm === 't4' || norm === 'thu4' || norm === 'thutu' || norm === '4' || norm === 'wed' || norm === 'wednesday') {
    return 2;
  }
  if (norm === 't5' || norm === 'thu5' || norm === 'thunam' || norm === '5' || norm === 'thu' || norm === 'thursday') {
    return 3;
  }
  if (norm === 't6' || norm === 'thu6' || norm === 'thusau' || norm === '6' || norm === 'fri' || norm === 'friday') {
    return 4;
  }
  if (norm === 't7' || norm === 'thu7' || norm === 'thubay' || norm === '7' || norm === 'sat' || norm === 'saturday') {
    return 5;
  }
  if (norm === 'cn' || norm === 'chunhat' || norm === 't8' || norm === 'thu8' || norm === '8' || norm === 'sun' || norm === 'sunday') {
    return 6;
  }
  return null;
}

function normalizeTimeToken(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/h/g, ':').replace(/\s+/g, '');
  const match = cleaned.match(/^(\d{1,2})(?::(\d{1,2}))?$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = match[2] !== undefined ? Number(match[2]) : 0;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${pad2(h)}:${pad2(m)}`;
}

function parseTimeRange(token: string): { start: string; end: string } | null {
  const normalized = token
    .replace(/[–—~]/g, '-')
    .replace(/\b(?:đến|den|to)\b/gi, '-')
    .trim();
  const parts = normalized.split('-').map((p) => p.trim()).filter(Boolean);
  if (parts.length !== 2) return null;
  const start = normalizeTimeToken(parts[0]);
  const end = normalizeTimeToken(parts[1]);
  if (!start || !end) return null;
  if (timeToMinutes(end) <= timeToMinutes(start)) return null;
  return { start, end };
}

function parseCategoryToken(
  token: string | undefined,
  title: string
): { category: ScheduleCategory; layer: EventLayer } {
  const normCat = token ? stripAccents(token) : '';
  const normTitle = stripAccents(title);

  if (normCat.includes('tu hoc') || normCat.includes('self') || normCat.includes('ca nhan')) {
    return { category: 'self_study', layer: 'study_block' };
  }
  if (normCat.includes('hoc them') || normCat.includes('tang cuong') || normCat.includes('extra') || normCat.includes('kem')) {
    return { category: 'extra', layer: 'class_session' };
  }
  if (normCat.includes('chinh khoa') || normCat.includes('co dinh') || normCat.includes('official')) {
    return { category: 'official', layer: 'class_session' };
  }

  // Smart fallback when category column omitted
  if (normTitle.startsWith('tu hoc') || normTitle.startsWith('tu on')) {
    return { category: 'self_study', layer: 'study_block' };
  }
  return { category: 'official', layer: 'class_session' };
}

function inferSubject(title: string): string {
  const norm = stripAccents(title);
  if (norm.includes('toan')) return 'Toán học';
  if (norm.includes('ielts') || norm.includes('tieng anh') || norm.includes('english') || norm.includes('anh')) {
    return 'Tiếng Anh';
  }
  if (norm.includes('van') || norm.includes('ngu van')) return 'Ngữ văn';
  if (norm.includes('vat ly') || norm.includes('ly ')) return 'Vật lý';
  if (norm.includes('hoa')) return 'Hóa học';
  if (norm.includes('sinh')) return 'Sinh học';
  if (norm.includes('tin') || norm.includes('lap trinh')) return 'Tin học';
  if (norm.includes('su ') || norm.includes('lich su')) return 'Lịch sử';
  if (norm.includes('dia')) return 'Địa lý';
  return 'Tổng hợp';
}

export type QuickImportFormat = 'pipe' | 'excel_tsv' | 'multi_space' | 'semicolon' | 'unknown';

export interface QuickImportColumnMapping {
  dayCol: number;
  timeCol: number;
  titleCol: number;
  categoryCol: number; // -1 if omitted
  locationCol: number; // -1 if omitted
}

export interface QuickImportAnalysis {
  format: QuickImportFormat;
  formatLabel: string;
  rawLines: string[];
  lineNumbers: number[];
  cells: string[][];
  columnCount: number;
  hasHeaderRow: boolean;
  headerRow: string[];
  sampleRow: string[];
  suggestedMapping: QuickImportColumnMapping;
}

export const QUICK_IMPORT_EXCEL_SAMPLE = `Thứ\tKhung giờ\tMôn / Tên buổi\tLoại\tPhòng / GV
Thứ 2\t07:30-09:00\tĐại số 10\tChính khóa\tPhòng A2 · Cô Lan
Thứ 3\t18:00-19:30\tToán 11\tHọc thêm\tPhòng 201
Thứ 4\t20:00-21:00\tGiải 10 câu tích phân\tTự học\tTại nhà
Thu 5\t14:00-15:30\tTiếng Anh 10\tChính khóa\tPhòng B1 · Thầy Nam
T6\t09:30-11:00\tVật lý 10\tChính khóa\tPhòng Lab 2`;

function detectImportFormat(nonEmptyLines: string[]): QuickImportFormat {
  if (nonEmptyLines.length === 0) return 'unknown';

  let tabCount = 0;
  let pipeCount = 0;
  let semiCount = 0;
  let multiSpaceCount = 0;

  for (const line of nonEmptyLines) {
    if (line.includes('\t')) tabCount += 1;
    if (line.includes('|')) pipeCount += 1;
    if (line.includes(';')) semiCount += 1;
    if (/\s{2,}/.test(line.trim())) multiSpaceCount += 1;
  }

  if (tabCount >= Math.max(pipeCount, semiCount) && tabCount > 0) return 'excel_tsv';
  if (pipeCount >= Math.max(semiCount, multiSpaceCount) && pipeCount > 0) return 'pipe';
  if (semiCount > 0 && semiCount >= multiSpaceCount) return 'semicolon';
  if (multiSpaceCount > 0) return 'multi_space';
  return 'unknown';
}

function splitLineByFormat(line: string, format: QuickImportFormat): string[] {
  if (format === 'excel_tsv') return line.split('\t').map((c) => c.trim());
  if (format === 'pipe') return line.split('|').map((c) => c.trim());
  if (format === 'semicolon') return line.split(';').map((c) => c.trim());
  if (format === 'multi_space') return line.trim().split(/\s{2,}/).map((c) => c.trim());
  return [line.trim()];
}

function getFormatLabel(format: QuickImportFormat): string {
  if (format === 'excel_tsv') return 'Bảng Excel / Google Sheets (Tab)';
  if (format === 'multi_space') return 'Bảng phân tách nhiều dấu cách';
  if (format === 'pipe') return 'Dòng gạch đứng ( | )';
  if (format === 'semicolon') return 'Dòng dấu chấm phẩy ( ; )';
  return 'Chưa nhận diện định dạng cột';
}

function isCategoryValue(val: string): boolean {
  const n = stripAccents(val);
  return (
    n === 'chinh khoa' ||
    n === 'hoc them' ||
    n === 'tu hoc' ||
    n === 'co dinh' ||
    n === 'tang cuong' ||
    n === 'kem' ||
    n === 'official' ||
    n === 'extra' ||
    n === 'self_study' ||
    n === 'self study' ||
    n.includes('chinh khoa') ||
    n.includes('hoc them') ||
    n.includes('tu hoc')
  );
}

function detectHeaderRow(cells: string[][]): boolean {
  if (cells.length < 2) return false;
  const first = cells[0];
  let headerHits = 0;

  for (const col of first) {
    const n = stripAccents(col);
    if (
      n === 'thu' ||
      n === 'ngay' ||
      n === 'day' ||
      n === 'gio' ||
      n.includes('khung gio') ||
      n.includes('thoi gian') ||
      n === 'time' ||
      n === 'mon' ||
      n.includes('mon hoc') ||
      n.includes('ten buoi') ||
      n.includes('ten mon') ||
      n.includes('lop') ||
      n === 'subject' ||
      n === 'title' ||
      n === 'loai' ||
      n.includes('hinh thuc') ||
      n === 'type' ||
      n.includes('phong') ||
      n.includes('ghi chu') ||
      n.includes('giao vien') ||
      n === 'gv' ||
      n === 'room' ||
      n === 'note' ||
      n === 'teacher'
    ) {
      headerHits += 1;
    }
  }

  // Ensure first row doesn't actually look like a real schedule row with a valid time range
  const hasRealTimeRange = first.some((col) => parseTimeRange(col) !== null);
  return headerHits >= 2 && !hasRealTimeRange;
}

function inferColumnMapping(
  cells: string[][],
  columnCount: number,
  hasHeaderRow: boolean
): QuickImportColumnMapping {
  const mapping: QuickImportColumnMapping = {
    dayCol: -1,
    timeCol: -1,
    titleCol: -1,
    categoryCol: -1,
    locationCol: -1,
  };

  if (columnCount === 0) return mapping;

  // Step 1: Match header names if header row exists
  if (hasHeaderRow && cells.length > 0) {
    cells[0].forEach((header, idx) => {
      const n = stripAccents(header);
      if (mapping.dayCol === -1 && (n === 'thu' || n === 'ngay' || n === 'day' || n.includes('ngay hoc'))) {
        mapping.dayCol = idx;
      } else if (
        mapping.timeCol === -1 &&
        (n.includes('gio') || n.includes('thoi gian') || n === 'time' || n === 'ca')
      ) {
        mapping.timeCol = idx;
      } else if (
        mapping.titleCol === -1 &&
        (n.includes('mon') || n.includes('ten') || n.includes('subject') || n.includes('title') || n === 'lop')
      ) {
        mapping.titleCol = idx;
      } else if (
        mapping.categoryCol === -1 &&
        (n.includes('loai') || n.includes('hinh thuc') || n === 'type' || n === 'nhom')
      ) {
        mapping.categoryCol = idx;
      } else if (
        mapping.locationCol === -1 &&
        (n.includes('phong') || n.includes('ghi chu') || n.includes('giao vien') || n === 'gv' || n === 'room' || n === 'note' || n === 'teacher' || n.includes('link'))
      ) {
        mapping.locationCol = idx;
      }
    });
  }

  // Step 2: Content heuristics on data rows for any unmapped fields
  const dataRows = hasHeaderRow ? cells.slice(1, 10) : cells.slice(0, 10);
  if (dataRows.length > 0) {
    const dayScores = new Array(columnCount).fill(0);
    const timeScores = new Array(columnCount).fill(0);
    const catScores = new Array(columnCount).fill(0);

    for (const row of dataRows) {
      for (let c = 0; c < columnCount; c++) {
        const val = (row[c] ?? '').trim();
        if (!val) continue;
        if (parseVietnameseWeekday(val) !== null) dayScores[c] += 1;
        if (parseTimeRange(val) !== null) timeScores[c] += 1;
        if (isCategoryValue(val)) catScores[c] += 1;
      }
    }

    const used = new Set<number>(
      Object.values(mapping).filter((v) => v >= 0)
    );

    const pickBest = (scores: number[]) => {
      let bestIdx = -1;
      let bestScore = 0;
      scores.forEach((s, i) => {
        if (!used.has(i) && s > bestScore) {
          bestScore = s;
          bestIdx = i;
        }
      });
      return bestIdx;
    };

    if (mapping.dayCol === -1) {
      const idx = pickBest(dayScores);
      if (idx !== -1) {
        mapping.dayCol = idx;
        used.add(idx);
      }
    }
    if (mapping.timeCol === -1) {
      const idx = pickBest(timeScores);
      if (idx !== -1) {
        mapping.timeCol = idx;
        used.add(idx);
      }
    }
    if (mapping.categoryCol === -1) {
      const idx = pickBest(catScores);
      if (idx !== -1) {
        mapping.categoryCol = idx;
        used.add(idx);
      }
    }

    // Fallback positions for still-unmapped required columns
    if (mapping.dayCol === -1 && columnCount >= 1 && !used.has(0)) {
      mapping.dayCol = 0;
      used.add(0);
    }
    if (mapping.timeCol === -1) {
      for (let c = 0; c < columnCount; c++) {
        if (!used.has(c)) {
          mapping.timeCol = c;
          used.add(c);
          break;
        }
      }
    }
    if (mapping.titleCol === -1) {
      for (let c = 0; c < columnCount; c++) {
        if (!used.has(c)) {
          mapping.titleCol = c;
          used.add(c);
          break;
        }
      }
    }
    if (mapping.locationCol === -1) {
      for (let c = 0; c < columnCount; c++) {
        if (!used.has(c)) {
          mapping.locationCol = c;
          used.add(c);
          break;
        }
      }
    }
  }

  return mapping;
}

export function analyzeQuickImportText(rawText: string): QuickImportAnalysis {
  const splitLines = rawText.split(/\r?\n/);
  const rawLines: string[] = [];
  const lineNumbers: number[] = [];

  splitLines.forEach((line, idx) => {
    const trimmed = line.replace(/\r/g, '');
    if (trimmed.trim().length > 0) {
      rawLines.push(trimmed);
      lineNumbers.push(idx + 1);
    }
  });

  const format = detectImportFormat(rawLines);
  const cells = rawLines.map((line) => splitLineByFormat(line, format));
  const columnCount = cells.reduce((max, row) => Math.max(max, row.length), 0);
  const hasHeaderRow = columnCount >= 2 && detectHeaderRow(cells);
  const headerRow = hasHeaderRow ? cells[0] : [];
  const sampleRow = hasHeaderRow ? cells[1] ?? [] : cells[0] ?? [];
  const suggestedMapping = inferColumnMapping(cells, columnCount, hasHeaderRow);

  return {
    format,
    formatLabel: getFormatLabel(format),
    rawLines,
    lineNumbers,
    cells,
    columnCount,
    hasHeaderRow,
    headerRow,
    sampleRow,
    suggestedMapping,
  };
}

export function parseMappedQuickImportRows(
  analysis: QuickImportAnalysis,
  mapping: QuickImportColumnMapping,
  skipHeader: boolean,
  anchorDate: Date
): QuickImportRow[] {
  const weekDates = getWeekDates(anchorDate);
  const results: QuickImportRow[] = [];

  analysis.cells.forEach((cols, idx) => {
    if (skipHeader && idx === 0) return;
    const raw = analysis.rawLines[idx].trim();
    const lineNumber = analysis.lineNumbers[idx];

    if (cols.length < 3 && (mapping.dayCol < 0 || mapping.timeCol < 0 || mapping.titleCol < 0)) {
      results.push({
        lineNumber,
        raw,
        valid: false,
        error: 'Cần tối thiểu 3 cột: Thứ, Khung giờ, Tên/Môn',
      });
      return;
    }

    const dayRaw = mapping.dayCol >= 0 ? (cols[mapping.dayCol] ?? '').trim() : '';
    const timeRaw = mapping.timeCol >= 0 ? (cols[mapping.timeCol] ?? '').trim() : '';
    const titleRaw = mapping.titleCol >= 0 ? (cols[mapping.titleCol] ?? '').trim() : '';
    const catRaw = mapping.categoryCol >= 0 ? (cols[mapping.categoryCol] ?? '').trim() : '';
    const locRaw = mapping.locationCol >= 0 ? (cols[mapping.locationCol] ?? '').trim() : '';

    if (!dayRaw && !timeRaw && !titleRaw) {
      results.push({
        lineNumber,
        raw,
        valid: false,
        error: 'Chưa ánh xạ đúng các cột bắt buộc (Ngày, Giờ, Tên/Môn)',
      });
      return;
    }

    const dayIndex = parseVietnameseWeekday(dayRaw);
    if (dayIndex === null) {
      results.push({
        lineNumber,
        raw,
        valid: false,
        error: `Không nhận diện được ngày "${dayRaw || '(trống)'}" (vd: T2, Thứ 2, Mon, CN)`,
      });
      return;
    }

    const range = parseTimeRange(timeRaw);
    if (!range) {
      results.push({
        lineNumber,
        raw,
        valid: false,
        error: `Khung giờ "${timeRaw || '(trống)'}" không hợp lệ (vd: 07:30-09:00)`,
      });
      return;
    }

    if (!titleRaw) {
      results.push({
        lineNumber,
        raw,
        valid: false,
        error: 'Thiếu tên môn học hoặc tên buổi',
      });
      return;
    }

    const { category, layer } = parseCategoryToken(catRaw || undefined, titleRaw);
    const location = locRaw || undefined;
    const dateISO = formatISODate(weekDates[dayIndex]);

    results.push({
      lineNumber,
      raw,
      valid: true,
      dayIndex,
      dateISO,
      startTime: range.start,
      endTime: range.end,
      title: titleRaw,
      subject: inferSubject(titleRaw),
      category,
      layer,
      location,
    });
  });

  return results;
}

export function parseQuickScheduleText(
  rawText: string,
  anchorDate: Date
): QuickImportRow[] {
  const analysis = analyzeQuickImportText(rawText);
  return parseMappedQuickImportRows(
    analysis,
    analysis.suggestedMapping,
    analysis.hasHeaderRow,
    anchorDate
  );
}

function timeRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return (
    timeToMinutes(aStart) < timeToMinutes(bEnd) &&
    timeToMinutes(aEnd) > timeToMinutes(bStart)
  );
}

export function annotateQuickImportConflicts(
  rows: QuickImportRow[],
  existingEvents: ScheduleEvent[],
  activeRole: WorkspaceRole
): QuickImportRow[] {
  const roleEvents = existingEvents.filter((e) => e.roles.includes(activeRole));
  return rows.map((row, idx) => {
    if (!row.valid || !row.dateISO || !row.startTime || !row.endTime) {
      return row;
    }

    const warnings: string[] = [];

    const existingMatch = roleEvents.find(
      (ev) =>
        ev.date === row.dateISO &&
        timeRangesOverlap(row.startTime!, row.endTime!, ev.startTime, ev.endTime)
    );
    if (existingMatch) {
      warnings.push(
        `Trùng với "${existingMatch.title}" (${existingMatch.startTime}–${existingMatch.endTime})`
      );
    }

    const batchMatch = rows.find(
      (other, otherIdx) =>
        otherIdx !== idx &&
        other.valid &&
        other.dateISO === row.dateISO &&
        other.startTime &&
        other.endTime &&
        timeRangesOverlap(row.startTime!, row.endTime!, other.startTime, other.endTime)
    );
    if (batchMatch) {
      warnings.push(`Trùng dòng ${batchMatch.lineNumber} (${batchMatch.title})`);
    }

    return {
      ...row,
      conflictWarning: warnings.length > 0 ? warnings.join('; ') : undefined,
    };
  });
}

export function buildEventsFromQuickImport(
  rows: QuickImportRow[],
  activeRole: WorkspaceRole,
  repeatWeekly: boolean,
  repeatWeeks: number,
  billableForClasses = true,
  activePreset?: ThemePresetId | null
): ScheduleEvent[] {
  const validRows = rows.filter((r) => r.valid && r.dateISO && r.startTime && r.endTime && r.title);
  const weeks = repeatWeekly ? Math.max(2, Math.min(16, repeatWeeks)) : 1;
  const created: ScheduleEvent[] = [];
  const batchStamp = Date.now();

  validRows.forEach((row, idx) => {
    const isStudy = row.layer === 'study_block';
    const seriesId = repeatWeekly ? `qimp_series_${batchStamp}_${idx}` : undefined;
    const baseParts = row.dateISO!.split('-').map(Number);
    const baseDate = new Date(baseParts[0], baseParts[1] - 1, baseParts[2]);
    const color: EventColor = getPresetDefaultColor(activePreset, row.layer!, row.category!);

    for (let w = 0; w < weeks; w++) {
      const targetDate = w === 0 ? row.dateISO! : formatISODate(addDays(baseDate, w * 7));
      created.push({
        id: `qimp_${batchStamp}_${idx}_w${w}_${Math.random().toString(36).slice(2, 6)}`,
        title: row.title!,
        subject: row.subject || 'Tổng hợp',
        layer: row.layer!,
        category: row.category!,
        color,
        date: targetDate,
        startTime: row.startTime!,
        endTime: row.endTime!,
        location: row.location,
        goal: isStudy ? row.title! : undefined,
        seriesId,
        billable: !isStudy && activeRole !== 'student' ? billableForClasses : false,
        sessionAttendance: !isStudy && activeRole !== 'student' ? 'unmarked' : undefined,
        studentProgressStatus: 'pending',
        completed: false,
        classFormat: isStudy
          ? 'personal'
          : activeRole === 'freelance'
          ? 'one_on_one'
          : activeRole === 'student'
          ? 'school'
          : 'center_group',
        roles: [activeRole],
      });
    }
  });

  return created;
}

// --- 3. Shareable Read-Only Timetable & Zalo/Messenger Summary ---

export interface SharedPublicEvent {
  id: string;
  title: string;
  subject: string;
  layer: EventLayer;
  category: ScheduleCategory;
  color?: EventColor;
  customColor?: string;
  sticker?: string;
  date: string;
  startTime: string;
  endTime: string;
  location?: string;
  goal?: string;
  homework?: string;
}

export interface SharedSchedulePayload {
  v: 1;
  slug?: string;
  label: string;
  weekStartISO: string; // Monday YYYY-MM-DD
  events: SharedPublicEvent[];
  options?: {
    showClassOrTeacher?: boolean;
    showHomeworkAndGoal?: boolean;
    keepBackgroundAndGlass?: boolean;
    includeCancelled?: boolean;
  };
}

export function sanitizeEventForShare(
  event: ScheduleEvent,
  options: { showClassOrTeacher?: boolean; showHomeworkAndGoal?: boolean } = {}
): SharedPublicEvent {
  const showClass = options.showClassOrTeacher !== false;
  const showHw = options.showHomeworkAndGoal !== false;
  const isStudy = event.layer === 'study_block';
  return {
    id: event.id,
    title: showClass ? event.title : isStudy ? 'Tự học' : event.subject || 'Buổi học',
    subject: event.subject,
    layer: event.layer,
    category: event.category,
    color: event.color,
    customColor: event.customColor,
    sticker: event.sticker,
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    location: showClass ? event.location : undefined,
    goal: showHw ? event.goal : undefined,
    homework: showHw ? event.homework : undefined,
  };
}

export function sharedEventToScheduleEvent(ev: SharedPublicEvent): ScheduleEvent {
  return {
    id: ev.id,
    title: ev.title,
    subject: ev.subject,
    layer: ev.layer,
    category: ev.category,
    color: ev.color,
    customColor: ev.customColor,
    sticker: ev.sticker,
    date: ev.date,
    startTime: ev.startTime,
    endTime: ev.endTime,
    location: ev.location,
    goal: ev.goal,
    homework: ev.homework,
    classFormat: ev.layer === 'study_block' ? 'personal' : 'school',
    roles: ['student'],
    billable: false,
  };
}

export function buildSharePayload(
  events: ScheduleEvent[],
  weekDates: Date[],
  label: string,
  options?: {
    slug?: string;
    showClassOrTeacher?: boolean;
    showHomeworkAndGoal?: boolean;
    keepBackgroundAndGlass?: boolean;
    includeCancelled?: boolean;
  }
): SharedSchedulePayload {
  const weekSet = new Set(weekDates.map((d) => formatISODate(d)));
  const includeCancelled = Boolean(options?.includeCancelled);
  const weekEvents = events
    .filter((e) => {
      if (!weekSet.has(e.date)) return false;
      if (!includeCancelled && e.sessionAttendance === 'cancelled') return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .map((ev) => sanitizeEventForShare(ev, options));

  return {
    v: 1,
    ...(options?.slug ? { slug: options.slug } : {}),
    label,
    weekStartISO: formatISODate(weekDates[0]),
    events: weekEvents,
    ...(options
      ? {
          options: {
            showClassOrTeacher: options.showClassOrTeacher !== false,
            showHomeworkAndGoal: options.showHomeworkAndGoal !== false,
            keepBackgroundAndGlass: options.keepBackgroundAndGlass !== false,
            includeCancelled,
          },
        }
      : {}),
  };
}

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSharePayload(payload: SharedSchedulePayload): string {
  return utf8ToBase64Url(JSON.stringify(payload));
}

export function decodeSharePayload(encoded: string): SharedSchedulePayload | null {
  try {
    const json = base64UrlToUtf8(encoded);
    const parsed = JSON.parse(json) as Partial<SharedSchedulePayload>;
    if (
      !parsed ||
      parsed.v !== 1 ||
      typeof parsed.weekStartISO !== 'string' ||
      !ISO_DATE_RE.test(parsed.weekStartISO) ||
      !Array.isArray(parsed.events)
    ) {
      return null;
    }

    const cleanEvents: SharedPublicEvent[] = [];
    for (const ev of parsed.events) {
      if (
        ev &&
        typeof ev === 'object' &&
        isSafeString(ev.title) &&
        isSafeString(ev.date) &&
        ISO_DATE_RE.test(ev.date) &&
        isSafeString(ev.startTime) &&
        TIME_RE.test(ev.startTime) &&
        isSafeString(ev.endTime) &&
        TIME_RE.test(ev.endTime)
      ) {
        cleanEvents.push({
          id: isSafeString(ev.id) ? ev.id : `sh_${cleanEvents.length}`,
          title: ev.title,
          subject: isSafeString(ev.subject) ? ev.subject : ev.title,
          layer: VALID_LAYERS.includes(ev.layer) ? ev.layer : 'class_session',
          category: VALID_CATEGORIES.includes(ev.category) ? ev.category : 'official',
          color: ev.color && VALID_COLORS.includes(ev.color) ? ev.color : undefined,
          customColor:
            isSafeString(ev.customColor) && /^#[0-9a-fA-F]{6}$/.test(ev.customColor)
              ? ev.customColor
              : undefined,
          sticker: isSafeString(ev.sticker) ? ev.sticker : undefined,
          date: ev.date,
          startTime: ev.startTime,
          endTime: ev.endTime,
          location: isSafeString(ev.location) ? ev.location : undefined,
          goal: isSafeString(ev.goal) ? ev.goal : undefined,
          homework: isSafeString(ev.homework) ? ev.homework : undefined,
        });
      }
    }

    return {
      v: 1,
      ...(isSafeString(parsed.slug) && parsed.slug.trim() ? { slug: parsed.slug.trim() } : {}),
      label: isSafeString(parsed.label) ? parsed.label : 'Thời khóa biểu chia sẻ',
      weekStartISO: parsed.weekStartISO,
      events: cleanEvents,
      ...(parsed.options && typeof parsed.options === 'object'
        ? {
            options: {
              showClassOrTeacher: parsed.options.showClassOrTeacher !== false,
              showHomeworkAndGoal: parsed.options.showHomeworkAndGoal !== false,
              keepBackgroundAndGlass: parsed.options.keepBackgroundAndGlass !== false,
              includeCancelled: Boolean(parsed.options.includeCancelled),
            },
          }
        : {}),
    };
  } catch {
    return null;
  }
}

export function formatWeeklyShareText(
  events: ScheduleEvent[],
  weekDates: Date[],
  rangeLabel: string,
  options: {
    showClassOrTeacher?: boolean;
    showHomeworkAndGoal?: boolean;
    includeCancelled?: boolean;
  } = {}
): string {
  const showClass = options.showClassOrTeacher !== false;
  const showHw = options.showHomeworkAndGoal !== false;
  const includeCancelled = Boolean(options.includeCancelled);

  const lines: string[] = [`THỜI KHÓA BIỂU TUẦN (${rangeLabel})`, ''];
  let totalCount = 0;

  weekDates.forEach((date, idx) => {
    const iso = formatISODate(date);
    const dayEvents = events
      .filter((e) => {
        if (e.date !== iso) return false;
        if (!includeCancelled && e.sessionAttendance === 'cancelled') return false;
        return true;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    if (dayEvents.length === 0) return;

    lines.push(`${WEEKDAY_FULL_LABELS[idx]} (${formatShortDate(date)}):`);
    for (const ev of dayEvents) {
      totalCount += 1;
      const isCancelled = ev.sessionAttendance === 'cancelled';
      const tag =
        ev.layer === 'study_block'
          ? ' [Tự học]'
          : isCancelled
          ? ' [Đã hủy]'
          : '';
      const titleText = showClass
        ? ev.title
        : ev.layer === 'study_block'
        ? 'Tự học'
        : ev.subject || 'Buổi học';
      const loc = showClass && ev.location ? ` · ${ev.location}` : '';
      lines.push(`- ${ev.startTime}–${ev.endTime}: ${titleText}${tag}${loc}`);
      if (showHw) {
        if (ev.homework && ev.homework.trim()) {
          lines.push(`  Bài tập: ${ev.homework.trim()}`);
        } else if (
          ev.layer === 'study_block' &&
          ev.goal &&
          ev.goal.trim() &&
          ev.goal.trim() !== ev.title.trim()
        ) {
          lines.push(`  Mục tiêu: ${ev.goal.trim()}`);
        }
      }
    }
    lines.push('');
  });

  if (totalCount === 0) {
    lines.push('Tuần này chưa có buổi học nào.');
  } else {
    lines.push(`Tổng cộng: ${totalCount} buổi.`);
  }

  return lines.join('\n').trim();
}
