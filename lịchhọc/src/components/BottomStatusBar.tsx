import { CheckCircle2, Eye, EyeOff, Flame } from 'lucide-react';
import {
  SESSION_ATTENDANCE_META,
  SESSION_ATTENDANCE_ORDER,
} from '../engine/scheduleEngine';
import type {
  AttendanceCounts,
  StudentWeekSummary,
  WorkspaceRole,
} from '../types/schedule';

interface BottomStatusBarProps {
  activeRole: WorkspaceRole;
  attendanceCounts: AttendanceCounts;
  hideCancelled: boolean;
  onToggleHideCancelled: () => void;
  studentSummary: StudentWeekSummary;
}

export function BottomStatusBar({
  activeRole,
  attendanceCounts,
  hideCancelled,
  onToggleHideCancelled,
  studentSummary,
}: BottomStatusBarProps) {
  if (activeRole === 'student') {
    const percent =
      studentSummary.total > 0
        ? Math.round((studentSummary.done / studentSummary.total) * 100)
        : 0;

    return (
      <footer className="theme-card border rounded-2xl shadow-sm px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 min-w-0 flex-1">
          {/* Weekly completed count + thin progress bar */}
          <div className="flex items-center gap-3 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="min-w-0 flex-1 sm:flex-none">
              <div className="text-xs theme-text-muted tabular-nums whitespace-nowrap">
                Hoàn thành tuần này:{' '}
                <strong className="theme-text font-semibold">
                  {studentSummary.done}/{studentSummary.total} buổi
                </strong>{' '}
                <span className="opacity-70">({percent}%)</span>
              </div>
              <div className="w-full sm:w-44 h-1.5 bg-slate-500/20 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-200"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Inline secondary progress counts */}
          <div className="flex items-center gap-3 text-xs theme-text-muted tabular-nums">
            <span>Dời lịch: {studentSummary.rescheduled}</span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span>Bỏ qua: {studentSummary.skipped}</span>
          </div>
        </div>

        {/* Streak indicator */}
        <div className="flex items-center gap-2.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-[var(--theme-border)] shrink-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="leading-tight">
            <div className="text-xs font-bold theme-text tabular-nums">
              Streak {studentSummary.streakDays} ngày
            </div>
            <div className="text-[11px] theme-text-muted">
              {studentSummary.streakDays === 0
                ? 'Hoàn thành 1 buổi để bắt đầu'
                : studentSummary.completedToday
                ? 'Đã giữ chuỗi hôm nay'
                : 'Học thêm hôm nay để giữ chuỗi'}
            </div>
          </div>
        </div>
      </footer>
    );
  }

  // Teacher modes: Center / Tutor & Freelance
  return (
    <footer className="theme-card border rounded-2xl shadow-sm px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
      {/* 5-state attendance color legend with live counts */}
      <div className="flex items-center justify-center md:justify-start flex-wrap gap-x-4 gap-y-2 text-xs theme-text">
        {SESSION_ATTENDANCE_ORDER.map((status) => {
          const meta = SESSION_ATTENDANCE_META[status];
          const count = attendanceCounts[status];
          return (
            <div
              key={status}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
                status === 'cancelled' && hideCancelled ? 'opacity-50' : ''
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} />
              <span>{meta.label}</span>
              <span className="font-mono text-[11px] theme-text-muted tabular-nums">
                ({count})
              </span>
            </div>
          );
        })}
      </div>

      {/* Hide cancelled toggle */}
      <button
        type="button"
        onClick={onToggleHideCancelled}
        aria-pressed={hideCancelled}
        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          hideCancelled
            ? 'theme-accent-btn border-transparent shadow-xs'
            : 'theme-soft theme-text hover:opacity-90'
        }`}
      >
        {hideCancelled ? (
          <>
            <Eye className="w-3.5 h-3.5" />
            Đang ẩn buổi hủy ({attendanceCounts.cancelled})
          </>
        ) : (
          <>
            <EyeOff className="w-3.5 h-3.5" />
            Ẩn buổi đã hủy
          </>
        )}
      </button>
    </footer>
  );
}
