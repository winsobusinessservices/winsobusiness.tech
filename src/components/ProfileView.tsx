import React, { useState } from 'react';
import {
  User,
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Landmark,
} from 'lucide-react';
import { supabase, type EmployeeRecord } from '../lib/supabase';

interface ProfileViewProps {
  currentEmployee: EmployeeRecord;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ currentEmployee }) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updating, setUpdating] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);

    if (newPassword.length < 6) {
      setMsg({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setUpdating(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setUpdating(false);

    if (error) {
      setMsg({ type: 'error', text: error.message });
    } else {
      setNewPassword('');
      setConfirmPassword('');
      setMsg({ type: 'success', text: 'Your portal password has been updated.' });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">My Profile</h2>
        <p className="text-xs text-slate-500">
          Review your HR &amp; payroll details or update your portal password.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        {/* Profile Details */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <User className="w-4 h-4 text-slate-500" />
            Employment Details
          </h3>

          <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
            <div>
              <dt className="text-slate-500">Employee ID</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {currentEmployee.employee_code}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Full Name</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {currentEmployee.full_name}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-500">Company Email</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {currentEmployee.company_email}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Designation</dt>
              <dd className="font-medium text-slate-800 mt-0.5">
                {currentEmployee.designation || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Department</dt>
              <dd className="font-medium text-slate-800 mt-0.5">
                {currentEmployee.department || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Joining Date</dt>
              <dd className="font-medium text-slate-800 mt-0.5">
                {currentEmployee.joining_date || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Monthly Leave Quota</dt>
              <dd className="font-medium text-slate-800 mt-0.5">
                {currentEmployee.monthly_leave_quota} days / month
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-slate-100">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2.5">
              <Landmark className="w-3.5 h-3.5 text-slate-500" />
              Bank &amp; Tax Information
            </h4>
            <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
              <div>
                <dt className="text-slate-500">A/C No.</dt>
                <dd className="font-medium text-slate-800 mt-0.5">
                  {currentEmployee.account_number || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">IFSC</dt>
                <dd className="font-medium text-slate-800 mt-0.5">
                  {currentEmployee.ifsc || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">PAN</dt>
                <dd className="font-medium text-slate-800 mt-0.5">
                  {currentEmployee.pan || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">UPI Id</dt>
                <dd className="font-medium text-slate-800 mt-0.5">
                  {currentEmployee.upi_id || '-'}
                </dd>
              </div>
            </dl>
            <p className="text-[11px] text-slate-400 mt-3">
              Contact HR / Admin if any bank or personal detail needs an update.
            </p>
          </div>
        </section>

        {/* Change Password */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-1">
            <Lock className="w-4 h-4 text-slate-500" />
            Change Portal Password
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Choose a strong password of at least 6 characters.
          </p>

          {msg && (
            <div
              className={`mb-4 rounded-lg border px-3 py-2 text-xs flex items-center gap-2 ${
                msg.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {msg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{msg.text}</span>
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <button
              type="submit"
              disabled={updating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
            >
              {updating && <Loader2 className="w-4 h-4 animate-spin" />}
              {updating ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
