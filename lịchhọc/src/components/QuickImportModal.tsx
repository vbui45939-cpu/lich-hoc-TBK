import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Repeat,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import {
  ROLE_CONFIGS,
  WEEKDAY_SHORT_LABELS,
  formatWeekRange,
} from '../engine/scheduleEngine';
import {
  QUICK_IMPORT_EXCEL_SAMPLE,
  QUICK_IMPORT_SAMPLE_TEXT,
  analyzeQuickImportText,
  annotateQuickImportConflicts,
  buildEventsFromQuickImport,
  parseMappedQuickImportRows,
  type QuickImportColumnMapping,
} from '../engine/scheduleUtilities';
import type { ScheduleEvent, ThemePresetId, WorkspaceRole } from '../types/schedule';

interface QuickImportModalProps {
  open: boolean;
  anchorDate: Date;
  activeRole: WorkspaceRole;
  activePreset?: ThemePresetId | null;
  existingEvents: ScheduleEvent[];
  onClose: () => void;
  onImportEvents: (events: ScheduleEvent[]) => void;
}

const DEFAULT_MAPPING: QuickImportColumnMapping = {
  dayCol: 0,
  timeCol: 1,
  titleCol: 2,
  categoryCol: 3,
  locationCol: 4,
};

export function QuickImportModal({
  open,
  anchorDate,
  activeRole,
  activePreset = 'garden',
  existingEvents,
  onClose,
  onImportEvents,
}: QuickImportModalProps) {
  const [rawText, setRawText] = useState('');
  const [repeatWeekly, setRepeatWeekly] = useState(true);
  const [repeatWeeks, setRepeatWeeks] = useState(4);
  const [billableForClasses, setBillableForClasses] = useState(true);
  const [uncheckedLines, setUncheckedLines] = useState<Set<number>>(() => new Set());
  const [mapping, setMapping] = useState<QuickImportColumnMapping>(DEFAULT_MAPPING);
  const [skipHeader, setSkipHeader] = useState(false);

  const analysis = useMemo(() => analyzeQuickImportText(rawText), [rawText]);

  // Auto-sync suggested mapping & header detection whenever input text changes
  useEffect(() => {
    setMapping(analysis.suggestedMapping);
    setSkipHeader(analysis.hasHeaderRow);
    setUncheckedLines(new Set());
  }, [rawText, analysis.hasHeaderRow, analysis.suggestedMapping]);

  useEffect(() => {
    if (!open) return;
    setUncheckedLines(new Set());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsedRows = useMemo(() => {
    if (analysis.rawLines.length === 0) return [];
    const base = parseMappedQuickImportRows(analysis, mapping, skipHeader, anchorDate);
    return annotateQuickImportConflicts(base, existingEvents, activeRole);
  }, [analysis, mapping, skipHeader, anchorDate, existingEvents, activeRole]);

  const validRows = useMemo(() => parsedRows.filter((r) => r.valid), [parsedRows]);
  const conflictRows = useMemo(
    () => parsedRows.filter((r) => r.valid && Boolean(r.conflictWarning)),
    [parsedRows]
  );
  const invalidRows = useMemo(() => parsedRows.filter((r) => !r.valid), [parsedRows]);

  const selectedRows = useMemo(
    () => validRows.filter((r) => !uncheckedLines.has(r.lineNumber)),
    [validRows, uncheckedLines]
  );

  if (!open) return null;

  const roleConfig = ROLE_CONFIGS[activeRole];
  const weekRangeLabel = formatWeekRange(anchorDate);
  const clampedWeeks = Math.max(2, Math.min(16, repeatWeeks));
  const totalWillCreate = repeatWeekly
    ? selectedRows.length * clampedWeeks
    : selectedRows.length;

  const allValidSelected =
    validRows.length > 0 && selectedRows.length === validRows.length;

  const isTabular =
    analysis.format === 'excel_tsv' ||
    analysis.format === 'multi_space' ||
    analysis.columnCount >= 2;

  const columnOptions = Array.from({ length: analysis.columnCount }, (_, colIdx) => {
    const labelSample =
      (skipHeader && analysis.headerRow[colIdx]) ||
      analysis.sampleRow[colIdx] ||
      '';
    const shortSample =
      labelSample.length > 22 ? `${labelSample.slice(0, 22)}…` : labelSample;
    return {
      index: colIdx,
      label: shortSample ? `Cột ${colIdx + 1}: ${shortSample}` : `Cột ${colIdx + 1}`,
    };
  });

  const updateMappingField = (field: keyof QuickImportColumnMapping, value: number) => {
    setMapping((prev) => ({ ...prev, [field]: value }));
  };

  const toggleLine = (lineNumber: number) => {
    setUncheckedLines((prev) => {
      const next = new Set(prev);
      if (next.has(lineNumber)) {
        next.delete(lineNumber);
      } else {
        next.add(lineNumber);
      }
      return next;
    });
  };

  const toggleSelectAllValid = () => {
    if (allValidSelected) {
      setUncheckedLines(new Set(validRows.map((r) => r.lineNumber)));
    } else {
      setUncheckedLines(new Set());
    }
  };

  const handleSubmit = () => {
    if (selectedRows.length === 0) return;
    const events = buildEventsFromQuickImport(
      selectedRows,
      activeRole,
      repeatWeekly,
      clampedWeeks,
      billableForClasses,
      activePreset
    );
    onImportEvents(events);
    setRawText('');
    setRepeatWeekly(true);
    setUncheckedLines(new Set());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-[1px] no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-import-title"
        className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardPaste className="w-5 h-5 text-blue-700 shrink-0" />
            <div className="min-w-0">
              <h2 id="quick-import-title" className="text-base font-bold text-slate-900 truncate">
                Nhập nhanh TKB
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Hỗ trợ dán dòng gạch đứng (<span className="font-mono">|</span>) hoặc copy-paste bảng Excel / Google Sheets (Tab, nhiều dấu cách) · Tuần {weekRangeLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto calendar-scroll flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Dán trực tiếp từ <span className="font-semibold text-slate-800">Excel / Sheets</span> hoặc nhập dạng{' '}
              <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
                Thứ | Giờ | Môn | Loại | Phòng
              </span>
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setRawText(QUICK_IMPORT_SAMPLE_TEXT)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Mẫu gạch đứng
              </button>
              <button
                type="button"
                onClick={() => setRawText(QUICK_IMPORT_EXCEL_SAMPLE)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap"
              >
                <Table2 className="w-3.5 h-3.5" />
                Mẫu bảng Excel
              </button>
            </div>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={5}
            placeholder={'Thứ 2 | 18:00-19:30 | Toán 11 | Học thêm\nHoặc dán trực tiếp bảng copy từ Excel / Google Sheets (các cột cách nhau bằng Tab hoặc nhiều dấu cách)'}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-xs font-mono text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600 resize-y"
          />

          {/* Detected Format & Flexible Column Mapping Bar */}
          {analysis.rawLines.length > 0 && isTabular && (
            <div
              className={`rounded-xl border p-3.5 flex flex-col gap-3 ${
                analysis.format === 'excel_tsv' || analysis.format === 'multi_space'
                  ? 'bg-blue-50/55 border-blue-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <Table2 className="w-4 h-4 text-blue-700 shrink-0" />
                  <span className="font-semibold text-slate-900">
                    Nhận diện: {analysis.formatLabel}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    ({analysis.columnCount} cột)
                  </span>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipHeader}
                    onChange={(e) => setSkipHeader(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                  />
                  <span>Dòng đầu là tiêu đề cột</span>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700">
                  <span>Ngày (Thứ) *</span>
                  <select
                    value={mapping.dayCol}
                    onChange={(e) => updateMappingField('dayCol', Number(e.target.value))}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-normal text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value={-1}>— Chưa chọn —</option>
                    {columnOptions.map((opt) => (
                      <option key={opt.index} value={opt.index}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700">
                  <span>Khung giờ *</span>
                  <select
                    value={mapping.timeCol}
                    onChange={(e) => updateMappingField('timeCol', Number(e.target.value))}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-normal text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value={-1}>— Chưa chọn —</option>
                    {columnOptions.map((opt) => (
                      <option key={opt.index} value={opt.index}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700">
                  <span>Môn / Tên buổi *</span>
                  <select
                    value={mapping.titleCol}
                    onChange={(e) => updateMappingField('titleCol', Number(e.target.value))}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-normal text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value={-1}>— Chưa chọn —</option>
                    {columnOptions.map((opt) => (
                      <option key={opt.index} value={opt.index}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700">
                  <span>Loại</span>
                  <select
                    value={mapping.categoryCol}
                    onChange={(e) => updateMappingField('categoryCol', Number(e.target.value))}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-normal text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value={-1}>— Tự suy luận —</option>
                    {columnOptions.map((opt) => (
                      <option key={opt.index} value={opt.index}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700">
                  <span>Ghi chú / Phòng</span>
                  <select
                    value={mapping.locationCol}
                    onChange={(e) => updateMappingField('locationCol', Number(e.target.value))}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-normal text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value={-1}>— Bỏ qua —</option>
                    {columnOptions.map((opt) => (
                      <option key={opt.index} value={opt.index}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* Options row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={repeatWeekly}
                  onChange={(e) => setRepeatWeekly(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                />
                <Repeat className="w-3.5 h-3.5 text-blue-700" />
                <span>Lặp lại hàng tuần</span>
              </label>

              {repeatWeekly && (
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="number"
                    min={2}
                    max={16}
                    value={repeatWeeks}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      if (Number.isFinite(num)) setRepeatWeeks(num);
                    }}
                    className="w-14 px-2 py-1 text-center font-mono text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <span>tuần</span>
                </div>
              )}

              {activeRole !== 'student' && (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={billableForClasses}
                    onChange={(e) => setBillableForClasses(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                  />
                  <span>Tính phí buổi học</span>
                </label>
              )}
            </div>

            <div className="text-[11px] text-slate-500 leading-snug">
              {activeRole === 'student'
                ? 'Chế độ Học sinh: mặc định không tính phí.'
                : 'Khối Tự học luôn đặt không tính phí.'}
            </div>
          </div>

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums text-slate-700">
                  <span className="font-semibold text-slate-900">
                    Bảng xem trước ({selectedRows.length}/{validRows.length} đã chọn)
                  </span>
                  {conflictRows.length > 0 && (
                    <span className="text-amber-700 font-medium">
                      · {conflictRows.length} cảnh báo trùng giờ
                    </span>
                  )}
                  {invalidRows.length > 0 && (
                    <span className="text-rose-600 font-medium">
                      · {invalidRows.length} lỗi định dạng
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">
                  Vai trò: <span className="font-medium text-slate-700">{roleConfig.shortLabel}</span>
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[280px] overflow-y-auto calendar-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="py-2.5 pl-3 pr-2 w-9">
                          <input
                            type="checkbox"
                            aria-label="Chọn tất cả dòng hợp lệ"
                            checked={allValidSelected}
                            disabled={validRows.length === 0}
                            onChange={toggleSelectAllValid}
                            className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500 disabled:opacity-40 cursor-pointer"
                          />
                        </th>
                        <th className="py-2.5 px-2 whitespace-nowrap">Ngày</th>
                        <th className="py-2.5 px-2 whitespace-nowrap">Giờ</th>
                        <th className="py-2.5 px-2 min-w-[160px]">Tên / Môn</th>
                        <th className="py-2.5 px-2 whitespace-nowrap">Loại</th>
                        <th className="py-2.5 pl-2 pr-3 min-w-[170px]">Kiểm tra / Cảnh báo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedRows.map((row) => {
                        const isChecked = row.valid && !uncheckedLines.has(row.lineNumber);
                        const hasConflict = row.valid && Boolean(row.conflictWarning);

                        if (!row.valid) {
                          return (
                            <tr
                              key={`${row.lineNumber}-${row.raw}`}
                              className="bg-rose-50/70 text-rose-900"
                            >
                              <td className="py-2.5 pl-3 pr-2 align-top">
                                <input
                                  type="checkbox"
                                  disabled
                                  checked={false}
                                  aria-label={`Dòng ${row.lineNumber} bị lỗi`}
                                  className="w-3.5 h-3.5 rounded border-rose-300 opacity-50 cursor-not-allowed mt-0.5"
                                />
                              </td>
                              <td colSpan={4} className="py-2.5 px-2 align-top">
                                <div className="font-mono text-[11px] break-all">
                                  Dòng {row.lineNumber}: {row.raw}
                                </div>
                              </td>
                              <td className="py-2.5 pl-2 pr-3 align-top">
                                <div className="flex items-start gap-1.5 text-[11px] text-rose-700 font-medium leading-snug">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span>{row.error}</span>
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr
                            key={`${row.lineNumber}-${row.raw}`}
                            onClick={() => toggleLine(row.lineNumber)}
                            className={`cursor-pointer transition-colors ${
                              !isChecked
                                ? 'bg-slate-50/80 opacity-60'
                                : hasConflict
                                ? 'bg-amber-50/50 hover:bg-amber-50/80'
                                : 'bg-white hover:bg-blue-50/30'
                            }`}
                          >
                            <td className="py-2.5 pl-3 pr-2 align-top">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleLine(row.lineNumber)}
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Chọn dòng ${row.lineNumber}`}
                                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500 cursor-pointer mt-0.5"
                              />
                            </td>
                            <td className="py-2.5 px-2 align-top whitespace-nowrap tabular-nums">
                              <div className="font-semibold text-slate-900">
                                {row.dayIndex !== undefined
                                  ? WEEKDAY_SHORT_LABELS[row.dayIndex]
                                  : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {row.dateISO?.split('-').reverse().slice(0, 2).join('/')}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 align-top whitespace-nowrap font-mono text-[11px] text-slate-800 tabular-nums">
                              {row.startTime}–{row.endTime}
                            </td>
                            <td className="py-2.5 px-2 align-top">
                              <div className="font-semibold text-slate-900 leading-snug">
                                {row.title}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[230px]">
                                {row.subject}
                                {row.location ? ` · ${row.location}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 align-top whitespace-nowrap">
                              <div
                                className={`font-semibold text-[11px] ${
                                  row.layer === 'study_block'
                                    ? 'text-amber-700'
                                    : row.category === 'extra'
                                    ? 'text-sky-700'
                                    : 'text-blue-700'
                                }`}
                              >
                                {row.category ? roleConfig.categoryLabels[row.category] : ''}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {row.layer === 'study_block'
                                  ? 'Tự học (không phí)'
                                  : billableForClasses && activeRole !== 'student'
                                  ? 'Buổi học (có phí)'
                                  : 'Buổi học'}
                              </div>
                            </td>
                            <td className="py-2.5 pl-2 pr-3 align-top">
                              {hasConflict ? (
                                <div className="flex items-start gap-1.5 text-[11px] text-amber-800 font-medium leading-snug">
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                  <span>{row.conflictWarning}</span>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Hợp lệ</span>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500 tabular-nums">
            {totalWillCreate > 0
              ? `Sẽ lưu ${totalWillCreate} thẻ vào lưới lịch${repeatWeekly ? ` (${clampedWeeks} tuần)` : ''}`
              : 'Hỗ trợ Excel/Sheets (Tab), nhiều dấu cách, dấu | hoặc ;'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={handleSubmit}
              className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors tabular-nums"
            >
              {totalWillCreate > 0 ? `Lưu ${totalWillCreate} buổi vào lịch` : 'Lưu vào lịch'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
