// ProgressJobsAllReport.tsx
// Report: Construction New \ Progress Jobs(All /Excel Sheet Only)
import React, { useState, useCallback } from "react";
import { Download, FileSpreadsheet, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface ProgressJobsAllItem {
  PlanNo: string | null;
  CommercialCost: number | null;
  FileNo: string | null;
  ProjectNo: string | null;
  FundId: string | null;
  Decrp: string | null;
  FileRef: string | null;
  Ht33: number | null;
  Sub33: number | null;
  AugSub: number | null;
  Lt3Phase: number | null;
  LtsPhase: number | null;
  Lt13: number | null;
  Lt23: number | null;
  CombineRun: number | null;
  Abc5W: number | null;
  Abc4W: number | null;
  AbcSecct: number | null;
  HtPolesToBeShifted: number | null;
  LtPolesToBeShifted: number | null;
  HtPolesShifted: number | null;
  LtPolesShifted: number | null;
  GangDaysRequired: number | null;
  ConBy: string | null;
  SupBy: string | null;
  CPercentage: number | null;
  Remarks: string | null;
  StdCost: number | null;
  CctName: string | null;
}

const LEFT_HEADERS = [
  "No",
  "Commercial/Planning No",
  "Estimate No",
  "Job No",
  "Code No",
  "Fund Id",
  "Scheme Name",
  "Comm/Plan cost",
  "Estimate cost",
  "ES (Sup)",
  "Contractor",
  "Progress",
];

const WORK_SCOPE_HEADERS = [
  "HT 33",
  "SUB 33",
  "SUB AUG",
  "LT3Phase",
  "LTSPhase",
  "LT1->3",
  "LT2->3",
  "Comb. Run",
  "ABC5W",
  "ABC4W",
  "ABCSECCC",
  "No of HT Poles To be Shifted",
  "No of LT Poles To be Shifted",
  "No of HT Poles Shifted",
  "No of LT Poles Shifted",
  "Gang Required",
];

const ALL_HEADERS = [...LEFT_HEADERS, ...WORK_SCOPE_HEADERS];

const RIGHT_COLS = new Set([
  7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
]);
const CENTER_COLS = new Set([0, 5]);
const MONO_COLS = new Set([
  1, 2, 3, 4, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
]);

const formatCurrency = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (isNaN(n)) return "";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatScope = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "0.00";
  const n = Number(val);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatProgress = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (isNaN(n)) return String(val);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
};

