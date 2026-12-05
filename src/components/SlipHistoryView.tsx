import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  History,
  Eye,
  Download,
  Trash2,
  Edit3,
  X,
  Loader2,
  Search,
  Mail,
  Check,
} from 'lucide-react';
import {
  supabase,
  type EmployeeRecord,
  type SalarySlipRecord,
} from '../lib/supabase';
import type { SalarySlipData } from '../types/salarySlip';
import { formatNetPay } from '../utils/formatters';
import { renderSlipToPdf } from '../utils/pdfExport';
import { SalarySlipPreview } from './SalarySlipPreview';

interface SlipHistoryViewProps {
  currentEmployee: EmployeeRecord;
  employees: EmployeeRecord[];
  onLoadSlipInEditor?: (slip: SalarySlipRecord) => void;
}

export const SlipHistoryView: React.FC<SlipHistoryViewProps> = ({
  currentEmployee,
  employees,
  onLoadSlipInEditor,
}) => {
  const isAdmin = currentEmployee.role === 'admin';

  const [slips, setSlips] = useState<SalarySlipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterEmpId, setFilterEmpId] = useState('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewSlip, setPreviewSlip] = useState<SalarySlipRecord | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [emailedToast, setEmailedToast] = useState(false);
  const modalSlipRef = useRef<HTMLDivElement | null>(null);

  const empMap = useMemo(() => {
    const map = new Map<string, EmployeeRecord>();
    map.set(currentEmployee.id, currentEmployee);
    for (const e of employees) map.set(e.id, e);
    return map;
  }, [currentEmployee, employees]);

  const fetchSlips = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    let query = supabase
      .from('salary_slips')
      .select('*')
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      query = query.eq('employee_id', currentEmployee.id);
    }

    const { data, error } = await query;
    if (error) {
      setErrorMsg(error.message);
    } else {
      setSlips((data as SalarySlipRecord[]) ?? []);
    }
    setLoading(false);
  }, [currentEmployee.id, isAdmin]);

  useEffect(() => {
    fetchSlips();
  }, [fetchSlips]);

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('salary_slips').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
    } else {
      if (previewSlip?.id === id) setPreviewSlip(null);
      await fetchSlips();
    }
  };

  const buildPreviewFileName = (slip: SalarySlipRecord) => {
    const slipData = slip.slip_data as SalarySlipData;
    const safeName = (slipData.employeeName || 'Employee')
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_');
    const safeMonth = (slip.month_year || 'Salary_Slip')
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_');
    return `Salary_Slip_${safeName}_${safeMonth}.pdf`;
  };

  const handleDownloadPreviewPdf = async () => {
    if (!modalSlipRef.current || !previewSlip) return;
    setDownloading(true);
    try {
      const fileName = buildPreviewFileName(previewSlip);
      const { pdf } = await renderSlipToPdf(modalSlipRef.current, fileName);
      pdf.save(fileName);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to generate PDF'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleEmailPreviewPdf = async () => {
    if (!modalSlipRef.current || !previewSlip) return;
    const emp = empMap.get(previewSlip.employee_id);
    if (!emp?.company_email) {
      setErrorMsg('No company email found for this employee.');
      return;
    }

    setEmailing(true);
    setErrorMsg(null);
    try {
      const fileName = buildPreviewFileName(previewSlip);
      const { base64 } = await renderSlipToPdf(modalSlipRef.current, fileName);
      const resp = await fetch('/api/send-slip-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: emp.company_email,
          employeeName: emp.full_name,
          monthYear: previewSlip.month_year,
          netPay: formatNetPay(Number(previewSlip.net_pay || 0)),
          pdfBase64: base64,
          fileName,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.ok) {
        throw new Error(json.message || 'Failed to email salary slip');
      }
      setEmailedToast(true);
      setTimeout(() => setEmailedToast(false), 2500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to email salary slip'
      );
    } finally {
      setEmailing(false);
    }
  };

  const filtered = slips.filter((s) => {
    if (isAdmin && filterEmpId !== 'all' && s.employee_id !== filterEmpId) {
      return false;
    }
    const q = search.toLowerCase().trim();
    if (!q) return true;
    const emp = empMap.get(s.employee_id);
    return (
      s.month_year.toLowerCase().includes(q) ||
      (emp?.full_name || '').toLowerCase().includes(q) ||
      (emp?.employee_code || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <History className="w-5 h-5 text-slate-500" />
            Salary Slip History
          </h2>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? 'View, re-download, or edit any previously saved monthly salary slip.'
              : 'View and download your monthly salary slips.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search month or name..."
              className="rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          {isAdmin && (
            <select
              value={filterEmpId}
              onChange={(e) => setFilterEmpId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="py-12 flex items-center justify-center text-xs text-slate-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading salary slip history...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No saved salary slips found yet.
            {isAdmin &&
              ' Select an employee in the Salary Slip tab and click "Save to History".'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Month / Year</th>
                  <th className="py-3 px-4">Template</th>
                  <th className="py-3 px-4">Net Pay</th>
                  <th className="py-3 px-4">Saved On</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const emp = empMap.get(s.employee_id);
                  const slipData = s.slip_data as SalarySlipData;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {emp?.full_name || slipData.employeeName || '-'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {emp?.employee_code || slipData.employeeId || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {s.month_year}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {slipData.template === 'contributor'
                            ? 'Content Writer'
                            : 'Employee'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-emerald-700">
                        ₹{formatNetPay(Number(s.net_pay || 0))}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {new Date(s.created_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewSlip(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View / PDF
                          </button>
                          {isAdmin && onLoadSlipInEditor && (
                            <button
                              type="button"
                              onClick={() => onLoadSlipInEditor(s)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                              title="Load into Editor"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(s.id)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete slip"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Preview & Download Modal */}
      {previewSlip && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-slate-200 bg-slate-100 shadow-2xl flex flex-col overflow-hidden">
            <div className="bg-white px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900">
                {(previewSlip.slip_data as SalarySlipData).employeeName} —{' '}
                {previewSlip.month_year}
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleEmailPreviewPdf}
                    disabled={emailing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    {emailedToast ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : emailing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mail className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    {emailedToast ? 'Sent!' : emailing ? 'Sending...' : 'Email PDF'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadPreviewPdf}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {downloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  {downloading ? 'Generating...' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSlip(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 flex justify-center">
              <div className="origin-top" style={{ width: '794px' }}>
                <SalarySlipPreview
                  data={previewSlip.slip_data as SalarySlipData}
                  slipRef={modalSlipRef}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
