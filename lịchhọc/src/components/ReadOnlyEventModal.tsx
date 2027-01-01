import { useEffect } from 'react';
import { BookOpen, Clock, ExternalLink, MapPin, Target, X } from 'lucide-react';
import { StickerBadge } from './StickerBadge';
import {
  WEEKDAY_FULL_LABELS,
  getEventColorOption,
  parseISODate,
} from '../engine/scheduleEngine';
import type { ScheduleEvent } from '../types/schedule';

interface ReadOnlyEventModalProps {
  open: boolean;
  event: ScheduleEvent | null;
  showClassOrTeacher?: boolean;
  showHomeworkAndGoal?: boolean;
  onClose: () => void;
}

function isHttpUrl(value?: string): boolean {
  if (!value) return false;
  return /^https?:\/\/\S+/i.test(value.trim());
}

export function ReadOnlyEventModal({
  open,
  event,
  showClassOrTeacher = true,
  showHomeworkAndGoal = true,
  onClose,
}: ReadOnlyEventModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !event) return null;

  const isStudy = event.layer === 'study_block';
  const colorOpt = getEventColorOption(event);
  const parsedDate = parseISODate(event.date);
  const dayIdx = parsedDate.getDay() === 0 ? 6 : parsedDate.getDay() - 1;
  const dateLabel = `${WEEKDAY_FULL_LABELS[dayIdx]}, ${event.date.split('-').reverse().join('/')}`;
  const locationIsLink = isHttpUrl(event.location);
  const displayTitle = showClassOrTeacher
    ? event.title
    : isStudy
    ? 'Tự học'
    : event.subject || 'Buổi học';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col tn-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0 flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${colorOpt.swatchClass}`} />
              <span className="font-medium text-slate-700">
                {isStudy ? 'Khối tự học' : 'Buổi học'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="truncate">{event.subject}</span>
            </div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 leading-snug">
                {displayTitle}
              </h2>
              <StickerBadge
                emoji={event.sticker}
                customSticker={event.customSticker}
                sizeClass="text-xl"
                imgSizeClass="w-7 h-7"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4 text-sm text-slate-700">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-blue-700 shrink-0" />
            <div className="tabular-nums">
              <span className="font-mono font-semibold text-slate-900">
                {event.startTime} – {event.endTime}
              </span>
              <span className="text-slate-500 ml-2 text-xs">{dateLabel}</span>
            </div>
          </div>

          {showClassOrTeacher && event.location && (
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              {locationIsLink ? (
                <a
                  href={event.location.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 underline underline-offset-2 break-all text-xs font-medium"
                >
                  {event.location}
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              ) : (
                <span className="text-xs text-slate-700">{event.location}</span>
              )}
            </div>
          )}

          {showHomeworkAndGoal && isStudy && event.goal && (
            <div className="pt-3 border-t border-slate-100 flex items-start gap-2.5">
              <Target className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                  Mục tiêu buổi học
                </div>
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                  {event.goal}
                </p>
              </div>
            </div>
          )}

          {showHomeworkAndGoal && (
            <div className="pt-3 border-t border-slate-100 flex items-start gap-2.5">
              <BookOpen className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-slate-500 mb-0.5">
                  Bài tập về nhà
                </div>
                {event.homework && event.homework.trim() ? (
                  <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                    {event.homework.trim()}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    Không có bài tập đính kèm cho buổi này.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">Chế độ chỉ xem</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
