import { useEffect, useState } from 'react';
import { Check, Copy, Landmark, Printer, X } from 'lucide-react';
import {
  SESSION_ATTENDANCE_META,
  formatHoursCompact,
  formatVND,
  getEventColorOption,
} from '../engine/scheduleEngine';
import { buildInvoiceCode, buildTransferNote } from '../engine/tuitionEngine';
import type { BankInfo, TuitionMonthlySummary } from '../types/schedule';

interface TuitionInvoiceModalProps {
  open: boolean;
  summary: TuitionMonthlySummary | null;
  bankInfo: BankInfo;
  chargeUnexcused: boolean;
  onClose: () => void;
  onTogglePaid: () => void;
  onUpdateBankInfo: (next: BankInfo) => void;
}

/** Deterministic crisp inline SVG QR placeholder frame (zero external URLs). */
function QrPlaceholderSvg() {
  const pattern = [
    '1111111010101111111',
    '1000001001001000001',
    '1011101011101011101',
    '1011101000101011101',
    '1011101010001011101',
    '1000001001101000001',
    '1111111010101111111',
    '0000000011000000000',
    '1011011101101101010',
    '0100100010110010101',
    '1110111011011101100',
    '0000000010100110011',
    '1111111011011010110',
    '1000001000110101001',
    '1011101011001110101',
    '1011101001100011010',
    '1011101010111010111',
    '1000001011000100100',
    '1111111001011011011',
  ];

  return (
    <svg
      viewBox="0 0 19 19"
      className="w-28 h-28 bg-white p-1.5 border border-slate-300 rounded-lg shrink-0"
      aria-label="Khung mã QR chuyển khoản minh họa"
      role="img"
    >
      {pattern.map((row, y) =>
        row.split('').map((cell, x) =>
          cell === '1' ? (
            <rect
              key={`${x}_${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export function TuitionInvoiceModal({
  open,
  summary,
  bankInfo,
  chargeUnexcused,
  onClose,
  onTogglePaid,
  onUpdateBankInfo,
}: TuitionInvoiceModalProps) {
  const [editingBank, setEditingBank] = useState(false);
  const [draftBank, setDraftBank] = useState<BankInfo>(bankInfo);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraftBank(bankInfo);
  }, [bankInfo]);

  useEffect(() => {
    if (!open) return;
    setEditingBank(false);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open || !summary) return null;

  const { profile, monthKey, items } = summary;
  const [year, month] = monthKey.split('-');
  const monthLabel = `Tháng ${Number(month)}/${year}`;
  const invoiceCode = buildInvoiceCode(profile, monthKey);
  const transferNote = buildTransferNote(profile, monthKey);
  const colorOpt = getEventColorOption({
    color: profile.color,
    layer: 'class_session',
    category: 'official',
  });

  const handleCopyTransfer = async () => {
    try {
      await navigator.clipboard.writeText(
        `${bankInfo.bankName} - ${bankInfo.accountNumber} - ${bankInfo.accountHolder} - ${formatVND(
          summary.totalAmount
        )} - ${transferNote}`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  const handleSaveBank = () => {
    onUpdateBankInfo({
      bankName: draftBank.bankName.trim() || bankInfo.bankName,
      accountNumber: draftBank.accountNumber.trim() || bankInfo.accountNumber,
      accountHolder: draftBank.accountHolder.trim().toUpperCase() || bankInfo.accountHolder,
    });
    setEditingBank(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-2 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Phiếu học phí ${profile.name}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
      >
        {/* Top Action Bar (hidden on print) */}
        <div className="no-print px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePaid}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                summary.paid
                  ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {summary.paid ? 'Trạng thái: Đã đóng' : 'Trạng thái: Chưa đóng'}
            </button>
            <button
              type="button"
              onClick={() => setEditingBank((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5" />
              {editingBank ? 'Đóng sửa TK' : 'Sửa thông tin TK'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyTransfer}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Đã chép
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Chép CK
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              In / Lưu PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng phiếu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline Bank Info Editor (hidden on print) */}
        {editingBank && (
          <div className="no-print px-5 py-3 bg-blue-50/60 border-b border-blue-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Ngân hàng
              </label>
              <input
                type="text"
                value={draftBank.bankName}
                onChange={(e) => setDraftBank({ ...draftBank, bankName: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Số tài khoản
              </label>
              <input
                type="text"
                value={draftBank.accountNumber}
                onChange={(e) =>
                  setDraftBank({ ...draftBank, accountNumber: e.target.value })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Chủ tài khoản
                </label>
                <input
                  type="text"
                  value={draftBank.accountHolder}
                  onChange={(e) =>
                    setDraftBank({ ...draftBank, accountHolder: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg uppercase"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveBank}
                className="px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 whitespace-nowrap"
              >
                Lưu
              </button>
            </div>
          </div>
        )}

        {/* PRINTABLE / SCREENSHOT INVOICE SHEET */}
        <div className="print-invoice-area flex-1 overflow-y-auto calendar-scroll p-6 sm:p-8 bg-white">
          {/* Invoice Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="text-lg font-bold tracking-tight text-slate-900">
                Lịch<span className="text-blue-700">Học</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 mt-2">
                Phiếu báo học phí {monthLabel}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                Mã phiếu: {invoiceCode}
              </p>
            </div>

            <div className="sm:text-right">
              <div
                className={`inline-block text-xs font-semibold px-3 py-1 rounded border ${
                  summary.paid
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {summary.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}
              </div>
              <p className="text-[11px] text-slate-500 mt-2 tabular-nums">
                Ngày lập: {new Date().toLocaleDateString('vi-VN')}
              </p>
            </div>
          </div>

          {/* Student / Class Meta */}
          <div className="py-5 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-[11px] font-semibold text-slate-400">Học sinh / Lớp học</div>
              <div className="flex items-center gap-2 mt-1">
                <span className={`w-3 h-3 rounded-sm shrink-0 ${colorOpt.swatchClass}`} />
                <span className="font-bold text-slate-900">{profile.name}</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Hình thức: {profile.classType === 'one_on_one' ? 'Kèm 1-1' : 'Lớp nhóm'}
                {profile.phoneOrParent ? ` · ${profile.phoneOrParent}` : ''}
              </div>
            </div>

            <div className="sm:text-right">
              <div className="text-[11px] font-semibold text-slate-400">Đơn giá áp dụng</div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums mt-1">
                {formatVND(profile.unitRate)} /{' '}
                {profile.rateType === 'per_hour' ? 'giờ' : 'buổi'}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {chargeUnexcused
                  ? 'Có tính phí buổi Vắng không phép'
                  : 'Miễn phí buổi Vắng có phép & không phép'}
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="py-5">
            <h3 className="text-xs font-semibold text-slate-600 mb-3">
              Chi tiết các buổi học đã điểm danh trong tháng
            </h3>

            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                Chưa có buổi học tính phí nào được điểm danh trong {monthLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3 whitespace-nowrap">Ngày</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Giờ học</th>
                      <th className="py-2.5 px-3">Nội dung / Lớp</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Điểm danh</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => {
                      const attMeta = SESSION_ATTENDANCE_META[item.attendance];
                      return (
                        <tr key={item.eventId}>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap text-slate-700">
                            {item.date.split('-').reverse().join('/')}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap text-slate-600">
                            {item.startTime}–{item.endTime}
                            <span className="text-slate-400 ml-1">
                              ({formatHoursCompact(item.durationMinutes)})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-900 font-medium">
                            {item.title}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-slate-700">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${attMeta.dotClass}`}
                              />
                              {attMeta.shortLabel}
                            </span>
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                              item.charged
                                ? 'font-semibold text-slate-900'
                                : 'text-slate-400'
                            }`}
                          >
                            {item.charged ? formatVND(item.amount) : 'Miễn phí'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Total Summary Box */}
            <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="text-xs text-slate-500 tabular-nums leading-relaxed">
                <div>
                  Tổng buổi tính phí:{' '}
                  <strong className="text-slate-800">{summary.chargedSessionCount} buổi</strong>{' '}
                  ({formatHoursCompact(summary.billableMinutes)})
                </div>
                {(summary.cancelledExcludedCount > 0 ||
                  summary.unmarkedExcludedCount > 0) && (
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Đã loại trừ: {summary.cancelledExcludedCount} buổi hủy ·{' '}
                    {summary.unmarkedExcludedCount} buổi chưa điểm danh
                  </div>
                )}
              </div>

              <div className="sm:text-right">
                <div className="text-xs font-medium text-slate-500">
                  Tổng tiền thanh toán
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-0.5">
                  {formatVND(summary.totalAmount)}
                </div>
              </div>
            </div>
          </div>

          {/* Bank Transfer & QR Placeholder Frame */}
          <div className="mt-4 pt-5 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center gap-5 bg-slate-50/70 border rounded-xl p-4">
            <div className="flex flex-col items-center gap-1 shrink-0">
              <QrPlaceholderSvg />
              <span className="text-[10px] font-medium text-slate-500">
                Mã QR chuyển khoản
              </span>
            </div>

            <div className="flex-1 min-w-0 text-xs flex flex-col gap-1.5">
              <div className="font-semibold text-slate-900 text-sm mb-0.5">
                Thông tin chuyển khoản
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-slate-500 w-24 shrink-0">Ngân hàng:</span>
                <span className="font-semibold text-slate-900">{bankInfo.bankName}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-slate-500 w-24 shrink-0">Số tài khoản:</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums text-sm">
                  {bankInfo.accountNumber}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-slate-500 w-24 shrink-0">Chủ tài khoản:</span>
                <span className="font-semibold text-slate-900 uppercase">
                  {bankInfo.accountHolder}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-slate-500 w-24 shrink-0">Nội dung CK:</span>
                <span className="font-mono font-semibold text-blue-700 break-all">
                  {transferNote}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
