import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  X,
  Loader2,
  MailCheck,
  AlertCircle,
} from 'lucide-react';
import {
  supabase,
  type EmployeeRecord,
  type LeaveRequestRecord,
} from '../lib/supabase';

interface LeavesViewProps {
  currentEmployee: EmployeeRecord;
  employees: EmployeeRecord[];
}

function calcInclusiveDays(start: string, end: string): number {
  if (!start || !end) return 1;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
  return Math.max(1, diff);
}

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10';
const labelCls = 'block text-xs font-medium text-slate-600 mb-1';

export const LeavesView: React.FC<LeavesViewProps> = ({
  currentEmployee,
  employees,
}) => {
  const isAdmin = currentEmployee.role === 'admin';

  const [requests, setRequests] = useState<LeaveRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Apply form state
  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [daysCount, setDaysCount] = useState('1');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Admin review state
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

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

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('leave_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      query = query.eq('employee_id', currentEmployee.id);
    }

    const { data, error } = await query;
    if (error) {
      setBanner({ type: 'error', text: error.message });
    } else {
      setRequests((data as LeaveRequestRecord[]) ?? []);
    }
    setLoading(false);
  }, [currentEmployee.id, isAdmin]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // Auto-calculate days when dates or leaveType change
  useEffect(() => {
    if (leaveType === 'Half Day') {
      setDaysCount('0.5');
    } else if (startDate && endDate) {
      setDaysCount(String(calcInclusiveDays(startDate, endDate)));
    }
  }, [startDate, endDate, leaveType]);

  // Current month balance for currentEmployee
  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}`;

  const getEmployeeMonthStats = useCallback(
    (empId: string, quota: number) => {
      const empLeaves = requests.filter(
        (r) =>
          r.employee_id === empId &&
          r.start_date.startsWith(currentMonthPrefix)
      );
      const approvedTaken = empLeaves
        .filter((r) => r.status === 'approved')
        .reduce((sum, r) => sum + Number(r.days_count || 0), 0);
      const pendingCount = empLeaves.filter((r) => r.status === 'pending').length;
      const remaining = Math.max(0, quota - approvedTaken);
      const extraLop = Math.max(0, approvedTaken - quota);
      return { quota, approvedTaken, remaining, extraLop, pendingCount };
    },
    [requests, currentMonthPrefix]
  );

  const myStats = useMemo(
    () =>
      getEmployeeMonthStats(
        currentEmployee.id,
        Number(currentEmployee.monthly_leave_quota ?? 1.5)
      ),
    [currentEmployee, getEmployeeMonthStats]
  );

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) return;
    setSubmitting(true);
    setBanner(null);

    const parsedDays = parseFloat(daysCount) || 1;
    const { error } = await supabase.from('leave_requests').insert({
      employee_id: currentEmployee.id,
      leave_type: leaveType,
      start_date: startDate,
      end_date: endDate,
      days_count: parsedDays,
      reason: reason.trim(),
      status: 'pending',
    });

    if (error) {
      setSubmitting(false);
      setBanner({ type: 'error', text: error.message });
      return;
    }

    let adminNotified = false;
    try {
      const resp = await fetch('/api/send-leave-request-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeName: currentEmployee.full_name,
          employeeCode: currentEmployee.employee_code,
          companyEmail: currentEmployee.company_email,
          department: currentEmployee.department,
          leaveType,
          startDate,
          endDate,
          daysCount: parsedDays,
          reason: reason.trim(),
        }),
      });
      const json = await resp.json().catch(() => ({}));
      adminNotified = Boolean(resp.ok && json.ok);
    } catch {
      // non-blocking
    }

    setSubmitting(false);
    setStartDate('');
    setEndDate('');
    setDaysCount('1');
    setReason('');
    setBanner({
      type: 'success',
      text: adminNotified
        ? 'Leave request submitted and admin has been notified via email.'
        : 'Leave request submitted for admin approval.',
    });
    await fetchRequests();
  };

  const handleReview = async (
    req: LeaveRequestRecord,
    nextStatus: 'approved' | 'rejected'
  ) => {
    setReviewingId(req.id);
    setBanner(null);
    const adminComment = (commentMap[req.id] || '').trim();

    const { error } = await supabase
      .from('leave_requests')
      .update({
        status: nextStatus,
        admin_comment: adminComment,
        reviewed_by: currentEmployee.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.id);

    if (error) {
      setBanner({ type: 'error', text: error.message });
      setReviewingId(null);
      return;
    }

    // Attempt automated email via local/serverless cPanel SMTP API
    const emp = empMap.get(req.employee_id);
    let emailNote = '';
    if (emp?.company_email) {
      try {
        const resp = await fetch('/api/send-leave-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: emp.company_email,
            employeeName: emp.full_name,
            leaveType: req.leave_type,
            startDate: req.start_date,
            endDate: req.end_date,
            daysCount: req.days_count,
            status: nextStatus,
            adminComment,
          }),
        });
        const json = await resp.json().catch(() => ({}));
        if (resp.ok && json.ok) {
          emailNote = ` Email sent to ${emp.company_email}.`;
        } else if (json.skipped) {
          emailNote =
            ' (Email skipped: configure SMTP_HOST, SMTP_USER, SMTP_PASS in .env & run API server.)';
        } else {
          emailNote = ` (Email failed: ${json.message || 'API unavailable'})`;
        }
      } catch {
        emailNote =
          ' (Email not sent: start the API server with npm run api to enable cPanel SMTP.)';
      }
    }

    setBanner({
      type: emailNote.includes('Email sent') ? 'success' : 'info',
      text: `Leave request ${nextStatus}.${emailNote}`,
    });
    setReviewingId(null);
    await fetchRequests();
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const filteredRequests = requests.filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter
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
            <MailCheck className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Monthly Leave Balance Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#dff1ff] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-semibold text-sky-900/75">
            Allocated (This Month)
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {myStats.quota}
          </div>
        </div>
        <div className="rounded-2xl bg-[#e5e0ff] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-semibold text-indigo-900/75">
            Approved Taken
          </div>
          <div className="text-2xl font-extrabold text-indigo-950 mt-1">
            {myStats.approvedTaken}
          </div>
        </div>
        <div className="rounded-2xl bg-[#d4f7e6] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-semibold text-emerald-900/75">Remaining</div>
          <div className="text-2xl font-extrabold text-emerald-950 mt-1">
            {myStats.remaining}
          </div>
        </div>
        <div
          className={`rounded-2xl p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] ${
            myStats.extraLop > 0 ? 'bg-[#ffe4df]' : 'bg-white'
          }`}
        >
          <div
            className={`text-xs font-semibold ${
              myStats.extraLop > 0 ? 'text-rose-900/75' : 'text-slate-500'
            }`}
          >
            Extra / LOP Leaves
          </div>
          <div
            className={`text-2xl font-extrabold mt-1 ${
              myStats.extraLop > 0 ? 'text-rose-950' : 'text-slate-900'
            }`}
          >
            {myStats.extraLop}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Apply for Leave Form */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
            <CalendarPlus className="w-4 h-4 text-slate-500" />
            Apply for Leave
          </h2>

          <form onSubmit={handleApply} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Leave Type</label>
                <select
                  className={inputCls}
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                >
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Earned Leave">Earned Leave</option>
                  <option value="Half Day">Half Day</option>
                  <option value="Unpaid / LOP">Unpaid / LOP</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Days</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  className={inputCls}
                  value={daysCount}
                  onChange={(e) => setDaysCount(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Start Date</label>
                <input
                  type="date"
                  required
                  className={inputCls}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (!endDate || e.target.value > endDate) {
                      setEndDate(e.target.value);
                    }
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>End Date</label>
                <input
                  type="date"
                  required
                  min={startDate}
                  className={inputCls}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Reason</label>
              <textarea
                rows={3}
                required
                className={inputCls}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Brief reason for leave..."
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Submitting...' : 'Submit Leave Request'}
            </button>
          </form>
        </section>

        {/* Right Column: Admin Pending Queue + History */}
        <div className="lg:col-span-7 space-y-5">
          {isAdmin && (
            <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pending Approvals ({pendingRequests.length})
                </h3>
                <span className="text-xs text-slate-500">
                  Auto-emails employee on action
                </span>
              </div>

              {pendingRequests.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No pending leave requests right now.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {pendingRequests.map((req) => {
                    const emp = empMap.get(req.employee_id);
                    const stats = getEmployeeMonthStats(
                      req.employee_id,
                      Number(emp?.monthly_leave_quota ?? 1.5)
                    );
                    const isBusy = reviewingId === req.id;

                    return (
                      <div key={req.id} className="p-4 space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">
                              {emp?.full_name || 'Employee'}{' '}
                              <span className="text-xs font-normal text-slate-500">
                                ({emp?.employee_code}) · {emp?.company_email}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              <strong>{req.leave_type}</strong> · {req.start_date} to{' '}
                              {req.end_date} ({req.days_count} day
                              {Number(req.days_count) === 1 ? '' : 's'})
                            </div>
                          </div>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                            Month Used: {stats.approvedTaken} / {stats.quota}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                          {req.reason}
                        </p>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            value={commentMap[req.id] || ''}
                            onChange={(e) =>
                              setCommentMap({
                                ...commentMap,
                                [req.id]: e.target.value,
                              })
                            }
                            placeholder="Optional comment for employee email..."
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReview(req, 'approved')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReview(req, 'rejected')}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Leave History Table */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Leave History
              </h3>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                {(['all', 'pending', 'approved', 'rejected'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                        statusFilter === st
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            {loading ? (
              <div className="py-10 flex items-center justify-center text-xs text-slate-500 gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading leave requests...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      {isAdmin && <th className="py-2.5 px-4">Employee</th>}
                      <th className="py-2.5 px-4">Type &amp; Dates</th>
                      <th className="py-2.5 px-4">Days</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRequests.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isAdmin ? 5 : 4}
                          className="py-8 text-center text-xs text-slate-500"
                        >
                          No leave requests found.
                        </td>
                      </tr>
                    ) : (
                      filteredRequests.map((req) => {
                        const emp = empMap.get(req.employee_id);
                        return (
                          <tr key={req.id} className="hover:bg-slate-50/60">
                            {isAdmin && (
                              <td className="py-2.5 px-4 text-xs font-medium text-slate-900">
                                {emp?.full_name || '-'}
                              </td>
                            )}
                            <td className="py-2.5 px-4">
                              <div className="text-xs font-medium text-slate-900">
                                {req.leave_type}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {req.start_date} → {req.end_date}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700">
                              {req.days_count}
                            </td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                                  req.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : req.status === 'rejected'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {req.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-500 max-w-[180px] truncate">
                              {req.admin_comment || req.reason}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
