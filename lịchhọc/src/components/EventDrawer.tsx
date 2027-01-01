import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Clock,
  ExternalLink,
  ImagePlus,
  MapPin,
  Pencil,
  Repeat,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { compressAndSaveSticker } from '../storage/localStore';
import { StickerBadge } from './StickerBadge';
import {
  EVENT_COLOR_OPTIONS,
  EVENT_COLOR_ORDER,
  EVENT_STICKER_OPTIONS,
  SESSION_ATTENDANCE_META,
  SESSION_ATTENDANCE_ORDER,
  STUDENT_PROGRESS_META,
  addDays,
  buildCustomHexStyle,
  detectConflictsForEvent,
  formatISODate,
  formatVND,
  getEventColorOption,
  getSeriesCount,
  parseISODate,
  resolveEventColor,
  resolveSessionAttendance,
  resolveStudentProgress,
  timeToMinutes,
} from '../engine/scheduleEngine';
import {
  CARD_STYLE_META,
  CARD_STYLE_ORDER,
  getPresetConfig,
  getPresetSuggestedStickers,
} from '../engine/themePresets';
import type {
  AttendanceStatus,
  CardStyle,
  EventColor,
  RoleConfig,
  ScheduleEvent,
  SessionAttendanceStatus,
  StudentProgressStatus,
  ThemePresetId,
  WorkspaceRole,
} from '../types/schedule';

interface EventDrawerProps {
  open: boolean;
  event: ScheduleEvent | null;
  allEvents: ScheduleEvent[];
  activeRole: WorkspaceRole;
  roleConfig: RoleConfig;
  activePreset?: ThemePresetId | null;
  globalCardStyle?: CardStyle;
  onClose: () => void;
  onOpenFullEdit: (event: ScheduleEvent) => void;
  onQuickUpdate: (eventId: string, patch: Partial<ScheduleEvent>) => void;
  onDeleteSingle: (eventId: string) => void;
  onDeleteSeries: (seriesId: string) => void;
  onUpdateSessionAttendance: (eventId: string, status: SessionAttendanceStatus) => void;
  onUpdateStudentProgress: (eventId: string, status: StudentProgressStatus) => void;
  onUpdateStudentAttendance: (
    eventId: string,
    studentId: string,
    status: AttendanceStatus
  ) => void;
  onToggleStudentTuition: (eventId: string, studentId: string) => void;
  onToggleSessionTuition: (eventId: string) => void;
}

function isHttpUrl(value?: string): boolean {
  if (!value) return false;
  return /^https?:\/\/\S+/i.test(value.trim());
}

