import { getEventDurationMinutes, resolveSessionAttendance } from './scheduleEngine';
import type {
  BankInfo,
  ScheduleEvent,
  TuitionLineItem,
  TuitionMonthlySummary,
  TuitionProfile,
  WorkspaceRole,
} from '../types/schedule';

export const DEFAULT_BANK_INFO: BankInfo = {
  bankName: 'Vietcombank',
  accountNumber: '0123456789',
  accountHolder: 'NGUYEN MINH KHOI',
};

export function buildDefaultTuitionProfiles(): TuitionProfile[] {
  return [
    {
      id: 'prof_toan12a',
      name: 'Toán 12A',
      classType: 'group',
      rateType: 'per_session',
      unitRate: 1200000,
      color: 'blue',
      matchKeyword: 'toán 12a',
      roles: ['center'],
      phoneOrParent: 'Phòng 204 · 6 học viên',
      notes: 'Lớp chính khóa sáng thứ 2 & thứ 6',
    },
    {
      id: 'prof_ielts65',
      name: 'Luyện thi IELTS 6.5',
      classType: 'group',
      rateType: 'per_session',
      unitRate: 1000000,
      color: 'sky',
      matchKeyword: 'ielts 6.5',
      roles: ['center'],
      phoneOrParent: 'Phòng 102 · 5 học viên',
      notes: 'Lớp tăng cường buổi tối',
    },
    {
      id: 'prof_van11',
      name: 'Ngữ văn 11',
      classType: 'group',
      rateType: 'per_hour',
      unitRate: 600000,
      color: 'indigo',
      matchKeyword: 'ngữ văn 11',
      roles: ['center'],
      phoneOrParent: 'Phòng 301 · 4 học viên',
    },
    {
      id: 'prof_ly12',
      name: 'Vật lý 12',
      classType: 'group',
      rateType: 'per_session',
      unitRate: 1000000,
      color: 'teal',
      matchKeyword: 'vật lý 12',
      roles: ['center'],
      phoneOrParent: 'Phòng 204 · 5 học viên',
    },
    {
      id: 'prof_hoa11',
      name: 'Hóa học 11',
      classType: 'group',
      rateType: 'per_session',
      unitRate: 880000,
      color: 'slate',
      matchKeyword: 'hóa học 11',
      roles: ['center'],
      phoneOrParent: 'Phòng Lab 02 · 4 học viên',
    },
    {
      id: 'prof_baongoc',
      name: 'Bảo Ngọc · Tiếng Anh',
      classType: 'one_on_one',
      rateType: 'per_session',
      unitRate: 350000,
      color: 'blue',
      matchKeyword: 'bảo ngọc',
      roles: ['freelance'],
      phoneOrParent: 'PH: 0903 456 789',
      notes: 'Học online qua Zoom chiều T2 & T7',
    },
    {
      id: 'prof_giakhiem',
      name: 'Gia Khiêm · Tiếng Anh',
      classType: 'one_on_one',
      rateType: 'per_hour',
      unitRate: 250000,
      color: 'sky',
      matchKeyword: 'gia khiêm',
      roles: ['freelance'],
      phoneOrParent: 'PH: 0912 889 234',
    },
    {
      id: 'prof_minhquan',
      name: 'Minh Quân · Python',
      classType: 'one_on_one',
      rateType: 'per_hour',
      unitRate: 280000,
      color: 'indigo',
      matchKeyword: 'minh quân',
      roles: ['freelance'],
      phoneOrParent: 'PH: 0987 112 345',
    },
    {
      id: 'prof_toan9',
      name: 'Nhóm nhỏ Toán 9',
      classType: 'group',
      rateType: 'per_session',
      unitRate: 540000,
      color: 'teal',
      matchKeyword: 'toán 9',
      roles: ['center', 'freelance'],
      phoneOrParent: '3 học viên · Phú Nhuận',
    },
    {
      id: 'prof_nhomly12',
      name: 'Nhóm nhỏ Lý 12',
      classType: 'group',
      rateType: 'per_session',
      unitRate: 420000,
      color: 'amber',
      matchKeyword: 'nhóm nhỏ lý 12',
      roles: ['center', 'freelance'],
      phoneOrParent: '2 học viên · Google Meet',
    },
  ];
}

