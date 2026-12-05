import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Building2,
  ChevronDown,
  ChevronUp,
  Upload,
  RotateCcw,
  Calendar,
  User,
  Landmark,
  Clock,
  FileCheck2,
  IndianRupee,
  Check,
  X,
} from "lucide-react";
import type {
  CompanyDetails,
  DeductionItem,
  EarningItem,
  SalarySlipData,
  WorkItem,
} from "../types/salarySlip";

interface SalarySlipFormProps {
  data: SalarySlipData;
  onChange: (updated: SalarySlipData) => void;
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-900 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-900/5 placeholder:text-slate-400";

const textareaCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-900 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-900/5 placeholder:text-slate-400";

const labelCls = "block text-xs font-semibold text-slate-600 mb-1";

const cardCls =
  "rounded-2xl bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)]";

const sectionHeaderCls =
  "flex items-center gap-2 text-sm font-bold text-slate-900 mb-3.5";

const PROJECTS_STORAGE_KEY = "winso_saved_projects_v1";
const ADD_NEW_SENTINEL = "__add_new_project__";

export const SalarySlipForm: React.FC<SalarySlipFormProps> = ({
  data,
  onChange,
}) => {
  const [showCompany, setShowCompany] = useState(false);
  const [savedProjects, setSavedProjects] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed))
          return parsed.filter((x) => typeof x === "string");
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [addingProjectRowId, setAddingProjectRowId] = useState<string | null>(
    null,
  );
  const [newProjectName, setNewProjectName] = useState("");
  const isContributor = data.template === "contributor";

  const saveNewProject = (rowId: string) => {
    const trimmed = newProjectName.trim();
    if (!trimmed) {
      setAddingProjectRowId(null);
      return;
    }
    if (!savedProjects.includes(trimmed)) {
      const next = [...savedProjects, trimmed];
      setSavedProjects(next);
      try {
        localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }
    updateWorkItem(rowId, "project", trimmed);
    setNewProjectName("");
    setAddingProjectRowId(null);
  };

  const updateField = <K extends keyof SalarySlipData>(
    key: K,
    value: SalarySlipData[K],
  ) => {
    onChange({ ...data, [key]: value });
  };

  const updateCompany = <K extends keyof CompanyDetails>(
    key: K,
    value: CompanyDetails[K],
  ) => {
    onChange({
      ...data,
      company: {
        ...data.company,
        [key]: value,
      },
    });
  };

  const updateEarning = (
    id: string,
    field: keyof EarningItem,
    value: string,
  ) => {
    const updated = data.earnings.map((item) =>
      item.id === id ? { ...item, [field]: value } : item,
    );
    updateField("earnings", updated);
  };

  const addEarning = () => {
    const newId = `e-${Date.now()}`;
    updateField("earnings", [
      ...data.earnings,
      { id: newId, particular: "", fixedValue: "", earnings: "" },
    ]);
  };

  const removeEarning = (id: string) => {
    if (data.earnings.length <= 1) return;
    updateField(
      "earnings",
      data.earnings.filter((item) => item.id !== id),
    );
  };

  const updateDeduction = (
    id: string,
    field: keyof DeductionItem,
    value: string,
  ) => {
    const updated = data.deductions.map((item) =>
      item.id === id ? { ...item, [field]: value } : item,
    );
    updateField("deductions", updated);
  };

  const addDeduction = () => {
    const newId = `d-${Date.now()}`;
    updateField("deductions", [
      ...data.deductions,
      { id: newId, name: "", amount: "" },
    ]);
  };

  const removeDeduction = (id: string) => {
    if (data.deductions.length <= 1) return;
    updateField(
      "deductions",
      data.deductions.filter((item) => item.id !== id),
    );
  };

  const updateWorkItem = (id: string, field: keyof WorkItem, value: string) => {
    const updated = data.workItems.map((item) => {
      if (item.id !== id) return item;
      const next = { ...item, [field]: value };
      if (field === "fixedValue" || field === "quantity") {
        const rateNum = parseFloat(next.fixedValue);
        const qtyNum = parseFloat(next.quantity);
        if (
          /^-?\d+(\.\d+)?$/.test(next.fixedValue.trim()) &&
          /^-?\d+(\.\d+)?$/.test(next.quantity.trim())
        ) {
          next.amount = (rateNum * qtyNum).toFixed(2);
        }
      }
      return next;
    });
    updateField("workItems", updated);
  };

  const addWorkItem = () => {
    const newId = `w-${Date.now()}`;
    updateField("workItems", [
      ...data.workItems,
      {
        id: newId,
        description: "",
        project: "",
        fixedValue: "",
        quantity: "",
        amount: "",
      },
    ]);
  };

  const removeWorkItem = (id: string) => {
    if (data.workItems.length <= 1) return;
    updateField(
      "workItems",
      data.workItems.filter((item) => item.id !== id),
    );
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateCompany("logoDataUrl", reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      {/* Pay Period */}
      <section className={cardCls}>
        <h3 className={sectionHeaderCls}>
          <Calendar className="w-4 h-4 text-slate-500" />
          Pay Period &amp; Disbursement
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>For the Month of</label>
            <input
              type="text"
              className={inputCls}
              value={data.monthYear}
              onChange={(e) => updateField("monthYear", e.target.value)}
              placeholder="October / 2026"
            />
          </div>
          <div>
            <label className={labelCls}>Date of Salary</label>
            <input
              type="text"
              className={inputCls}
              value={data.dateOfSalary}
              onChange={(e) => updateField("dateOfSalary", e.target.value)}
              placeholder="07/11/2026"
            />
          </div>
          <div>
            <label className={labelCls}>
              {isContributor ? "Cheque no / UTR" : "Cheque Number"}
            </label>
            <input
              type="text"
              className={inputCls}
              value={data.chequeNumber}
              onChange={(e) => updateField("chequeNumber", e.target.value)}
              placeholder={isContributor ? "912358887309" : "Optional"}
            />
          </div>
        </div>
      </section>

      {/* Employee Details */}
      <section className={cardCls}>
        <h3 className={sectionHeaderCls}>
          <User className="w-4 h-4 text-slate-500" />
          Employee Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Employee ID</label>
            <input
              type="text"
              className={inputCls}
              value={data.employeeId}
              onChange={(e) => updateField("employeeId", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Employee Name</label>
            <input
              type="text"
              className={inputCls}
              value={data.employeeName}
              onChange={(e) => updateField("employeeName", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Designation</label>
            <input
              type="text"
              className={inputCls}
              value={data.designation}
              onChange={(e) => updateField("designation", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Department</label>
            <input
              type="text"
              className={inputCls}
              value={data.department}
              onChange={(e) => updateField("department", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Joining Date</label>
            <input
              type="text"
              className={inputCls}
              value={data.joiningDate}
              onChange={(e) => updateField("joiningDate", e.target.value)}
              placeholder="20 Jul 2026"
            />
          </div>
        </div>
      </section>

      {/* Bank & Tax Information */}
      <section className={cardCls}>
        <h3 className={sectionHeaderCls}>
          <Landmark className="w-4 h-4 text-slate-500" />
          Bank &amp; Tax Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>A/C No.</label>
            <input
              type="text"
              className={inputCls}
              value={data.accountNumber}
              onChange={(e) => updateField("accountNumber", e.target.value)}
              placeholder="-"
            />
          </div>
          <div>
            <label className={labelCls}>IFSC</label>
            <input
              type="text"
              className={`${inputCls} uppercase`}
              value={data.ifsc}
              onChange={(e) => updateField("ifsc", e.target.value)}
              placeholder="-"
            />
          </div>
          <div>
            <label className={labelCls}>PAN</label>
            <input
              type="text"
              className={`${inputCls} uppercase`}
              value={data.pan}
              onChange={(e) => updateField("pan", e.target.value)}
            />
          </div>
          {isContributor && (
            <div>
              <label className={labelCls}>UPI Id</label>
              <input
                type="text"
                className={inputCls}
                value={data.upiId}
                onChange={(e) => updateField("upiId", e.target.value)}
                placeholder="name@upi"
              />
            </div>
          )}
        </div>
      </section>

      {!isContributor ? (
        <>
          {/* Attendance Details */}
          <section className={cardCls}>
            <h3 className={sectionHeaderCls}>
              <Clock className="w-4 h-4 text-slate-500" />
              Attendance Details
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label className={labelCls}>Total Days</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.totalDays}
                  onChange={(e) => updateField("totalDays", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Present Days</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.presentDays}
                  onChange={(e) => updateField("presentDays", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Days Paid</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.daysPaid}
                  onChange={(e) => updateField("daysPaid", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>LOP Days</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.lopDays}
                  onChange={(e) => updateField("lopDays", e.target.value)}
                  placeholder="-"
                />
              </div>
              <div>
                <label className={labelCls}>OT Hours</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.otHours}
                  onChange={(e) => updateField("otHours", e.target.value)}
                  placeholder="-"
                />
              </div>
            </div>
          </section>

          {/* Earnings */}
          <section className={cardCls}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <IndianRupee className="w-4 h-4 text-slate-500" />
                Earnings
              </h3>
              <button
                type="button"
                onClick={addEarning}
                className="inline-flex items-center gap-1 rounded-full bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-slate-500 px-1">
                <div className="col-span-5">Particulars</div>
                <div className="col-span-3">Fixed Value (₹)</div>
                <div className="col-span-3">Earnings (₹)</div>
                <div className="col-span-1"></div>
              </div>

              {data.earnings.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2 items-center"
                >
                  <div className="col-span-5">
                    <input
                      type="text"
                      className={inputCls}
                      value={item.particular}
                      onChange={(e) =>
                        updateEarning(item.id, "particular", e.target.value)
                      }
                      placeholder="Particulars"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={item.fixedValue}
                      onChange={(e) =>
                        updateEarning(item.id, "fixedValue", e.target.value)
                      }
                      placeholder="0"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={item.earnings}
                      onChange={(e) =>
                        updateEarning(item.id, "earnings", e.target.value)
                      }
                      placeholder="0"
                    />
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <button
                      type="button"
                      onClick={() => removeEarning(item.id)}
                      disabled={data.earnings.length <= 1}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 transition cursor-pointer"
                      title="Remove row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Deductions */}
          <section className={cardCls}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Deductions
              </h3>
              <button
                type="button"
                onClick={addDeduction}
                className="inline-flex items-center gap-1 rounded-full bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-slate-500 px-1">
                <div className="col-span-7">Deduction Name</div>
                <div className="col-span-4">Amount (₹)</div>
                <div className="col-span-1"></div>
              </div>

              {data.deductions.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2 items-center"
                >
                  <div className="col-span-7">
                    <input
                      type="text"
                      className={inputCls}
                      value={item.name}
                      onChange={(e) =>
                        updateDeduction(item.id, "name", e.target.value)
                      }
                      placeholder="Deduction"
                    />
                  </div>
                  <div className="col-span-4">
                    <input
                      type="number"
                      min="0"
                      className={inputCls}
                      value={item.amount}
                      onChange={(e) =>
                        updateDeduction(item.id, "amount", e.target.value)
                      }
                      placeholder="0"
                    />
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <button
                      type="button"
                      onClick={() => removeDeduction(item.id)}
                      disabled={data.deductions.length <= 1}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 transition cursor-pointer"
                      title="Remove row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : (
        /* Content Writer Work Details */
        <section className={cardCls}>
          <div className="flex items-center justify-between mb-3 gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <IndianRupee className="w-4 h-4 text-slate-500" />
                Work Details &amp; Earnings
              </h3>
              <p className="text-xs text-slate-500">
                Amount auto-calculates when Fixed Value &amp; Quantity are
                numeric
              </p>
            </div>
            <button
              type="button"
              onClick={addWorkItem}
              className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Row
            </button>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-12 gap-1.5 text-xs font-medium text-slate-500 px-1">
              <div className="col-span-3">Work Desc.</div>
              <div className="col-span-2">Projects</div>
              <div className="col-span-2">Fixed Value</div>
              <div className="col-span-2">Qty</div>
              <div className="col-span-2">Amount (₹)</div>
              <div className="col-span-1"></div>
            </div>

            {data.workItems.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-12 gap-1.5 items-center"
              >
                <div className="col-span-3">
                  <input
                    type="text"
                    className={inputCls}
                    value={item.description}
                    onChange={(e) =>
                      updateWorkItem(item.id, "description", e.target.value)
                    }
                    placeholder="Articles"
                  />
                </div>
                <div className="col-span-2">
                  {addingProjectRowId === item.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        className="w-full min-w-0 rounded-xl border border-slate-900 bg-white px-2 py-1.5 text-xs text-slate-900 focus:outline-none"
                        value={newProjectName}
                        onChange={(e) => setNewProjectName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            saveNewProject(item.id);
                          } else if (e.key === "Escape") {
                            setAddingProjectRowId(null);
                            setNewProjectName("");
                          }
                        }}
                        placeholder="Project..."
                      />
                      <button
                        type="button"
                        onClick={() => saveNewProject(item.id)}
                        className="p-1 rounded-lg bg-[#111318] text-[#d9f94b] hover:bg-slate-800 cursor-pointer shrink-0"
                        title="Save project"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingProjectRowId(null);
                          setNewProjectName("");
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                        title="Cancel"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <select
                      className={inputCls}
                      value={item.project || ""}
                      onChange={(e) => {
                        if (e.target.value === ADD_NEW_SENTINEL) {
                          setAddingProjectRowId(item.id);
                          setNewProjectName("");
                        } else {
                          updateWorkItem(item.id, "project", e.target.value);
                        }
                      }}
                    >
                      <option value="">-</option>
                      {Array.from(
                        new Set([
                          ...savedProjects,
                          ...(item.project && item.project.trim()
                            ? [item.project.trim()]
                            : []),
                        ]),
                      ).map((proj) => (
                        <option key={proj} value={proj}>
                          {proj}
                        </option>
                      ))}
                      <option value={ADD_NEW_SENTINEL}>
                        + Add new project...
                      </option>
                    </select>
                  )}
                </div>
                <div className="col-span-2">
                  <input
                    type="text"
                    className={inputCls}
                    value={item.fixedValue}
                    onChange={(e) =>
                      updateWorkItem(item.id, "fixedValue", e.target.value)
                    }
                    placeholder="25.00"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="text"
                    className={inputCls}
                    value={item.quantity}
                    onChange={(e) =>
                      updateWorkItem(item.id, "quantity", e.target.value)
                    }
                    placeholder="-"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputCls}
                    value={item.amount}
                    onChange={(e) =>
                      updateWorkItem(item.id, "amount", e.target.value)
                    }
                    placeholder="0.00"
                  />
                </div>
                <div className="col-span-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => removeWorkItem(item.id)}
                    disabled={data.workItems.length <= 1}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 transition cursor-pointer"
                    title="Remove row"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 max-w-[220px]">
            <label className={labelCls}>Total Deductions (₹)</label>
            <input
              type="number"
              min="0"
              className={inputCls}
              value={data.contributorDeductions}
              onChange={(e) =>
                updateField("contributorDeductions", e.target.value)
              }
              placeholder="0"
            />
          </div>
        </section>
      )}

      {/* Declaration & Footer Note */}
      <section className={`${cardCls} space-y-3`}>
        <h3 className={sectionHeaderCls}>
          <FileCheck2 className="w-4 h-4 text-slate-500" />
          {isContributor ? "Declaration & Footer Note" : "Footer Note"}
        </h3>
        {isContributor && (
          <div>
            <label className={labelCls}>Declaration</label>
            <textarea
              rows={3}
              className={textareaCls}
              value={data.declaration}
              onChange={(e) => updateField("declaration", e.target.value)}
            />
          </div>
        )}
        <div>
          <label className={labelCls}>Note</label>
          <input
            type="text"
            className={inputCls}
            value={data.note}
            onChange={(e) => updateField("note", e.target.value)}
          />
        </div>
      </section>

      {/* Collapsible Company Settings */}
      <section className="rounded-2xl bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCompany(!showCompany)}
          className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 transition cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-500" />
            Company &amp; Branding Details
          </span>
          {showCompany ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showCompany && (
          <div className="p-4 pt-2 border-t border-slate-100 space-y-3">
            <div>
              <label className={labelCls}>Company Name</label>
              <input
                type="text"
                className={inputCls}
                value={data.company.name}
                onChange={(e) => updateCompany("name", e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Address Line 1</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.company.addressLine1}
                  onChange={(e) =>
                    updateCompany("addressLine1", e.target.value)
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Address Line 2</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.company.addressLine2}
                  onChange={(e) =>
                    updateCompany("addressLine2", e.target.value)
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>CIN</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.company.cin}
                  onChange={(e) => updateCompany("cin", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Phone</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.company.phone}
                  onChange={(e) => updateCompany("phone", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Website</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.company.website}
                  onChange={(e) => updateCompany("website", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  type="text"
                  className={inputCls}
                  value={data.company.email}
                  onChange={(e) => updateCompany("email", e.target.value)}
                />
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer transition">
                <Upload className="w-3.5 h-3.5" />
                Upload Custom Logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </label>
              {data.company.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => updateCompany("logoDataUrl", undefined)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Default Winso Logo
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
