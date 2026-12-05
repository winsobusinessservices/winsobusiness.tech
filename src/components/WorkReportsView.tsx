import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Mail,
} from 'lucide-react';
import {
  supabase,
  type DailyWorkReportRecord,
  type EmployeeRecord,
} from '../lib/supabase';

interface WorkReportsViewProps {
  currentEmployee: EmployeeRecord;
  employees: EmployeeRecord[];
}

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(d.getDate()).padStart(2, '0')}`;
}

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10';
const labelCls = 'block text-xs font-medium text-slate-600 mb-1';

export const WorkReportsView: React.FC<WorkReportsViewProps> = ({
  currentEmployee,
  employees,
}) => {
  const isAdmin = currentEmployee.role === 'admin';

  const [reports, setReports] = useState<DailyWorkReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterEmpId, setFilterEmpId] = useState<string>('all');

  const [reportDate, setReportDate] = useState(getTodayStr);
  const [hoursWorked, setHoursWorked] = useState('8');
  const [summary, setSummary] = useState('');
  const [links, setLinks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [banner, setBanner] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const empMap = useMemo(() => {
    const map = new Map<string, EmployeeRecord>();
    map.set(currentEmployee.id, currentEmployee);
    for (const e of employees) map.set(e.id, e);
    return map;
  }, [currentEmployee, employees]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('daily_work_reports')
      .select('*')
      .order('report_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      query = query.eq('employee_id', currentEmployee.id);
    }

    const { data, error } = await query;
    if (error) {
      setBanner({ type: 'error', text: error.message });
    } else {
      setReports((data as DailyWorkReportRecord[]) ?? []);
    }
    setLoading(false);
  }, [currentEmployee.id, isAdmin]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    setSubmitting(true);
    setBanner(null);

    const parsedHours = hoursWorked ? parseFloat(hoursWorked) : null;

    // 1. Insert into Supabase
    const { data: inserted, error } = await supabase
      .from('daily_work_reports')
      .insert({
        employee_id: currentEmployee.id,
        report_date: reportDate,
        summary: summary.trim(),
        hours_worked: Number.isFinite(parsedHours) ? parsedHours : null,
        links: links.trim(),
      })
      .select()
      .single();

    if (error || !inserted) {
      setBanner({
        type: 'error',
        text: error?.message || 'Failed to save work report',
      });
      setSubmitting(false);
      return;
    }

    // 2. Sync to Google Sheet + Send Email via API
    let sheetSynced = false;
    let emailSent = false;
    let extraNote = '';

    try {
      const resp = await fetch('/api/submit-work-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeName: currentEmployee.full_name,
          employeeCode: currentEmployee.employee_code,
          companyEmail: currentEmployee.company_email,
          department: currentEmployee.department,
          reportDate,
          hoursWorked: parsedHours,
          summary: summary.trim(),
          links: links.trim(),
        }),
      });
      const json = await resp.json().catch(() => ({}));
      sheetSynced = Boolean(json.sheetSynced);
      emailSent = Boolean(json.emailSent);

      if (sheetSynced || emailSent) {
        await supabase
          .from('daily_work_reports')
          .update({ synced_to_sheet: sheetSynced, email_sent: emailSent })
          .eq('id', inserted.id);
      }

      if (Array.isArray(json.notes) && json.notes.length > 0) {
        extraNote = ` (${json.notes.join('; ')})`;
      }
    } catch {
      extraNote =
        ' (Saved to portal; start API server with npm run api to sync Sheet & Email.)';
    }

    setSummary('');
    setLinks('');
    setBanner({
      type: sheetSynced && emailSent ? 'success' : 'info',
      text: `Work report submitted.${extraNote}`,
    });
    setSubmitting(false);
    await fetchReports();
  };

  const visibleReports = reports.filter((r) =>
    !isAdmin || filterEmpId === 'all' ? true : r.employee_id === filterEmpId
  );

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {banner && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs flex items-center gap-2 ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Submit Report Form */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
            <ClipboardList className="w-4 h-4 text-slate-500" />
            Submit Daily Work Report
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Report Date</label>
                <input
                  type="date"
                  required
                  className={inputCls}
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Hours Worked</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="24"
                  className={inputCls}
                  value={hoursWorked}
                  onChange={(e) => setHoursWorked(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Tasks Completed / Summary *</label>
              <textarea
                rows={5}
                required
                className={inputCls}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="List the tasks, articles, or deliverables completed today..."
              />
            </div>

            <div>
              <label className={labelCls}>Links / Deliverables (Optional)</label>
              <input
                type="text"
                className={inputCls}
                value={links}
                onChange={(e) => setLinks(e.target.value)}
                placeholder="Google Doc, Sheet, or PR URL"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4 text-amber-400" />
              )}
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </form>
        </section>

        {/* Reports History */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Submitted Work Reports ({visibleReports.length})
            </h3>
            {isAdmin && (
              <select
                value={filterEmpId}
                onChange={(e) => setFilterEmpId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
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

          {loading ? (
            <div className="py-10 flex items-center justify-center text-xs text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading reports...
            </div>
          ) : visibleReports.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No daily work reports submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleReports.map((rep) => {
                const emp = empMap.get(rep.employee_id);
                return (
                  <div key={rep.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-slate-900">
                          {emp?.full_name || 'Employee'}
                        </span>
                        <span className="text-xs text-slate-500 ml-2">
                          {rep.report_date} · {rep.hours_worked ?? '-'} hrs
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            rep.synced_to_sheet
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <FileSpreadsheet className="w-3 h-3" />
                          {rep.synced_to_sheet ? 'Sheet Synced' : 'Sheet Pending'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            rep.email_sent
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Mail className="w-3 h-3" />
                          {rep.email_sent ? 'Emailed' : 'No Email'}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 whitespace-pre-wrap bg-slate-50 rounded-lg px-3 py-2">
                      {rep.summary}
                    </p>

                    {rep.links && (
                      <div className="text-xs text-slate-500 truncate">
                        Links: <span className="text-slate-700">{rep.links}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
