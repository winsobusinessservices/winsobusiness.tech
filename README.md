# Winso Business — HR & Salary Slip Portal

A full-stack, zero-cost internal HR & Payroll portal built with **React + TypeScript + Vite + Tailwind CSS**, **Supabase** (Auth & PostgreSQL), **Node/Express + Nodemailer** (cPanel SMTP), and **Google Apps Script** (Google Sheets sync).

---

## Features Implemented (Phases 1–5)

1. **Salary Slip Generator & Templates**
   - **Employees (Standard Payroll)** template: Attendance summary (`Total Days`, `Present Days`, `Days Paid`, `LOP Days`, `OT Hours`) + 5-column Earnings & Deductions table.
   - **Content Writers (Contributor / Work)** template: `Cheque no/ UTR`, `UPI Id`, 4-column `Work Description | Fixed Value (₹) | Quantity | Amount (₹)` table with auto-calculation and `Total` row, plus `Declaration`.
   - Auto-calculates **Gross Total**, **Total Deductions**, **Net Pay**, and **Net Pay in Words** (Indian numbering system).
   - **Download PDF** (`html-to-image` + `jsPDF`) and single-page A4 **Print**.
2. **Phase 1 — Authentication & Employee Directory**
   - Role-based login (`admin` vs `employee`) via Supabase Auth.
   - Admin can add/edit employees, set or reset portal login passwords directly from the UI, configure monthly leave quotas, and quick-load saved profiles into the Salary Slip Generator.
3. **Phase 2 — Attendance Clock-In/Out & Monthly Calendar**
   - Daily **Clock In** / **Clock Out** with shift notes and duration calculation.
   - Interactive monthly calendar showing **Present**, **Company Holidays**, **Approved Leaves**, **Weekly Off (Sundays)**, and **No Log** days.
   - Admin can filter by employee and add/delete company holidays.
4. **Phase 3 — Leave Tracking & Automated cPanel Email**
   - Monthly leave balance strip (**Allocated**, **Approved Taken**, **Remaining**, **Extra / LOP**).
   - Employees apply for leave; Admins approve or reject with an optional comment, automatically emailing the employee's company email via cPanel SMTP.
5. **Phase 4 — Daily Work Reports → Google Sheets + Email**
   - Employees submit daily work summaries, hours worked, and deliverable links.
   - Automatically appends a row to your company Google Sheet and emails the report to management with `Reply-To` set to the employee's company email.
6. **Phase 5 — Salary Slip History & Auto-Fill Attendance**
   - **Auto-Fill Attendance** populates `Total Days`, `Present Days`, `LOP Days`, and `Days Paid` from Supabase `attendance_logs` and `leave_requests`.
   - **Save History** stores monthly slip snapshots in Supabase so Admins and Employees can view or re-download past PDFs anytime.

---

## Project Structure

```text
d:\salaryslip\
├── public/
│   └── winso-logo.png                # Company logo used in slip header & watermark
├── server/
│   └── index.mjs                     # Express API (cPanel SMTP, Google Sheet webhook, Supabase Admin Auth)
├── src/
│   ├── components/
│   │   ├── AttendanceCalendarView.tsx # Clock-in/out & monthly calendar
│   │   ├── EmployeesDirectory.tsx     # Admin employee CRUD & password management
│   │   ├── LeavesView.tsx             # Leave balance, apply form & admin approvals
│   │   ├── LoginView.tsx              # Sign-in screen
│   │   ├── SalarySlipForm.tsx         # Salary slip editor form
│   │   ├── SalarySlipPreview.tsx      # A4 salary slip template & watermark
│   │   ├── SlipHistoryView.tsx        # Saved monthly slips & PDF modal
│   │   └── WorkReportsView.tsx        # Daily work report submission & history
│   ├── lib/
│   │   └── supabase.ts                # Supabase client & DB TypeScript types
│   ├── types/
│   │   └── salarySlip.ts              # Slip data types & sample defaults
│   ├── utils/
│   │   └── formatters.ts              # Indian currency formatting & number-to-words
│   ├── App.tsx                        # Main app shell, navigation & PDF/Print logic
│   └── index.css                      # Tailwind CSS & single-page A4 print rules
├── .env                               # Local secrets (gitignored)
├── package.json
└── vite.config.ts                     # Vite config with /api -> localhost:3001 proxy
```

---

## Complete Setup Guide

