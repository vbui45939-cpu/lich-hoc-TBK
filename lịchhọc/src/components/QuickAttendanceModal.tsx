import { useEffect, useMemo } from 'react';
import { CalendarClock, Check, Flame, SkipForward, X } from 'lucide-react';
import {
  SESSION_ATTENDANCE_META,
  SESSION_ATTENDANCE_ORDER,
  STUDENT_PROGRESS_META,
  WEEKDAY_SHORT_LABELS,
  formatShortDate,
  parseISODate,
  resolveSessionAttendance,
  resolveStudentProgress,
} from '../engine/scheduleEngine';
import type {
  RoleConfig,
  ScheduleEvent,
  SessionAttendanceStatus,
  StudentProgressStatus,
  StudentWeekSummary,
  WorkspaceRole,
} from '../types/schedule';

interface QuickAttendanceModalProps {
  open: boolean;
  activeRole: WorkspaceRole;
  roleConfig: RoleConfig;
  events: ScheduleEvent[]; // events in current visible range (role-filtered)
  rangeTitle: string;
  hideCancelled: boolean;
  studentSummary: StudentWeekSummary;
  onToggleHideCancelled: () => void;
  onClose: () => void;
  onUpdateSessionAttendance: (eventId: string, status: SessionAttendanceStatus) => void;
  onUpdateStudentProgress: (eventId: string, status: StudentProgressStatus) => void;
  onSelectEvent: (event: ScheduleEvent) => void;
}

function formatDayBadge(dateISO: string): string {
  const d = parseISODate(dateISO);
  const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
  return `${WEEKDAY_SHORT_LABELS[idx]}, ${formatShortDate(d)}`;
}

export function QuickAttendanceModal({
  open,
  activeRole,
  roleConfig,
  events,
  rangeTitle,
  hideCancelled,
  studentSummary,
  onToggleHideCancelled,
  onClose,
  onUpdateSessionAttendance,
  onUpdateStudentProgress,
  onSelectEvent,
}: QuickAttendanceModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const isStudent = activeRole === 'student';

  const scopedList = useMemo(() => {
    if (isStudent) return events;
    return events.filter((e) => e.layer === 'class_session');
  }, [events, isStudent]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isStudent ? 'Tiến độ học tập' : 'Điểm danh nhanh'}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 max-h-[88vh] flex flex-col overflow-hidden shadow-xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">
              {isStudent ? 'Đánh dấu tiến độ học tập' : 'Điểm danh nhanh buổi học'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {roleConfig.label} · {rangeTitle} ({scopedList.length}{' '}
              {isStudent ? 'khối học' : 'buổi dạy'})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contextual sub-bar */}
        {isStudent ? (
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap text-xs">
            <span className="text-slate-700 tabular-nums">
              Tuần này:{' '}
              <strong className="text-slate-900">
                {studentSummary.done}/{studentSummary.total}
              </strong>{' '}
              hoàn thành
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800 tabular-nums">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              Chuỗi học liên tiếp: {studentSummary.streakDays} ngày
            </span>
          </div>
        ) : (
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap text-xs">
            <span className="text-slate-600">
              Chọn trạng thái cho từng buổi học — tự động lưu vào lịch.
            </span>
            <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={hideCancelled}
                onChange={onToggleHideCancelled}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
              />
              Ẩn buổi đã hủy trên lưới
            </label>
          </div>
        )}

        {/* Session list */}
        <div className="flex-1 overflow-y-auto calendar-scroll divide-y divide-slate-100">
          {scopedList.length === 0 ? (
            <div className="py-12 px-5 text-center text-sm text-slate-500">
              Không có {isStudent ? 'khối học' : 'buổi dạy'} nào trong khoảng thời gian này.
            </div>
          ) : (
            scopedList.map((ev) => {
              const attStatus = resolveSessionAttendance(ev);
              const progStatus = resolveStudentProgress(ev);
              const isCancelled = !isStudent && attStatus === 'cancelled';

              return (
                <div
                  key={ev.id}
                  className={`px-5 py-3.5 flex flex-col gap-2.5 transition-colors hover:bg-slate-50/70 ${
                    isCancelled ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectEvent(ev);
                      }}
                      className="min-w-0 flex-1 text-left group"
                    >
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono tabular-nums">
                        <span className="font-sans font-medium text-slate-600">
                          {formatDayBadge(ev.date)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {ev.startTime}–{ev.endTime}
                        </span>
                      </div>
                      <div
                        className={`text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors mt-0.5 truncate ${
                          isCancelled || (isStudent && progStatus === 'skipped')
                            ? 'line-through'
                            : ''
                        }`}
                      >
                        {ev.title}
                      </div>
                    </button>

                    {!isStudent && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 mt-0.5`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${SESSION_ATTENDANCE_META[attStatus].dotClass}`}
                        />
                        <span className="text-slate-600">
                          {SESSION_ATTENDANCE_META[attStatus].label}
                        </span>
                      </span>
                    )}

                    {isStudent && progStatus !== 'pending' && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 mt-0.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${STUDENT_PROGRESS_META[progStatus].dotClass}`}
                        />
                        <span className="text-slate-600">
                          {STUDENT_PROGRESS_META[progStatus].label}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Status controls */}
                  {isStudent ? (
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStudentProgress(
                            ev.id,
                            progStatus === 'done' ? 'pending' : 'done'
                          )
                        }
                        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                          progStatus === 'done'
                            ? STUDENT_PROGRESS_META.done.activeBtnClass
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Hoàn thành
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStudentProgress(
                            ev.id,
                            progStatus === 'rescheduled' ? 'pending' : 'rescheduled'
                          )
                        }
                        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                          progStatus === 'rescheduled'
                            ? STUDENT_PROGRESS_META.rescheduled.activeBtnClass
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-900'
                        }`}
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        Dời lịch
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStudentProgress(
                            ev.id,
                            progStatus === 'skipped' ? 'pending' : 'skipped'
                          )
                        }
                        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                          progStatus === 'skipped'
                            ? STUDENT_PROGRESS_META.skipped.activeBtnClass
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                        Bỏ qua
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {SESSION_ATTENDANCE_ORDER.map((status) => {
                        const meta = SESSION_ATTENDANCE_META[status];
                        const active = attStatus === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() => onUpdateSessionAttendance(ev.id, status)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                              active
                                ? meta.activeBtnClass
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {!active && (
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`}
                              />
                            )}
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 rounded-lg transition-colors"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
