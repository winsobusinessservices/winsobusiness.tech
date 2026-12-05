import { createClient } from '@supabase/supabase-js';
import type {
  DeductionItem,
  EarningItem,
  SalarySlipData,
  SalarySlipTemplate,
  WorkItem,
} from '../types/salarySlip';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env'
  );
}

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '');

export interface EmployeeRecord {
  id: string;
  auth_user_id: string | null;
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
  monthly_leave_quota: number;
  default_earnings: EarningItem[];
  default_deductions: DeductionItem[];
  default_work_items: WorkItem[];
  is_active: boolean;
  created_at: string;
}

export interface AttendanceLogRecord {
  id: string;
  employee_id: string;
  work_date: string;
  clock_in: string | null;
  clock_out: string | null;
  notes: string;
  created_at: string;
}

export interface HolidayRecord {
  id: string;
  holiday_date: string;
  title: string;
  created_at: string;
}

export interface LeaveRequestRecord {
  id: string;
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_comment: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface DailyWorkReportRecord {
  id: string;
  employee_id: string;
  report_date: string;
  summary: string;
  hours_worked: number | null;
  links: string;
  synced_to_sheet: boolean;
  email_sent: boolean;
  created_at: string;
}

export interface SalarySlipRecord {
  id: string;
  employee_id: string;
  month_year: string;
  net_pay: number;
  slip_data: SalarySlipData;
  created_by: string | null;
  created_at: string;
}