export function EventDrawer({
  open,
  event,
  allEvents,
  activeRole,
  roleConfig,
  activePreset = 'matcha',
  globalCardStyle = 'classic',
  onClose,
  onOpenFullEdit,
  onQuickUpdate,
  onDeleteSingle,
  onDeleteSeries,
  onUpdateSessionAttendance,
  onUpdateStudentProgress,
  onUpdateStudentAttendance,
  onToggleStudentTuition,
  onToggleSessionTuition,
}: EventDrawerProps) {
  const [quickEditing, setQuickEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Quick edit draft fields
  const [draftTitle, setDraftTitle] = useState('');
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [draftColor, setDraftColor] = useState<EventColor>('mint');
  const [draftCustomColor, setDraftCustomColor] = useState('');
  const [draftCardStyle, setDraftCardStyle] = useState<CardStyle | ''>('');
  const [draftSticker, setDraftSticker] = useState('');
  const [draftCustomSticker, setDraftCustomSticker] = useState('');
  const [draftCustomStickerId, setDraftCustomStickerId] = useState('');
  const [stickerUploading, setStickerUploading] = useState(false);
  const [stickerError, setStickerError] = useState('');
  const stickerInputRef = useRef<HTMLInputElement | null>(null);
  const [draftBillable, setDraftBillable] = useState(false);
  const [quickError, setQuickError] = useState('');

  // Auto-saved notes feedback
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!open || !event) return;
    setQuickEditing(false);
    setConfirmingDelete(false);
    setQuickError('');
    setDraftTitle(event.title);
    setDraftStart(event.startTime);
    setDraftEnd(event.endTime);
    setDraftLocation(event.location ?? '');
    setDraftColor(resolveEventColor(event));
    setDraftCustomColor(event.customColor ?? '');
    setDraftCardStyle(event.cardStyle ?? '');
    setDraftSticker(event.sticker ?? '');
    setDraftCustomSticker(event.customSticker ?? '');
    setDraftCustomStickerId(event.customStickerId ?? '');
    setStickerError('');
    setDraftBillable(Boolean(event.billable));
  }, [open, event?.id]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const conflicts = useMemo(() => {
    if (!event) return [];
    return detectConflictsForEvent(
      allEvents,
      {
        date: event.date,
        startTime: quickEditing ? draftStart : event.startTime,
        endTime: quickEditing ? draftEnd : event.endTime,
        roles: event.roles,
      },
      event.id
    );
  }, [allEvents, event, quickEditing, draftStart, draftEnd]);

  const seriesCount = useMemo(
    () => (event?.seriesId ? getSeriesCount(allEvents, event.seriesId) : 0),
    [allEvents, event?.seriesId]
  );

  if (!open || !event) return null;

  const isStudy = event.layer === 'study_block';
  const colorOpt = getEventColorOption(event);
  const isBillable = !isStudy && event.billable !== false;
  const presetConfig = getPresetConfig(activePreset);
  const suggestedStickers = getPresetSuggestedStickers(activePreset);

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1200);
  };

  const handleSaveQuickEdit = () => {
    if (!draftTitle.trim()) {
      setQuickError('Tên buổi học không được để trống.');
      return;
    }
    if (timeToMinutes(draftEnd) <= timeToMinutes(draftStart)) {
      setQuickError('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
      return;
    }
    setQuickError('');
    onQuickUpdate(event.id, {
      title: draftTitle.trim(),
      startTime: draftStart,
      endTime: draftEnd,
      location: draftLocation.trim() || undefined,
      color: draftColor,
      customColor: draftCustomColor || undefined,
      cardStyle: draftCardStyle || undefined,
      sticker: draftSticker || undefined,
      customSticker: draftCustomSticker || undefined,
      customStickerId: draftCustomSticker ? draftCustomStickerId || undefined : undefined,
      billable: !isStudy && activeRole !== 'student' ? draftBillable : false,
    });
    setQuickEditing(false);
    flashSaved();
  };

  const locationIsLink = isHttpUrl(event.location);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-stretch lg:justify-end bg-slate-900/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      {/* Right slide-over Drawer on desktop / Bottom sheet on mobile */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={event.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full lg:w-[440px] max-h-[88vh] lg:max-h-none lg:h-full bg-white rounded-t-2xl lg:rounded-none border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col overflow-hidden shadow-2xl tn-drawer-enter"
      >
        {/* Mobile bottom sheet drag handle */}
        <div className="lg:hidden flex justify-center pt-2 pb-1 bg-white">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Drawer Header */}
        <div
          style={buildCustomHexStyle(event.customColor, isStudy)}
          className={`px-5 py-4 flex items-start justify-between gap-3 border-b ${
            event.customColor
              ? isStudy
                ? 'border-b-[1.5px] border-dashed'
                : 'border-b'
              : isStudy
              ? `${colorOpt.dashedClass} border-x-0 border-t-0 rounded-none`
              : `${colorOpt.solidClass} border-x-0 border-t-0 rounded-none`
          }`}
        >
          <div className="min-w-0 flex-1">
            <div
              className={`flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs font-medium mb-1 ${
                event.customColor
                  ? 'opacity-80'
                  : isStudy
                  ? colorOpt.dashedTextMuted
                  : colorOpt.solidTextMuted
              }`}
            >
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                  event.customColor ? 'bg-white/70 text-slate-800' : colorOpt.badgeClass
                }`}
              >
                {isStudy ? 'Tự học' : roleConfig.categoryLabels[event.category]}
              </span>
              <span aria-hidden="true">·</span>
              <span>{event.subject}</span>
              {seriesCount > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Repeat className="w-3 h-3" />
                    Lặp ({seriesCount})
                  </span>
                </>
              )}
            </div>
            <div className="flex items-start gap-2.5">
              <h2 className="text-lg font-bold leading-snug flex-1 min-w-0">{event.title}</h2>
              <StickerBadge
                emoji={event.sticker}
                customSticker={event.customSticker}
                sizeClass="text-2xl mt-0.5"
                imgSizeClass="w-9 h-9 mt-0.5"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết"
            className="p-1.5 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-black/5 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto calendar-scroll p-5 flex flex-col gap-5">
          {/* Conflict Alert */}
          {conflicts.length > 0 && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-semibold">Đang trùng khung giờ</div>
                <div className="mt-0.5 leading-relaxed">
                  {conflicts
                    .map((c) => `${c.title} (${c.startTime}–${c.endTime})`)
                    .join(' · ')}
                </div>
              </div>
            </div>
          )}

          {/* Quick edit panel OR read-only metadata */}
          {quickEditing ? (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Sửa nhanh</span>
                <button
                  type="button"
                  onClick={() => onOpenFullEdit(event)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-800"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  Mở biểu mẫu đầy đủ
                </button>
              </div>

              <div>
                <label htmlFor="dr-title" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tên buổi học
                </label>
                <input
                  id="dr-title"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="dr-start" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Bắt đầu
                  </label>
                  <input
                    id="dr-start"
                    type="time"
                    value={draftStart}
                    onChange={(e) => setDraftStart(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="dr-end" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Kết thúc
                  </label>
                  <input
                    id="dr-end"
                    type="time"
                    value={draftEnd}
                    onChange={(e) => setDraftEnd(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="dr-loc" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Phòng / link học online
                </label>
                <input
                  id="dr-loc"
                  type="text"
                  value={draftLocation}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                />
              </div>

              {/* Pastel color picker + custom hex */}
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">Màu thẻ</span>
                  {draftCustomColor && (
                    <button
                      type="button"
                      onClick={() => setDraftCustomColor('')}
                      className="text-[10px] font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer"
                    >
                      Bỏ màu tùy ý
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {EVENT_COLOR_ORDER.map((cid) => {
                    const selected = !draftCustomColor && draftColor === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => {
                          setDraftColor(cid);
                          setDraftCustomColor('');
                        }}
                        title={EVENT_COLOR_OPTIONS[cid].label}
                        aria-label={`Màu ${EVENT_COLOR_OPTIONS[cid].label}`}
                        className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${
                          EVENT_COLOR_OPTIONS[cid].swatchClass
                        } ${selected ? 'ring-2 ring-offset-1 ring-slate-700' : 'opacity-90'}`}
                      >
                        {selected && (
                          <Check className="w-3 h-3 text-slate-800 stroke-[3]" />
                        )}
                      </button>
                    );
                  })}
                  <label
                    title="Chọn màu tùy ý"
                    className={`relative w-6 h-6 rounded-full flex items-center justify-center border border-slate-300 cursor-pointer overflow-hidden ${
                      draftCustomColor ? 'ring-2 ring-offset-1 ring-slate-700' : ''
                    }`}
                    style={{
                      background:
                        draftCustomColor ||
                        'conic-gradient(#f9a8d4, #fcd34d, #86efac, #93c5fd, #c4b5fd, #f9a8d4)',
                    }}
                  >
                    <input
                      type="color"
                      value={draftCustomColor || '#93c5fd'}
                      onChange={(e) => setDraftCustomColor(e.target.value)}
                      aria-label="Chọn màu tùy ý"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    {draftCustomColor ? (
                      <Check className="w-3 h-3 text-slate-800 stroke-[3]" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-white/90" />
                    )}
                  </label>
                </div>

                {/* Per-event card style override */}
                <div className="pt-1 flex flex-col gap-1">
                  <label htmlFor="dr-card-style" className="text-[11px] font-semibold text-slate-600">
                    Kiểu thẻ riêng
                  </label>
                  <select
                    id="dr-card-style"
                    value={draftCardStyle}
                    onChange={(e) => setDraftCardStyle(e.target.value as CardStyle | '')}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  >
                    <option value="">
                      Theo giao diện chung ({CARD_STYLE_META[globalCardStyle].shortLabel})
                    </option>
                    <option value="classic">{CARD_STYLE_META.classic.label}</option>
                    {CARD_STYLE_ORDER.map((cid) => (
                      <option key={cid} value={cid}>
                        {CARD_STYLE_META[cid].label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Compact sticker selector + custom upload */}
                <div className="pt-1 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">Sticker</span>
                    {(draftSticker || draftCustomSticker) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftSticker('');
                          setDraftCustomSticker('');
                          setStickerError('');
                        }}
                        className="text-[10px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Không dùng
                      </button>
                    )}
                  </div>
                  {suggestedStickers.length > 0 && presetConfig && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-[10px] text-slate-500 mr-0.5">
                        Gợi ý ({presetConfig.name}):
                      </span>
                      {suggestedStickers.map((emoji) => {
                        const active = !draftCustomSticker && draftSticker === emoji;
                        return (
                          <button
                            key={`dr_sug_${emoji}`}
                            type="button"
                            onClick={() => {
                              if (draftCustomSticker) {
                                setDraftCustomSticker('');
                                setDraftSticker(emoji);
                                setStickerError('');
                              } else {
                                setDraftSticker(active ? '' : emoji);
                              }
                            }}
                            className={`h-7 px-2 rounded-lg flex items-center justify-center text-sm border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent)]'
                                : 'bg-white border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="grid grid-cols-8 gap-1">
                    {EVENT_STICKER_OPTIONS.map((item) => {
                      const active = !draftCustomSticker && draftSticker === item.emoji;
                      return (
                        <button
                          key={item.emoji}
                          type="button"
                          title={item.label}
                          onClick={() => {
                            if (draftCustomSticker) {
                              setDraftCustomSticker('');
                              setDraftSticker(item.emoji);
                              setStickerError('');
                            } else {
                              setDraftSticker(active ? '' : item.emoji);
                            }
                          }}
                          className={`h-7 rounded-lg flex items-center justify-center text-sm border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent)]'
                              : 'bg-white border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {item.emoji}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    ref={stickerInputRef}
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setStickerUploading(true);
                      setStickerError('');
                      const res = await compressAndSaveSticker(file);
                      setStickerUploading(false);
                      if (!res.ok || !res.data) {
                        setStickerError(res.error || 'Không thể tải sticker.');
                        return;
                      }
                      setDraftCustomSticker(res.data.objectUrl);
                      setDraftCustomStickerId(res.data.stickerKey);
                    }}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    <button
                      type="button"
                      disabled={stickerUploading}
                      onClick={() => stickerInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-slate-300 bg-white hover:bg-[var(--theme-accent-soft)] hover:border-[var(--theme-accent)] text-[11px] font-semibold text-slate-700 cursor-pointer disabled:opacity-60"
                    >
                      <ImagePlus className="w-3 h-3 text-[var(--theme-accent)] shrink-0" />
                      {stickerUploading ? 'Đang nén...' : 'Tải sticker riêng'}
                    </button>

                    {draftCustomSticker && (
                      <div className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-lg bg-white border border-slate-200">
                        <img
                          src={draftCustomSticker}
                          alt="Sticker riêng"
                          className="w-5 h-5 object-contain rounded"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setDraftCustomSticker('');
                            setDraftCustomStickerId('');
                            setStickerError('');
                          }}
                          className="text-[10.5px] font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          Gỡ sticker riêng
                        </button>
                      </div>
                    )}
                  </div>
                  {stickerError && (
                    <p className="text-[10.5px] text-rose-600">{stickerError}</p>
                  )}
                </div>

                {!isStudy && activeRole !== 'student' && (
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={draftBillable}
                      onChange={(e) => setDraftBillable(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700"
                    />
                    Tính phí buổi này
                  </label>
                )}
              </div>

              {quickError && (
                <p className="text-xs font-medium text-rose-600">{quickError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setQuickEditing(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveQuickEdit}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 rounded-lg"
                >
                  Lưu nhanh
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 text-sm text-slate-700">
              <div className="flex items-center gap-2.5 tabular-nums">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  <span className="font-mono font-semibold text-slate-900">
                    {event.startTime} – {event.endTime}
                  </span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span>Ngày {event.date.split('-').reverse().join('/')}</span>
                </span>
              </div>

              {event.location && (
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  {locationIsLink ? (
                    <a
                      href={event.location.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 underline underline-offset-2 truncate"
                    >
                      <span className="truncate">{event.location}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ) : (
                    <span className="truncate">{event.location}</span>
                  )}
                </div>
              )}

              {roleConfig.showTuition && !isStudy && (
                <div className="text-xs text-slate-500 pl-6">
                  {isBillable ? 'Có tính phí (billable)' : 'Không tính phí'}
                </div>
              )}
            </div>
          )}

          {/* Student Mode: Done / Rescheduled / Skipped controls for EVERY block */}
          {activeRole === 'student' && (() => {
            const progStatus = resolveStudentProgress(event);
            return (
              <section className="pt-4 border-t border-slate-200 flex flex-col gap-2.5">
                {event.goal && (
                  <p className="text-sm text-slate-800 leading-relaxed">
                    <span className="text-xs font-semibold text-slate-500 block mb-0.5">
                      Mục tiêu ngắn
                    </span>
                    {event.goal}
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-500">
                    Trạng thái học tập
                  </h3>
                  <span className="text-[11px] font-medium text-slate-600">
                    {STUDENT_PROGRESS_META[progStatus].label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStudentProgress(
                        event.id,
                        progStatus === 'done' ? 'pending' : 'done'
                      )
                    }
                    className={`inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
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
                        event.id,
                        progStatus === 'rescheduled' ? 'pending' : 'rescheduled'
                      )
                    }
                    className={`inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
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
                        event.id,
                        progStatus === 'skipped' ? 'pending' : 'skipped'
                      )
                    }
                    className={`inline-flex items-center justify-center gap-1 px-2 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      progStatus === 'skipped'
                        ? STUDENT_PROGRESS_META.skipped.activeBtnClass
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    Bỏ qua
                  </button>
                </div>

                {progStatus === 'rescheduled' && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <label htmlFor="dr-reschedule-date" className="text-slate-600 whitespace-nowrap">
                      Chuyển sang ngày:
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="dr-reschedule-date"
                        type="date"
                        value={event.date}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          onQuickUpdate(event.id, { date: e.target.value });
                          flashSaved();
                        }}
                        className="px-2 py-1 font-mono text-xs border border-amber-300 rounded-md bg-amber-50/50 text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextDate = formatISODate(addDays(parseISODate(event.date), 1));
                          onQuickUpdate(event.id, { date: nextDate });
                          flashSaved();
                        }}
                        className="px-2 py-1 text-[11px] font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md whitespace-nowrap"
                      >
                        +1 ngày
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {/* Teacher Modes: 5-state session attendance selector */}
          {activeRole !== 'student' && !isStudy && (() => {
            const currentAtt = resolveSessionAttendance(event);
            return (
              <section className="pt-4 border-t border-slate-200 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-500">
                    Điểm danh buổi học
                  </h3>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${SESSION_ATTENDANCE_META[currentAtt].dotClass}`}
                    />
                    {SESSION_ATTENDANCE_META[currentAtt].label}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SESSION_ATTENDANCE_ORDER.map((status) => {
                    const meta = SESSION_ATTENDANCE_META[status];
                    const active = currentAtt === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => onUpdateSessionAttendance(event.id, status)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          active
                            ? meta.activeBtnClass
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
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
              </section>
            );
          })()}

          {/* Teacher Mode: study_block completion */}
          {activeRole !== 'student' && isStudy && (
            <div className="pt-4 border-t border-slate-200 flex flex-col gap-2.5">
              {event.goal && (
                <p className="text-sm text-slate-800 leading-relaxed">
                  <span className="text-xs font-semibold text-slate-500 block mb-0.5">
                    Mục tiêu ngắn
                  </span>
                  {event.goal}
                </p>
              )}
              <button
                type="button"
                onClick={() =>
                  onUpdateStudentProgress(event.id, event.completed ? 'pending' : 'done')
                }
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                  event.completed
                    ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-amber-50 border-dashed border-amber-400 text-amber-950 hover:bg-amber-100'
                }`}
              >
                <Check className="w-4 h-4" />
                {event.completed ? 'Đã hoàn thành mục tiêu' : 'Đánh dấu hoàn thành'}
              </button>
            </div>
          )}

          {/* Auto-saved Notes Section */}
          <section className="pt-4 border-t border-slate-200 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-500">
                Ghi chú &amp; theo dõi
              </h3>
              <span
                className={`text-[11px] font-medium transition-opacity duration-200 ${
                  savedNotice ? 'text-blue-700 opacity-100' : 'text-slate-400 opacity-0'
                }`}
              >
                Đã lưu tự động
              </span>
            </div>

            <div>
              <label htmlFor="dr-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Nội dung buổi học
              </label>
              <textarea
                id="dr-notes"
                rows={2}
                value={event.notes ?? ''}
                onChange={(e) => {
                  onQuickUpdate(event.id, { notes: e.target.value });
                  flashSaved();
                }}
                placeholder="Ghi tóm tắt kiến thức, phần đã giảng hoặc đã học..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
              />
            </div>

            <div>
              <label htmlFor="dr-homework" className="block text-xs font-medium text-slate-700 mb-1">
                Bài tập về nhà
              </label>
              <textarea
                id="dr-homework"
                rows={2}
                value={event.homework ?? ''}
                onChange={(e) => {
                  onQuickUpdate(event.id, { homework: e.target.value });
                  flashSaved();
                }}
                placeholder="VD: Hoàn thành bài 1–5 trang 24, nộp trước thứ 6..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
              />
            </div>

            <div>
              <label htmlFor="dr-stuck" className="block text-xs font-medium text-amber-900 mb-1">
                Hôm nay vướng chỗ nào
              </label>
              <input
                id="dr-stuck"
                type="text"
                value={event.stuckNote ?? ''}
                onChange={(e) => {
                  onQuickUpdate(event.id, { stuckNote: e.target.value });
                  flashSaved();
                }}
                placeholder="Ghi nhanh 1 dòng điểm còn khó hiểu hoặc cần ôn lại..."
                className="w-full px-3 py-2 text-sm bg-amber-50/50 border border-amber-300/90 rounded-lg text-slate-900 placeholder:text-amber-800/50 focus:outline-none focus:ring-2 focus:ring-amber-400/35 focus:border-amber-500"
              />
            </div>
          </section>

          {/* Tuition section (hidden in student role or non-billable events) */}
          {roleConfig.showTuition && isBillable && (
            <section className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-500">Học phí buổi học</div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {roleConfig.showStudentRoster && event.students && event.students.length > 0
                    ? formatVND(event.students.reduce((sum, s) => sum + s.tuitionAmount, 0))
                    : event.feePerSession
                    ? formatVND(event.feePerSession)
                    : 'Chưa nhập mức phí'}
                </div>
              </div>
              {(event.feePerSession || (event.students && event.students.length > 0)) && (
                <button
                  type="button"
                  onClick={() => onToggleSessionTuition(event.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    (roleConfig.showStudentRoster && event.students && event.students.length > 0
                      ? event.students.every((s) => s.tuitionPaid)
                      : event.tuitionPaid)
                      ? 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
                      : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  {(roleConfig.showStudentRoster && event.students && event.students.length > 0
                    ? event.students.every((s) => s.tuitionPaid)
                    : event.tuitionPaid)
                    ? 'Đã thu đủ'
                    : 'Đánh dấu đã thu'}
                </button>
              )}
            </section>
          )}

          {/* Attendance & student tuition roster (center mode only) */}
          {roleConfig.showStudentRoster &&
            !isStudy &&
            event.students &&
            event.students.length > 0 && (
              <section className="pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                  Điểm danh ({event.students.length} học viên)
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {event.students.map((st) => (
                    <div
                      key={st.id}
                      className="px-3 py-2.5 bg-white flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {st.name}
                        </span>
                        {isBillable && (
                          <button
                            type="button"
                            onClick={() => onToggleStudentTuition(event.id, st.id)}
                            className={`text-[11px] font-medium tabular-nums shrink-0 ${
                              st.tuitionPaid
                                ? 'text-blue-700 hover:text-blue-800'
                                : 'text-amber-700 hover:text-amber-800 underline underline-offset-2'
                            }`}
                          >
                            {st.tuitionPaid ? 'Đã đóng' : 'Chưa đóng'}
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {SESSION_ATTENDANCE_ORDER.map((status) => {
                          const meta = SESSION_ATTENDANCE_META[status];
                          const normalizedAtt =
                            st.attendance === 'absent'
                              ? 'unexcused'
                              : st.attendance === 'late'
                              ? 'excused'
                              : st.attendance;
                          const active = normalizedAtt === status;
                          return (
                            <button
                              key={status}
                              type="button"
                              onClick={() =>
                                onUpdateStudentAttendance(event.id, st.id, status)
                              }
                              className={`px-2 py-1 text-[10px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                                active
                                  ? meta.activeBtnClass
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {meta.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70">
          {confirmingDelete ? (
            <div className="flex flex-col gap-2">
              <div className="text-xs font-medium text-slate-700">
                {seriesCount > 1 && event.seriesId
                  ? 'Buổi này thuộc lịch lặp hàng tuần. Bạn muốn xóa:'
                  : 'Xác nhận xóa buổi học này?'}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteSingle(event.id);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  Chỉ buổi này
                </button>
                {seriesCount > 1 && event.seriesId && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSeries(event.seriesId!);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Cả chuỗi ({seriesCount} buổi)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="ml-auto px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 rounded-lg"
                >
                  Hủy
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuickEditing((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    quickEditing
                      ? 'bg-slate-200 border-slate-300 text-slate-900'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {quickEditing ? 'Đóng sửa nhanh' : 'Sửa nhanh'}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
