import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertTriangle, Bell, Check, ImagePlus, Play, Repeat, Trash2, X } from 'lucide-react';
import {
  BUILT_IN_SOUNDS,
  DEFAULT_NOTIFICATION_SETTINGS,
  REMINDER_MINUTE_OPTIONS,
  formatReminderLabel,
  getBuiltInSoundLabel,
  playSound,
} from '../audio/soundEngine';
import { compressAndSaveSticker, getAudioAssetBlob } from '../storage/localStore';
import { StickerBadge } from './StickerBadge';
import {
  EVENT_COLOR_OPTIONS,
  EVENT_COLOR_ORDER,
  EVENT_STICKER_OPTIONS,
  ROLE_CONFIGS,
  ROLE_ORDER,
  addDays,
  buildCustomHexStyle,
  detectConflictsForEvent,
  formatShortDate,
  minutesToTime,
  parseISODate,
  resolveEventColor,
  timeToMinutes,
} from '../engine/scheduleEngine';
import {
  CARD_STYLE_META,
  CARD_STYLE_ORDER,
  getPresetConfig,
  getPresetDefaultColor,
  getPresetSuggestedStickers,
} from '../engine/themePresets';
import type {
  AudioAssetMeta,
  CardStyle,
  ClassFormat,
  EventColor,
  EventLayer,
  NotificationSettings,
  RecurrenceOptions,
  RoleConfig,
  ScheduleCategory,
  ScheduleEvent,
  ThemePresetId,
  WorkspaceRole,
} from '../types/schedule';

interface EventCreateModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  event: ScheduleEvent | null;
  allEvents: ScheduleEvent[];
  initialDate?: string;
  initialStartTime?: string;
  activeRole: WorkspaceRole;
  roleConfig: RoleConfig;
  activePreset?: ThemePresetId | null;
  globalCardStyle?: CardStyle;
  notificationSettings?: NotificationSettings;
  audioAssets?: AudioAssetMeta[];
  onClose: () => void;
  onSave: (
    payload: Omit<ScheduleEvent, 'id'>,
    existingId?: string,
    recurrence?: RecurrenceOptions
  ) => void;
}

function defaultEndTime(startTime: string): string {
  return minutesToTime(Math.min(22 * 60, timeToMinutes(startTime) + 90));
}

