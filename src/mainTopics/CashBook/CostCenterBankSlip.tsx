// CostCenterBankSlip.tsx
// Report: Cost Center Wise Bank Slip
// The Excel download is built by the API in the bank's upload layout
// (fixed column widths 4,3,3,12,20,2,1,12,15,15,6,6 and row height 15).
import { printReportWindow } from "../../utils/reportExport";
import React, { useState, useCallback } from "react";
import { FileSpreadsheet, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import DateRangePicker from "../../components/utils/DateRangePicker";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface BankSlipItem {
  BankCode: string | null;
  BranchCode: string | null;
  Constant1: string | null;
  AccountNo: string | null;
  PayeeName: string | null;
  Constant2: string | null;
  Constant3: string | null;
  Amount: string | null;
  ReferenceNo1: string | null;
  ReferenceNo2: string | null;
  Date: string | null;
  Constant5: string | null;
  PaySlipNo: string | null;
  CctName: string | null;
}

// Same columns (A - L) as the bank file
const COLUMNS: { key: keyof BankSlipItem; label: string; letter: string; length: number }[] = [
  { key: "BankCode", label: "Bank Code", letter: "A", length: 4 },
  { key: "BranchCode", label: "Branch Code", letter: "B", length: 3 },
  { key: "Constant1", label: "", letter: "C", length: 3 },
  { key: "AccountNo", label: "Account No.", letter: "D", length: 12 },
  { key: "PayeeName", label: "Payee Name", letter: "E", length: 20 },
  { key: "Constant2", label: "", letter: "F", length: 2 },
  { key: "Constant3", label: "", letter: "G", length: 1 },
  { key: "Amount", label: "Amount", letter: "H", length: 12 },
  { key: "ReferenceNo1", label: "Reference No 1", letter: "I", length: 15 },
  { key: "ReferenceNo2", label: "Reference No 2", letter: "J", length: 15 },
  { key: "Date", label: "Date", letter: "K", length: 6 },
  { key: "Constant5", label: "", letter: "L", length: 6 },
];

const htmlEscape = (val: string | number | null | undefined): string =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Amount is in cents: "5908530" -> "59,085.30" (for the screen only)
const formatRupees = (cents: string | null): string => {
  const n = Number(cents);
  if (!cents || isNaN(n)) return "";
  return (n / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const CostCenterBankSlip: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const today = new Date();
  const [fromDate, setFromDate] = useState(toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [toDate, setToDate] = useState(toIsoDate(today));

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [excelLoading, setExcelLoading] = useState(false);
  const [reportData, setReportData] = useState<BankSlipItem[]>([]);
  // Dates the currently shown report was run with
  const [reportRange, setReportRange] = useState({ from: fromDate, to: toDate });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  const buildQuery = (deptId: string, from: string, to: string) =>
    `costctr=${encodeURIComponent(deptId.trim())}&fromDate=${from.replace(/-/g, "/")}&toDate=${to.replace(/-/g, "/")}`;

  /* ────── Fetch report data ────── */
  const handleViewReport = async (dept: { id: string; name: string }) => {
    if (!fromDate || !toDate) {
      toast.error("Please select both From and To dates.");
      return;
    }
    if (new Date(toDate) < new Date(fromDate)) {
      toast.error("To Date cannot be earlier than From Date.");
      return;
    }

    setSelectedDept(dept);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const res = await fetch(`/misapi/api/costcenterbankslip?${buildQuery(dept.id, fromDate, toDate)}`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }

      const json = await res.json();
      if (json?.errorMessage) {
        throw new Error(json.errorDetails || json.errorMessage);
      }

      const items: BankSlipItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No bank slip records found for the selected period.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setReportRange({ from: fromDate, to: toDate });

      const dbName = items.find((i) => i.CctName)?.CctName;
      if (dbName && !dept.name) setSelectedDept({ id: dept.id, name: dbName });

      toast.success("Report loaded successfully");
    } catch (err: any) {
      const msg = err.message?.includes("Failed to fetch")
        ? "Server unreachable. Please check your connection."
        : err.message || "Unknown error";
      toast.error("Failed to load report: " + msg);
      setShowReport(false);
      setSelectedDept(null);
    } finally {
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
    setSelectedDept(null);
  };

  const reportTitle = `Cost Center Wise Bank Slip - From ${reportRange.from} To ${reportRange.to}`;
  const deptLabel = selectedDept ? `${selectedDept.id.trim()} / ${selectedDept.name}` : "";
  const totalCents = reportData.reduce((s, r) => s + (Number(r.Amount) || 0), 0);

  /* ────── Excel download (bank upload format, generated by the API) ────── */
  const handleDownloadExcel = async () => {
    if (!selectedDept) return;
    setExcelLoading(true);
    try {
      const res = await fetch(
        `/misapi/api/costcenterbankslip/excel?${buildQuery(selectedDept.id, reportRange.from, reportRange.to)}`,
        { method: "GET", credentials: "include" }
      );
      if (!res.ok) {
        const text = await res.text();
        let message = text;
        try {
          const parsed = JSON.parse(text);
          message = parsed.Message || parsed.message || text;
        } catch {
          /* plain text error */
        }
        throw new Error(message || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Bank_Slip_${selectedDept.id.trim()}_${reportRange.from.replace(/-/g, "")}_${reportRange.to.replace(/-/g, "")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error("Failed to download Excel file: " + (err.message || "Unknown error"));
    } finally {
      setExcelLoading(false);
    }
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:3px 5px; border:1px solid #9ca3af; white-space:nowrap;";
    const rows = reportData
      .map(
        (it) =>
          `<tr>${COLUMNS.map(
            (c) => `<td style="${cell}${c.key === "Amount" ? " text-align:right;" : ""}">${htmlEscape(it[c.key])}</td>`
          ).join("")}</tr>`
      )
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 4px; text-align:center; font-weight:bold; color:#7A0000; font-size:13px; }
    .info { margin: 0 8px 12px; text-align:center; font-size:10px; font-weight:bold; }
    table { border-collapse:collapse; width:100%; font-size:8.5px; font-family:monospace; }
    th { padding:4px; border:1px solid #9ca3af; background:#f3f4f6; font-family:Arial,Helvetica,sans-serif; }
    tfoot td { background:#d3d3d3; font-weight:bold; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: landscape;
        margin: 8mm 5mm 10mm 5mm;
        @bottom-left  { content:"Printed on: ${new Date().toLocaleString("en-US", {
          timeZone: "Asia/Colombo",
        })}"; font-size:7px; color:gray; }
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:7px; color:gray; }
      }
    }
  </style>
</head>
<body>
  <div class="title">${htmlEscape(reportTitle)}</div>
  <div class="info">Cost Centre : ${htmlEscape(deptLabel)}</div>
  <table>
    <thead><tr>${COLUMNS.map((c) => `<th>${c.label || "&nbsp;"}</th>`).join("")}</tr></thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="7" style="${cell} text-align:right;">Total (Rs.)</td>
        <td style="${cell} text-align:right;">${formatRupees(String(totalCents))}</td>
        <td colspan="4" style="${cell}">No of Records : ${reportData.length}</td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) {
      toast.error("Popup blocked. Please allow popups.");
      return;
    }
    win.document.write(html);
    win.document.close();
    win.onload = () => printReportWindow(win);
    win.onafterprint = () => win.close();
  };

  const fetchDepartments = useCallback(async () => {
    if (!epfNo) {
      toast.error("No EPF number available.");
      return [];
    }
    try {
      const res = await fetch(`/misapi/api/incomeexpenditure/departments/${epfNo}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = await res.json();
      const raw = Array.isArray(parsed) ? parsed : parsed.data || [];
      return raw.map((d: any) => ({
        id: d.DeptId?.toString() || "",
        name: d.DeptName?.toString().trim() || "",
      }));
    } catch (e: any) {
      toast.error(e.message || "Failed to load cost centers");
      return [];
    }
  }, [epfNo]);

  return (
    <div className="max-w-[95%] mx-auto p-4 bg-white rounded-xl shadow border border-gray-200 font-sans">
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Cost Center Wise Bank Slip</h2>

      {/* Parameter Selection Controls */}
      <div className="mb-4">
        <DateRangePicker fromDate={fromDate} toDate={toDate} onFromChange={setFromDate} onToChange={setToDate} />
      </div>

      {/* ── Cost Center List ── */}
      <div className="mt-4">
        <ReusableCompanyList
          fetchItems={fetchDepartments}
          onViewItem={(dept: { id: string; name: string }) => handleViewReport(dept)}
          idColumnTitle="Cost Center Code"
          nameColumnTitle="Cost Center Name"
          loadingMessage="Loading cost centers..."
          emptyMessage="No cost centers available for selection."
        />
      </div>

      {/* ────── REPORT MODAL ────── */}
      {showReport && selectedDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching bank slip details from server</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 max-h-[80vh] overflow-y-auto">
                <div className="flex justify-end gap-3 mb-6">
                  <button
                    onClick={handleDownloadExcel}
                    disabled={excelLoading}
                    className="flex items-center gap-1 px-3 py-1.5 border border-emerald-500 text-emerald-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-emerald-50 disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> {excelLoading ? "Preparing..." : "Excel (Bank Format)"}
                  </button>
                  <button
                    onClick={printPDF}
                    className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50"
                  >
                    <Printer className="w-4 h-4" /> PDF
                  </button>
                  <button
                    onClick={closeReport}
                    className="flex items-center gap-1 px-3 py-1.5 border border-red-400 text-red-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-red-50"
                  >
                    <X className="w-4 h-4" /> Close
                  </button>
                </div>

                <h2 className={`text-base md:text-lg font-bold text-center ${maroon}`}>{reportTitle}</h2>
                <p className="text-sm font-semibold text-center mb-4">Cost Centre : {deptLabel}</p>

                <div className="mx-2 mb-3 border border-gray-200 rounded-lg overflow-x-auto">
                  <table className="w-max min-w-full text-xs border-collapse font-mono">
                    <thead className={`${maroonGrad} text-white sticky top-0 font-sans`}>
                      <tr>
                        {COLUMNS.map((c) => (
                          <th key={c.key} className="px-2 py-1 border border-gray-300 text-center font-normal text-[10px]">
                            {c.letter}
                          </th>
                        ))}
                      </tr>
                      <tr>
                        {COLUMNS.map((c) => (
                          <th key={c.key} className="px-2 py-2 border border-gray-300 text-left whitespace-nowrap">
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.map((it, i) => (
                        <tr key={`${it.PaySlipNo}-${i}`} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                          {COLUMNS.map((c) => (
                            <td
                              key={c.key}
                              className={`px-2 py-1 border border-gray-300 whitespace-nowrap ${c.key === "Amount" ? "text-right" : ""}`}
                            >
                              {it[c.key]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#d3d3d3] font-bold font-sans">
                        <td colSpan={7} className="px-2 py-2 border border-gray-300 text-right">
                          Total (Rs.)
                        </td>
                        <td className="px-2 py-2 border border-gray-300 text-right font-mono">
                          {formatRupees(String(totalCents))}
                        </td>
                        <td colSpan={4} className="px-2 py-2 border border-gray-300">
                          No of Records : {reportData.length.toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="text-xs text-gray-500 px-2">
                  Amount is shown in cents, as sent to the bank. The Excel file uses fixed column widths{" "}
                  {COLUMNS.map((c) => c.length).join(", ")} and row height 15.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CostCenterBankSlip;
