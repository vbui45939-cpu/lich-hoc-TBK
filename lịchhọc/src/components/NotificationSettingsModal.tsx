import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Info,
  Mic,
  Moon,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BUILT_IN_SOUNDS,
  MAX_AUDIO_ASSET_BYTES,
  MAX_RECORDING_SECONDS,
  REMINDER_MINUTE_OPTIONS,
  clampVolume,
  formatReminderLabel,
  getNotificationPermission,
  isInQuietHours,
  playSound,
  requestBrowserNotificationPermission,
  stopAllSounds,
  type BrowserNotificationPermission,
} from '../audio/soundEngine';
import {
  deleteAudioAssetRecord,
  formatBytesCompact,
  getAudioAssetBlob,
  saveAudioAssetRecord,
} from '../storage/localStore';
import type {
  AudioAssetMeta,
  NotificationSettings,
  RoleConfig,
  ScheduleCategory,
} from '../types/schedule';

interface NotificationSettingsModalProps {
  open: boolean;
  settings: NotificationSettings;
  audioAssets: AudioAssetMeta[];
  roleConfig: RoleConfig;
  usingIndexedDB?: boolean;
  onChangeSettings: (next: NotificationSettings) => void;
  onAudioAssetsChange: (next: AudioAssetMeta[]) => void;
  onClose: () => void;
}

const CATEGORY_LIST: ScheduleCategory[] = ['official', 'extra', 'self_study'];

