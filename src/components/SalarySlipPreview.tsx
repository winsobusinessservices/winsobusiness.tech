import React from "react";
import { Phone } from "lucide-react";
import type { SalarySlipData } from "../types/salarySlip";
import { formatIndianNumber, formatNetPay, numberToIndianWords, parseAmount } from "../utils/formatters";

interface SalarySlipPreviewProps {
  data: SalarySlipData;
  slipRef?: React.RefObject<HTMLDivElement | null>;
}

/** Tapered metallic gold-olive-gray gradient bar matching the PDF header & footer dividers */
const TaperedDesignLine: React.FC<{ className?: string }> = ({
  className = "",
}) => (
  <svg
    viewBox="0 0 680 6"
    preserveAspectRatio="none"
    className={`w-full h-[5px] block ${className}`}
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="winsoLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#e5b822" />
        <stop offset="30%" stopColor="#b0a57c" />
        <stop offset="55%" stopColor="#8c8c8c" />
        <stop offset="80%" stopColor="#d4b038" />
        <stop offset="100%" stopColor="#f5c000" />
      </linearGradient>
    </defs>

    {/* Base full-width gradient bar */}
    <rect x="0" y="0" width="680" height="6" fill="url(#winsoLineGrad)" />

    {/* Left dark charcoal angled segment */}
    <polygon points="0,0 112,0 104,6 0,6" fill="#2b2b2b" />

    {/* Center-left dark charcoal angled accent */}
    <polygon points="295,0 328,0 320,6 287,6" fill="#3a3a3a" />
  </svg>
);

function formatFixedValueCell(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return "-";
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return parseFloat(trimmed).toFixed(2);
  }
  return trimmed;
}

function formatAmount2Dec(val: string | number): string {
  const num = typeof val === "number" ? val : parseAmount(val);
  return num.toFixed(2);
}

