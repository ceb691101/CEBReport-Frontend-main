// WorkInProgressMonthlyDetail.tsx
// Report: Work in Progress - Monthly Detail
import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useState, useCallback } from "react";
import { Download, Printer, X } from "lucide-react";
import { useUser } from "../../contexts/UserContext";
import { toast } from "react-toastify";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface DetailItem {
  LogYear: number | null;
  LogMonth: number | null;
  DocNo: string | null;
  ProjectNo: string | null;
  FundSource: string | null;
  DocProfile: string | null;
  AcctDate: string | null;
  LabDebit: number | null;
  LabCredit: number | null;
  MatDebit: number | null;
  MatCredit: number | null;
  OtherDebit: number | null;
  OtherCredit: number | null;
  TotalDebit: number | null;
  TotalCredit: number | null;
  CctName: string | null;
}

type AmountKey =
  | "LabDebit"
  | "LabCredit"
  | "MatDebit"
  | "MatCredit"
  | "OtherDebit"
  | "OtherCredit"
  | "TotalDebit"
  | "TotalCredit";

type Totals = Record<AmountKey, number>;

const AMOUNT_KEYS: AmountKey[] = [
  "LabDebit",
  "LabCredit",
  "MatDebit",
  "MatCredit",
  "OtherDebit",
  "OtherCredit",
  "TotalDebit",
  "TotalCredit",
];

const GROUPS = ["LAB", "MAT", "OTHER", "Total"];
const TEXT_HEADERS = ["Document No.", "Project No", "Fund Source", "Document Profile", "Date"];

const EMPTY_TOTALS: Totals = AMOUNT_KEYS.reduce(
  (acc, k) => ({ ...acc, [k]: 0 }),
  {} as Totals
);

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
  "13th Period",
];

/* ────── Formatting helpers ────── */
const formatNumber = (num: number | string | null | undefined): string => {
  const n = num === null || num === undefined ? NaN : Number(num);
  if (isNaN(n)) return "0.00";
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n < 0 ? `(${formatted})` : formatted;
};

// "2026-05-12T00:00:00" -> "12/05/2026"
const formatDate = (value: string | null | undefined): string => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB");
};