const formatAsAtDate = (): string =>
  new Date().toLocaleDateString("en-US", {
    timeZone: "Asia/Colombo",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

const csvEscape = (val: string | number | null | undefined): string => {
  if (val == null) return "";
  const str = String(val).replace(/\r\n|\n|\r/g, " ");
  if (/[,"]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

const htmlEscape = (val: string | number | null | undefined): string =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const rowCells = (it: ProgressJobsAllItem, idx: number): string[] => [
  `${idx + 1}.`,
  it.PlanNo ?? "",
  it.FileNo ?? "",
  it.ProjectNo ?? "",
  it.FileRef ?? "",
  it.FundId ?? "",
  it.Decrp ?? "",
  formatCurrency(it.CommercialCost),
  formatCurrency(it.StdCost),
  it.SupBy ?? "",
  it.ConBy ?? "",
  formatProgress(it.CPercentage),
  formatScope(it.Ht33),
  formatScope(it.Sub33),
  formatScope(it.AugSub),
  formatScope(it.Lt3Phase),
  formatScope(it.LtsPhase),
  formatScope(it.Lt13),
  formatScope(it.Lt23),
  formatScope(it.CombineRun),
  formatScope(it.Abc5W),
  formatScope(it.Abc4W),
  formatScope(it.AbcSecct),
  formatScope(it.HtPolesToBeShifted),
  formatScope(it.LtPolesToBeShifted),
  formatScope(it.HtPolesShifted),
  formatScope(it.LtPolesShifted),
  formatScope(it.GangDaysRequired),
];

const ProgressJobsAllReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const [fromNo, setFromNo] = useState("1");
  const [toNo, setToNo] = useState("100");

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<ProgressJobsAllItem[]>([]);
  const [asAtDate, setAsAtDate] = useState(formatAsAtDate());
  const [reportMeta, setReportMeta] = useState({ fromNo: "1", toNo: "100" });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ────── Fetch Cost Centers ────── */
  const fetchDepartments = useCallback(async () => {
    if (!epfNo) {
      toast.error("No EPF number available.");
      return [];
    }
    try {
      const res = await fetch(`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = await res.json();
      const raw = Array.isArray(parsed) ? parsed : parsed.data || [];
      return raw.map((d: any) => ({
        id: d.DeptId?.toString().trim() || "",
        name: d.DeptName?.toString().trim() || "",
      }));
    } catch (e: any) {
      toast.error(e.message || "Failed to load cost centers");
      return [];
    }
  }, [epfNo]);

  /* ────── Fetch Report Data ────── */
  const handleViewReport = async (dept: { id: string; name: string }) => {
    const trimmedFrom = fromNo.trim();
    const trimmedTo = toNo.trim();
    const parsedFromNo = Number(trimmedFrom);
    const parsedToNo = Number(trimmedTo);

    if (trimmedFrom === "" || isNaN(parsedFromNo)) {
      toast.error("Please enter a valid From No (%).");
      return;
    }
    if (trimmedTo === "" || isNaN(parsedToNo)) {
      toast.error("Please enter a valid To No (%).");
      return;
    }
    if (parsedToNo < parsedFromNo) {
      toast.error("To No cannot be less than From No.");
      return;
    }

    setSelectedDept(dept);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);
    setAsAtDate(formatAsAtDate());

    try {
      const params = new URLSearchParams({
        costctr: dept.id.trim(),
        fromNo: String(parsedFromNo),
        toNo: String(parsedToNo),
      });

      const res = await fetch(`/misapi/api/progressjobsall?${params.toString()}`, {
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

      const items: ProgressJobsAllItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No records found for the selected criteria.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setReportMeta({ fromNo: String(parsedFromNo), toNo: String(parsedToNo) });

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

  const reportTitle = `Work Scope of Progress of Jobs (all) As At ${asAtDate}`;
  const progressSubtitle = `Progress  From : ${reportMeta.fromNo} %  To : ${reportMeta.toNo} %`;
  const branchLabel = selectedDept
    ? `${selectedDept.id.trim()}${selectedDept.name ? ` - ${selectedDept.name}` : ""}`
    : "";
  const totalCommercialCost = reportData.reduce((sum, it) => sum + Number(it.CommercialCost || 0), 0);
  const totalEstimateCost = reportData.reduce((sum, it) => sum + Number(it.StdCost || 0), 0);

  /* ────── Excel download ────── */
  const handleDownloadExcel = async () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to export.");
      return;
    }
    try {
      const XLSX = await import("xlsx");
      const totalRow: string[] = Array(ALL_HEADERS.length).fill("");
      totalRow[0] = "Total Cost";
      totalRow[7] = formatCurrency(totalCommercialCost);
      totalRow[8] = formatCurrency(totalEstimateCost);

      const aoa: (string | number)[][] = [
        [reportTitle],
        [progressSubtitle],
        [`Branch : ${branchLabel}`],
        [],
        ALL_HEADERS,
        ...reportData.map((it, i) => rowCells(it, i)),
        totalRow,
      ];
      const sheet = XLSX.utils.aoa_to_sheet(aoa);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Progress Jobs All");
      XLSX.writeFile(book, `Progress_Jobs_All_${selectedDept.id.trim()}.xlsx`);
    } catch {
      toast.error("Failed to export Excel file.");
    }
  };

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const totalRow: string[] = Array(ALL_HEADERS.length).fill("");
    totalRow[0] = "Total Cost";
    totalRow[7] = formatCurrency(totalCommercialCost);
    totalRow[8] = formatCurrency(totalEstimateCost);

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(progressSubtitle),
      csvEscape(`Branch : ${branchLabel}`),
      "",
      ALL_HEADERS.map(csvEscape).join(","),
      ...reportData.map((it, i) => rowCells(it, i).map(csvEscape).join(",")),
      totalRow.map(csvEscape).join(","),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Progress_Jobs_All_${selectedDept.id.trim()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:2px 3px; border:1px solid #9ca3af; vertical-align:top;";
    const body = reportData
      .map(
        (it, i) =>
          `<tr>${rowCells(it, i)
            .map(
              (v, c) =>
                `<td style="${cell}${RIGHT_COLS.has(c) ? " text-align:right; font-family:monospace;" : ""}${
                  CENTER_COLS.has(c) ? " text-align:center;" : ""
                }${MONO_COLS.has(c) && !RIGHT_COLS.has(c) ? " white-space:nowrap; font-family:monospace;" : ""}">${htmlEscape(
                  v
                )}</td>`
            )
            .join("")}</tr>`
      )
      .join("");

    const headRow1 = [
      ...LEFT_HEADERS.map((h) => `<th rowspan="2">${htmlEscape(h)}</th>`),
      `<th colspan="${WORK_SCOPE_HEADERS.length}" style="text-align:center;">Work Scope</th>`,
    ].join("");
    const headRow2 = WORK_SCOPE_HEADERS.map((h) => `<th style="text-align:right;">${htmlEscape(h)}</th>`).join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 8px 6px 4px; font-weight:bold; font-size:11px; text-decoration:underline; }
    .sub { margin: 0 6px 2px; font-size:9px; }
    .branch { margin: 0 6px 6px; font-size:9px; }
    table { border-collapse:collapse; width:100%; font-size:6px; }
    th { padding:2px 3px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#f3f4f6; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 landscape;
        margin: 6mm 4mm 10mm 4mm;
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
  <div class="sub">${htmlEscape(progressSubtitle)}</div>
  <div class="branch"><strong>Branch :</strong> ${htmlEscape(branchLabel)}</div>
  <table>
    <thead>
      <tr>${headRow1}</tr>
      <tr>${headRow2}</tr>
    </thead>
    <tbody>${body}
      <tr style="background:#fdf6ee; font-weight:bold;">
        <td colspan="7" style="${cell} text-align:center;">Total Cost</td>
        <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totalCommercialCost))}</td>
        <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totalEstimateCost))}</td>
        <td colspan="19" style="${cell}"></td>
      </tr>
    </tbody>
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
    win.onload = () => win.print();
    win.onafterprint = () => win.close();
  };

  return (
    <div className="max-w-[95%] mx-auto p-4 bg-white rounded-xl shadow border border-gray-200 font-sans">
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Progress Jobs(All /Excel Sheet Only)</h2>

      {/* ────── Parameter Selection Controls ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md items-end">
          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>From No (%):</label>
            <input
              type="number"
              min={0}
              max={100}
              value={fromNo}
              onChange={(e) => setFromNo(e.target.value)}
              placeholder="e.g. 1"
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>To No (%):</label>
            <input
              type="number"
              min={0}
              max={100}
              value={toNo}
              onChange={(e) => setToNo(e.target.value)}
              placeholder="e.g. 100"
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
            />
          </div>
        </div>
      </div>

      {/* ────── Cost Center List ────── */}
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
                <p className="text-sm text-gray-600">Fetching work scope data from server</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 max-h-[80vh] overflow-y-auto">
                <div className="flex justify-end gap-3 mb-6">
                  <button
                    onClick={handleDownloadExcel}
                    className="flex items-center gap-1 px-3 py-1.5 border border-emerald-400 text-emerald-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-emerald-50"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> Excel
                  </button>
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

                <h2 className={`text-base md:text-lg font-bold underline ${maroon}`}>{reportTitle}</h2>
                <p className="text-sm font-medium mt-1">{progressSubtitle}</p>
                <p className="text-sm font-semibold mb-4">Branch : {branchLabel}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[2100px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white sticky top-0`}>
                        <tr>
                          {LEFT_HEADERS.map((h, c) => (
                            <th
                              key={h}
                              rowSpan={2}
                              className={`px-2 py-2 border border-gray-300 ${
                                RIGHT_COLS.has(c) ? "text-right" : CENTER_COLS.has(c) ? "text-center" : "text-left"
                              }`}
                            >
                              {h}
                            </th>
                          ))}
                          <th colSpan={WORK_SCOPE_HEADERS.length} className="px-2 py-1.5 border border-gray-300 text-center">
                            Work Scope
                          </th>
                        </tr>
                        <tr>
                          {WORK_SCOPE_HEADERS.map((h) => (
                            <th key={h} className="px-2 py-1.5 border border-gray-300 text-right">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {reportData.map((it, i) => (
                          <tr
                            key={`${it.PlanNo}-${it.FileNo}-${i}`}
                            className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                          >
                            {rowCells(it, i).map((v, c) => (
                              <td
                                key={c}
                                className={`px-2 py-1 border border-gray-300 align-top ${
                                  RIGHT_COLS.has(c) ? "text-right" : CENTER_COLS.has(c) ? "text-center" : ""
                                } ${MONO_COLS.has(c) ? "font-mono whitespace-nowrap" : ""}`}
                              >
                                {v}
                              </td>
                            ))}
                          </tr>
                        ))}
                        <tr className="bg-[#fdf6ee] font-bold">
                          <td colSpan={7} className="px-2 py-1.5 border border-gray-300 text-center">
                            Total Cost
                          </td>
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(totalCommercialCost)}
                          </td>
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(totalEstimateCost)}
                          </td>
                          <td colSpan={19} className="px-2 py-1.5 border border-gray-300"></td>
                        </tr>
                      </tbody>
                    </table>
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

export default ProgressJobsAllReport;
