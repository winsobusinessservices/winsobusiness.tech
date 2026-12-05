import React, { useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  FileText,
  X,
  Loader2,
  CheckCircle2,
  UserPlus,
  KeyRound,
} from 'lucide-react';
import { supabase, type EmployeeRecord } from '../lib/supabase';
import type { SalarySlipTemplate } from '../types/salarySlip';

interface EmployeesDirectoryProps {
  employees: EmployeeRecord[];
  onRefresh: () => Promise<void>;
  onLoadIntoSlip: (emp: EmployeeRecord) => void;
}

interface EmployeeFormState {
  id?: string;
  auth_user_id?: string | null;
  employee_code: string;
  full_name: string;
  company_email: string;
  role: 'admin' | 'employee';
  designation: string;
  department: string;
  joining_date: string;
  template_type: SalarySlipTemplate;
  account_number: string;
  ifsc: string;
  pan: string;
  upi_id: string;
  monthly_leave_quota: string;
  is_active: boolean;
  login_password?: string;
}

const EMPTY_FORM: EmployeeFormState = {
  employee_code: '',
  full_name: '',
  company_email: '',
  role: 'employee',
  designation: '',
  department: '',
  joining_date: '',
  template_type: 'standard',
  account_number: '',
  ifsc: '',
  pan: '',
  upi_id: '',
  monthly_leave_quota: '1.5',
  is_active: true,
  login_password: '',
};

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10';
const labelCls = 'block text-xs font-medium text-slate-600 mb-1';