export function EventCreateModal({
  open,
  mode,
  event,
  allEvents,
  initialDate,
  initialStartTime,
  activeRole,
  roleConfig,
  activePreset = 'matcha',
  globalCardStyle = 'classic',
  notificationSettings = DEFAULT_NOTIFICATION_SETTINGS,
  audioAssets = [],
  onClose,
  onSave,
}: EventCreateModalProps) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [layer, setLayer] = useState<EventLayer>('class_session');
  const [category, setCategory] = useState<ScheduleCategory>('official');
  const [color, setColor] = useState<EventColor>('mint');
  const [customColor, setCustomColor] = useState<string>('');
  const [cardStyleOverride, setCardStyleOverride] = useState<CardStyle | ''>('');
  const [sticker, setSticker] = useState<string>('');
  const [customSticker, setCustomSticker] = useState<string>('');
  const [customStickerId, setCustomStickerId] = useState<string>('');
  const [stickerUploading, setStickerUploading] = useState(false);
  const [stickerNotice, setStickerNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const stickerInputRef = useRef<HTMLInputElement | null>(null);
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [location, setLocation] = useState('');
  const [goal, setGoal] = useState('');
  const [notes, setNotes] = useState('');
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [repeatWeeks, setRepeatWeeks] = useState(4);
  const [billable, setBillable] = useState(false);
  const [feePerSession, setFeePerSession] = useState('350000');
  const [tuitionPaid, setTuitionPaid] = useState(false);
  const [roles, setRoles] = useState<WorkspaceRole[]>([activeRole]);
  const [useCustomReminders, setUseCustomReminders] = useState(false);
  const [customReminders, setCustomReminders] = useState<number[]>([]);
  const [soundIdOverride, setSoundIdOverride] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setStickerNotice(null);

    if (mode === 'edit' && event) {
      setTitle(event.title);
      setSubject(event.subject);
      setLayer(event.layer);
      setCategory(event.category);
      setColor(resolveEventColor(event));
      setCustomColor(event.customColor ?? '');
      setCardStyleOverride(event.cardStyle ?? '');
      setSticker(event.sticker ?? '');
      setCustomSticker(event.customSticker ?? '');
      setCustomStickerId(event.customStickerId ?? '');
      setDate(event.date);
      setStartTime(event.startTime);
      setEndTime(event.endTime);
      setLocation(event.location ?? '');
      setGoal(event.goal ?? '');
      setNotes(event.notes ?? '');
      setRepeatWeekly(false);
      setRepeatWeeks(4);
      setBillable(Boolean(event.billable));
      setFeePerSession(String(event.feePerSession ?? '350000'));
      setTuitionPaid(Boolean(event.tuitionPaid));
      setRoles(event.roles.length > 0 ? event.roles : [activeRole]);
      setUseCustomReminders(Array.isArray(event.reminders));
      setCustomReminders(
        Array.isArray(event.reminders) ? [...event.reminders] : [...notificationSettings.defaultReminders]
      );
      setSoundIdOverride(event.soundId ?? '');
    } else {
      const start = initialStartTime || '09:00';
      const defaultLayer: EventLayer = 'class_session';
      const defaultBillable = activeRole !== 'student';
      setTitle('');
      setSubject('');
      setLayer(defaultLayer);
      setCategory('official');
      setColor(getPresetDefaultColor(activePreset, defaultLayer, 'official'));
      setCustomColor('');
      setCardStyleOverride('');
      setSticker('');
      setCustomSticker('');
      setCustomStickerId('');
      setDate(initialDate || new Date().toISOString().slice(0, 10));
      setStartTime(start);
      setEndTime(defaultEndTime(start));
      setLocation('');
      setGoal('');
      setNotes('');
      setRepeatWeekly(false);
      setRepeatWeeks(4);
      setBillable(defaultBillable);
      setFeePerSession(activeRole === 'freelance' ? '350000' : '500000');
      setTuitionPaid(false);
      setRoles([activeRole]);
      setUseCustomReminders(false);
      setCustomReminders([...notificationSettings.defaultReminders]);
      setSoundIdOverride('');
    }
  }, [open, mode, event, initialDate, initialStartTime, activeRole, activePreset, notificationSettings.defaultReminders]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const conflicts = useMemo(() => {
    if (!open || !date) return [];
    return detectConflictsForEvent(
      allEvents,
      { date, startTime, endTime, roles },
      mode === 'edit' && event ? event.id : undefined
    );
  }, [open, allEvents, date, startTime, endTime, roles, mode, event]);

  const recurrenceEndPreview = useMemo(() => {
    if (!repeatWeekly || !date || repeatWeeks < 2) return '';
    const endDate = addDays(parseISODate(date), (repeatWeeks - 1) * 7);
    return formatShortDate(endDate);
  }, [repeatWeekly, date, repeatWeeks]);

  if (!open) return null;

  const handleLayerChange = (nextLayer: EventLayer) => {
    setLayer(nextLayer);
    if (nextLayer === 'study_block') {
      setCategory('self_study');
      if (!customColor) setColor(getPresetDefaultColor(activePreset, 'study_block', 'self_study'));
      setBillable(false); // Always default off for study_block
    } else {
      const nextCategory: ScheduleCategory = category === 'self_study' ? 'official' : category;
      if (category === 'self_study') setCategory('official');
      if (!customColor) setColor(getPresetDefaultColor(activePreset, 'class_session', nextCategory));
      setBillable(activeRole !== 'student'); // Default off in student role
    }
  };

  const presetConfig = getPresetConfig(activePreset);
  const suggestedStickers = getPresetSuggestedStickers(activePreset);

  const toggleRole = (roleId: WorkspaceRole) => {
    setRoles((prev) =>
      prev.includes(roleId)
        ? prev.length > 1
          ? prev.filter((r) => r !== roleId)
          : prev
        : [...prev, roleId]
    );
  };

  const handleUploadSticker = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStickerUploading(true);
    setStickerNotice(null);
    const result = await compressAndSaveSticker(file);
    setStickerUploading(false);
    if (!result.ok || !result.data) {
      setStickerNotice({
        type: 'error',
        text: result.error || 'Không thể tải sticker này.',
      });
      return;
    }
    setCustomSticker(result.data.objectUrl);
    setCustomStickerId(result.data.stickerKey);
    setStickerNotice({
      type: 'success',
      text: `Đã nén và lưu sticker vào IndexedDB (~${result.data.sizeKB} KB).`,
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tên buổi học hoặc khối tự học.');
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setErrorMsg('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
      return;
    }

    const parsedFee = Number(feePerSession.replace(/[^\d]/g, ''));
    const effectiveBillable =
      layer === 'study_block'
        ? false
        : activeRole === 'student' && mode === 'edit' && event
        ? Boolean(event.billable)
        : activeRole === 'student'
        ? false
        : billable;

    const classFormat: ClassFormat =
      layer === 'study_block'
        ? 'personal'
        : activeRole === 'freelance'
        ? 'one_on_one'
        : activeRole === 'student'
        ? 'school'
        : 'center_group';

    const payload: Omit<ScheduleEvent, 'id'> = {
      title: title.trim(),
      subject: subject.trim() || (layer === 'study_block' ? 'Tự học' : 'Tổng hợp'),
      layer,
      category: layer === 'study_block' ? 'self_study' : category,
      color,
      customColor: customColor || undefined,
      cardStyle: cardStyleOverride || undefined,
      sticker: sticker || undefined,
      customSticker: customSticker || undefined,
      customStickerId: customSticker ? customStickerId || undefined : undefined,
      date,
      startTime,
      endTime,
      location: location.trim() || undefined,
      goal: layer === 'study_block' ? goal.trim() || undefined : undefined,
      notes: notes.trim() || undefined,
      homework: mode === 'edit' && event ? event.homework : undefined,
      stuckNote: mode === 'edit' && event ? event.stuckNote : undefined,
      completed: mode === 'edit' && event ? event.completed : false,
      billable: effectiveBillable,
      seriesId: mode === 'edit' && event ? event.seriesId : undefined,
      classFormat,
      roles,
      feePerSession:
        effectiveBillable && parsedFee > 0 ? parsedFee : undefined,
      tuitionPaid: effectiveBillable ? tuitionPaid : false,
      students: mode === 'edit' && event ? event.students : undefined,
      reminders: useCustomReminders
        ? [...customReminders].sort((a, b) => a - b)
        : undefined,
      soundId: soundIdOverride || undefined,
    };

    const recurrence: RecurrenceOptions | undefined =
      mode === 'create' && repeatWeekly
        ? { repeatWeekly: true, repeatWeeks }
        : undefined;

    onSave(payload, mode === 'edit' && event ? event.id : undefined, recurrence);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'create' ? 'Thêm lịch mới' : 'Chỉnh sửa lịch'}
        className="w-full sm:max-w-lg bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70">
          <h2 className="text-base font-bold text-slate-900">
            {mode === 'create' ? 'Thêm lịch mới' : 'Chỉnh sửa lịch'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto calendar-scroll p-5 flex flex-col gap-4"
        >
          {/* Event type switcher */}
          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              Loại sự kiện
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleLayerChange('class_session')}
                className={`px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                  layer === 'class_session'
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Buổi học / dạy
              </button>
              <button
                type="button"
                onClick={() => handleLayerChange('study_block')}
                className={`px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                  layer === 'study_block'
                    ? 'bg-amber-50 border-dashed border-amber-500 text-amber-950'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Khối tự học
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label htmlFor="cm-title" className="block text-xs font-semibold text-slate-600 mb-1">
              {layer === 'study_block' ? 'Tên khối tự học' : 'Tên buổi học / lớp dạy'}
            </label>
            <input
              id="cm-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                layer === 'study_block'
                  ? 'VD: Ôn từ vựng IELTS Unit 5'
                  : 'VD: Toán 12A — Hàm số & cực trị'
              }
              autoFocus
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
            />
          </div>

          {/* Subject / Tag & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cm-subject" className="block text-xs font-semibold text-slate-600 mb-1">
                Môn / thẻ
              </label>
              <input
                id="cm-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="VD: Toán học, IELTS, Python..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
              />
            </div>
            {layer === 'class_session' && (
              <div>
                <label htmlFor="cm-category" className="block text-xs font-semibold text-slate-600 mb-1">
                  Nhóm lịch
                </label>
                <select
                  id="cm-category"
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value as ScheduleCategory;
                    setCategory(nextCat);
                    if (mode === 'create' && !customColor) {
                      setColor(getPresetDefaultColor(activePreset, 'class_session', nextCat));
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                >
                  <option value="official">Lịch chính khóa</option>
                  <option value="extra">Học thêm</option>
                </select>
              </div>
            )}
          </div>

          {/* Date & start-end time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cm-date" className="block text-xs font-semibold text-slate-600 mb-1">
                Ngày
              </label>
              <input
                id="cm-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="cm-start" className="block text-xs font-semibold text-slate-600 mb-1">
                Bắt đầu
              </label>
              <input
                id="cm-start"
                type="time"
                value={startTime}
                min="06:00"
                max="21:45"
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="cm-end" className="block text-xs font-semibold text-slate-600 mb-1">
                Kết thúc
              </label>
              <input
                id="cm-end"
                type="time"
                value={endTime}
                min="06:15"
                max="22:00"
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
              />
            </div>
          </div>

          {/* Conflict warning alert */}
          {conflicts.length > 0 && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-semibold">Cảnh báo trùng khung giờ: </span>
                <span>
                  {conflicts
                    .slice(0, 2)
                    .map((c) => `${c.title} (${c.startTime}–${c.endTime})`)
                    .join(', ')}
                  {conflicts.length > 2 ? ` và ${conflicts.length - 2} lịch khác.` : '.'}
                </span>
              </div>
            </div>
          )}

          {/* Pastel Color Picker + Custom Hex */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-xs font-semibold text-slate-600">
                Màu thẻ lịch
              </span>
              {customColor ? (
                <button
                  type="button"
                  onClick={() => setCustomColor('')}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 underline underline-offset-2 cursor-pointer"
                >
                  Xóa màu tùy ý ({customColor.toUpperCase()})
                </button>
              ) : (
                <span className="text-[11px] text-slate-500">
                  {EVENT_COLOR_OPTIONS[color].label}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {EVENT_COLOR_ORDER.map((cid) => {
                const opt = EVENT_COLOR_OPTIONS[cid];
                const selected = !customColor && color === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      setColor(cid);
                      setCustomColor('');
                    }}
                    title={opt.label}
                    aria-label={`Màu ${opt.label}`}
                    aria-pressed={selected}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer ${opt.swatchClass} ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-slate-700 scale-105'
                        : 'hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-slate-800 stroke-[3]" />}
                  </button>
                );
              })}

              {/* Custom color picker swatch */}
              <label
                title="Chọn màu tùy ý"
                className={`relative w-8 h-8 rounded-full flex items-center justify-center border border-slate-300 cursor-pointer overflow-hidden transition-transform hover:scale-105 ${
                  customColor ? 'ring-2 ring-offset-2 ring-slate-700 scale-105' : ''
                }`}
                style={{
                  background:
                    customColor ||
                    'conic-gradient(#f9a8d4, #fcd34d, #86efac, #93c5fd, #c4b5fd, #f9a8d4)',
                }}
              >
                <input
                  type="color"
                  value={customColor || '#93c5fd'}
                  onChange={(e) => setCustomColor(e.target.value)}
                  aria-label="Chọn màu tùy ý"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {customColor ? (
                  <Check className="w-3.5 h-3.5 text-slate-800 drop-shadow-xs stroke-[3]" />
                ) : (
                  <span className="w-3 h-3 rounded-full bg-white/90 border border-slate-200/80" />
                )}
              </label>
            </div>
            {/* Live card preview */}
            {(() => {
              const effectiveStyle: CardStyle = cardStyleOverride || globalCardStyle;
              const styleClass =
                effectiveStyle !== 'classic' ? `card-style-${effectiveStyle}` : '';
              return (
                <div
                  style={buildCustomHexStyle(customColor || undefined, layer === 'study_block')}
                  className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors relative ${
                    customColor
                      ? layer === 'study_block'
                        ? 'border-[1.5px] border-dashed'
                        : 'border'
                      : layer === 'study_block'
                      ? EVENT_COLOR_OPTIONS[color].dashedClass
                      : EVENT_COLOR_OPTIONS[color].solidClass
                  } ${styleClass}`}
                >
                  {effectiveStyle === 'sticky-note' && (
                    <span aria-hidden="true" className="sticky-washi-tape" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {title.trim() ||
                        (layer === 'study_block' ? 'Xem trước khối tự học' : 'Xem trước buổi học')}
                    </div>
                    <span
                      className={`inline-block mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                        effectiveStyle === 'neon-dark'
                          ? 'bg-cyan-500/25 text-cyan-200'
                          : customColor
                          ? 'bg-white/70 text-slate-800'
                          : EVENT_COLOR_OPTIONS[color].badgeClass
                      }`}
                    >
                      {layer === 'study_block'
                        ? 'Tự học'
                        : category === 'extra'
                        ? 'Học thêm'
                        : 'Chính khóa'}
                    </span>
                  </div>
                  <StickerBadge
                    emoji={sticker}
                    customSticker={customSticker}
                    sizeClass="text-xl"
                    imgSizeClass="w-8 h-8"
                  />
                </div>
              );
            })()}
          </div>

          {/* Optional per-event Card Style Override */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="cm-card-style" className="block text-xs font-semibold text-slate-600">
                Kiểu thẻ riêng (tùy chọn)
              </label>
              {cardStyleOverride && (
                <button
                  type="button"
                  onClick={() => setCardStyleOverride('')}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Dùng kiểu chung
                </button>
              )}
            </div>
            <select
              id="cm-card-style"
              value={cardStyleOverride}
              onChange={(e) => setCardStyleOverride(e.target.value as CardStyle | '')}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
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

          {/* Sticker / Emoji Library + Custom Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-xs font-semibold text-slate-600">
                Sticker / Hình minh họa (tùy chọn)
              </span>
              {(sticker || customSticker) && (
                <button
                  type="button"
                  onClick={() => {
                    setSticker('');
                    setCustomSticker('');
                    setStickerNotice(null);
                  }}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Không dùng
                </button>
              )}
            </div>

            {suggestedStickers.length > 0 && presetConfig && (
              <div className="flex items-center gap-1.5 flex-wrap pb-0.5">
                <span className="text-[11px] font-medium text-slate-500 mr-0.5">
                  Gợi ý ({presetConfig.name}):
                </span>
                {suggestedStickers.map((emoji) => {
                  const active = !customSticker && sticker === emoji;
                  return (
                    <button
                      key={`sug_${emoji}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (customSticker) {
                          setCustomSticker('');
                          setSticker(emoji);
                          setStickerNotice(null);
                        } else {
                          setSticker(active ? '' : emoji);
                        }
                      }}
                      className={`h-8 px-2.5 rounded-xl flex items-center justify-center text-base border transition-all cursor-pointer ${
                        active
                          ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent)] scale-105 shadow-xs'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100 hover:scale-105'
                      }`}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-8 gap-1.5">
              {EVENT_STICKER_OPTIONS.map((item) => {
                const active = !customSticker && sticker === item.emoji;
                return (
                  <button
                    key={item.emoji}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    aria-pressed={active}
                    onClick={() => {
                      if (customSticker) {
                        setCustomSticker('');
                        setSticker(item.emoji);
                        setStickerNotice(null);
                      } else {
                        setSticker(active ? '' : item.emoji);
                      }
                    }}
                    className={`h-9 rounded-xl flex items-center justify-center text-lg transition-all cursor-pointer border ${
                      active
                        ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent)] scale-105 shadow-xs'
                        : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-100 hover:scale-105'
                    }`}
                  >
                    {item.emoji}
                  </button>
                );
              })}
            </div>

            {/* Custom PNG/WebP sticker upload */}
            <input
              ref={stickerInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={handleUploadSticker}
              className="hidden"
            />
            <div className="flex items-center gap-2 flex-wrap pt-0.5">
              <button
                type="button"
                disabled={stickerUploading}
                onClick={() => stickerInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 hover:bg-[var(--theme-accent-soft)] hover:border-[var(--theme-accent)] text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-60"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                {stickerUploading ? 'Đang nén...' : 'Tải sticker riêng'}
              </button>

              {customSticker && (
                <div className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl bg-white border border-slate-200 shadow-xs">
                  <img
                    src={customSticker}
                    alt="Sticker riêng"
                    className="w-6 h-6 object-contain rounded"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCustomSticker('');
                      setCustomStickerId('');
                      setStickerNotice(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Gỡ sticker riêng
                  </button>
                </div>
              )}

              {!customSticker && (
                <span className="text-[11px] text-slate-400">
                  PNG trong suốt/ảnh vuông (tự nén tối đa 96×96px)
                </span>
              )}
            </div>

            {stickerNotice && (
              <p
                className={`text-[11px] leading-snug ${
                  stickerNotice.type === 'error' ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {stickerNotice.text}
              </p>
            )}
          </div>

          {/* Weekly Recurrence (create mode only) */}
          {mode === 'create' && (
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Repeat className="w-3.5 h-3.5 text-slate-400" />
                  Lặp lại hàng tuần
                </span>
                <input
                  type="checkbox"
                  checked={repeatWeekly}
                  onChange={(e) => setRepeatWeekly(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                />
              </label>
              {repeatWeekly && (
                <div className="flex items-center justify-between gap-3 pl-5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <span>Số tuần:</span>
                    <input
                      type="number"
                      min={2}
                      max={16}
                      value={repeatWeeks}
                      onChange={(e) =>
                        setRepeatWeeks(Math.max(2, Math.min(16, Number(e.target.value) || 2)))
                      }
                      className="w-16 px-2 py-1 font-mono tabular-nums border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                    />
                  </div>
                  {recurrenceEndPreview && (
                    <span className="text-slate-500 tabular-nums">
                      Đến ngày {recurrenceEndPreview}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Location / Online link */}
          <div>
            <label htmlFor="cm-loc" className="block text-xs font-semibold text-slate-600 mb-1">
              Phòng / link học online
            </label>
            <input
              id="cm-loc"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="VD: Phòng 204 hoặc https://zoom.us/j/..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
            />
          </div>

          {/* Goal (study_block) or Notes (class_session) */}
          {layer === 'study_block' ? (
            <div>
              <label htmlFor="cm-goal" className="block text-xs font-semibold text-slate-600 mb-1">
                Mục tiêu ngắn
              </label>
              <input
                id="cm-goal"
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="VD: Giải xong 20 câu trắc nghiệm và tóm tắt công thức"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="cm-notes" className="block text-xs font-semibold text-slate-600 mb-1">
                Nội dung buổi học (tùy chọn)
              </label>
              <textarea
                id="cm-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tóm tắt kiến thức hoặc nội dung cần chuẩn bị..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600 resize-none"
              />
            </div>
          )}

          {/* Billable toggle (defaults OFF for study_block and student role) */}
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-3">
            <label
              className={`flex items-start justify-between gap-3 select-none ${
                activeRole === 'student' || layer === 'study_block'
                  ? 'opacity-70 cursor-not-allowed'
                  : 'cursor-pointer'
              }`}
            >
              <div>
                <div className="text-xs font-semibold text-slate-700">
                  Có tính phí (billable)
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {activeRole === 'student'
                    ? 'Tự động tắt ở chế độ Học sinh / Tự học'
                    : layer === 'study_block'
                    ? 'Mặc định tắt với khối tự học cá nhân'
                    : 'Đưa buổi học này vào tổng kết học phí'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={billable}
                disabled={activeRole === 'student' || layer === 'study_block'}
                onChange={(e) => setBillable(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500 disabled:opacity-60"
              />
            </label>

            {roleConfig.showTuition && billable && layer === 'class_session' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end pl-1">
                <div>
                  <label htmlFor="cm-fee" className="block text-xs font-semibold text-slate-600 mb-1">
                    Học phí buổi này (VNĐ)
                  </label>
                  <input
                    id="cm-fee"
                    type="number"
                    min="0"
                    step="10000"
                    value={feePerSession}
                    onChange={(e) => setFeePerSession(e.target.value)}
                    placeholder="350000"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  />
                </div>
                <label className="flex items-center gap-2 py-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={tuitionPaid}
                    onChange={(e) => setTuitionPaid(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                  />
                  Đã thu học phí
                </label>
              </div>
            )}
          </div>

          {/* Roles visibility */}
          <div className="pt-2 border-t border-slate-100">
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              Hiển thị trong vai trò
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_ORDER.map((r) => {
                const checked = roles.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleRole(r)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      checked
                        ? 'bg-blue-50 border-blue-300 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    {ROLE_CONFIGS[r].shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional per-event Reminder & Sound Overrides */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Bell className="w-3.5 h-3.5 text-slate-400" />
                Nhắc lịch &amp; Âm thanh (tùy chọn)
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useCustomReminders}
                  onChange={(e) => setUseCustomReminders(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700"
                />
                Tùy chỉnh riêng
              </label>
            </div>

            {useCustomReminders ? (
              <div className="flex flex-wrap gap-1.5">
                {REMINDER_MINUTE_OPTIONS.map((min) => {
                  const active = customReminders.includes(min);
                  return (
                    <button
                      key={min}
                      type="button"
                      onClick={() =>
                        setCustomReminders((prev) =>
                          prev.includes(min)
                            ? prev.filter((m) => m !== min)
                            : [...prev, min].sort((a, b) => a - b)
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50 border-blue-300 text-blue-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {formatReminderLabel(min)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                Theo cài đặt chung:{' '}
                {notificationSettings.defaultReminders.length > 0
                  ? notificationSettings.defaultReminders.map(formatReminderLabel).join(', ')
                  : 'Không nhắc tự động'}
              </p>
            )}

            <div className="flex items-center gap-2">
              <select
                value={soundIdOverride}
                onChange={(e) => setSoundIdOverride(e.target.value)}
                aria-label="Âm thanh nhắc riêng cho buổi này"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
              >
                <option value="">
                  Theo loại lịch ({(() => {
                    const catSoundId =
                      notificationSettings.soundByCategory[
                        layer === 'study_block' ? 'self_study' : category
                      ];
                    const custom = audioAssets.find((a) => a.id === catSoundId);
                    return custom ? custom.name : getBuiltInSoundLabel(catSoundId);
                  })()})
                </option>
                <optgroup label="Âm thanh có sẵn">
                  {BUILT_IN_SOUNDS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
                {audioAssets.length > 0 && (
                  <optgroup label="Âm thanh riêng">
                    {audioAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <button
                type="button"
                onClick={() => {
                  const effCategory: ScheduleCategory =
                    layer === 'study_block' ? 'self_study' : category;
                  const targetSound =
                    soundIdOverride || notificationSettings.soundByCategory[effCategory];
                  void playSound(
                    targetSound,
                    Math.max(25, notificationSettings.volume || 60),
                    getAudioAssetBlob
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer"
              >
                <Play className="w-3 h-3" />
                Nghe thử
              </button>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600">{errorMsg}</p>
          )}

          {/* Footer actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold theme-accent-btn rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {mode === 'create'
                ? repeatWeekly
                  ? `Tạo chuỗi ${repeatWeeks} tuần`
                  : 'Lưu lịch mới'
                : 'Cập nhật'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