export const SalarySlipPreview: React.FC<SalarySlipPreviewProps> = ({
  data,
  slipRef,
}) => {
  const isContributor = data.template === "contributor";

  const totalEarnings = isContributor
    ? data.workItems.reduce((sum, item) => sum + parseAmount(item.amount), 0)
    : data.earnings.reduce((sum, item) => sum + parseAmount(item.earnings), 0);

  const totalDeductions = isContributor
    ? parseAmount(data.contributorDeductions)
    : data.deductions.reduce((sum, item) => sum + parseAmount(item.amount), 0);

  const netPay = Math.max(0, totalEarnings - totalDeductions);
  const netPayWords = numberToIndianWords(netPay);

  const rowCount = Math.max(data.earnings.length, data.deductions.length);
  const tableRows = Array.from({ length: rowCount }, (_, i) => ({
    earning: data.earnings[i],
    deduction: data.deductions[i],
  }));

  return (
    <div
      ref={slipRef}
      id="salary-slip-sheet"
      className="relative bg-white text-[#111111] mx-auto overflow-hidden select-none"
      style={{
        width: "794px",
        minHeight: "1123px",
        fontFamily: "'Segoe UI', Calibri, Arial, sans-serif",
        padding: "38px 62px 46px 62px",
        boxSizing: "border-box",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.12)",
      }}
    >
      {/* Top-right geometric banner design */}
      <svg
        className="absolute top-0 right-0 pointer-events-none"
        width="470"
        height="112"
        viewBox="0 0 470 112"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Left yellow angled bar */}
        <polygon points="0,0 185,0 202,16 18,16" fill="#f5c000" />
        {/* Dark charcoal center-right block */}
        <polygon
          points="185,0 470,0 470,14 368,14 342,34 214,34"
          fill="#333333"
        />
        {/* Subtle darker gold fold accent */}
        <polygon points="326,34 342,34 336,40" fill="#c49600" />
        {/* Right yellow corner ribbon */}
        <polygon points="368,14 470,14 470,40 336,40" fill="#f5c000" />
        {/* 4-3-2-1 Triangular dot matrix on upper-right margin */}
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3]
            .slice(row)
            .map((col) => (
              <circle
                key={`tr-${row}-${col}`}
                cx={412 + col * 14}
                cy={54 + row * 14}
                r="2.8"
                fill="#c8c8c8"
              />
            )),
        )}
      </svg>

      {/* Bottom-left geometric banner design */}
      <svg
        className="absolute bottom-0 left-0 pointer-events-none"
        width="470"
        height="112"
        viewBox="0 0 470 112"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* 1-2-3-4 Triangular dot matrix on lower-left margin */}
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3]
            .slice(0, row + 1)
            .map((col) => (
              <circle
                key={`bl-${row}-${col}`}
                cx={16 + col * 14}
                cy={16 + row * 14}
                r="2.8"
                fill="#c8c8c8"
              />
            )),
        )}
        {/* Left yellow corner ribbon */}
        <polygon points="0,72 134,72 102,98 0,98" fill="#f5c000" />
        {/* Subtle darker gold fold accent */}
        <polygon points="134,72 144,78 128,78" fill="#c49600" />
        {/* Dark charcoal center-left block */}
        <polygon
          points="0,98 102,98 128,78 256,78 285,112 0,112"
          fill="#333333"
        />
        {/* Right yellow angled bar */}
        <polygon points="268,96 452,96 470,112 285,112" fill="#f5c000" />
      </svg>

      {/* Watermark */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
        style={{ top: "55px" }}
      >
        {data.company.logoDataUrl ? (
          <img
            src={data.company.logoDataUrl}
            alt=""
            style={{ width: "340px", opacity: 0.09, objectFit: "contain" }}
          />
        ) : (
          <img
            src="/winso-logo.png"
            alt=""
            style={{ width: "340px", opacity: 0.09, objectFit: "contain" }}
          />
        )}
      </div>

      {/* Main Content */}
      <div
        className="relative z-10 flex flex-col justify-between"
        style={{ minHeight: "1039px" }}
      >
        <div>
          {/* Company Header */}
          <div className="flex items-start gap-2.5 pb-2.5">
            <div className="shrink-0" style={{ width: "96px" }}>
              {data.company.logoDataUrl ? (
                <img
                  src={data.company.logoDataUrl}
                  alt={data.company.name}
                  className="w-full h-auto object-contain max-h-[85px]"
                />
              ) : (
                <img
                  src="/winso-logo.png"
                  alt="winso-logo"
                  className="w-full h-auto object-contain max-h-[85px]"
                />
              )}
            </div>
            <div className="pt-0.5">
              <h1
                className="font-bold tracking-wide italic uppercase text-[#111111]"
                style={{ fontSize: "21px", lineHeight: "1.2" }}
              >
                {data.company.name || "COMPANY NAME"}
              </h1>
              <p className="text-[10px] text-[#333333] leading-[1.35] mt-0.5">
                {data.company.addressLine1}
                <br />
                {data.company.addressLine2}
              </p>
              <p className="text-[10px] text-[#222222] mt-1.5 font-medium">
                CIN: {data.company.cin}
              </p>
            </div>
          </div>

          {/* Header Tapered Design Divider */}
          <TaperedDesignLine className="mb-3" />

          {/* SALARY SLIP Title */}
          <div className="text-center mb-2">
            <h2
              className="inline-block font-bold underline underline-offset-2 text-[#111111]"
              style={{ fontSize: "16.5px", letterSpacing: "0.3px" }}
            >
              SALARY SLIP
            </h2>
          </div>

          {/* Month & Date Row */}
          <div className="flex justify-between items-start text-[12.5px] mb-5">
            <div>
              <span>For the Month of </span>
              <span className="font-bold">{data.monthYear || "-"}</span>
            </div>
            <div className="text-left min-w-[205px]">
              <div>
                <span>Date of Salary: </span>
                <span className="font-bold">{data.dateOfSalary || "-"}</span>
              </div>
              <div className="mt-1">
                <span>
                  {isContributor ? "Cheque no/ UTR: " : "Cheque number: "}
                </span>
                <span className="font-bold">{data.chequeNumber}</span>
              </div>
            </div>
          </div>

          {/* Employee Details & Bank Info */}
          <div className="grid grid-cols-12 gap-4 mb-5 text-[12.5px]">
            <div className="col-span-7">
              <h3 className="font-bold underline underline-offset-2 text-[14.5px] mb-1.5">
                Employee Details
              </h3>
              <div className="space-y-0.5 leading-[1.45]">
                <div>
                  Employee ID :{" "}
                  <span className="font-bold">{data.employeeId || "-"}</span>
                </div>
                <div>
                  Employee Name :{" "}
                  <span className="font-bold">{data.employeeName || "-"}</span>
                </div>
                <div>
                  Designation :{" "}
                  <span className="font-bold">{data.designation || "-"}</span>
                </div>
                <div>
                  Department :{" "}
                  <span className="font-bold">{data.department || "-"}</span>
                </div>
                <div>
                  Joining Date :{" "}
                  <span className="font-bold">{data.joiningDate || "-"}</span>
                </div>
              </div>
            </div>

            <div className="col-span-5">
              <h3 className="font-bold underline underline-offset-2 text-[14.5px] mb-1.5">
                Bank &amp; Tax Information
              </h3>
              <div className="space-y-0.5 leading-[1.45]">
                <div>
                  A/C No. :{" "}
                  <span className="font-bold">{data.accountNumber || "-"}</span>
                </div>
                <div>
                  IFSC :{" "}
                  <span className="font-bold uppercase">
                    {data.ifsc || "-"}
                  </span>
                </div>
                <div>
                  PAN :{" "}
                  <span className="font-bold uppercase">{data.pan || "-"}</span>
                </div>
                {(isContributor || data.upiId) && (
                  <div>
                    UPI Id :{" "}
                    <span className="font-bold">{data.upiId || "-"}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Middle Section: Standard vs Contributor */}
          {!isContributor ? (
            <>
              {/* Attendance Details */}
              <div className="mb-4">
                <h3 className="font-bold underline underline-offset-2 text-[14.5px] mb-2">
                  Attendance Details
                </h3>
                <table className="w-full border-collapse text-[12.5px]">
                  <thead>
                    <tr>
                      <th className="border-[1.5px] border-[#222222] py-2.5 px-2 font-bold text-center w-1/5">
                        Total Days
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-2.5 px-2 font-bold text-center w-1/5">
                        Present Days
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-2.5 px-2 font-bold text-center w-1/5">
                        Days Paid
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-2.5 px-2 font-bold text-center w-1/5">
                        LOP Days
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-2.5 px-2 font-bold text-center w-1/5">
                        OT Hours
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border-[1.5px] border-[#222222] py-3 px-2 text-center">
                        {data.totalDays || "-"}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3 px-2 text-center">
                        {data.presentDays || "-"}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3 px-2 text-center">
                        {data.daysPaid || "-"}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3 px-2 text-center">
                        {data.lopDays || "-"}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3 px-2 text-center">
                        {data.otHours || "-"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* SALARY DETAILS (Standard 5-col) */}
              <div className="mb-5">
                <h3 className="font-bold underline underline-offset-2 text-[14.5px] leading-tight">
                  SALARY DETAILS
                </h3>
                <p className="text-[12.5px] text-[#222222] mb-1.5">
                  Earnings &amp; Deductions
                </p>

                <table className="w-full border-collapse text-[12.5px]">
                  <thead>
                    <tr>
                      <th className="border-[1.5px] border-[#222222] py-3 px-2.5 font-bold text-left w-[24%]">
                        Particulars
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-3 px-2 font-bold text-center w-[20%]">
                        Fixed Value (₹)
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-3 px-2 font-bold text-center w-[19%]">
                        Earnings (₹)
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-3 px-2.5 font-bold text-left w-[22%]">
                        Deductions
                      </th>
                      <th className="border-[1.5px] border-[#222222] py-3 px-2 font-bold text-left w-[15%]">
                        Amount
                        <br />
                        (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold">
                          {row.earning?.particular || ""}
                        </td>
                        <td className="border-[1.5px] border-[#222222] py-3.5 px-2 text-center">
                          {row.earning
                            ? formatIndianNumber(row.earning.fixedValue)
                            : ""}
                        </td>
                        <td className="border-[1.5px] border-[#222222] py-3.5 px-2 text-center">
                          {row.earning
                            ? formatIndianNumber(row.earning.earnings)
                            : ""}
                        </td>
                        <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold">
                          {row.deduction?.name || ""}
                        </td>
                        <td className="border-[1.5px] border-[#222222] py-3.5 px-2 text-center">
                          {row.deduction
                            ? formatIndianNumber(row.deduction.amount)
                            : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            /* SALARY DETAILS (Contributor 5-col) */
            <div className="mb-5 mt-2">
              <h3 className="font-bold underline underline-offset-2 text-[14.5px] leading-tight">
                SALARY DETAILS
              </h3>
              <p className="text-[12.5px] text-[#222222] mb-1.5">
                Earnings &amp; Deductions
              </p>

              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr>
                    <th className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold text-center w-[25%]">
                      Work Description
                    </th>
                    <th className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold text-center w-[21%]">
                      Projects
                    </th>
                    <th className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold text-center w-[19%]">
                      Fixed Value (₹)
                    </th>
                    <th className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold text-center w-[15%]">
                      Quantity
                    </th>
                    <th className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold text-center w-[20%]">
                      Amount (₹)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.workItems.map((item) => (
                    <tr key={item.id}>
                      <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold">
                        {item.description}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center">
                        {item.project && item.project.trim() !== ""
                          ? item.project.trim()
                          : "-"}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center">
                        {formatFixedValueCell(item.fixedValue)}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center">
                        {item.quantity.trim() !== ""
                          ? item.quantity.trim()
                          : "-"}
                      </td>
                      <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center">
                        {formatAmount2Dec(item.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 font-bold">
                      Total
                    </td>
                    <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center">
                      -
                    </td>
                    <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center">
                      -
                    </td>
                    <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center">
                      -
                    </td>
                    <td className="border-[1.5px] border-[#222222] py-3.5 px-2.5 text-center font-bold">
                      {formatAmount2Dec(totalEarnings)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Salary Summary */}
          <div className="text-[12.5px] mb-6">
            <h3
              className={`font-bold underline underline-offset-2 text-[14.5px] mb-1 ${
                isContributor ? "italic" : ""
              }`}
            >
              Salary Summary
            </h3>
            <div className="space-y-0.5">
              <div>
                Gross Total :{" "}
                <span className="font-bold">
                  ₹{formatIndianNumber(totalEarnings, false)} /-
                </span>
              </div>
              <div>
                Total Deductions :{" "}
                <span className="font-bold">
                  ₹{formatIndianNumber(totalDeductions, false)} /-
                </span>
              </div>
            </div>
            <div className="mt-3">
              Net Pay :{" "}
              <span className="font-bold">₹{formatNetPay(netPay)} /-</span>
            </div>
            <div className="mt-3">
              Net Pay in Words :{" "}
              <span className="font-bold italic">{netPayWords}</span>
            </div>
          </div>

          {/* Declaration (Contributor template) */}
          {isContributor && data.declaration && (
            <div className="text-[12.5px] mb-6">
              <h3 className="font-bold italic underline underline-offset-2 text-[14.5px] mb-2">
                Declaration
              </h3>
              <p className="text-[12.5px] leading-[1.45] text-[#111111]">
                {data.declaration}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4">
          <p className="text-[11px] text-[#333333] mb-2">Note : {data.note}</p>
          <TaperedDesignLine className="mb-3" />
          <div className="flex items-center justify-center gap-8 text-[11.5px] text-[#222222]">
            {data.company.phone && (
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#333333] fill-[#333333]" />
                <span>{data.company.phone}</span>
              </div>
            )}
            {data.company.website && (
              <div className="flex items-center gap-1.5">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" fill="#2994d1" />
                  <ellipse
                    cx="12"
                    cy="12"
                    rx="4.5"
                    ry="10"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <line
                    x1="2.5"
                    y1="9"
                    x2="21.5"
                    y2="9"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <line
                    x1="2.5"
                    y1="15"
                    x2="21.5"
                    y2="15"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                </svg>
                <span className="underline">{data.company.website}</span>
              </div>
            )}
            {data.company.email && (
              <div className="flex items-center gap-1.5">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <rect
                    x="2"
                    y="4"
                    width="20"
                    height="15"
                    rx="2"
                    fill="#eef6fc"
                    stroke="#4a90d9"
                    strokeWidth="1.5"
                  />
                  <polyline
                    points="3,6 12,13 21,6"
                    fill="none"
                    stroke="#4a90d9"
                    strokeWidth="1.5"
                  />
                </svg>
                <span className="underline">{data.company.email}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