export const EmployeesDirectory: React.FC<EmployeesDirectoryProps> = ({
  employees,
  onRefresh,
  onLoadIntoSlip,
}) => {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<EmployeeFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filtered = employees.filter((emp) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      emp.full_name.toLowerCase().includes(q) ||
      emp.employee_code.toLowerCase().includes(q) ||
      emp.company_email.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q)
    );
  });

  const openAdd = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditing({ ...EMPTY_FORM });
  };

  const openEdit = (emp: EmployeeRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditing({
      id: emp.id,
      auth_user_id: emp.auth_user_id,
      employee_code: emp.employee_code,
      full_name: emp.full_name,
      company_email: emp.company_email,
      role: emp.role,
      designation: emp.designation,
      department: emp.department,
      joining_date: emp.joining_date,
      template_type: emp.template_type,
      account_number: emp.account_number,
      ifsc: emp.ifsc,
      pan: emp.pan,
      upi_id: emp.upi_id,
      monthly_leave_quota: String(emp.monthly_leave_quota ?? 1.5),
      is_active: emp.is_active,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = {
      employee_code: editing.employee_code.trim(),
      full_name: editing.full_name.trim(),
      company_email: editing.company_email.trim().toLowerCase(),
      role: editing.role,
      designation: editing.designation.trim(),
      department: editing.department.trim(),
      joining_date: editing.joining_date.trim(),
      template_type: editing.template_type,
      account_number: editing.account_number.trim(),
      ifsc: editing.ifsc.trim().toUpperCase(),
      pan: editing.pan.trim().toUpperCase(),
      upi_id: editing.upi_id.trim(),
      monthly_leave_quota: parseFloat(editing.monthly_leave_quota) || 0,
      is_active: editing.is_active,
    };

    try {
      if (editing.id) {
        const pwd = (editing.login_password || '').trim();
        let updatedAuthId = editing.auth_user_id ?? null;

        if (pwd) {
          const pwdResp = await fetch('/api/update-employee-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              authUserId: editing.auth_user_id,
              email: payload.company_email,
              fullName: payload.full_name,
              password: pwd,
            }),
          });
          const pwdJson = await pwdResp.json().catch(() => ({}));
          if (!pwdResp.ok || !pwdJson.ok) {
            throw new Error(pwdJson.message || 'Failed to update password');
          }
          updatedAuthId = pwdJson.userId || updatedAuthId;
        }

        const { error } = await supabase
          .from('employees')
          .update({ ...payload, auth_user_id: updatedAuthId })
          .eq('id', editing.id);
        if (error) throw error;
        setSuccessMsg(
          pwd
            ? `Updated ${payload.full_name} and changed their portal password.`
            : `Updated ${payload.full_name}.`
        );
      } else {
        let authUserId: string | null = null;
        const pwd = (editing.login_password || '').trim();

        if (pwd) {
          const authResp = await fetch('/api/create-employee-auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: payload.company_email,
              password: pwd,
              fullName: payload.full_name,
            }),
          });
          const authJson = await authResp.json().catch(() => ({}));
          if (!authResp.ok || !authJson.ok) {
            throw new Error(
              authJson.message || 'Failed to create portal login account'
            );
          }
          authUserId = authJson.userId;
        }

        const { error } = await supabase.from('employees').insert({
          ...payload,
          auth_user_id: authUserId,
        });
        if (error) throw error;
        setSuccessMsg(
          authUserId
            ? `Added ${payload.full_name} with portal login (${payload.company_email}). They can sign in immediately!`
            : `Added ${payload.full_name}. Create their login in Supabase Authentication with ${payload.company_email} when ready.`
        );
      }
      await onRefresh();
      setEditing(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save employee');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Employee Directory
          </h2>
          <p className="text-xs text-slate-500">
            Store employee profiles, bank details, and leave quotas to auto-fill salary slips.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-white shadow-xs hover:bg-slate-800 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Employee
        </button>
      </div>

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && !editing && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, ID, email, or department..."
          className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 shadow-2xs focus:border-slate-900 focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Role &amp; Dept</th>
                <th className="py-3 px-4">Template</th>
                <th className="py-3 px-4">Leave Quota</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No employees found. Click <strong>Add Employee</strong> to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{emp.full_name}</div>
                      <div className="text-xs text-slate-500">
                        {emp.employee_code} · {emp.company_email}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800">{emp.designation || '-'}</div>
                      <div className="text-xs text-slate-500">{emp.department || '-'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {emp.template_type === 'contributor' ? 'Content Writer' : 'Employee'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {emp.monthly_leave_quota} / mo
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          emp.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {emp.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLoadIntoSlip(emp)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                          title="Load into Salary Slip Generator"
                        >
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          Slip
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(emp)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                          title="Edit employee"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-slate-700" />
                <h3 className="text-base font-semibold text-slate-900">
                  {editing.id ? 'Edit Employee' : 'Add Employee'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Employee ID *</label>
                  <input
                    type="text"
                    required
                    className={inputCls}
                    value={editing.employee_code}
                    onChange={(e) =>
                      setEditing({ ...editing, employee_code: e.target.value })
                    }
                    placeholder="0801002"
                  />
                </div>
                <div>
                  <label className={labelCls}>Full Name *</label>
                  <input
                    type="text"
                    required
                    className={inputCls}
                    value={editing.full_name}
                    onChange={(e) =>
                      setEditing({ ...editing, full_name: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Company Email *</label>
                  <input
                    type="email"
                    required
                    className={inputCls}
                    value={editing.company_email}
                    onChange={(e) =>
                      setEditing({ ...editing, company_email: e.target.value })
                    }
                    placeholder="name@winsobusiness.com"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-600">
                      {editing.id
                        ? 'New Portal Password (optional)'
                        : 'Portal Login Password *'}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          login_password: `Winso@${Math.floor(
                            1000 + Math.random() * 9000
                          )}`,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" />
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    required={!editing.id}
                    minLength={6}
                    className={inputCls}
                    value={editing.login_password || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        login_password: e.target.value,
                      })
                    }
                    placeholder={
                      editing.id
                        ? 'Leave blank to keep current password'
                        : 'Min 6 characters'
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Portal Role</label>
                  <select
                    className={inputCls}
                    value={editing.role}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        role: e.target.value as 'admin' | 'employee',
                      })
                    }
                  >
                    <option value="employee">Employee</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Designation</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={editing.designation}
                    onChange={(e) =>
                      setEditing({ ...editing, designation: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Department</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={editing.department}
                    onChange={(e) =>
                      setEditing({ ...editing, department: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Joining Date</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={editing.joining_date}
                    onChange={(e) =>
                      setEditing({ ...editing, joining_date: e.target.value })
                    }
                    placeholder="20 Jul 2026"
                  />
                </div>
                <div>
                  <label className={labelCls}>Salary Slip Template</label>
                  <select
                    className={inputCls}
                    value={editing.template_type}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        template_type: e.target.value as SalarySlipTemplate,
                      })
                    }
                  >
                    <option value="standard">Employees (Standard Payroll)</option>
                    <option value="contributor">Content Writers (Work/Qty)</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Bank A/C No.</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={editing.account_number}
                    onChange={(e) =>
                      setEditing({ ...editing, account_number: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>IFSC</label>
                  <input
                    type="text"
                    className={`${inputCls} uppercase`}
                    value={editing.ifsc}
                    onChange={(e) =>
                      setEditing({ ...editing, ifsc: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>PAN</label>
                  <input
                    type="text"
                    className={`${inputCls} uppercase`}
                    value={editing.pan}
                    onChange={(e) =>
                      setEditing({ ...editing, pan: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>UPI Id</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={editing.upi_id}
                    onChange={(e) =>
                      setEditing({ ...editing, upi_id: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Monthly Leave Quota</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    className={inputCls}
                    value={editing.monthly_leave_quota}
                    onChange={(e) =>
                      setEditing({ ...editing, monthly_leave_quota: e.target.value })
                    }
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.is_active}
                      onChange={(e) =>
                        setEditing({ ...editing, is_active: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    Active Employee
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {saving ? 'Saving...' : 'Save Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