export function normalizeTextForMatch(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function removeVietnameseAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function buildInvoiceKey(profileId: string, monthKey: string): string {
  return `${profileId}_${monthKey}`;
}

export function buildInvoiceCode(profile: TuitionProfile, monthKey: string): string {
  const compactMonth = monthKey.replace('-', '');
  const shortId = profile.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
  return `HP-${compactMonth}-${shortId}`;
}

export function buildTransferNote(profile: TuitionProfile, monthKey: string): string {
  const [, month] = monthKey.split('-');
  const cleanName = removeVietnameseAccents(profile.name).slice(0, 26);
  return `HP T${Number(month)} ${cleanName}`;
}

export function matchEventToProfile(
  event: ScheduleEvent,
  profile: TuitionProfile
): boolean {
  const normalizedTitle = normalizeTextForMatch(event.title);
  const keyword = profile.matchKeyword?.trim() || profile.name;
  const normalizedKeyword = normalizeTextForMatch(keyword);
  if (!normalizedKeyword) return false;
  if (normalizedTitle.includes(normalizedKeyword)) return true;

  // Fallback: match main name segment before "·"
  const primaryName = normalizeTextForMatch(profile.name.split('·')[0] || '');
  if (primaryName.length >= 4 && normalizedTitle.includes(primaryName)) {
    return true;
  }
  return false;
}

export function calculateSessionAmount(
  profile: TuitionProfile,
  durationMinutes: number
): number {
  if (profile.rateType === 'per_hour') {
    return Math.round((durationMinutes / 60) * profile.unitRate);
  }
  return Math.round(profile.unitRate);
}

/**
 * Automatically summarizes monthly tuition strictly from `class_session` events
 * that have `billable === true` and have already been marked for attendance
 * (excluding `cancelled` and `unmarked`; optionally charging `unexcused`).
 */
export function computeMonthlyTuitionSummaries(
  events: ScheduleEvent[],
  profiles: TuitionProfile[],
  role: WorkspaceRole,
  monthKey: string,
  chargeUnexcused: boolean,
  invoicePaidMap: Record<string, boolean>
): TuitionMonthlySummary[] {
  const scopedProfiles = profiles.filter((p) => p.roles.includes(role));
  const scopedEvents = events
    .filter((ev) => {
      if (!ev.roles.includes(role)) return false;
      if (ev.layer !== 'class_session') return false;
      if (ev.billable !== true) return false;
      if (!ev.date.startsWith(monthKey)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.startTime.localeCompare(b.startTime);
    });

  // Prevent double-counting an event across multiple profiles
  const claimedEventIds = new Set<string>();

  return scopedProfiles.map((profile) => {
    const matchedEvents = scopedEvents.filter((ev) => {
      if (claimedEventIds.has(ev.id)) return false;
      if (matchEventToProfile(ev, profile)) {
        claimedEventIds.add(ev.id);
        return true;
      }
      return false;
    });

    const items: TuitionLineItem[] = [];
    let presentCount = 0;
    let excusedCount = 0;
    let unexcusedCount = 0;
    let cancelledExcludedCount = 0;
    let unmarkedExcludedCount = 0;
    let chargedSessionCount = 0;
    let billableMinutes = 0;
    let totalAmount = 0;
    let allChargedEventsPaid = true;

    for (const ev of matchedEvents) {
      const attendance = resolveSessionAttendance(ev);

      if (attendance === 'cancelled') {
        cancelledExcludedCount += 1;
        continue;
      }
      if (attendance === 'unmarked') {
        unmarkedExcludedCount += 1;
        continue;
      }

      const durationMinutes = getEventDurationMinutes(ev);
      const baseAmount = calculateSessionAmount(profile, durationMinutes);

      let charged = false;
      let amount = 0;

      if (attendance === 'present') {
        presentCount += 1;
        charged = true;
        amount = baseAmount;
      } else if (attendance === 'excused') {
        excusedCount += 1;
        charged = false;
        amount = 0;
      } else if (attendance === 'unexcused') {
        unexcusedCount += 1;
        if (chargeUnexcused) {
          charged = true;
          amount = baseAmount;
        }
      }

      if (charged) {
        chargedSessionCount += 1;
        billableMinutes += durationMinutes;
        totalAmount += amount;
        if (!ev.tuitionPaid) {
          allChargedEventsPaid = false;
        }
      }

      items.push({
        eventId: ev.id,
        date: ev.date,
        startTime: ev.startTime,
        endTime: ev.endTime,
        title: ev.title,
        durationMinutes,
        attendance,
        amount,
        charged,
      });
    }

    const invoiceKey = buildInvoiceKey(profile.id, monthKey);
    const hasExplicitPaid = Object.prototype.hasOwnProperty.call(
      invoicePaidMap,
      invoiceKey
    );
    const paid = hasExplicitPaid
      ? Boolean(invoicePaidMap[invoiceKey])
      : chargedSessionCount > 0 && allChargedEventsPaid;

    return {
      profile,
      monthKey,
      items,
      presentCount,
      excusedCount,
      unexcusedCount,
      cancelledExcludedCount,
      unmarkedExcludedCount,
      chargedSessionCount,
      billableMinutes,
      totalAmount,
      paid,
    };
  });
}

// --- Pure CRUD Helpers ---

export function addTuitionProfile(
  profiles: TuitionProfile[],
  payload: Omit<TuitionProfile, 'id'>
): TuitionProfile[] {
  const newProfile: TuitionProfile = {
    ...payload,
    id: `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  };
  return [...profiles, newProfile];
}

export function updateTuitionProfile(
  profiles: TuitionProfile[],
  id: string,
  patch: Partial<TuitionProfile>
): TuitionProfile[] {
  return profiles.map((p) => (p.id === id ? { ...p, ...patch } : p));
}

export function deleteTuitionProfile(
  profiles: TuitionProfile[],
  id: string
): TuitionProfile[] {
  return profiles.filter((p) => p.id !== id);
}