export function NotificationSettingsModal({
  open,
  settings,
  audioAssets,
  roleConfig,
  usingIndexedDB = true,
  onChangeSettings,
  onAudioAssetsChange,
  onClose,
}: NotificationSettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getNotificationPermission()
  );
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORDING_SECONDS);
  const [busyUpload, setBusyUpload] = useState(false);
  const [testingSoundId, setTestingSoundId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const stopRecordingTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    setRecording(false);
    setSecondsLeft(MAX_RECORDING_SECONDS);
  };

  useEffect(() => {
    if (!open) {
      stopRecordingTracks();
      stopAllSounds();
      setTestingSoundId(null);
      return;
    }
    setPermission(getNotificationPermission());
    setNotice(null);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopRecordingTracks();
      stopAllSounds();
    };
  }, [open, onClose]);

  if (!open) return null;

  const isQuietNow = isInQuietHours(new Date(), settings.quietHours);

  const handleRequestPermission = async () => {
    const next = await requestBrowserNotificationPermission();
    setPermission(next);
    if (next === 'granted') {
      setNotice({ type: 'success', text: 'Đã bật thông báo trình duyệt thành công.' });
    } else if (next === 'denied') {
      setNotice({
        type: 'error',
        text: 'Trình duyệt đã chặn quyền thông báo. Bạn vẫn sẽ nhận toast & âm thanh trong ứng dụng.',
      });
    }
  };

  const handleToggleReminder = (minutes: number) => {
    const has = settings.defaultReminders.includes(minutes);
    const next = has
      ? settings.defaultReminders.filter((m) => m !== minutes)
      : [...settings.defaultReminders, minutes].sort((a, b) => a - b);
    onChangeSettings({ ...settings, defaultReminders: next });
  };

  const handleCategorySoundChange = (category: ScheduleCategory, soundId: string) => {
    onChangeSettings({
      ...settings,
      soundByCategory: {
        ...settings.soundByCategory,
        [category]: soundId,
      },
    });
  };

  const handleTestSound = async (soundId: string) => {
    setNotice(null);
    setTestingSoundId(soundId);
    const res = await playSound(
      soundId,
      settings.muted ? 60 : Math.max(20, settings.volume),
      getAudioAssetBlob
    );
    if (!res.ok && res.error) {
      setNotice({ type: 'error', text: res.error });
    }
    window.setTimeout(() => {
      setTestingSoundId((prev) => (prev === soundId ? null : prev));
    }, 1100);
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!usingIndexedDB) {
      setNotice({
        type: 'error',
        text: 'Trình duyệt đang chặn IndexedDB nên không thể lưu âm thanh riêng.',
      });
      return;
    }
    if (!file.type.startsWith('audio/')) {
      setNotice({
        type: 'error',
        text: 'Vui lòng chọn tệp âm thanh hợp lệ (MP3, WAV, OGG, M4A, WebM).',
      });
      return;
    }
    if (file.size > MAX_AUDIO_ASSET_BYTES) {
      setNotice({
        type: 'error',
        text: `Tệp vượt quá giới hạn 2 MB (${(file.size / (1024 * 1024)).toFixed(2)} MB). Vui lòng chọn tệp nhẹ hơn.`,
      });
      return;
    }

    setBusyUpload(true);
    setNotice(null);
    const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Âm thanh tải lên';
    const saved = await saveAudioAssetRecord({
      name: cleanName,
      blob: file,
      source: 'upload',
    });
    setBusyUpload(false);

    if (!saved.ok || !saved.data) {
      setNotice({ type: 'error', text: saved.error || 'Không thể lưu tệp âm thanh.' });
      return;
    }
    onAudioAssetsChange([saved.data, ...audioAssets.filter((a) => a.id !== saved.data!.id)]);
    setNotice({
      type: 'success',
      text: `Đã lưu "${saved.data.name}" (${formatBytesCompact(saved.data.size)}).`,
    });
  };

  const handleStartRecording = async () => {
    if (!usingIndexedDB) {
      setNotice({
        type: 'error',
        text: 'Trình duyệt đang chặn IndexedDB nên không thể lưu bản ghi âm.',
      });
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setNotice({
        type: 'error',
        text: 'Trình duyệt không hỗ trợ ghi âm trực tiếp. Hãy dùng nút tải file âm thanh.',
      });
      return;
    }

    setNotice(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setRecording(true);
      setSecondsLeft(MAX_RECORDING_SECONDS);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const durationMs = Math.min(
          MAX_RECORDING_SECONDS * 1000,
          Math.max(200, Date.now() - recordStartRef.current)
        );
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        stopRecordingTracks();

        if (blob.size <= 0) {
          setNotice({ type: 'error', text: 'Không thu được âm thanh. Vui lòng thử lại.' });
          return;
        }
        const label = `Ghi âm ${new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })}`;
        void saveAudioAssetRecord({
          name: label,
          blob,
          source: 'recording',
          durationMs,
        }).then((res) => {
          if (!res.ok || !res.data) {
            setNotice({ type: 'error', text: res.error || 'Không thể lưu bản ghi âm.' });
            return;
          }
          onAudioAssetsChange([res.data, ...audioAssets.filter((a) => a.id !== res.data!.id)]);
          setNotice({
            type: 'success',
            text: `Đã lưu "${res.data.name}" (${Math.round(durationMs / 100) / 10}s · ${formatBytesCompact(res.data.size)}).`,
          });
        });
      };

      recorder.start();

      let remaining = MAX_RECORDING_SECONDS;
      timerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          if (recorderRef.current && recorderRef.current.state === 'recording') {
            recorderRef.current.stop();
          }
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
        } else {
          setSecondsLeft(remaining);
        }
      }, 1000);
    } catch {
      stopRecordingTracks();
      setNotice({
        type: 'error',
        text: 'Không thể truy cập micro. Hãy cấp quyền micro hoặc tải file âm thanh có sẵn.',
      });
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      stopRecordingTracks();
    }
  };

  const handleDeleteAsset = async (asset: AudioAssetMeta) => {
    const res = await deleteAudioAssetRecord(asset.id);
    if (!res.ok) {
      setNotice({ type: 'error', text: res.error || 'Không thể xóa âm thanh này.' });
      return;
    }
    const nextAssets = audioAssets.filter((a) => a.id !== asset.id);
    onAudioAssetsChange(nextAssets);

    // Fallback any category still pointing to the deleted asset
    const nextMap = { ...settings.soundByCategory };
    let changed = false;
    for (const cat of CATEGORY_LIST) {
      if (nextMap[cat] === asset.id) {
        nextMap[cat] =
          cat === 'official' ? 'library-bell' : cat === 'extra' ? 'pastel-chime' : 'soft-marimba';
        changed = true;
      }
    }
    if (changed) {
      onChangeSettings({ ...settings, soundByCategory: nextMap });
    }
    setNotice({ type: 'success', text: `Đã xóa "${asset.name}".` });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px] no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-modal-title"
        className="w-full max-w-xl bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh] tn-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center shrink-0">
              {settings.enabled ? (
                <Bell className="w-4 h-4 text-blue-700" />
              ) : (
                <BellOff className="w-4 h-4 text-slate-500" />
              )}
            </div>
            <div className="min-w-0">
              <h2 id="notif-modal-title" className="text-base font-bold text-slate-900 truncate">
                Thông báo &amp; Âm thanh nhắc lịch
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Chuông nhắc trước giờ học, khung giờ im lặng &amp; âm thanh tùy chỉnh
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto calendar-scroll flex flex-col gap-4">
          {notice && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs leading-snug ${
                notice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Subtle autoplay & permission reminder banner */}
          <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 leading-snug">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Cần bấm tương tác 1 lần trên trang trước khi nghe thử chuông, và kiểm tra quyền Notification của trình duyệt.
            </span>
          </div>

          {/* Browser Permission Banner */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">
                Thông báo trình duyệt (Notification API)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {permission === 'granted'
                  ? 'Đã được cấp quyền hiển thị thông báo kèm chống lặp (dedupe tag).'
                  : permission === 'denied'
                  ? 'Quyền thông báo đang bị chặn trong trình duyệt — vẫn hiển thị nhắc trong ứng dụng.'
                  : permission === 'unsupported'
                  ? 'Trình duyệt không hỗ trợ Notification API — vẫn hiển thị toast & âm thanh trong ứng dụng.'
                  : 'Cho phép để nhận thông báo đến lịch kể cả khi đang mở tab khác.'}
              </p>
            </div>
            {permission === 'granted' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                Đã bật
              </span>
            ) : permission === 'default' ? (
              <button
                type="button"
                onClick={() => void handleRequestPermission()}
                className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Bật thông báo
              </button>
            ) : null}
          </div>

          {/* Master toggle + Volume + Mute */}
          <div className="rounded-xl border border-slate-200 p-3.5 flex flex-col gap-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
              <div>
                <div className="text-xs font-semibold text-slate-900">Bật nhắc đến lịch</div>
                <div className="text-[11px] text-slate-500">
                  Tự động kiểm tra và nhắc các buổi học sắp bắt đầu trong ngày
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => onChangeSettings({ ...settings, enabled: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 shrink-0"
              />
            </label>

            <div className="pt-2.5 border-t border-slate-100 flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChangeSettings({ ...settings, muted: !settings.muted })}
                aria-label={settings.muted ? 'Bỏ tắt tiếng' : 'Tắt tiếng'}
                className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                  settings.muted
                    ? 'bg-rose-50 border-rose-200 text-rose-600'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-slate-700">Âm lượng chuông</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {settings.muted ? 'Tắt tiếng' : `${settings.volume}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={settings.muted ? 0 : settings.volume}
                  onChange={(e) => {
                    const nextVol = clampVolume(Number(e.target.value));
                    onChangeSettings({
                      ...settings,
                      volume: nextVol,
                      muted: nextVol === 0,
                    });
                  }}
                  aria-label="Âm lượng chuông"
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-700"
                />
              </div>
            </div>
          </div>

          {/* Default reminder lead times */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <div className="text-xs font-semibold text-slate-900">
              Nhắc mặc định trước giờ bắt đầu
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {REMINDER_MINUTE_OPTIONS.map((min) => {
                const checked = settings.defaultReminders.includes(min);
                return (
                  <label
                    key={min}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer select-none transition-colors ${
                      checked
                        ? 'bg-blue-50 border-blue-300 text-blue-900'
                        : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleReminder(min)}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 shrink-0"
                    />
                    <span className="truncate">{formatReminderLabel(min)}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Sound per category */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <div className="text-xs font-semibold text-slate-900">
              Âm thanh mặc định theo loại lịch
            </div>
            <div className="flex flex-col gap-2">
              {CATEGORY_LIST.map((cat) => {
                const selectedSound = settings.soundByCategory[cat];
                return (
                  <div key={cat} className="flex items-center gap-2">
                    <span className="w-28 sm:w-32 text-xs font-medium text-slate-700 truncate shrink-0">
                      {roleConfig.categoryLabels[cat]}
                    </span>
                    <select
                      value={selectedSound}
                      onChange={(e) => handleCategorySoundChange(cat, e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                    >
                      <optgroup label="Âm thanh có sẵn">
                        {BUILT_IN_SOUNDS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </optgroup>
                      {audioAssets.length > 0 && (
                        <optgroup label="Âm thanh riêng (audioAssets)">
                          {audioAssets.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({formatBytesCompact(a.size)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleTestSound(selectedSound)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold shrink-0 transition-colors cursor-pointer ${
                        testingSoundId === selectedSound
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Play className="w-3 h-3" />
                      Nghe thử
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quiet Hours */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
              <div className="flex items-center gap-2 min-w-0">
                <Moon className="w-4 h-4 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">
                    Khung giờ im lặng {isQuietNow ? '(đang áp dụng)' : ''}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Tự động không phát chuông trong khung giờ này
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.quietHours.enabled}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    quietHours: { ...settings.quietHours, enabled: e.target.checked },
                  })
                }
                className="w-4 h-4 rounded border-slate-300 text-blue-700 shrink-0"
              />
            </label>
            {settings.quietHours.enabled && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Bắt đầu
                  </label>
                  <input
                    type="time"
                    value={settings.quietHours.start}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        quietHours: { ...settings.quietHours, start: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Kết thúc
                  </label>
                  <input
                    type="time"
                    value={settings.quietHours.end}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        quietHours: { ...settings.quietHours, end: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Custom audioAssets upload & 5s recorder */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Âm thanh riêng (lưu trong TutorNoteDB)
                </div>
                <p className="text-[11px] text-slate-500">
                  Tối đa 2 MB mỗi tệp hoặc ghi âm ngắn tối đa {MAX_RECORDING_SECONDS} giây
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => void handleUploadFile(e)}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyUpload || recording}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-blue-50/50 hover:border-blue-400 text-xs font-semibold text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-blue-700" />
                {busyUpload ? 'Đang tải...' : 'Tải file âm thanh'}
              </button>

              {!recording ? (
                <button
                  type="button"
                  disabled={busyUpload}
                  onClick={() => void handleStartRecording()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Ghi âm ngắn (5s)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Dừng ghi ({secondsLeft}s)
                </button>
              )}
            </div>

            {audioAssets.length > 0 ? (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {audioAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="px-3 py-2 bg-white flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">{asset.name}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {asset.source === 'recording' ? 'Ghi âm' : 'Tải lên'} ·{' '}
                        {formatBytesCompact(asset.size)}
                        {asset.durationMs ? ` · ${(asset.durationMs / 1000).toFixed(1)}s` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleTestSound(asset.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Nghe
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAsset(asset)}
                        aria-label={`Xóa ${asset.name}`}
                        className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                Chưa có âm thanh riêng nào. Bạn có thể tải MP3/WAV/OGG hoặc ghi âm ngắn.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => stopAllSounds()}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
          >
            Dừng âm đang phát
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
