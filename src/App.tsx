import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Download,
  Printer,
  RotateCcw,
  Eraser,
  FileText,
  Loader2,
  Eye,
  Edit3,
  Briefcase,
  PenTool,
  Wallet,
  Receipt,
  Coins,
  Users,
  LogOut,
  Save,
  Check,
  CalendarDays,
  CalendarCheck2,
  ClipboardList,
  History,
  Sparkles,
  Mail,
  UserCircle,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import {
  DEFAULT_CONTRIBUTOR_SLIP_DATA,
  DEFAULT_SALARY_SLIP_DATA,
  type SalarySlipData,
  type SalarySlipTemplate,
} from "./types/salarySlip";
import { SalarySlipForm } from "./components/SalarySlipForm";
import { SalarySlipPreview } from "./components/SalarySlipPreview";
import { LoginView } from "./components/LoginView";
import { EmployeesDirectory } from "./components/EmployeesDirectory";
import { AttendanceCalendarView } from "./components/AttendanceCalendarView";
import { LeavesView } from "./components/LeavesView";
import { WorkReportsView } from "./components/WorkReportsView";
import { SlipHistoryView } from "./components/SlipHistoryView";
import { ProfileView } from "./components/ProfileView";
import {
  supabase,
  type EmployeeRecord,
  type SalarySlipRecord,
} from "./lib/supabase";
import {
  formatIndianNumber,
  formatNetPay,
  parseAmount,
} from "./utils/formatters";
import { renderSlipToPdf } from "./utils/pdfExport";

const STORAGE_KEY = "winso_salary_slip_draft_v2";

export function App() {
  const [data, setData] = useState<SalarySlipData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SalarySlipData>;
        return {
          ...DEFAULT_SALARY_SLIP_DATA,
          ...parsed,
          workItems: parsed.workItems ?? DEFAULT_SALARY_SLIP_DATA.workItems,
          template: parsed.template ?? "standard",
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SALARY_SLIP_DATA;
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [previewScale, setPreviewScale] = useState(0.72);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Auth & Directory State
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentEmployee, setCurrentEmployee] = useState<EmployeeRecord | null>(
    null,
  );
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [activeNav, setActiveNav] = useState<
    | "slip"
    | "attendance"
    | "leaves"
    | "reports"
    | "history"
    | "employees"
    | "profile"
  >("employees");
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [savingSlip, setSavingSlip] = useState(false);
  const [slipSavedToast, setSlipSavedToast] = useState(false);
  const [emailingSlip, setEmailingSlip] = useState(false);
  const [slipEmailedToast, setSlipEmailedToast] = useState(false);
  const [autoFillingAtt, setAutoFillingAtt] = useState(false);

  const slipRef = useRef<HTMLDivElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const loadEmployees = useCallback(async () => {
    const { data: list, error } = await supabase
      .from("employees")
      .select("*")
      .order("full_name", { ascending: true });
    if (!error && list) {
      setEmployees(list as EmployeeRecord[]);
    }
  }, []);

  const loadUserProfile = useCallback(
    async (activeSession: Session | null) => {
      if (!activeSession) {
        setCurrentEmployee(null);
        setEmployees([]);
        setAuthLoading(false);
        return;
      }

      setAuthError(null);
      const { data: profile, error } = await supabase
        .from("employees")
        .select("*")
        .eq("auth_user_id", activeSession.user.id)
        .maybeSingle();

      if (error) {
        setAuthError(error.message);
        setCurrentEmployee(null);
      } else if (!profile) {
        setAuthError(
          `Signed in as ${activeSession.user.email}, but no matching profile was found in the employees table.`,
        );
        setCurrentEmployee(null);
      } else {
        const emp = profile as EmployeeRecord;
        setCurrentEmployee(emp);
        if (emp.role === "admin") {
          await loadEmployees();
        }
      }
      setAuthLoading(false);
    },
    [loadEmployees],
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      loadUserProfile(s);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      loadUserProfile(s);
    });

    return () => subscription.unsubscribe();
  }, [loadUserProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage errors
    }
  }, [data]);

  useEffect(() => {
    const updateScale = () => {
      if (!previewContainerRef.current) return;
      const availableWidth = previewContainerRef.current.clientWidth - 24;
      const nextScale = Math.min(1, Math.max(0.35, availableWidth / 794));
      setPreviewScale(nextScale);
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [mobileTab]);

  const isContributor = data.template === "contributor";

  const totalEarnings = isContributor
    ? data.workItems.reduce((sum, item) => sum + parseAmount(item.amount), 0)
    : data.earnings.reduce((sum, item) => sum + parseAmount(item.earnings), 0);

  const totalDeductions = isContributor
    ? parseAmount(data.contributorDeductions)
    : data.deductions.reduce((sum, item) => sum + parseAmount(item.amount), 0);

  const netPay = Math.max(0, totalEarnings - totalDeductions);

  const handleTemplateSwitch = (nextTemplate: SalarySlipTemplate) => {
    if (nextTemplate === data.template) return;

    if (
      nextTemplate === "contributor" &&
      data.employeeName === DEFAULT_SALARY_SLIP_DATA.employeeName
    ) {
      setData({
        ...DEFAULT_CONTRIBUTOR_SLIP_DATA,
        company: data.company,
      });
    } else if (
      nextTemplate === "standard" &&
      data.employeeName === DEFAULT_CONTRIBUTOR_SLIP_DATA.employeeName
    ) {
      setData({
        ...DEFAULT_SALARY_SLIP_DATA,
        company: data.company,
      });
    } else {
      setData({ ...data, template: nextTemplate });
    }
    setErrorMsg(null);
  };

  const buildSlipFileName = () => {
    const safeName = (data.employeeName || "Employee")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_");
    const safeMonth = (data.monthYear || "Salary_Slip")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_");
    return `Salary_Slip_${safeName}_${safeMonth}.pdf`;
  };

  const handleDownloadPdf = async () => {
    if (!slipRef.current) return;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const fileName = buildSlipFileName();
      const { pdf } = await renderSlipToPdf(slipRef.current, fileName);
      pdf.save(fileName);
    } catch (err) {
      console.error("PDF generation failed:", err);
      setErrorMsg(
        'Could not generate PDF directly. You can use the Print button and select "Save as PDF".',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEmailSlip = async () => {
    if (!slipRef.current || !selectedEmpId) return;
    const emp = employees.find((e) => e.id === selectedEmpId);
    if (!emp?.company_email) {
      setErrorMsg("Selected employee does not have a company email.");
      return;
    }

    setEmailingSlip(true);
    setErrorMsg(null);
    try {
      const fileName = buildSlipFileName();
      const { base64 } = await renderSlipToPdf(slipRef.current, fileName);
      const resp = await fetch("/api/send-slip-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: emp.company_email,
          employeeName: emp.full_name,
          monthYear: data.monthYear,
          netPay: formatNetPay(netPay),
          pdfBase64: base64,
          fileName,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.ok) {
        throw new Error(json.message || "Failed to email salary slip");
      }
      setSlipEmailedToast(true);
      setTimeout(() => setSlipEmailedToast(false), 2500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to email salary slip",
      );
    } finally {
      setEmailingSlip(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleResetSample = () => {
    setData(
      isContributor ? DEFAULT_CONTRIBUTOR_SLIP_DATA : DEFAULT_SALARY_SLIP_DATA,
    );
    setErrorMsg(null);
  };

  const handleClearFields = () => {
    setData({
      ...data,
      monthYear: "",
      dateOfSalary: "",
      chequeNumber: "",
      employeeId: "",
      employeeName: "",
      designation: "",
      department: "",
      joiningDate: "",
      accountNumber: "",
      ifsc: "",
      pan: "",
      upiId: "",
      totalDays: "",
      presentDays: "",
      daysPaid: "",
      lopDays: "",
      otHours: "",
      earnings: data.earnings.map((e) => ({
        ...e,
        fixedValue: "",
        earnings: "",
      })),
      deductions: data.deductions.map((d) => ({
        ...d,
        amount: "",
      })),
      workItems: data.workItems.map((w) => ({
        ...w,
        project: "",
        fixedValue: "",
        quantity: "",
        amount: "",
      })),
      contributorDeductions: "",
    });
    setErrorMsg(null);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setActiveNav("slip");
  };

  const handleLoadEmployeeIntoSlip = (emp: EmployeeRecord) => {
    setSelectedEmpId(emp.id);
    setData((prev) => ({
      ...prev,
      template: emp.template_type,
      employeeId: emp.employee_code,
      employeeName: emp.full_name,
      designation: emp.designation || "",
      department: emp.department || "",
      joiningDate: emp.joining_date || "",
      accountNumber: emp.account_number || "",
      ifsc: emp.ifsc || "",
      pan: emp.pan || "",
      upiId: emp.upi_id || "",
      earnings:
        Array.isArray(emp.default_earnings) && emp.default_earnings.length > 0
          ? emp.default_earnings
          : prev.earnings,
      deductions:
        Array.isArray(emp.default_deductions) &&
        emp.default_deductions.length > 0
          ? emp.default_deductions
          : prev.deductions,
      workItems:
        Array.isArray(emp.default_work_items) &&
        emp.default_work_items.length > 0
          ? emp.default_work_items
          : prev.workItems,
    }));
    setActiveNav("slip");
    setErrorMsg(null);
  };

  const handleSaveProfileDefaults = async () => {
    if (!selectedEmpId) return;
    setSavingProfile(true);
    setErrorMsg(null);
    const { error } = await supabase
      .from("employees")
      .update({
        employee_code: data.employeeId.trim(),
        full_name: data.employeeName.trim(),
        designation: data.designation.trim(),
        department: data.department.trim(),
        joining_date: data.joiningDate.trim(),
        template_type: data.template,
        account_number: data.accountNumber.trim(),
        ifsc: data.ifsc.trim().toUpperCase(),
        pan: data.pan.trim().toUpperCase(),
        upi_id: data.upiId.trim(),
        default_earnings: data.earnings,
        default_deductions: data.deductions,
        default_work_items: data.workItems,
      })
      .eq("id", selectedEmpId);

    setSavingProfile(false);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
      await loadEmployees();
    }
  };

  const handleSaveSlipToHistory = async () => {
    if (!selectedEmpId) {
      setErrorMsg(
        "Please select a saved employee first before saving to history.",
      );
      return;
    }
    setSavingSlip(true);
    setErrorMsg(null);
    const { error } = await supabase.from("salary_slips").insert({
      employee_id: selectedEmpId,
      month_year: data.monthYear.trim() || "Unspecified",
      net_pay: netPay,
      slip_data: data,
      created_by: currentEmployee?.id ?? null,
    });
    setSavingSlip(false);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setSlipSavedToast(true);
      setTimeout(() => setSlipSavedToast(false), 2500);
    }
  };

  const handleAutoFillAttendance = async () => {
    if (!selectedEmpId) return;
    setAutoFillingAtt(true);
    setErrorMsg(null);

    const emp = employees.find((e) => e.id === selectedEmpId);
    const months = [
      "january",
      "february",
      "march",
      "april",
      "may",
      "june",
      "july",
      "august",
      "september",
      "october",
      "november",
      "december",
    ];
    const now = new Date();
    let year = now.getFullYear();
    let monthIdx = now.getMonth();

    const lower = (data.monthYear || "").toLowerCase();
    const yearMatch = lower.match(/\b(20\d{2})\b/);
    if (yearMatch) year = Number(yearMatch[1]);
    const foundMonthIdx = months.findIndex((m) => lower.includes(m));
    if (foundMonthIdx !== -1) monthIdx = foundMonthIdx;

    const pad = (n: number) => String(n).padStart(2, "0");
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const startStr = `${year}-${pad(monthIdx + 1)}-01`;
    const endStr = `${year}-${pad(monthIdx + 1)}-${pad(daysInMonth)}`;

    const [logsRes, leavesRes] = await Promise.all([
      supabase
        .from("attendance_logs")
        .select("work_date, clock_in")
        .eq("employee_id", selectedEmpId)
        .gte("work_date", startStr)
        .lte("work_date", endStr),
      supabase
        .from("leave_requests")
        .select("days_count, leave_type")
        .eq("employee_id", selectedEmpId)
        .eq("status", "approved")
        .lte("start_date", endStr)
        .gte("end_date", startStr),
    ]);

    setAutoFillingAtt(false);
    if (logsRes.error) {
      setErrorMsg(logsRes.error.message);
      return;
    }

    const presentCount = (logsRes.data ?? []).filter((l) =>
      Boolean(l.clock_in),
    ).length;
    const approvedLeaveDays = (leavesRes.data ?? []).reduce(
      (sum, l) => sum + Number(l.days_count || 0),
      0,
    );
    const unpaidLeaveDays = (leavesRes.data ?? [])
      .filter((l) => l.leave_type === "Unpaid / LOP")
      .reduce((sum, l) => sum + Number(l.days_count || 0), 0);

    const quota = Number(emp?.monthly_leave_quota ?? 1.5);
    const excessLeaves = Math.max(0, approvedLeaveDays - quota);
    const lop = Math.max(unpaidLeaveDays, excessLeaves);
    const daysPaid = Math.max(0, daysInMonth - lop);

    setData((prev) => ({
      ...prev,
      totalDays: String(daysInMonth),
      presentDays: String(presentCount),
      lopDays: lop > 0 ? String(lop) : "",
      daysPaid: String(daysPaid),
    }));
  };

  const handleLoadSlipInEditor = (slip: SalarySlipRecord) => {
    setSelectedEmpId(slip.employee_id);
    setData(slip.slip_data);
    setActiveNav("slip");
    setErrorMsg(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-600 text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading workspace...
      </div>
    );
  }

  if (!session || !currentEmployee) {
    return <LoginView externalError={authError} />;
  }

  const isAdmin = currentEmployee.role === "admin";
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const firstName =
    currentEmployee.full_name.split(" ")[0] || currentEmployee.full_name;
  const initials = currentEmployee.full_name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="print-root min-h-screen bg-[#f4f5fa] flex flex-col md:flex-row text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside
        className={`no-print hidden md:flex md:flex-col md:shrink-0 md:sticky md:top-0 md:h-screen bg-[#111318] text-white justify-between transition-all duration-200 ${
          sidebarCollapsed ? "md:w-[74px] p-3" : "md:w-60 p-4"
        }`}
      >
        <div className="space-y-6">
          {/* Brand & Toggle */}
          <div
            className={`flex items-center pt-1 ${
              sidebarCollapsed ? "flex-col gap-2" : "justify-between px-1"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 shrink-0 rounded-xl bg-[#d9f94b] flex items-center justify-center text-[#111318] shadow-xs">
                <FileText className="w-5 h-5" />
              </div>
              {!sidebarCollapsed && (
                <div>
                  <div className="text-base font-bold tracking-tight text-white leading-tight">
                    Winso
                  </div>
                  {/* <div className="text-[11px] text-slate-400 leading-tight">
                    HR &amp; Payroll
                  </div> */}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1">
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveNav("employees")}
                  title="Employees"
                  className={`w-full flex items-center rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed
                      ? "justify-center px-2"
                      : "justify-between px-3"
                  } ${
                    activeNav === "employees"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && "Employees"}
                  </span>
                  {!sidebarCollapsed && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        activeNav === "employees"
                          ? "bg-[#111318]/15 text-[#111318]"
                          : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {employees.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("attendance")}
                  title="Attendance"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "attendance"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <CalendarDays className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Attendance"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("leaves")}
                  title="Leaves"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "leaves"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <CalendarCheck2 className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Leaves"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("reports")}
                  title="Work Reports"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "reports"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Work Reports"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("slip")}
                  title="Salary Slip"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "slip"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Salary Slip"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("history")}
                  title="Slip History"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "history"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <History className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Slip History"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setActiveNav("attendance")}
                  title="Attendance & Calendar"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav !== "leaves" &&
                    activeNav !== "reports" &&
                    activeNav !== "history" &&
                    activeNav !== "profile"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <CalendarDays className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Attendance & Calendar"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("leaves")}
                  title="Leaves"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "leaves"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <CalendarCheck2 className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Leaves"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("reports")}
                  title="Work Reports"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "reports"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Work Reports"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav("history")}
                  title="Slip History"
                  className={`w-full flex items-center gap-2.5 rounded-xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  } ${
                    activeNav === "history"
                      ? "bg-[#d9f94b] text-[#111318]"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <History className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && "Slip History"}
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Bottom User Profile & Sign Out */}
        <div
          className={`pt-4 border-t border-white/10 flex items-center gap-2 ${
            sidebarCollapsed ? "flex-col" : "justify-between"
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveNav("profile")}
            className={`flex items-center gap-2.5 rounded-xl p-2 text-left transition cursor-pointer ${
              sidebarCollapsed ? "justify-center" : "flex-1 min-w-0"
            } ${
              activeNav === "profile" ? "bg-white/15" : "hover:bg-white/10"
            }`}
            title="View profile & change password"
          >
            <div className="w-8 h-8 shrink-0 rounded-full bg-gradient-to-br from-[#d9f94b] to-[#7dd3fc] text-[#111318] text-xs font-bold flex items-center justify-center">
              {initials}
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-semibold text-white truncate">
                  {currentEmployee.full_name}
                </div>
                <div className="text-[10px] text-slate-400 capitalize">
                  {currentEmployee.role}
                </div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-2 rounded-xl bg-white/10 text-slate-300 hover:text-rose-300 hover:bg-white/15 transition cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Header */}
        <header className="no-print md:hidden sticky top-0 z-30 bg-[#111318] text-white px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#d9f94b] flex items-center justify-center text-[#111318]">
              <FileText className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold">Winso HR &amp; Payroll</span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-1.5 rounded-lg bg-white/10 text-slate-300 hover:text-rose-300 cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        {/* Mobile Navigation Bar */}
        <nav className="no-print md:hidden sticky top-14 z-20 bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveNav("employees")}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeNav === "employees"
                  ? "bg-[#111318] text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Employees
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveNav("attendance")}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeNav === "attendance" || (!isAdmin && activeNav === "slip")
                ? "bg-[#111318] text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveNav("leaves")}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeNav === "leaves"
                ? "bg-[#111318] text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <CalendarCheck2 className="w-3.5 h-3.5" />
            Leaves
          </button>
          <button
            type="button"
            onClick={() => setActiveNav("reports")}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeNav === "reports"
                ? "bg-[#111318] text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Reports
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveNav("slip")}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeNav === "slip"
                  ? "bg-[#111318] text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Salary Slip
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveNav("history")}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeNav === "history"
                ? "bg-[#111318] text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            History
          </button>
          <button
            type="button"
            onClick={() => setActiveNav("profile")}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeNav === "profile"
                ? "bg-[#111318] text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <UserCircle className="w-3.5 h-3.5" />
            Profile
          </button>
        </nav>

        {/* Mobile Edit/Preview Tab Switcher (only on Salary Slip page) */}
        {isAdmin && activeNav === "slip" && (
          <div className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex gap-2">
            <button
              type="button"
              onClick={() => setMobileTab("edit")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                mobileTab === "edit"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit Details
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("preview")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                mobileTab === "preview"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> Live Preview
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="no-print max-w-[1600px] w-full mx-auto px-4 sm:px-6 pt-4">
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
              {errorMsg}
            </div>
          </div>
        )}

        {activeNav === "profile" ? (
          <main className="flex-1 w-full px-4 sm:px-6 py-6">
            <ProfileView currentEmployee={currentEmployee} />
          </main>
        ) : activeNav === "history" ? (
          <main className="flex-1 w-full px-4 sm:px-6 py-6">
            <SlipHistoryView
              currentEmployee={currentEmployee}
              employees={employees}
              onLoadSlipInEditor={isAdmin ? handleLoadSlipInEditor : undefined}
            />
          </main>
        ) : activeNav === "reports" ? (
          <main className="flex-1 w-full px-4 sm:px-6 py-6">
            <WorkReportsView
              currentEmployee={currentEmployee}
              employees={employees}
            />
          </main>
        ) : activeNav === "leaves" ? (
          <main className="flex-1 w-full px-4 sm:px-6 py-6">
            <LeavesView
              currentEmployee={currentEmployee}
              employees={employees}
            />
          </main>
        ) : !isAdmin || activeNav === "attendance" ? (
          <main className="flex-1 w-full px-4 sm:px-6 py-6">
            <AttendanceCalendarView
              currentEmployee={currentEmployee}
              employees={employees}
            />
          </main>
        ) : activeNav === "employees" ? (
          <main className="flex-1 w-full px-4 sm:px-6 py-6">
            <EmployeesDirectory
              employees={employees}
              onRefresh={loadEmployees}
              onLoadIntoSlip={handleLoadEmployeeIntoSlip}
            />
          </main>
        ) : (
          /* Main Split Layout */
          <main className="print-main flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
            {/* Clean Salary Slip Action Header */}
            <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {greeting}, {firstName}!
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a saved employee or enter payroll details to generate a
                  slip.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
                  title="Load sample Winso data for current template"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  Sample
                </button>
                <button
                  type="button"
                  onClick={handleClearFields}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
                  title="Clear employee & salary fields"
                >
                  <Eraser className="w-3.5 h-3.5 text-slate-500" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleSaveSlipToHistory}
                  disabled={savingSlip}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#d4f7e6] px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-[#bbf2d7] disabled:opacity-60 transition cursor-pointer"
                  title="Save this salary slip to employee history"
                >
                  {slipSavedToast ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : savingSlip ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <History className="w-3.5 h-3.5" />
                  )}
                  {slipSavedToast ? "Saved!" : "Save History"}
                </button>
                {selectedEmpId && (
                  <button
                    type="button"
                    onClick={handleEmailSlip}
                    disabled={emailingSlip}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#e5e0ff] px-3.5 py-2 text-xs font-semibold text-indigo-950 hover:bg-[#d7ceff] disabled:opacity-60 transition cursor-pointer"
                    title="Email this salary slip PDF directly to the employee"
                  >
                    {slipEmailedToast ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : emailingSlip ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                    {slipEmailedToast
                      ? "Sent!"
                      : emailingSlip
                        ? "Sending..."
                        : "Email Slip"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111318] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
                >
                  {isGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#d9f94b]" />
                  )}
                  {isGenerating ? "Generating..." : "Download PDF"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Form */}
              <div
                className={`no-print lg:col-span-5 space-y-4 ${
                  mobileTab === "edit" ? "block" : "hidden lg:block"
                }`}
              >
                {/* Saved Employee Quick-Load */}
                <div className="rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] flex flex-wrap items-center gap-2">
                  <select
                    value={selectedEmpId}
                    onChange={(e) => {
                      const emp = employees.find(
                        (x) => x.id === e.target.value,
                      );
                      if (emp) handleLoadEmployeeIntoSlip(emp);
                      else setSelectedEmpId("");
                    }}
                    className="flex-1 min-w-[180px] rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">Load saved employee...</option>
                    {employees
                      .filter((e) => e.is_active)
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name} ({emp.employee_code})
                        </option>
                      ))}
                  </select>
                  {selectedEmpId && (
                    <>
                      <button
                        type="button"
                        onClick={handleAutoFillAttendance}
                        disabled={autoFillingAtt}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#e5e0ff] px-3 py-2 text-xs font-semibold text-indigo-950 hover:bg-[#d8d0ff] transition cursor-pointer"
                        title="Auto-fill Total Days, Present Days, LOP & Days Paid from Attendance & Leaves"
                      >
                        {autoFillingAtt ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Auto-Fill Attendance
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveProfileDefaults}
                        disabled={savingProfile}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition cursor-pointer"
                        title="Save current employee details & salary defaults back to Supabase"
                      >
                        {savedToast ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Save className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        {savedToast
                          ? "Saved"
                          : savingProfile
                            ? "Saving..."
                            : "Update Profile"}
                      </button>
                    </>
                  )}
                </div>

                {/* Template Switcher */}
                <div className="rounded-full bg-white p-1.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTemplateSwitch("standard")}
                    className={`flex items-center justify-center gap-2 rounded-full px-3 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      !isContributor
                        ? "bg-[#111318] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Briefcase className="w-4 h-4" />
                    Employees
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTemplateSwitch("contributor")}
                    className={`flex items-center justify-center gap-2 rounded-full px-3 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      isContributor
                        ? "bg-[#111318] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <PenTool className="w-4 h-4" />
                    Content Writers
                  </button>
                </div>

                {/* 3-Column Pastel Bento KPI Strip */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#dff1ff] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                    <div className="flex items-center justify-between text-xs font-semibold text-sky-900/75 mb-1.5">
                      <span>Gross Total</span>
                      <span className="w-6 h-6 rounded-full bg-white/70 flex items-center justify-center text-sky-700">
                        <Wallet className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                      ₹{formatIndianNumber(totalEarnings, false)}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#ffe4df] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                    <div className="flex items-center justify-between text-xs font-semibold text-rose-900/75 mb-1.5">
                      <span>Deductions</span>
                      <span className="w-6 h-6 rounded-full bg-white/70 flex items-center justify-center text-rose-600">
                        <Receipt className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-lg sm:text-2xl font-extrabold text-rose-950 tracking-tight">
                      ₹{formatIndianNumber(totalDeductions, false)}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#e5fb8c] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-800/80 mb-1.5">
                      <span>Net Pay</span>
                      <span className="w-6 h-6 rounded-full bg-white/70 flex items-center justify-center text-slate-900">
                        <Coins className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                      ₹{formatNetPay(netPay)}
                    </div>
                  </div>
                </div>

                <SalarySlipForm data={data} onChange={setData} />
              </div>

              {/* Right: A4 Live Preview */}
              <div
                ref={previewContainerRef}
                className={`print-container lg:col-span-7 flex flex-col items-center lg:sticky lg:top-20 ${
                  mobileTab === "preview" ? "block" : "hidden lg:flex"
                }`}
              >
                <div className="no-print w-full flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-medium text-slate-500">
                    A4 Live Preview ({Math.round(previewScale * 100)}%)
                  </span>
                  <span className="text-xs text-slate-400">
                    Updates automatically as you type
                  </span>
                </div>

                <div
                  className="print-scale-wrapper origin-top"
                  style={{
                    width: `${794 * previewScale}px`,
                    height: `${1123 * previewScale}px`,
                  }}
                >
                  <div
                    className="print-scale-inner"
                    style={{
                      transform: `scale(${previewScale})`,
                      transformOrigin: "top left",
                      width: "794px",
                    }}
                  >
                    <SalarySlipPreview data={data} slipRef={slipRef} />
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}

export default App;
