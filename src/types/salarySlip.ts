export type SalarySlipTemplate = "standard" | "contributor";

export interface CompanyDetails {
  name: string;
  addressLine1: string;
  addressLine2: string;
  cin: string;
  phone: string;
  website: string;
  email: string;
  logoDataUrl?: string;
}

export interface EarningItem {
  id: string;
  particular: string;
  fixedValue: string;
  earnings: string;
}

export interface DeductionItem {
  id: string;
  name: string;
  amount: string;
}

export interface WorkItem {
  id: string;
  description: string;
  project?: string;
  fixedValue: string;
  quantity: string;
  amount: string;
}

export interface SalarySlipData {
  template: SalarySlipTemplate;
  monthYear: string;
  dateOfSalary: string;
  chequeNumber: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  department: string;
  joiningDate: string;
  accountNumber: string;
  ifsc: string;
  pan: string;
  upiId: string;
  totalDays: string;
  presentDays: string;
  daysPaid: string;
  lopDays: string;
  otHours: string;
  earnings: EarningItem[];
  deductions: DeductionItem[];
  workItems: WorkItem[];
  contributorDeductions: string;
  declaration: string;
  note: string;
  company: CompanyDetails;
}

const DEFAULT_COMPANY: CompanyDetails = {
  name: "WINSO BUSINESS SERVICES PVT. LTD.",
  addressLine1: "SY No. 112,Ground Floor, Hirandahalli Opp GHP School,",
  addressLine2: "Virgonagar, Bangalore 560049",
  cin: "U63999KA2024PTC196296",
  phone: "+91 9886457152",
  website: "www.winsobusiness.com",
  email: "info@winsobusiness.com",
};

const DEFAULT_NOTE =
  "This is a system-generated salary slip based on the salary and payroll records maintained by the company.";

const DEFAULT_DECLARATION =
  "This statement represents the payment calculated based on the number of approved articles and blogs submitted by the contributor during the specified payment period, at the agreed contractual rate.";

export const DEFAULT_SALARY_SLIP_DATA: SalarySlipData = {
  template: "standard",
  monthYear: "Month / YYYY",
  dateOfSalary: "DD/MM/YYYY",
  chequeNumber: "",
  employeeId: "0801002",
  employeeName: "John Doe",
  designation: "Software Developer",
  department: "Information Technology",
  joiningDate: "DD MMM YYYY",
  accountNumber: "00000000000000",
  ifsc: "0000000000",
  pan: "0000000000",
  upiId: "",
  totalDays: "0",
  presentDays: "0",
  daysPaid: "0",
  lopDays: "",
  otHours: "",
  earnings: [
    { id: "e1", particular: "Basic Salary", fixedValue: "0", earnings: "0" },
    { id: "e2", particular: "Performance", fixedValue: "0", earnings: "0" },
    { id: "e3", particular: "NL", fixedValue: "", earnings: "" },
    { id: "e4", particular: "Special Allowance", fixedValue: "", earnings: "" },
    { id: "e5", particular: "Other Allowance", fixedValue: "0", earnings: "0" },
  ],
  deductions: [
    { id: "d1", name: "PF", amount: "" },
    { id: "d2", name: "ESI", amount: "" },
    { id: "d3", name: "Professional Tax", amount: "" },
    { id: "d4", name: "TDS", amount: "" },
    { id: "d5", name: "Other Deduction", amount: "" },
  ],
  workItems: [
    {
      id: "w1",
      description: "Articles",
      project: "",
      fixedValue: "0.00",
      quantity: "0",
      amount: "0.00",
    },
    {
      id: "w2",
      description: "Blogs",
      project: "",
      fixedValue: "0.00",
      quantity: "0",
      amount: "0.00",
    },
    {
      id: "w3",
      description: "Videos",
      project: "",
      fixedValue: "0.00",
      quantity: "0",
      amount: "0.00",
    },
    {
      id: "w4",
      description: "Special Allowance",
      project: "",
      fixedValue: "Other Bonus",
      quantity: "",
      amount: "0.00",
    },
  ],
  contributorDeductions: "",
  declaration: DEFAULT_DECLARATION,
  note: DEFAULT_NOTE,
  company: DEFAULT_COMPANY,
};

export const DEFAULT_CONTRIBUTOR_SLIP_DATA: SalarySlipData = {
  ...DEFAULT_SALARY_SLIP_DATA,
  template: "contributor",
  monthYear: "Month / 0000",
  dateOfSalary: "00/00/0000",
  chequeNumber: "00000000000",
  employeeId: "0000000",
  employeeName: "John Doe",
  designation: "Content_Writer",
  department: "Marketing",
  joiningDate: "DD MMM YYYY",
  accountNumber: "",
  ifsc: "",
  pan: "0000000000",
  upiId: "000000000@upi",
};