### Step 1: Install Dependencies

```bash
npm install
```

---

### Step 2: Set Up Supabase (Database & Auth)

1. Create a free project at [https://supabase.com](https://supabase.com) (recommended region: **Mumbai `ap-south-1`**).
2. Go to **Project Settings → API** and copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **`anon` / `publishable` key** (`VITE_SUPABASE_PUBLISHABLE_KEY`)
   - **`service_role` / `secret` key** (`VITE_SUPABASE_SECRET_KEY` — used only by `server/index.mjs`)
3. Go to **Authentication → Providers → Email**:
   - Ensure **Enable Email provider** is **ON**.
   - Turn **OFF** **Confirm email** so Admin-created employee accounts can log in immediately.
4. Open **SQL Editor → New query** and run the full setup script below:

```sql
-- 1. Employees Profile Table
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  employee_code text unique not null,
  full_name text not null,
  company_email text unique not null,
  role text not null default 'employee' check (role in ('admin', 'employee')),
  designation text default '',
  department text default '',
  joining_date text default '',
  template_type text not null default 'standard' check (template_type in ('standard', 'contributor')),
  account_number text default '',
  ifsc text default '',
  pan text default '',
  upi_id text default '',
  monthly_leave_quota numeric(4,1) not null default 1.5,
  default_earnings jsonb not null default '[]'::jsonb,
  default_deductions jsonb not null default '[]'::jsonb,
  default_work_items jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Attendance Clock-In / Clock-Out Logs
create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  work_date date not null default current_date,
  clock_in timestamptz,
  clock_out timestamptz,
  notes text default '',
  created_at timestamptz not null default now(),
  unique (employee_id, work_date)
);

-- 3. Leave Requests
create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  leave_type text not null default 'Casual Leave',
  start_date date not null,
  end_date date not null,
  days_count numeric(4,1) not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_comment text default '',
  reviewed_by uuid references public.employees(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. Company Holidays
create table if not exists public.holidays (
  id uuid primary key default gen_random_uuid(),
  holiday_date date unique not null,
  title text not null,
  created_at timestamptz not null default now()
);

-- 5. Daily Work Reports
create table if not exists public.daily_work_reports (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  report_date date not null default current_date,
  summary text not null,
  hours_worked numeric(4,1),
  links text default '',
  synced_to_sheet boolean not null default false,
  email_sent boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. Salary Slip History
create table if not exists public.salary_slips (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  month_year text not null,
  net_pay numeric(12,2) not null default 0,
  slip_data jsonb not null,
  created_by uuid references public.employees(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Helper function to check Admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.employees
    where auth_user_id = auth.uid() and role = 'admin'
  );
$$;

-- Enable Row-Level Security (RLS)
alter table public.employees enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.leave_requests enable row level security;
alter table public.holidays enable row level security;
alter table public.daily_work_reports enable row level security;
alter table public.salary_slips enable row level security;

-- Policies
create policy "Users can view own profile or admin views all"
  on public.employees for select
  using (auth_user_id = auth.uid() or public.is_admin());

create policy "Admins can manage employees"
  on public.employees for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Employees view own attendance or admin views all"
  on public.attendance_logs for select
  using (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
    or public.is_admin()
  );

create policy "Employees insert/update own attendance or admin all"
  on public.attendance_logs for all
  using (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
    or public.is_admin()
  )
  with check (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
    or public.is_admin()
  );

create policy "Employees view own leaves or admin views all"
  on public.leave_requests for select
  using (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
    or public.is_admin()
  );

create policy "Employees create own leaves"
  on public.leave_requests for insert
  with check (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
  );

create policy "Admins update leave status"
  on public.leave_requests for update
  using (public.is_admin());

create policy "Authenticated users read holidays"
  on public.holidays for select
  to authenticated
  using (true);

create policy "Admins manage holidays"
  on public.holidays for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Employees view own reports or admin views all"
  on public.daily_work_reports for select
  using (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
    or public.is_admin()
  );

create policy "Employees submit own reports"
  on public.daily_work_reports for insert
  with check (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
  );

create policy "Employees update own reports sync status"
  on public.daily_work_reports for update
  using (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
    or public.is_admin()
  );

create policy "Employees view own slips or admin views all"
  on public.salary_slips for select
  using (
    employee_id in (select id from public.employees where auth_user_id = auth.uid())
    or public.is_admin()
  );

create policy "Admins manage salary slips"
  on public.salary_slips for all
  using (public.is_admin())
  with check (public.is_admin());

-- Grants for authenticated role
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_admin() to authenticated;
```

5. **Create Your First Admin Account**:
   - In Supabase **Authentication → Users → Add user → Create new user**, create your admin email and password.
   - Copy the **User UID** and run in **SQL Editor**:
     ```sql
     insert into public.employees (
       auth_user_id, employee_code, full_name, company_email, role, designation, department
     ) values (
       'YOUR_USER_UID', 'ADMIN001', 'Mukesh', 'mukesh@winsobusiness.com', 'admin', 'Admin', 'Management'
     );
     ```

---

### Step 3: Set Up Google Sheets Sync (Daily Work Reports)

1. Open your company Google Sheet.
2. Go to **Extensions → Apps Script**, paste the code below, and save:

```javascript
function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    data.date,
    data.employeeId,
    data.employeeName,
    data.department,
    data.email,
    data.hoursWorked,
    data.summary,
    data.links,
    data.submittedAt
  ]);
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

3. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Copy the generated Web App URL (`/exec`) for `.env`.

---

### Step 4: Configure `.env`

Create/update `.env` in `d:\salaryslip\.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_or_anon_key
VITE_SUPABASE_SECRET_KEY=your_service_role_or_secret_key

SMTP_HOST=mail.winsobusiness.com
SMTP_PORT=465
SMTP_USER=mukesh@winsobusiness.com
SMTP_PASS=your_cpanel_email_password
SMTP_FROM_NAME=Winso Business HR

GOOGLE_SHEET_WEBHOOK_URL=https://script.google.com/macros/s/your_script_id/exec
WORK_REPORT_TO=mukesh@winsobusiness.com
```

> **Note:** Never commit `.env` to git (`.gitignore` already excludes it).

---

### Step 5: Run Locally

Start both the Vite frontend and the Express API server together:

```bash
npm run dev
```

- Frontend: **http://localhost:5173**
- API Server: **http://localhost:3001** (health check: `http://localhost:3001/api/health`)

Other useful scripts:
- `npm run vite` — run only the Vite dev server
- `npm run api` — run only the Express API server
- `npm run build` — type-check and build production bundle to `dist/`

---

## Daily Usage Guide

### Admin Workflow
1. **Add Employees (`Employees` tab):** Click **Add Employee**, fill in details + **Portal Login Password** (or click **Generate**). The employee can sign in immediately. Use the pencil icon anytime to edit details or reset their password.
2. **Manage Attendance & Holidays (`Attendance` tab):** View any employee's monthly calendar, clock logs, and add/delete company holidays.
3. **Approve/Reject Leaves (`Leaves` tab):** Review pending requests with each employee's monthly quota usage; clicking **Approve** or **Reject** updates Supabase and emails their `company_email`.
4. **Review Work Reports (`Work Reports` tab):** View all submitted daily reports and verify **Sheet Synced** / **Emailed** status.
5. **Generate & Save Salary Slips (`Salary Slip` tab):**
   - Pick an employee from **Load saved employee...**
   - Click **Auto-Fill Attendance** to populate `Total Days`, `Present Days`, `LOP Days`, and `Days Paid` for the selected month.
   - Click **Save History** to store the slip for the employee, then **Download PDF** or **Print**.

### Employee Workflow
1. Sign in with their company email and password.
2. **Attendance & Calendar:** Click **Clock In** at the start of the shift and **Clock Out** at the end; view holidays, approved leaves, and monthly hours.
3. **Leaves:** Check monthly allocated/remaining leaves and submit leave requests.
4. **Work Reports:** Submit daily work summaries and links (auto-synced to Google Sheets + emailed to management).
5. **Slip History:** View and download PDFs of any past monthly salary slip.

---

## Troubleshooting

- **`502 Bad Gateway` on `/api/...`:** The API server on port `3001` isn't running. Stop your dev server and run `npm run dev` (which starts both Vite and `server/index.mjs`).
- **`permission denied for table employees`:** Run the `GRANT` statements at the bottom of Step 2 in Supabase SQL Editor.
- **Changes to `.env` not taking effect:** Restart `npm run dev` / `npm run api` so Node reloads `.env`.
- **Print missing yellow/charcoal banners:** Enable **Background graphics** in the browser's Print dialog.
