import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  HardDrive,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  applyBackupImport,
  buildTutorNoteBackupJson,
  computeBackupDiff,
  computeStoreCountsFromState,
  formatBytesCompact,
  getDbBackupStats,
  parseAndValidateTutorNoteBackup,
  type ApplyBackupImportResult,
  type StoreCountsSummary,
  type TutorNoteBackupParseResult,
} from '../storage/localStore';
import type { ScheduleState, WallpaperConfig } from '../types/schedule';

type BackupTab = 'export' | 'import';
type ImportMode = 'merge' | 'replace';

interface DataBackupModalProps {
  open: boolean;
  state: ScheduleState;
  wallpaper: WallpaperConfig | null;
  usingIndexedDB?: boolean;
  onClose: () => void;
  onBackupImported: (
    result: ApplyBackupImportResult,
    mode: ImportMode
  ) => void;
}

export function DataBackupModal({
  open,
  state,
  wallpaper,
  usingIndexedDB = true,
  onClose,
  onBackupImported,
}: DataBackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<BackupTab>('export');
  const [includeMedia, setIncludeMedia] = useState(false);
  const [includeAudioAssets, setIncludeAudioAssets] = useState(false);
  const [importIncludeMedia, setImportIncludeMedia] = useState(true);
  const [importIncludeAudio, setImportIncludeAudio] = useState(true);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [stats, setStats] = useState<StoreCountsSummary>(() =>
    computeStoreCountsFromState(state, wallpaper)
  );
  const [parsedResult, setParsedResult] = useState<TutorNoteBackupParseResult | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Reset modal transient state on open
  useEffect(() => {
    if (!open) return;
    setActiveTab('export');
    setIncludeMedia(false);
    setIncludeAudioAssets(false);
    setImportIncludeMedia(true);
    setImportIncludeAudio(true);
    setImportMode('merge');
    setConfirmReplace(false);
    setParsedResult(null);
    setSelectedFileName('');
    setFeedback(null);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Load real TutorNoteDB stats (including mediaBlobs byte size) WITHOUT decoding blobs to base64
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setStats(computeStoreCountsFromState(state, wallpaper));
    void getDbBackupStats(state, wallpaper).then((nextStats) => {
      if (!cancelled) setStats(nextStats);
    });
    return () => {
      cancelled = true;
    };
  }, [open, state, wallpaper]);

  // Estimate JSON export size without reading/encoding Blobs into base64
  const estimatedExportBytes = useMemo(() => {
    const baseDataBytes = Math.max(
      512,
      new Blob([
        JSON.stringify({
          events: state.events,
          profiles: state.tuitionProfiles ?? [],
          invoices: state.invoicePaidMap ?? {},
        }),
      ]).size
    );
    let extraBytes = 0;
    // base64 expands binary Blob size by ~4/3 (computed lazily without reading Blobs)
    if (includeMedia) extraBytes += Math.round(stats.mediaBlobBytes * 1.34);
    if (includeAudioAssets) extraBytes += Math.round(stats.audioAssetBytes * 1.34);
    return baseDataBytes + extraBytes;
  }, [state, includeMedia, includeAudioAssets, stats.mediaBlobBytes, stats.audioAssetBytes]);

  const diffSummary = useMemo(() => {
    if (!parsedResult?.ok || !parsedResult.backup) return null;
    return computeBackupDiff(state, parsedResult.backup);
  }, [parsedResult, state]);

  if (!open) return null;

  const hasMediaInDb = stats.mediaBlobCount > 0;
  const hasAudioInDb = stats.audioAssetCount > 0;
  const hasMediaInFile = Boolean(
    parsedResult?.hasWallpaper || (parsedResult?.stickerCount ?? 0) > 0
  );
  const hasAudioInFile = (parsedResult?.audioAssetCount ?? 0) > 0;

  const handleExport = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      const { json, filename, sizeBytes, counts } = await buildTutorNoteBackupJson(
        state,
        wallpaper,
        includeMedia,
        includeAudioAssets
      );
      setStats(counts);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback({
        type: 'success',
        text: `Đã xuất ${filename} (${formatBytesCompact(sizeBytes)}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? `Không thể xuất tệp sao lưu: ${err.message}`
            : 'Không thể xuất tệp sao lưu. Vui lòng thử lại.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setFeedback(null);
    setConfirmReplace(false);
    setImportMode('merge');
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseAndValidateTutorNoteBackup(text);
      setParsedResult(result);
      setImportIncludeMedia(Boolean(result.hasWallpaper || result.stickerCount > 0));
      setImportIncludeAudio(result.audioAssetCount > 0);
    };
    reader.onerror = () => {
      setParsedResult({
        ok: false,
        error: 'Không thể đọc tệp đã chọn. Vui lòng thử lại.',
        skippedInvalidSchedules: 0,
        hasWallpaper: false,
        stickerCount: 0,
        audioAssetCount: 0,
      });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!parsedResult?.ok || !parsedResult.backup) return;
    if (importMode === 'replace' && !confirmReplace) return;
    setImporting(true);
    setFeedback(null);
    try {
      const res = await applyBackupImport(
        state,
        wallpaper,
        parsedResult.backup,
        importMode,
        {
          includeMedia: importIncludeMedia && hasMediaInFile,
          includeAudioAssets: importIncludeAudio && hasAudioInFile,
          usingIndexedDB,
        }
      );
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: res.warning || 'Không thể khôi phục dữ liệu. Vui lòng thử lại.',
        });
        return;
      }
      onBackupImported(res, importMode);
      onClose();
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? `Lỗi khi khôi phục dữ liệu: ${err.message}`
            : 'Lỗi khi khôi phục dữ liệu. Vui lòng thử lại.',
      });
    } finally {
      setImporting(false);
    }
  };

  const formattedExportDate = parsedResult?.backup?.exportedAt
    ? new Date(parsedResult.backup.exportedAt).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : null;

  const canSubmitRestore =
    Boolean(parsedResult?.ok && parsedResult.backup) &&
    !importing &&
    (importMode === 'merge' || confirmReplace);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px] no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh] tn-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center shrink-0">
              <FileJson className="w-5 h-5 text-blue-700" />
            </div>
            <div className="min-w-0">
              <h2 id="backup-modal-title" className="text-base font-bold text-slate-900 truncate">
                Sao lưu &amp; Khôi phục JSON
              </h2>
              <p className="text-xs text-slate-500">
                Đồng bộ an toàn dữ liệu localStorage &amp; TutorNoteDB (IndexedDB)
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

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 bg-slate-50/70 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('export');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'export'
                ? 'border-blue-700 text-blue-800 bg-white rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            Xuất dữ liệu
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('import');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'import'
                ? 'border-blue-700 text-blue-800 bg-white rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Nhập dữ liệu (Preview đối chiếu)
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto calendar-scroll flex flex-col gap-4">
          {!usingIndexedDB && (
            <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl border bg-amber-50 border-amber-300 text-amber-900 text-xs leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Trình duyệt đang chặn IndexedDB (ví dụ chế độ ẩn danh hoặc bộ nhớ bị tắt).
                Ứng dụng đã chuyển sang đọc/ghi tạm trong phiên hiện tại — hãy xuất tệp JSON sao lưu trước khi đóng tab!
              </span>
            </div>
          )}

          {feedback && (
            <div
              className={`flex items-start gap-2.5 px-3.5 py-3 rounded-xl border text-xs leading-relaxed ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {activeTab === 'export' ? (
            <div className="flex flex-col gap-4 tn-view-enter">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2.5">
                  <Database className="w-3.5 h-3.5 text-blue-700" />
                  Thống kê dữ liệu hiện có trong TutorNoteDB
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                    <div className="text-[11px] text-slate-500">schedules</div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                      {stats.schedules}
                    </div>
                    <div className="text-[10.5px] text-slate-500">Lịch học / tự học</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                    <div className="text-[11px] text-slate-500">students</div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                      {stats.students}
                    </div>
                    <div className="text-[10.5px] text-slate-500">Học sinh &amp; hồ sơ</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                    <div className="text-[11px] text-slate-500">attendanceLogs</div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                      {stats.attendanceLogs}
                    </div>
                    <div className="text-[10.5px] text-slate-500">Bản ghi điểm danh</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                    <div className="text-[11px] text-slate-500">invoices</div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                      {stats.invoices}
                    </div>
                    <div className="text-[10.5px] text-slate-500">Hóa đơn học phí</div>
                  </div>
                  <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 px-3 py-2.5">
                    <div className="text-[11px] text-indigo-700 font-medium inline-flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5" />
                      audioAssets
                    </div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {stats.audioAssetCount} tệp
                    </div>
                    <div className="text-[10.5px] text-slate-500 tabular-nums">
                      ~{formatBytesCompact(stats.audioAssetBytes)}
                    </div>
                  </div>
                  <div className="col-span-2 rounded-xl border border-blue-200/80 bg-blue-50/40 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-blue-700 font-medium inline-flex items-center gap-1">
                        <HardDrive className="w-3.5 h-3.5" />
                        mediaBlobs (Ảnh nền &amp; Sticker riêng)
                      </div>
                      <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                        {stats.mediaBlobCount} tệp · ~{formatBytesCompact(stats.mediaBlobBytes)}
                      </div>
                    </div>
                    <span className="text-[10.5px] text-slate-500 text-right max-w-[160px] leading-snug">
                      Chỉ mã hóa base64 khi bật tùy chọn bên dưới
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label
                  className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                    hasMediaInDb
                      ? 'border-slate-200 bg-white hover:bg-slate-50/80 cursor-pointer'
                      : 'border-slate-200/70 bg-slate-50/60 opacity-65 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">
                      Kèm ảnh nền &amp; sticker riêng
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {hasMediaInDb
                        ? 'Chuyển các ảnh Blob sang base64 và đóng gói vào trường media của tệp JSON.'
                        : 'Hiện chưa có ảnh nền hoặc sticker tự tải nào trong bộ nhớ.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeMedia && hasMediaInDb}
                    disabled={!hasMediaInDb}
                    onChange={(e) => setIncludeMedia(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-700 shrink-0 disabled:opacity-50"
                  />
                </label>

                <label
                  className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                    hasAudioInDb
                      ? 'border-slate-200 bg-white hover:bg-slate-50/80 cursor-pointer'
                      : 'border-slate-200/70 bg-slate-50/60 opacity-65 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">
                      Kèm âm thanh riêng (audioAssets)
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {hasAudioInDb
                        ? `Đóng gói ${stats.audioAssetCount} tệp âm thanh/ghi âm (~${formatBytesCompact(stats.audioAssetBytes)}) sang base64 khi xuất.`
                        : 'Hiện chưa có âm thanh tải lên hoặc ghi âm nào trong bộ nhớ.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeAudioAssets && hasAudioInDb}
                    disabled={!hasAudioInDb}
                    onChange={(e) => setIncludeAudioAssets(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-700 shrink-0 disabled:opacity-50"
                  />
                </label>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
                <span>
                  Cấu trúc:{' '}
                  <code className="font-mono text-[10.5px] text-slate-800">
                    {'{ schemaVersion, exportedAt, uiPrefs, data'}
                    {(includeMedia && hasMediaInDb) || (includeAudioAssets && hasAudioInDb) ? ', media' : ''}
                    {' }'}
                  </code>
                </span>
                <span>
                  Ước tính: <strong className="text-slate-900">~{formatBytesCompact(estimatedExportBytes)}</strong>
                </span>
              </div>

              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExport()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 text-white hover:bg-blue-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {exporting
                  ? 'Đang đóng gói tệp JSON...'
                  : 'Xuất tệp tutornote-backup-YYYY-MM-DD.json'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4 tn-view-enter">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center justify-center gap-1.5 py-5 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 hover:bg-blue-50/40 hover:border-blue-400 transition-colors text-slate-700 cursor-pointer"
              >
                <Upload className="w-5 h-5 text-blue-700" />
                <span className="text-xs font-semibold">
                  {selectedFileName
                    ? `Đã chọn: ${selectedFileName}`
                    : 'Chọn tệp sao lưu .json từ thiết bị'}
                </span>
                <span className="text-[11px] text-slate-500">
                  Tự kiểm tra cấu trúc (schemaVersion, mảng dữ liệu) trước khi ghi
                </span>
              </button>

              {parsedResult && !parsedResult.ok && (
                <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    <div className="font-semibold">Tệp JSON không hợp lệ — đã chặn ghi vào DB</div>
                    <div className="mt-0.5">{parsedResult.error}</div>
                  </div>
                </div>
              )}

              {parsedResult?.ok && parsedResult.backup && diffSummary && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 px-0.5">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      JSON hợp lệ (schemaVersion: {parsedResult.backup.schemaVersion})
                    </span>
                    <span className="tabular-nums text-slate-500">
                      {formattedExportDate ? `Xuất lúc: ${formattedExportDate}` : ''}
                    </span>
                  </div>

                  {parsedResult.skippedInvalidSchedules > 0 && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                      <span>
                        Đã bỏ qua {parsedResult.skippedInvalidSchedules} mục lịch học thiếu trường bắt buộc.
                      </span>
                    </div>
                  )}

                  {/* Diff Preview Table */}
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 text-[11px] font-semibold text-slate-700">
                      Đối chiếu: Dữ liệu hiện tại vs Dữ liệu trong file
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] text-slate-500 bg-white">
                            <th className="py-2 px-3 font-medium">Bảng dữ liệu</th>
                            <th className="py-2 px-2.5 text-right font-medium">Hiện tại</th>
                            <th className="py-2 px-2.5 text-right font-medium">Trong file</th>
                            <th className="py-2 px-2.5 text-right font-medium text-emerald-700">Thêm mới</th>
                            <th className="py-2 px-3 text-right font-medium text-amber-700">Trùng id</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 tabular-nums">
                          {diffSummary.rows.map((row) => (
                            <tr key={row.key} className="bg-white">
                              <td className="py-2 px-3 font-medium text-slate-800">{row.label}</td>
                              <td className="py-2 px-2.5 text-right text-slate-600">{row.current}</td>
                              <td className="py-2 px-2.5 text-right font-semibold text-slate-900">{row.incoming}</td>
                              <td className="py-2 px-2.5 text-right font-semibold text-emerald-700">
                                +{row.added}
                              </td>
                              <td className="py-2 px-3 text-right font-medium text-amber-700">
                                {row.duplicate}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-slate-200 bg-slate-50/90 font-bold text-slate-900 tabular-nums">
                            <td className="py-2 px-3">Tổng cộng</td>
                            <td className="py-2 px-2.5 text-right">{diffSummary.totalCurrent}</td>
                            <td className="py-2 px-2.5 text-right">{diffSummary.totalIncoming}</td>
                            <td className="py-2 px-2.5 text-right text-emerald-700">
                              +{diffSummary.totalAdded}
                            </td>
                            <td className="py-2 px-3 text-right text-amber-700">
                              {diffSummary.totalDuplicate}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Optional Media & Audio restore */}
                  {hasMediaInFile && (
                    <label className="rounded-xl border border-blue-200/80 bg-blue-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-slate-800 cursor-pointer select-none">
                      <span>
                        Khôi phục kèm media trong tệp (
                        {[
                          parsedResult.hasWallpaper ? 'ảnh nền' : null,
                          parsedResult.stickerCount > 0
                            ? `${parsedResult.stickerCount} sticker`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                        )
                      </span>
                      <input
                        type="checkbox"
                        checked={importIncludeMedia}
                        onChange={(e) => setImportIncludeMedia(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-700 shrink-0"
                      />
                    </label>
                  )}

                  {hasAudioInFile && (
                    <label className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-slate-800 cursor-pointer select-none">
                      <span>
                        Khôi phục kèm âm thanh riêng ({parsedResult.audioAssetCount} tệp)
                      </span>
                      <input
                        type="checkbox"
                        checked={importIncludeAudio}
                        onChange={(e) => setImportIncludeAudio(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-700 shrink-0"
                      />
                    </label>
                  )}

                  {/* Mode Selector */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setImportMode('merge');
                        setConfirmReplace(false);
                      }}
                      className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                        importMode === 'merge'
                          ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600/30'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">
                        Gộp (Merge theo id)
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        Giữ dữ liệu hiện có, thêm mới mục chưa có và cập nhật mục trùng id.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace')}
                      className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                        importMode === 'replace'
                          ? 'border-rose-500 bg-rose-50/60 ring-1 ring-rose-500/30'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">Ghi đè toàn bộ</div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        Xóa dữ liệu cũ và thay thế hoàn toàn bằng nội dung trong tệp JSON.
                      </p>
                    </button>
                  </div>

                  {importMode === 'replace' && (
                    <label className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={confirmReplace}
                        onChange={(e) => setConfirmReplace(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded border-rose-300 text-rose-600 shrink-0"
                      />
                      <span>
                        Tôi xác nhận muốn <strong>ghi đè toàn bộ</strong> dữ liệu hiện tại (không thể hoàn tác nếu chưa sao lưu trước).
                      </span>
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={!canSubmitRestore}
                    onClick={() => void handleConfirmRestore()}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      importMode === 'replace'
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-blue-700 text-white hover:bg-blue-800'
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    {importing
                      ? 'Đang khôi phục dữ liệu...'
                      : 'Xác nhận khôi phục'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 truncate">
            {activeTab === 'export'
              ? 'Dữ liệu chỉ lưu cục bộ trên trình duyệt của bạn'
              : 'Sau khi nhập sẽ tự động cập nhật giao diện & lịch tuần'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
