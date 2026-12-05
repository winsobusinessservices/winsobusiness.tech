import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LogIn,
  LogOut as LogOutIcon,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  Sparkles,
  Download,
  Pencil,
  X,
} from 'lucide-react';
import {
  supabase,
  type AttendanceLogRecord,
  type EmployeeRecord,
  type HolidayRecord,
  type LeaveRequestRecord,
} from '../lib/supabase';

interface AttendanceCalendarViewProps {
  currentEmployee: EmployeeRecord;
  employees: EmployeeRecord[];
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTime(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDuration(inIso: string | null, outIso: string | null): string {
  if (!inIso || !outIso) return '-';
  const diffMs = new Date(outIso).getTime() - new Date(inIso).getTime();
  if (diffMs <= 0) return '-';
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs}h ${mins}m`;
}

function isoToHHMM(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

function combineDateAndHHMM(dateStr: string, hhmm: string): string | null {
  if (!dateStr || !hhmm) return null;
  const dt = new Date(`${dateStr}T${hhmm}:00`);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

export const AttendanceCalendarView: React.FC<AttendanceCalendarViewProps> = ({
  currentEmployee,
  employees,
}) => {
  const isAdmin = currentEmployee.role === 'admin';
  const [now, setNow] = useState(() => new Date());
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedEmpId, setSelectedEmpId] = useState<string>(currentEmployee.id);

  const [todayLog, setTodayLog] = useState<AttendanceLogRecord | null>(null);
  const [monthLogs, setMonthLogs] = useState<AttendanceLogRecord[]>([]);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [approvedLeaves, setApprovedLeaves] = useState<LeaveRequestRecord[]>([]);

  const [clockBusy, setClockBusy] = useState(false);
  const [dailyNote, setDailyNote] = useState('');
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Admin add holiday state
  const [showHolidayForm, setShowHolidayForm] = useState(false);
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayTitle, setHolidayTitle] = useState('');
  const [savingHoliday, setSavingHoliday] = useState(false);

  // Admin edit/fix punch modal
  const [punchEditor, setPunchEditor] = useState<{
    work_date: string;
    clock_in: string;
    clock_out: string;
    notes: string;
  } | null>(null);
  const [savingPunch, setSavingPunch] = useState(false);

  const todayStr = toDateStr(now);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchTodayLog = useCallback(async () => {
    const { data, error } = await supabase
      .from('attendance_logs')
      .select('*')
      .eq('employee_id', currentEmployee.id)
      .eq('work_date', todayStr)
      .maybeSingle();

    if (!error) {
      const rec = (data as AttendanceLogRecord | null) ?? null;
      setTodayLog(rec);
      if (rec?.notes) setDailyNote(rec.notes);
    }
  }, [currentEmployee.id, todayStr]);

  const fetchMonthData = useCallback(async () => {
    setLoadingMonth(true);
    setErrorMsg(null);

    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const startStr = toDateStr(new Date(year, month, 1));
    const endStr = toDateStr(new Date(year, month + 1, 0));

    const [logsRes, holidaysRes, leavesRes] = await Promise.all([
      supabase
        .from('attendance_logs')
        .select('*')
        .eq('employee_id', selectedEmpId)
        .gte('work_date', startStr)
        .lte('work_date', endStr)
        .order('work_date', { ascending: true }),
      supabase
        .from('holidays')
        .select('*')
        .gte('holiday_date', startStr)
        .lte('holiday_date', endStr)
        .order('holiday_date', { ascending: true }),
      supabase
        .from('leave_requests')
        .select('*')
        .eq('employee_id', selectedEmpId)
        .eq('status', 'approved')
        .lte('start_date', endStr)
        .gte('end_date', startStr),
    ]);

    if (logsRes.error) setErrorMsg(logsRes.error.message);
    else setMonthLogs((logsRes.data as AttendanceLogRecord[]) ?? []);

    if (!holidaysRes.error) {
      setHolidays((holidaysRes.data as HolidayRecord[]) ?? []);
    }

    if (!leavesRes.error) {
      setApprovedLeaves((leavesRes.data as LeaveRequestRecord[]) ?? []);
    }

    setLoadingMonth(false);
  }, [selectedEmpId, viewMonth]);

  useEffect(() => {
    fetchTodayLog();
  }, [fetchTodayLog]);

  useEffect(() => {
    fetchMonthData();
  }, [fetchMonthData]);

  const handleClockIn = async () => {
    setClockBusy(true);
    setErrorMsg(null);
    const { error } = await supabase.from('attendance_logs').insert({
      employee_id: currentEmployee.id,
      work_date: todayStr,
      clock_in: new Date().toISOString(),
      notes: dailyNote.trim(),
    });
    if (error) {
      setErrorMsg(error.message);
    } else {
      await fetchTodayLog();
      if (selectedEmpId === currentEmployee.id) await fetchMonthData();
    }
    setClockBusy(false);
  };

  const handleClockOut = async () => {
    if (!todayLog) return;
    setClockBusy(true);
    setErrorMsg(null);
    const { error } = await supabase
      .from('attendance_logs')
      .update({
        clock_out: new Date().toISOString(),
        notes: dailyNote.trim(),
      })
      .eq('id', todayLog.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      await fetchTodayLog();
      if (selectedEmpId === currentEmployee.id) await fetchMonthData();
    }
    setClockBusy(false);
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayDate || !holidayTitle.trim()) return;
    setSavingHoliday(true);
    setErrorMsg(null);
    const { error } = await supabase.from('holidays').insert({
      holiday_date: holidayDate,
      title: holidayTitle.trim(),
    });
    setSavingHoliday(false);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setHolidayDate('');
      setHolidayTitle('');
      setShowHolidayForm(false);
      await fetchMonthData();
    }
  };

  const handleDeleteHoliday = async (id: string) => {
    const { error } = await supabase.from('holidays').delete().eq('id', id);
    if (error) setErrorMsg(error.message);
    else await fetchMonthData();
  };

  const handleSavePunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!punchEditor || !punchEditor.work_date) return;
    setSavingPunch(true);
    setErrorMsg(null);

    const { error } = await supabase.from('attendance_logs').upsert(
      {
        employee_id: selectedEmpId,
        work_date: punchEditor.work_date,
        clock_in: combineDateAndHHMM(punchEditor.work_date, punchEditor.clock_in),
        clock_out: combineDateAndHHMM(punchEditor.work_date, punchEditor.clock_out),
        notes: punchEditor.notes.trim(),
      },
      { onConflict: 'employee_id,work_date' }
    );

    setSavingPunch(false);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setPunchEditor(null);
      await fetchTodayLog();
      await fetchMonthData();
    }
  };

  const handleExportCsv = () => {
    const emp =
      employees.find((e) => e.id === selectedEmpId) || currentEmployee;
    const rows = [
      ['Date', 'Employee ID', 'Employee Name', 'Clock In', 'Clock Out', 'Total Hours', 'Notes'],
      ...monthLogs.map((l) => [
        l.work_date,
        emp.employee_code,
        emp.full_name,
        formatTime(l.clock_in),
        formatTime(l.clock_out),
        formatDuration(l.clock_in, l.clock_out),
        l.notes || '',
      ]),
    ];
    const csv = rows
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Attendance_${emp.full_name.replace(/[^a-zA-Z0-9]+/g, '_')}_${viewMonth.getFullYear()}-${String(
      viewMonth.getMonth() + 1
    ).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Calendar grid computation
  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const logMap = new Map(monthLogs.map((l) => [l.work_date, l]));
    const holidayMap = new Map(holidays.map((h) => [h.holiday_date, h]));

    const cells: Array<{
      dateStr: string | null;
      dayNum: number | null;
      isSunday: boolean;
      log?: AttendanceLogRecord;
      holiday?: HolidayRecord;
      leave?: LeaveRequestRecord;
    }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateStr: null, dayNum: null, isSunday: false });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const dateStr = toDateStr(d);
      const isSunday = d.getDay() === 0;
      const leave = approvedLeaves.find(
        (lv) => dateStr >= lv.start_date && dateStr <= lv.end_date
      );
      cells.push({
        dateStr,
        dayNum: day,
        isSunday,
        log: logMap.get(dateStr),
        holiday: holidayMap.get(dateStr),
        leave,
      });
    }

    return cells;
  }, [viewMonth, monthLogs, holidays, approvedLeaves]);

  const summary = useMemo(() => {
    let workingDays = 0;
    let presentDays = 0;
    let leaveDays = 0;
    let holidayCount = 0;

    for (const cell of calendarDays) {
      if (!cell.dateStr) continue;
      if (cell.holiday) {
        holidayCount++;
      } else if (!cell.isSunday) {
        workingDays++;
      }
      if (cell.log?.clock_in) presentDays++;
      if (cell.leave && !cell.isSunday && !cell.holiday) leaveDays++;
    }

    return { workingDays, presentDays, leaveDays, holidayCount };
  }, [calendarDays]);

  const monthLabel = viewMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    setViewMonth(
      new Date(viewMonth.getFullYear(), viewMonth.getMonth() + delta, 1)
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Today's Clock-In / Clock-Out Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {now.toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <span>·</span>
              <span className="font-semibold text-slate-800">
                {now.toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              Today&apos;s Attendance — {currentEmployee.full_name}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span>
                Clock In:{' '}
                <strong className="text-slate-900">
                  {formatTime(todayLog?.clock_in ?? null)}
                </strong>
              </span>
              <span>
                Clock Out:{' '}
                <strong className="text-slate-900">
                  {formatTime(todayLog?.clock_out ?? null)}
                </strong>
              </span>
              <span>
                Duration:{' '}
                <strong className="text-slate-900">
                  {formatDuration(
                    todayLog?.clock_in ?? null,
                    todayLog?.clock_out ?? null
                  )}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              value={dailyNote}
              onChange={(e) => setDailyNote(e.target.value)}
              placeholder="Optional work/shift note..."
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none sm:w-56"
            />
            {!todayLog ? (
              <button
                type="button"
                onClick={handleClockIn}
                disabled={clockBusy}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
              >
                {clockBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                Clock In
              </button>
            ) : !todayLog.clock_out ? (
              <button
                type="button"
                onClick={handleClockOut}
                disabled={clockBusy}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
              >
                {clockBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogOutIcon className="w-4 h-4 text-amber-400" />
                )}
                Clock Out
              </button>
            ) : (
              <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Shift Completed
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Toolbar: Month Switcher + Admin Employee Filter + Holidays */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="min-w-[160px] text-center text-sm font-semibold text-slate-900 flex items-center justify-center gap-1.5">
            <CalendarIcon className="w-4 h-4 text-slate-500" />
            {monthLabel}
          </div>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_code})
                </option>
              ))}
            </select>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowHolidayForm(!showHolidayForm)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Holiday
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={monthLogs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Admin Add Holiday Drawer */}
      {isAdmin && showHolidayForm && (
        <form
          onSubmit={handleAddHoliday}
          className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Holiday Date
            </label>
            <input
              type="date"
              required
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Holiday Name
            </label>
            <input
              type="text"
              required
              value={holidayTitle}
              onChange={(e) => setHolidayTitle(e.target.value)}
              placeholder="e.g. Diwali / Republic Day"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={savingHoliday}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
          >
            {savingHoliday ? 'Saving...' : 'Save Holiday'}
          </button>
        </form>
      )}

      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#dff1ff] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-semibold text-sky-900/75">Working Days</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {summary.workingDays}
          </div>
        </div>
        <div className="rounded-2xl bg-[#d4f7e6] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-semibold text-emerald-900/75">Present Days</div>
          <div className="text-2xl font-extrabold text-emerald-950 mt-1">
            {summary.presentDays}
          </div>
        </div>
        <div className="rounded-2xl bg-[#e5e0ff] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-semibold text-indigo-900/75">Approved Leaves</div>
          <div className="text-2xl font-extrabold text-indigo-950 mt-1">
            {summary.leaveDays}
          </div>
        </div>
        <div className="rounded-2xl bg-[#fde8c8] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-semibold text-amber-900/75">Holidays</div>
          <div className="text-2xl font-extrabold text-amber-950 mt-1">
            {summary.holidayCount}
          </div>
        </div>
      </div>

      {/* Monthly Calendar Grid */}
      <section className="rounded-2xl bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-600">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2.5">
              {d}
            </div>
          ))}
        </div>

        {loadingMonth ? (
          <div className="py-12 flex items-center justify-center text-sm text-slate-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading calendar...
          </div>
        ) : (
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateStr || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="min-h-[84px] bg-slate-50/40" />;
              }

              const isToday = cell.dateStr === todayStr;
              const isPast = cell.dateStr < todayStr;

              return (
                <div
                  key={cell.dateStr}
                  className={`min-h-[84px] p-2 flex flex-col justify-between ${
                    cell.isSunday ? 'bg-slate-50/70' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday
                          ? 'bg-[#d9f94b] text-[#111318]'
                          : cell.isSunday
                          ? 'text-slate-400'
                          : 'text-slate-700'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {cell.holiday && isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteHoliday(cell.holiday!.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete holiday"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1 mt-1">
                    {cell.holiday && (
                      <div className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900 truncate flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5 shrink-0" />
                        {cell.holiday.title}
                      </div>
                    )}
                    {cell.leave && (
                      <div className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-medium text-indigo-900 truncate">
                        {cell.leave.leave_type}
                      </div>
                    )}
                    {cell.log?.clock_in && (
                      <div className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-900 leading-tight">
                        <div>In: {formatTime(cell.log.clock_in)}</div>
                        {cell.log.clock_out && (
                          <div>Out: {formatTime(cell.log.clock_out)}</div>
                        )}
                      </div>
                    )}
                    {!cell.holiday &&
                      !cell.leave &&
                      !cell.log &&
                      cell.isSunday && (
                        <div className="text-[10px] text-slate-400">Weekly Off</div>
                      )}
                    {!cell.holiday &&
                      !cell.leave &&
                      !cell.log &&
                      !cell.isSunday &&
                      isPast && (
                        <div className="text-[10px] text-rose-400 font-medium">
                          No Log
                        </div>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Attendance Log Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-900">
            Daily Clock Logs ({monthLabel})
          </span>
          {isAdmin && (
            <button
              type="button"
              onClick={() =>
                setPunchEditor({
                  work_date: todayStr,
                  clock_in: '09:30',
                  clock_out: '18:30',
                  notes: '',
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add / Fix Punch
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Clock In</th>
                <th className="py-2.5 px-4">Clock Out</th>
                <th className="py-2.5 px-4">Total Hours</th>
                <th className="py-2.5 px-4">Notes</th>
                {isAdmin && <th className="py-2.5 px-4 text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthLogs.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-6 text-center text-xs text-slate-500">
                    No attendance logs recorded for this month yet.
                  </td>
                </tr>
              ) : (
                monthLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {log.work_date}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {formatTime(log.clock_in)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {formatTime(log.clock_out)}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {formatDuration(log.clock_in, log.clock_out)}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">
                      {log.notes || '-'}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setPunchEditor({
                              work_date: log.work_date,
                              clock_in: isoToHHMM(log.clock_in),
                              clock_out: isoToHHMM(log.clock_out),
                              notes: log.notes || '',
                            })
                          }
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                          title="Edit punch"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Admin Edit / Fix Punch Modal */}
      {isAdmin && punchEditor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                Add / Fix Attendance Punch
              </h3>
              <button
                type="button"
                onClick={() => setPunchEditor(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePunch} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={punchEditor.work_date}
                  onChange={(e) =>
                    setPunchEditor({ ...punchEditor, work_date: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Clock In
                  </label>
                  <input
                    type="time"
                    value={punchEditor.clock_in}
                    onChange={(e) =>
                      setPunchEditor({ ...punchEditor, clock_in: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Clock Out
                  </label>
                  <input
                    type="time"
                    value={punchEditor.clock_out}
                    onChange={(e) =>
                      setPunchEditor({ ...punchEditor, clock_out: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={punchEditor.notes}
                  onChange={(e) =>
                    setPunchEditor({ ...punchEditor, notes: e.target.value })
                  }
                  placeholder="Optional reason or note"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPunchEditor(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPunch}
                  className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {savingPunch ? 'Saving...' : 'Save Punch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
