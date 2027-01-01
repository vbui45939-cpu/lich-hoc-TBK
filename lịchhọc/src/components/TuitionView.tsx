import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EVENT_COLOR_OPTIONS,
  EVENT_COLOR_ORDER,
  ROLE_CONFIGS,
  addMonths,
  formatHoursCompact,
  formatMonthTitle,
  formatVND,
  getEventColorOption,
} from '../engine/scheduleEngine';
import {
  buildInvoiceKey,
  computeMonthlyTuitionSummaries,
  getMonthKey,
} from '../engine/tuitionEngine';
import type {
  BankInfo,
  EventColor,
  ScheduleEvent,
  TuitionClassType,
  TuitionMonthlySummary,
  TuitionProfile,
  TuitionRateType,
  WorkspaceRole,
} from '../types/schedule';
import { TuitionInvoiceModal } from './TuitionInvoiceModal';

interface TuitionViewProps {
  activeRole: WorkspaceRole;
  anchorDate: Date;
  onChangeAnchorDate: (next: Date) => void;
  events: ScheduleEvent[];
  profiles: TuitionProfile[];
  chargeUnexcused: boolean;
  invoicePaidMap: Record<string, boolean>;
  bankInfo: BankInfo;
  onToggleChargeUnexcused: () => void;
  onToggleInvoicePaid: (invoiceKey: string, currentPaid: boolean) => void;
  onAddProfile: (payload: Omit<TuitionProfile, 'id'>) => void;
  onUpdateProfile: (id: string, patch: Partial<TuitionProfile>) => void;
  onDeleteProfile: (id: string) => void;
  onUpdateBankInfo: (next: BankInfo) => void;
}

