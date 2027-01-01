import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CloudOff,
  Copy,
  Eye,
  ImageDown,
  Link2,
  RefreshCw,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatWeekRange, getWeekDates } from '../engine/scheduleEngine';
import {
  buildSharePayload,
  encodeSharePayload,
  formatWeeklyShareText,
} from '../engine/scheduleUtilities';
import { exportWeeklySharePng } from '../engine/shareImageRenderer';
import {
  generateShareSlug,
  revokeAndRotateShareSlug,
} from '../cloud/supabaseSyncService';
import { DEFAULT_CLOUD_SYNC_CONFIG } from '../cloud/supabaseClient';
import type { ScheduleEvent, ShareViewOptions } from '../types/schedule';

export interface ShareViewModalProps {
  open: boolean;
  anchorDate: Date;
  events: ScheduleEvent[];
  roleLabel: string;
  isDarkTheme?: boolean;
  shareOptions: ShareViewOptions;
  onChangeShareOptions: (next: ShareViewOptions) => void;
  onClose: () => void;
  onEnterReadOnlyView: (opts: ShareViewOptions, slug: string) => void;
  onNotify?: (message: string) => void;
}

export function ShareScheduleModal({
  open,
  anchorDate,
  events,
  roleLabel,
  isDarkTheme = false,
  shareOptions,
  onChangeShareOptions,
  onClose,
  onEnterReadOnlyView,
  onNotify,
}: ShareViewModalProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [rotatingSlug, setRotatingSlug] = useState(false);
  const [shareSlug, setShareSlug] = useState<string>(() => generateShareSlug(10));
  const [revokedHistory, setRevokedHistory] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    setCopiedText(false);
    setCopiedLink(false);
    setFeedback(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const rangeLabel = useMemo(() => formatWeekRange(anchorDate), [anchorDate]);

  const summaryText = useMemo(
    () =>
      formatWeeklyShareText(events, weekDates, rangeLabel, {
        showClassOrTeacher: shareOptions.showClassOrTeacher,
        showHomeworkAndGoal: shareOptions.showHomeworkAndGoal,
        includeCancelled: shareOptions.includeCancelled,
      }),
    [
      events,
      weekDates,
      rangeLabel,
      shareOptions.showClassOrTeacher,
      shareOptions.showHomeworkAndGoal,
      shareOptions.includeCancelled,
    ]
  );

  const sharePayload = useMemo(
    () =>
      buildSharePayload(events, weekDates, `Thời khóa biểu · ${roleLabel}`, {
        slug: shareSlug,
        showClassOrTeacher: shareOptions.showClassOrTeacher,
        showHomeworkAndGoal: shareOptions.showHomeworkAndGoal,
        keepBackgroundAndGlass: shareOptions.keepBackgroundAndGlass,
        includeCancelled: shareOptions.includeCancelled,
      }),
    [events, weekDates, roleLabel, shareSlug, shareOptions]
  );

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const encoded = encodeSharePayload(sharePayload);
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#share=${encoded}`;
  }, [sharePayload]);

  if (!open) return null;

  const toggleOption = (key: keyof ShareViewOptions) => {
    onChangeShareOptions({ ...shareOptions, [key]: !shareOptions[key] });
  };

  const copyToClipboard = async (text: string, type: 'text' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    if (type === 'text') {
      setCopiedText(true);
      onNotify?.('Đã copy tóm tắt lịch tuần gửi Zalo / Messenger.');
      window.setTimeout(() => setCopiedText(false), 1800);
    } else {
      setCopiedLink(true);
      onNotify?.('Đã sao chép liên kết chia sẻ chỉ xem.');
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handleExportPng = async () => {
    setExportingPng(true);
    setFeedback(null);
    try {
      const res = await exportWeeklySharePng({
        events,
        weekDates,
        rangeLabel,
        roleLabel,
        shareOptions,
        isDarkTheme,
      });
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text:
            res.error ||
            'Không thể xuất ảnh PNG trên trình duyệt này. Bạn có thể dùng Copy gửi Zalo thay thế.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        text: `Đã xuất ảnh sạch: ${res.filename}`,
      });
      onNotify?.(`Đã xuất ảnh ${res.filename}`);
    } finally {
      setExportingPng(false);
    }
  };

  const handleRegenerateSlug = async () => {
    setRotatingSlug(true);
    setFeedback(null);
    try {
      const previous = shareSlug;
      const result = await revokeAndRotateShareSlug(previous, sharePayload, {
        cloudSyncEnabled: DEFAULT_CLOUD_SYNC_CONFIG.cloudSyncEnabled,
      });
      const nextSlug = result.data?.nextSlug || generateShareSlug(10);
      setRevokedHistory((prev) => [previous, ...prev].slice(0, 3));
      setShareSlug(nextSlug);
      setCopiedLink(false);
      const msg = result.synced
        ? `Đã thu hồi mã cũ (${previous}) trên Supabase và tạo mã mới (${nextSlug}).`
        : `Đã đánh dấu thu hồi mã cũ (${previous}) và tạo mã chia sẻ mới (${nextSlug}).`;
      setFeedback({ type: 'success', text: msg });
      onNotify?.(`Đã tạo lại mã chia sẻ mới: ${nextSlug}`);
    } finally {
      setRotatingSlug(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px] no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh] tn-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center shrink-0">
              <Share2 className="w-4.5 h-4.5 text-blue-700" />
            </div>
            <div className="min-w-0">
              <h2 id="share-modal-title" className="text-base font-bold text-slate-900 truncate">
                Chia sẻ TKB chỉ xem
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Tuần {rangeLabel} · Đã loại bỏ học phí, QR, billable &amp; ghi chú riêng tư
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto calendar-scroll flex flex-col gap-4">
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-blue-900">
            <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <span>
              Chế độ chỉ xem tự động ẩn toàn bộ nút thêm/sửa/xóa, điểm danh, học phí/QR, ghi chú
              riêng tư và ô &ldquo;Hôm nay vướng chỗ nào&rdquo;.
            </span>
          </div>

          {feedback && (
            <div
              className={`flex items-start gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* 3 Visibility Toggles before export / open read-only */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col gap-2.5">
            <div className="text-xs font-semibold text-slate-800">
              Tùy chọn hiển thị trước khi xuất / mở chỉ xem
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 cursor-pointer select-none">
                <span>Tên lớp / GV</span>
                <input
                  type="checkbox"
                  checked={shareOptions.showClassOrTeacher}
                  onChange={() => toggleOption('showClassOrTeacher')}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 cursor-pointer select-none">
                <span>BTVN &amp; mục tiêu</span>
                <input
                  type="checkbox"
                  checked={shareOptions.showHomeworkAndGoal}
                  onChange={() => toggleOption('showHomeworkAndGoal')}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 cursor-pointer select-none">
                <span>Giữ nền &amp; kính</span>
                <input
                  type="checkbox"
                  checked={shareOptions.keepBackgroundAndGlass}
                  onChange={() => toggleOption('keepBackgroundAndGlass')}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
              </label>
            </div>
          </section>

          {/* Primary Actions: Open Read-Only + Export Clean PNG */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterReadOnlyView(shareOptions, shareSlug);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 text-white hover:bg-blue-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              Mở chế độ chỉ xem
            </button>
            <button
              type="button"
              disabled={exportingPng}
              onClick={() => void handleExportPng()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <ImageDown className="w-4 h-4 text-blue-700" />
              {exportingPng ? 'Đang xuất ảnh PNG...' : 'Xuất ảnh PNG sạch (.png)'}
            </button>
          </div>

          {/* Short Read-Only Share Link + Rotate/Revoke Slug */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">
                  Link chia sẻ rút gọn (đã lọc dữ liệu riêng)
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                  <span>
                    Mã hiện tại:{' '}
                    <code className="font-mono font-semibold text-blue-700">{shareSlug}</code>
                  </span>
                  {!DEFAULT_CLOUD_SYNC_CONFIG.cloudSyncEnabled && (
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-400">
                      <CloudOff className="w-3 h-3" />
                      (cục bộ)
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={rotatingSlug}
                  onClick={() => void handleRegenerateSlug()}
                  title="Thu hồi mã cũ (cập nhật revoked_at nếu bật đồng bộ Supabase) và tạo mã mới"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${rotatingSlug ? 'animate-spin' : ''}`} />
                  Tạo lại mã
                </button>
                <button
                  type="button"
                  onClick={() => void copyToClipboard(shareUrl, 'link')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Đã copy
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      Copy link
                    </>
                  )}
                </button>
              </div>
            </div>
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-mono text-slate-600 focus:outline-none"
            />
            {revokedHistory.length > 0 && (
              <div className="text-[10.5px] text-amber-700">
                Đã thu hồi mã cũ: <span className="font-mono">{revokedHistory.join(', ')}</span>
              </div>
            )}
          </section>

          {/* Zalo / Messenger Summary Copy */}
          <section className="flex flex-col gap-2 pt-3 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Copy tóm tắt gửi Zalo / Messenger
                </h3>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={shareOptions.includeCancelled}
                    onChange={() => toggleOption('includeCancelled')}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700"
                  />
                  <span>Hiển thị cả buổi Đã hủy</span>
                </label>
              </div>
              <button
                type="button"
                onClick={() => void copyToClipboard(summaryText, 'text')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedText ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-emerald-800">Đã copy</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy nội dung</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              readOnly
              value={summaryText}
              rows={8}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-mono text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-y"
            />
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 truncate">
            Đồng bộ đám mây (Supabase): <strong className="font-medium text-slate-700">Đang tắt</strong> (chế độ cục bộ)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

export const ShareViewModal = ShareScheduleModal;