const csvEscape = (val: string | number | null | undefined): string => {
  if (val == null) return "";
  const str = String(val);
  if (/[,\n"]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

const htmlEscape = (val: string | number | null | undefined): string =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const calcTotals = (rows: DetailItem[]): Totals =>
  rows.reduce<Totals>((acc, r) => {
    const next = { ...acc };
    AMOUNT_KEYS.forEach((k) => {
      next[k] += Number(r[k]) || 0;
    });
    return next;
  }, { ...EMPTY_TOTALS });

const WorkInProgressMonthlyDetail: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const years = Array.from({ length: 21 }, (_, i) => currentYear - i);

  /* ── Parameter State ── */
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [startMonth, setStartMonth] = useState<number>(currentMonth);
  const [endMonth, setEndMonth] = useState<number>(currentMonth);

  /* ── Report State ── */
  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<DetailItem[]>([]);
  const [totals, setTotals] = useState<Totals>(EMPTY_TOTALS);
  // Parameters the currently shown report was run with
  const [reportParams, setReportParams] = useState({ year: currentYear, from: currentMonth, to: currentMonth });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
  const selectClass =
    "w-full px-3 py-1.5 border border-gray-300 rounded bg-white text-gray-700 text-sm focus:outline-none focus:ring-1 focus:ring-[#7A0000]";

  /* ────── Fetch report data ────── */
  const handleViewReport = async (dept: { id: string; name: string }) => {
    if (!selectedYear || !startMonth || !endMonth) {
      toast.error("Please select Year, Month From and Month To.");
      return;
    }
    if (endMonth < startMonth) {
      toast.error("Month To cannot be before Month From.");
      return;
    }

    setSelectedDept(dept);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const url = `/misapi/api/workinprogressmonthlydetail?costctr=${encodeURIComponent(
        dept.id.trim()
      )}&year=${selectedYear}&startMonth=${startMonth}&endMonth=${endMonth}`;

      const res = await fetch(url, {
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

      const items: DetailItem[] = Array.isArray(json) ? json : json.data || [];

      if (items.length === 0) {
        toast.warn("No work in progress transactions found for the selected period.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setTotals(json.totals ?? calcTotals(items));
      setReportParams({ year: selectedYear, from: startMonth, to: endMonth });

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

  const reportTitle = `Work in Progress - Monthly Detail Report - from ${reportParams.from} to ${reportParams.to} / ${reportParams.year}`;
  const deptLabel = selectedDept ? `${selectedDept.id.trim()} / ${selectedDept.name}` : "";

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(`Cost Centre : ${deptLabel}`),
      "",
      [...TEXT_HEADERS.map(() => ""), ...GROUPS.flatMap((g) => [g, ""])].join(","),
      [...TEXT_HEADERS, ...GROUPS.flatMap(() => ["Debit", "Credit"])].join(","),
    ];

    reportData.forEach((it) => {
      lines.push(
        [
          csvEscape(it.DocNo),
          csvEscape(it.ProjectNo),
          csvEscape(it.FundSource),
          csvEscape(it.DocProfile),
          csvEscape(formatDate(it.AcctDate)),
          ...AMOUNT_KEYS.map((k) => csvEscape(formatNumber(it[k]))),
        ].join(",")
      );
    });

    lines.push(
      ["Total", "", "", "", "", ...AMOUNT_KEYS.map((k) => csvEscape(formatNumber(totals[k])))].join(",")
    );

    const blob = createReportCsvBlob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `WIP_Monthly_Detail_${selectedDept.id.trim()}_${reportParams.year}_${reportParams.from}-${reportParams.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:4px 5px; border:1px solid #d1d5db;";
    const num = `${cell} text-align:right; font-family:monospace;`;

    let rows = "";
    reportData.forEach((it, i) => {
      rows += `
        <tr style="background:${i % 2 ? "#ffffff" : "#f9fafb"};">
          <td style="${cell} font-family:monospace;">${htmlEscape(it.DocNo)}</td>
          <td style="${cell} font-family:monospace;">${htmlEscape(it.ProjectNo)}</td>
          <td style="${cell}">${htmlEscape(it.FundSource)}</td>
          <td style="${cell}">${htmlEscape(it.DocProfile)}</td>
          <td style="${cell} text-align:center;">${htmlEscape(formatDate(it.AcctDate))}</td>
          ${AMOUNT_KEYS.map(
            (k) =>
              `<td style="${num}${k.startsWith("Total") ? " font-weight:bold;" : ""}">${formatNumber(it[k])}</td>`
          ).join("")}
        </tr>`;
    });

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 16px; text-align:center; font-weight:bold; color:#7A0000; font-size:13px; }
    .info { margin:6px 8px; font-size:9px; display:flex; justify-content:space-between; }
    table { border-collapse:collapse; width:100%; font-size:8px; }
    th { background:#7A0000; color:white; padding:5px; border:1px solid #d1d5db; text-align:center; }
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
  <div class="info">
    <div><strong>Cost Centre :</strong> ${htmlEscape(deptLabel)}</div>
    <div style="font-weight:600; color:#4B5563;">Currency : LKR</div>
  </div>
  <table>
    <thead>
      <tr>
        ${TEXT_HEADERS.map((h) => `<th rowspan="2">${h}</th>`).join("")}
        ${GROUPS.map((g) => `<th colspan="2">${g}</th>`).join("")}
      </tr>
      <tr>
        ${GROUPS.map(() => `<th>Debit</th><th>Credit</th>`).join("")}
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="5" style="${cell} text-align:right;">Total</td>
        ${AMOUNT_KEYS.map((k) => `<td style="${num}">${formatNumber(totals[k])}</td>`).join("")}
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>
        Work in Progress - Monthly Detail
      </h2>

      {/* Parameter Selection Controls */}
      <div className="flex flex-col md:flex-row gap-4 items-end mb-6">
        <div className="w-40">
          <label htmlFor="wipmd-year" className="block text-xs font-medium text-gray-700 mb-1">
            Year
          </label>
          <select
            id="wipmd-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className={selectClass}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div className="w-48">
          <label htmlFor="wipmd-from" className="block text-xs font-medium text-gray-700 mb-1">
            Month From
          </label>
          <select
            id="wipmd-from"
            value={startMonth}
            onChange={(e) => {
              const v = Number(e.target.value);
              setStartMonth(v);
              if (endMonth < v) setEndMonth(v);
            }}
            className={selectClass}
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="w-48">
          <label htmlFor="wipmd-to" className="block text-xs font-medium text-gray-700 mb-1">
            Month To
          </label>
          <select
            id="wipmd-to"
            value={endMonth}
            onChange={(e) => setEndMonth(Number(e.target.value))}
            className={selectClass}
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1} disabled={i + 1 < startMonth}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Cost Center List ── */}
      <div className="mt-6">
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
                <p className="text-sm text-gray-600">Fetching work in progress transactions from server</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 max-h-[80vh] overflow-y-auto">
                <div className="flex justify-end gap-3 mb-6 md:mb-8">
                  <button
                    onClick={handleDownloadCSV}
                    className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50"
                  >
                    <Download className="w-4 h-4" /> CSV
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

                <h2 className={`text-lg md:text-xl font-bold text-center md:mb-6 ${maroon}`}>
                  {reportTitle}
                </h2>
                <div className="flex justify-between text-sm mb-3 ml-5 mr-12">
                  <div>
                    <span className="font-bold">Cost Centre :</span> {deptLabel}
                  </div>
                  <div className="font-semibold text-gray-600">Currency : LKR</div>
                </div>

                <div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1200px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white`}>
                        <tr>
                          {TEXT_HEADERS.map((h) => (
                            <th key={h} rowSpan={2} className="px-2 py-2 border border-gray-300 text-left align-bottom">
                              {h}
                            </th>
                          ))}
                          {GROUPS.map((g) => (
                            <th key={g} colSpan={2} className="px-2 py-2 border border-gray-300 text-center">
                              {g}
                            </th>
                          ))}
                        </tr>
                        <tr>
                          {GROUPS.map((g) => (
                            <React.Fragment key={g}>
                              <th className="px-2 py-1.5 border border-gray-300 text-right">Debit</th>
                              <th className="px-2 py-1.5 border border-gray-300 text-right">Credit</th>
                            </React.Fragment>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {reportData.map((it, i) => (
                          <tr
                            key={`${it.DocProfile}-${it.DocNo}-${it.ProjectNo}-${i}`}
                            className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}
                          >
                            <td className="px-2 py-1.5 border border-gray-300 font-mono">{it.DocNo}</td>
                            <td className="px-2 py-1.5 border border-gray-300 font-mono">{it.ProjectNo}</td>
                            <td className="px-2 py-1.5 border border-gray-300">{it.FundSource}</td>
                            <td className="px-2 py-1.5 border border-gray-300">{it.DocProfile}</td>
                            <td className="px-2 py-1.5 border border-gray-300 text-center">
                              {formatDate(it.AcctDate)}
                            </td>
                            {AMOUNT_KEYS.map((k) => (
                              <td
                                key={k}
                                className={`px-2 py-1.5 border border-gray-300 text-right font-mono ${
                                  k.startsWith("Total") ? "font-semibold" : ""
                                }`}
                              >
                                {formatNumber(it[k])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#d3d3d3] font-bold">
                          <td colSpan={5} className="px-2 py-2 text-right border border-gray-300">
                            Total
                          </td>
                          {AMOUNT_KEYS.map((k) => (
                            <td key={k} className="px-2 py-2 text-right font-mono border border-gray-300">
                              {formatNumber(totals[k])}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    </table>
                    <p className="text-xs text-gray-500 mt-2 text-right px-2">
                      Total records: {reportData.length.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkInProgressMonthlyDetail;
