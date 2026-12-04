import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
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
} from 'lucide-react';
import {
  DEFAULT_CONTRIBUTOR_SLIP_DATA,
  DEFAULT_SALARY_SLIP_DATA,
  type SalarySlipData,
  type SalarySlipTemplate,
} from './types/salarySlip';
import { SalarySlipForm } from './components/SalarySlipForm';
import { SalarySlipPreview } from './components/SalarySlipPreview';
import { formatIndianNumber, formatNetPay, parseAmount } from './utils/formatters';

const STORAGE_KEY = 'winso_salary_slip_draft_v2';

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
          template: parsed.template ?? 'standard',
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SALARY_SLIP_DATA;
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [previewScale, setPreviewScale] = useState(0.72);

  const slipRef = useRef<HTMLDivElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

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
      const availableWidth = previewContainerRef.current.clientWidth - 32;
      const nextScale = Math.min(1, Math.max(0.35, availableWidth / 794));
      setPreviewScale(nextScale);
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [mobileTab]);

  const isContributor = data.template === 'contributor';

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
      nextTemplate === 'contributor' &&
      data.employeeName === DEFAULT_SALARY_SLIP_DATA.employeeName
    ) {
      setData({
        ...DEFAULT_CONTRIBUTOR_SLIP_DATA,
        company: data.company,
      });
    } else if (
      nextTemplate === 'standard' &&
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

  const handleDownloadPdf = async () => {
    if (!slipRef.current) return;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const element = slipRef.current;
      const canvas = await html2canvas(element, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          const sheet = clonedDoc.getElementById('salary-slip-sheet');
          if (sheet) {
            sheet.style.boxShadow = 'none';
          }
          const wrapper = sheet?.parentElement;
          if (wrapper) {
            wrapper.style.transform = 'none';
          }
        },
      });

      const imgData = canvas.toDataURL('image/png', 1.0);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');

      const safeName = (data.employeeName || 'Employee')
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '_');
      const safeMonth = (data.monthYear || 'Salary_Slip')
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '_');

      pdf.save(`Salary_Slip_${safeName}_${safeMonth}.pdf`);
    } catch (err) {
      console.error('PDF generation failed:', err);
      setErrorMsg(
        'Could not generate PDF directly. You can use the Print button and select "Save as PDF".'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleResetSample = () => {
    setData(
      isContributor ? DEFAULT_CONTRIBUTOR_SLIP_DATA : DEFAULT_SALARY_SLIP_DATA
    );
    setErrorMsg(null);
  };

  const handleClearFields = () => {
    setData({
      ...data,
      monthYear: '',
      dateOfSalary: '',
      chequeNumber: '',
      employeeId: '',
      employeeName: '',
      designation: '',
      department: '',
      joiningDate: '',
      accountNumber: '',
      ifsc: '',
      pan: '',
      upiId: '',
      totalDays: '',
      presentDays: '',
      daysPaid: '',
      lopDays: '',
      otHours: '',
      earnings: data.earnings.map((e) => ({
        ...e,
        fixedValue: '',
        earnings: '',
      })),
      deductions: data.deductions.map((d) => ({
        ...d,
        amount: '',
      })),
      workItems: data.workItems.map((w) => ({
        ...w,
        fixedValue: '',
        quantity: '',
        amount: '',
      })),
      contributorDeductions: '',
    });
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500 flex items-center justify-center text-white shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">
                Salary Slip Generator
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Enter employee &amp; payroll details, preview live, and download PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetSample}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              title="Load sample Winso data for current template"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sample Data
            </button>
            <button
              type="button"
              onClick={handleClearFields}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              title="Clear employee & salary fields"
            >
              <Eraser className="w-3.5 h-3.5" />
              Clear
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4 text-amber-400" />
              )}
              {isGenerating ? 'Generating...' : 'Download PDF'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="no-print lg:hidden sticky top-16 z-20 bg-white border-b border-slate-200 px-4 py-2 flex gap-2">
        <button
          type="button"
          onClick={() => setMobileTab('edit')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
            mobileTab === 'edit'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" /> Edit Details
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
            mobileTab === 'preview'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          <Eye className="w-3.5 h-3.5" /> Live Preview
        </button>
      </div>

      {errorMsg && (
        <div className="no-print max-w-[1600px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
            {errorMsg}
          </div>
        </div>
      )}

      {/* Main Split Layout */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Form */}
        <div
          className={`no-print lg:col-span-5 space-y-4 ${
            mobileTab === 'edit' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Template Switcher */}
          <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleTemplateSwitch('standard')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                !isContributor
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              Standard Payroll
            </button>
            <button
              type="button"
              onClick={() => handleTemplateSwitch('contributor')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                isContributor
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <PenTool className="w-4 h-4" />
              Contributor / Work
            </button>
          </div>

          {/* Live Summary Strip */}
          <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-slate-900 text-white p-3.5 shadow-sm">
            <div>
              <div className="text-[11px] text-slate-400">Gross Total</div>
              <div className="text-sm sm:text-base font-bold">
                ₹{formatIndianNumber(totalEarnings, false)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Deductions</div>
              <div className="text-sm sm:text-base font-bold text-rose-300">
                ₹{formatIndianNumber(totalDeductions, false)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-amber-400 font-medium">Net Pay</div>
              <div className="text-sm sm:text-base font-bold text-amber-300">
                ₹{formatNetPay(netPay)}
              </div>
            </div>
          </div>

          <SalarySlipForm data={data} onChange={setData} />
        </div>

        {/* Right: A4 Live Preview */}
        <div
          ref={previewContainerRef}
          className={`print-container lg:col-span-7 flex flex-col items-center ${
            mobileTab === 'preview' ? 'block' : 'hidden lg:flex'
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
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
                width: '794px',
              }}
            >
              <SalarySlipPreview data={data} slipRef={slipRef} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