export function TuitionView({
  activeRole,
  anchorDate,
  onChangeAnchorDate,
  events,
  profiles,
  chargeUnexcused,
  invoicePaidMap,
  bankInfo,
  onToggleChargeUnexcused,
  onToggleInvoicePaid,
  onAddProfile,
  onUpdateProfile,
  onDeleteProfile,
  onUpdateBankInfo,
}: TuitionViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<TuitionProfile | null>(null);
  const [invoiceProfileId, setInvoiceProfileId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [classType, setClassType] = useState<TuitionClassType>('one_on_one');
  const [rateType, setRateType] = useState<TuitionRateType>('per_session');
  const [unitRate, setUnitRate] = useState('350000');
  const [color, setColor] = useState<EventColor>('blue');
  const [matchKeyword, setMatchKeyword] = useState('');
  const [phoneOrParent, setPhoneOrParent] = useState('');
  const [notes, setNotes] = useState('');
  const [formRoles, setFormRoles] = useState<WorkspaceRole[]>([activeRole]);
  const [formError, setFormError] = useState('');

  const monthKey = useMemo(() => getMonthKey(anchorDate), [anchorDate]);
  const monthTitle = useMemo(() => formatMonthTitle(anchorDate), [anchorDate]);

  const summaries = useMemo(
    () =>
      computeMonthlyTuitionSummaries(
        events,
        profiles,
        activeRole,
        monthKey,
        chargeUnexcused,
        invoicePaidMap
      ),
    [events, profiles, activeRole, monthKey, chargeUnexcused, invoicePaidMap]
  );

  const totals = useMemo(() => {
    let totalDue = 0;
    let totalPaid = 0;
    let totalUnpaid = 0;
    let activeProfiles = 0;

    for (const s of summaries) {
      totalDue += s.totalAmount;
      if (s.totalAmount > 0) {
        activeProfiles += 1;
        if (s.paid) totalPaid += s.totalAmount;
        else totalUnpaid += s.totalAmount;
      }
    }
    return { totalDue, totalPaid, totalUnpaid, activeProfiles };
  }, [summaries]);

  const invoiceSummary: TuitionMonthlySummary | null = useMemo(
    () =>
      invoiceProfileId
        ? summaries.find((s) => s.profile.id === invoiceProfileId) ?? null
        : null,
    [invoiceProfileId, summaries]
  );

  const openCreateForm = () => {
    setEditingProfile(null);
    setName('');
    setClassType(activeRole === 'freelance' ? 'one_on_one' : 'group');
    setRateType('per_session');
    setUnitRate(activeRole === 'freelance' ? '350000' : '1000000');
    setColor('blue');
    setMatchKeyword('');
    setPhoneOrParent('');
    setNotes('');
    setFormRoles([activeRole]);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (p: TuitionProfile) => {
    setEditingProfile(p);
    setName(p.name);
    setClassType(p.classType);
    setRateType(p.rateType);
    setUnitRate(String(p.unitRate));
    setColor(p.color);
    setMatchKeyword(p.matchKeyword ?? '');
    setPhoneOrParent(p.phoneOrParent ?? '');
    setNotes(p.notes ?? '');
    setFormRoles(p.roles.length > 0 ? p.roles : [activeRole]);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmitProfile = (e: FormEvent) => {
    e.preventDefault();
    const numericRate = Number(unitRate.replace(/[^\d]/g, ''));
    if (!name.trim()) {
      setFormError('Vui lòng nhập tên học sinh hoặc lớp học.');
      return;
    }
    if (!numericRate || numericRate <= 0) {
      setFormError('Đơn giá phải lớn hơn 0.');
      return;
    }

    const payload: Omit<TuitionProfile, 'id'> = {
      name: name.trim(),
      classType,
      rateType,
      unitRate: numericRate,
      color,
      matchKeyword: matchKeyword.trim() || undefined,
      phoneOrParent: phoneOrParent.trim() || undefined,
      notes: notes.trim() || undefined,
      roles: formRoles,
    };

    if (editingProfile) {
      onUpdateProfile(editingProfile.id, payload);
    } else {
      onAddProfile(payload);
    }
    setFormOpen(false);
  };

  const toggleFormRole = (r: WorkspaceRole) => {
    setFormRoles((prev) =>
      prev.includes(r) ? (prev.length > 1 ? prev.filter((x) => x !== r) : prev) : [...prev, r]
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              Quản lý học sinh &amp; Học phí
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự động tổng hợp từ các buổi dạy <span className="font-mono">billable</span> đã điểm danh (loại trừ Đã hủy).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50/80 p-0.5">
            <button
              type="button"
              onClick={() => onChangeAnchorDate(addMonths(anchorDate, -1))}
              aria-label="Tháng trước"
              className="p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
              {monthTitle}
            </span>
            <button
              type="button"
              onClick={() => onChangeAnchorDate(addMonths(anchorDate, 1))}
              aria-label="Tháng sau"
              className="p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Thêm học sinh / lớp
          </button>
        </div>
      </div>

      {/* Summary Row + Charge Unexcused Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              Tổng học phí {monthTitle.toLowerCase()}
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {formatVND(totals.totalDue)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">Đã đóng</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
              {formatVND(totals.totalPaid)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">Chưa đóng</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-0.5">
              {formatVND(totals.totalUnpaid)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              Lớp / HS phát sinh
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {totals.activeProfiles}/{summaries.length}
            </div>
          </div>
        </div>

        <label className="lg:pl-5 lg:border-l border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200 inline-flex items-center gap-2.5 cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={chargeUnexcused}
            onChange={onToggleChargeUnexcused}
            className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
          />
          <div className="text-xs leading-snug">
            <div className="font-semibold text-slate-800">
              Tính tiền Vắng không phép
            </div>
            <div className="text-[11px] text-slate-500">
              {chargeUnexcused ? 'Đang tính vào học phí' : 'Đang miễn phí buổi vắng'}
            </div>
          </div>
        </label>
      </div>

      {/* Students / Classes Table (Desktop) + Stacked Cards (Mobile) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {summaries.length === 0 ? (
          <div className="py-12 px-5 text-center">
            <p className="text-sm font-medium text-slate-700">
              Chưa có học sinh hoặc lớp nào trong chế độ {ROLE_CONFIGS[activeRole].label}
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm học sinh / lớp đầu tiên
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-3 px-4">Học sinh / Lớp</th>
                    <th className="py-3 px-3 whitespace-nowrap">Hình thức</th>
                    <th className="py-3 px-3 whitespace-nowrap">Đơn giá</th>
                    <th className="py-3 px-3 whitespace-nowrap">Thống kê điểm danh</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Tổng tiền</th>
                    <th className="py-3 px-3 whitespace-nowrap text-center">Trạng thái</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summaries.map((s) => {
                    const colorOpt = getEventColorOption({
                      color: s.profile.color,
                      layer: 'class_session',
                      category: 'official',
                    });
                    const invoiceKey = buildInvoiceKey(s.profile.id, monthKey);
                    const isDeleting = confirmDeleteId === s.profile.id;

                    return (
                      <tr key={s.profile.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-3 h-3 rounded-sm shrink-0 ${colorOpt.swatchClass}`}
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 truncate">
                                {s.profile.name}
                              </div>
                              {s.profile.phoneOrParent && (
                                <div className="text-[11px] text-slate-500 truncate">
                                  {s.profile.phoneOrParent}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                          {s.profile.classType === 'one_on_one' ? '1-1' : 'Nhóm'}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap text-slate-800">
                          {formatVND(s.profile.unitRate)}
                          <span className="text-slate-400 font-sans">
                            /{s.profile.rateType === 'per_hour' ? 'giờ' : 'buổi'}
                          </span>
                        </td>
                        <td className="py-3 px-3 tabular-nums">
                          <div className="text-slate-800 font-medium">
                            {s.presentCount} có mặt
                            {s.unexcusedCount > 0 ? ` · ${s.unexcusedCount} vắng KP` : ''}
                            {s.excusedCount > 0 ? ` · ${s.excusedCount} có phép` : ''}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatHoursCompact(s.billableMinutes)} tính phí
                            {s.cancelledExcludedCount > 0
                              ? ` · bỏ ${s.cancelledExcludedCount} hủy`
                              : ''}
                            {s.unmarkedExcludedCount > 0
                              ? ` · ${s.unmarkedExcludedCount} chưa ĐD`
                              : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                          {formatVND(s.totalAmount)}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onToggleInvoicePaid(invoiceKey, s.paid)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                              s.paid
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                                : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                            }`}
                          >
                            {s.paid ? 'Đã đóng' : 'Chưa đóng'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isDeleting ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-200/70 rounded"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteProfile(s.profile.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-[11px] font-semibold bg-rose-600 text-white rounded hover:bg-rose-700"
                              >
                                Xóa
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setInvoiceProfileId(s.profile.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Tạo phiếu
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditForm(s.profile)}
                                aria-label={`Sửa ${s.profile.name}`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(s.profile.id)}
                                aria-label={`Xóa ${s.profile.name}`}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {summaries.map((s) => {
                const colorOpt = getEventColorOption({
                  color: s.profile.color,
                  layer: 'class_session',
                  category: 'official',
                });
                const invoiceKey = buildInvoiceKey(s.profile.id, monthKey);
                return (
                  <div key={s.profile.id} className="p-4 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-3 h-3 rounded-sm shrink-0 ${colorOpt.swatchClass}`}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {s.profile.name}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {s.profile.classType === 'one_on_one' ? '1-1' : 'Nhóm'} ·{' '}
                            {formatVND(s.profile.unitRate)}/
                            {s.profile.rateType === 'per_hour' ? 'giờ' : 'buổi'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleInvoicePaid(invoiceKey, s.paid)}
                        className={`px-2 py-1 text-[11px] font-semibold rounded-md border whitespace-nowrap shrink-0 ${
                          s.paid
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        {s.paid ? 'Đã đóng' : 'Chưa đóng'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-600">
                        {s.presentCount} có mặt
                        {s.unexcusedCount > 0 ? ` · ${s.unexcusedCount} KP` : ''} ·{' '}
                        {formatHoursCompact(s.billableMinutes)}
                      </span>
                      <span className="font-mono font-bold text-slate-900 text-sm">
                        {formatVND(s.totalAmount)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setInvoiceProfileId(s.profile.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Tạo phiếu học phí
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(s.profile)}
                        aria-label="Sửa"
                        className="p-2 text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(s.profile.id)}
                        aria-label="Xóa"
                        className="p-2 text-rose-600 border border-slate-200 rounded-lg hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Student or Class Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingProfile ? 'Sửa học sinh / lớp' : 'Thêm học sinh / lớp'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitProfile}
              className="flex-1 overflow-y-auto calendar-scroll p-5 flex flex-col gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tên học sinh / lớp học
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Minh Anh · Toán 12 hoặc Nhóm IELTS 6.5"
                  autoFocus
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Hình thức
                  </label>
                  <select
                    value={classType}
                    onChange={(e) => setClassType(e.target.value as TuitionClassType)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  >
                    <option value="one_on_one">Kèm 1-1</option>
                    <option value="group">Lớp nhóm</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Cách tính đơn giá
                  </label>
                  <select
                    value={rateType}
                    onChange={(e) => setRateType(e.target.value as TuitionRateType)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                  >
                    <option value="per_session">Theo buổi</option>
                    <option value="per_hour">Theo giờ</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Đơn giá (VNĐ / {rateType === 'per_hour' ? 'giờ' : 'buổi'})
                </label>
                <input
                  type="number"
                  min="1000"
                  step="10000"
                  value={unitRate}
                  onChange={(e) => setUnitRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Màu đại diện
                </span>
                <div className="flex items-center gap-2">
                  {EVENT_COLOR_ORDER.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setColor(cid)}
                      aria-label={EVENT_COLOR_OPTIONS[cid].label}
                      className={`w-7 h-7 rounded-full flex items-center justify-center ${
                        EVENT_COLOR_OPTIONS[cid].swatchClass
                      } ${
                        color === cid ? 'ring-2 ring-offset-2 ring-slate-900' : 'opacity-80'
                      }`}
                    >
                      {color === cid && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Từ khóa khớp tên lớp trên lịch (tùy chọn)
                </label>
                <input
                  type="text"
                  value={matchKeyword}
                  onChange={(e) => setMatchKeyword(e.target.value)}
                  placeholder="VD: bảo ngọc, toán 12a..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Liên hệ / Phụ huynh (tùy chọn)
                </label>
                <input
                  type="text"
                  value={phoneOrParent}
                  onChange={(e) => setPhoneOrParent(e.target.value)}
                  placeholder="VD: PH: 0903 456 789 hoặc Phòng 204"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-600"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Hiển thị trong chế độ
                </span>
                <div className="flex gap-2">
                  {(['center', 'freelance'] as WorkspaceRole[]).map((r) => {
                    const checked = formRoles.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleFormRole(r)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          checked
                            ? 'bg-blue-50 border-blue-300 text-blue-800'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {ROLE_CONFIGS[r].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && <p className="text-xs font-medium text-rose-600">{formError}</p>}

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 rounded-lg"
                >
                  {editingProfile ? 'Cập nhật' : 'Lưu học sinh / lớp'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tuition Invoice Preview Modal */}
      <TuitionInvoiceModal
        open={Boolean(invoiceSummary)}
        summary={invoiceSummary}
        bankInfo={bankInfo}
        chargeUnexcused={chargeUnexcused}
        onClose={() => setInvoiceProfileId(null)}
        onTogglePaid={() => {
          if (!invoiceSummary) return;
          onToggleInvoicePaid(
            buildInvoiceKey(invoiceSummary.profile.id, monthKey),
            invoiceSummary.paid
          );
        }}
        onUpdateBankInfo={onUpdateBankInfo}
      />
    </div>
  );
}
