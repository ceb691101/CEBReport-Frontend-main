// WipSoftHardCloseCatCodeReport.tsx
// Report: Work In Progress \ C/C Soft Close Hard Close Summary (Cat Code)
import React, { useState, useCallback } from "react";
import { Download, FileSpreadsheet, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface WipSoftHardCloseCatCodeItem {
  CatCd: string | null;
  HcJobsC: number;
  HcJobs: number;
  ScJobsC: number;
  ScJobs: number;
  CctName: string | null;
}

const HEADERS = [
  "Serial No.",
  "Category Code",
  "Total Cost of Soft Close Jobs",
  "Total Cost of Hard Close Jobs",
  "No of Soft Close Jobs",
  "No of Hard Close Jobs",
];

const RIGHT_COLS = new Set([2, 3, 4, 5]);
const CENTER_COLS = new Set([0, 1]);

const formatCurrency = (val: number | string | null | undefined): string => {
  const n = Number(val ?? 0);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatCount = (val: number | string | null | undefined): string => {
  const n = Number(val ?? 0);
  if (isNaN(n)) return "0";
  return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
};

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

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

const rowCells = (it: WipSoftHardCloseCatCodeItem, idx: number): string[] => [
  String(idx + 1),
  it.CatCd ?? "",
  formatCurrency(it.ScJobs),
  formatCurrency(it.HcJobs),
  formatCount(it.ScJobsC),
  formatCount(it.HcJobsC),
];

const WipSoftHardCloseCatCodeReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const today = new Date();
  const defaultFromDate = toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1));
  const defaultToDate = toIsoDate(today);

  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);
  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<WipSoftHardCloseCatCodeItem[]>([]);
  const [reportMeta, setReportMeta] = useState({ fromDate: defaultFromDate, toDate: defaultToDate });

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
    if (!fromDate || !toDate) {
      toast.error("Please select both Date From and Date To.");
      return;
    }
    if (new Date(toDate) < new Date(fromDate)) {
      toast.error("Date To cannot be earlier than Date From.");
      return;
    }

    setSelectedDept(dept);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({
        costctr: dept.id.trim(),
        fromDate: fromDate.replace(/-/g, "/"),
        toDate: toDate.replace(/-/g, "/"),
      });

      const res = await fetch(`/misapi/api/wipsofthardclosecatcode?${params.toString()}`, {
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

      const items: WipSoftHardCloseCatCodeItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No Soft Close / Hard Close summary records found for the selected criteria.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setReportMeta({ fromDate, toDate });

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

  const totalScCost = reportData.reduce((s, r) => s + Number(r.ScJobs || 0), 0);
  const totalHcCost = reportData.reduce((s, r) => s + Number(r.HcJobs || 0), 0);
  const totalScCount = reportData.reduce((s, r) => s + Number(r.ScJobsC || 0), 0);
  const totalHcCount = reportData.reduce((s, r) => s + Number(r.HcJobsC || 0), 0);

  const reportTitle = `Soft Close and Hard Close Summary -From ${reportMeta.fromDate} To ${reportMeta.toDate}`;
  const cctName = reportData.find((i) => i.CctName)?.CctName || selectedDept?.name || "";
  const costCenterLine = selectedDept ? `Cost Center: ${selectedDept.id.trim()} / ${cctName}` : "";

  /* ────── Excel download ────── */
  const handleDownloadExcel = async () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to export.");
      return;
    }
    try {
      const XLSX = await import("xlsx");
      const aoa: (string | number)[][] = [
        [reportTitle],
        [costCenterLine],
        [],
        HEADERS,
        ...reportData.map((it, i) => rowCells(it, i)),
        [
          "Total :",
          "",
          formatCurrency(totalScCost),
          formatCurrency(totalHcCost),
          formatCount(totalScCount),
          formatCount(totalHcCount),
        ],
      ];
      const sheet = XLSX.utils.aoa_to_sheet(aoa);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Soft Hard Close Summary");
      XLSX.writeFile(
        book,
        `WIP_Soft_Hard_Close_Summary_CatCode_${selectedDept.id.trim()}_${reportMeta.fromDate}_to_${reportMeta.toDate}.xlsx`
      );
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

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(costCenterLine),
      "",
      HEADERS.map(csvEscape).join(","),
      ...reportData.map((it, i) => rowCells(it, i).map(csvEscape).join(",")),
      [
        "Total :",
        "",
        formatCurrency(totalScCost),
        formatCurrency(totalHcCost),
        formatCount(totalScCount),
        formatCount(totalHcCount),
      ]
        .map(csvEscape)
        .join(","),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `WIP_Soft_Hard_Close_Summary_CatCode_${selectedDept.id.trim()}_${reportMeta.fromDate}_to_${reportMeta.toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:5px 6px; border:1px solid #9ca3af; vertical-align:middle;";
    const body = reportData
      .map(
        (it, i) =>
          `<tr>${rowCells(it, i)
            .map(
              (v, c) =>
                `<td style="${cell}${RIGHT_COLS.has(c) ? " text-align:right; font-family:monospace;" : ""}${
                  CENTER_COLS.has(c) ? " text-align:center;" : ""
                }">${htmlEscape(v)}</td>`
            )
            .join("")}</tr>`
      )
      .join("");

    const totalRow = `<tr style="background:#fdf6ee; font-weight:bold;">
      <td colspan="2" style="${cell} text-align:center;">Total :</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totalScCost))}</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totalHcCost))}</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCount(totalScCount))}</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCount(totalHcCount))}</td>
    </tr>`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 14px 8px 6px; text-align:center; font-weight:bold; font-size:14px; text-decoration:underline; }
    .sub { margin: 0 8px 12px; text-align:center; font-size:11.5px; }
    table { border-collapse:collapse; width:100%; font-size:10px; }
    th { padding:5px 6px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#f3f4f6; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 portrait;
        margin: 12mm 10mm 14mm 10mm;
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
  <div class="sub">${htmlEscape(costCenterLine)}</div>
  <table>
    <thead><tr>${HEADERS.map((h, c) => `<th style="${RIGHT_COLS.has(c) ? "text-align:right;" : CENTER_COLS.has(c) ? "text-align:center;" : ""}">${htmlEscape(h)}</th>`).join("")}</tr></thead>
    <tbody>${body}${totalRow}</tbody>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>
        C/C Soft Close Hard Close Summary (Cat Code)
      </h2>

      {/* ────── Parameter Selection Controls ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md items-end">
          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>Date From:</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>Date To:</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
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
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-5xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching soft &amp; hard close summary from server</p>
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

                <h2 className={`text-base md:text-lg font-bold text-center underline ${maroon}`}>{reportTitle}</h2>
                <p className="text-sm font-semibold text-center mt-1 mb-4">{costCenterLine}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className={`${maroonGrad} text-white sticky top-0`}>
                      <tr>
                        {HEADERS.map((h, c) => (
                          <th
                            key={h}
                            className={`px-3 py-2 border border-gray-300 ${
                              RIGHT_COLS.has(c) ? "text-right" : CENTER_COLS.has(c) ? "text-center" : "text-left"
                            }`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.map((it, i) => (
                        <tr
                          key={`${it.CatCd}-${i}`}
                          className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                        >
                          {rowCells(it, i).map((v, c) => (
                            <td
                              key={c}
                              className={`px-3 py-1.5 border border-gray-300 align-middle ${
                                RIGHT_COLS.has(c) ? "text-right font-mono whitespace-nowrap" : CENTER_COLS.has(c) ? "text-center font-mono whitespace-nowrap" : ""
                              }`}
                            >
                              {v}
                            </td>
                          ))}
                        </tr>
                      ))}
                      <tr className="bg-[#fdf6ee] font-bold">
                        <td colSpan={2} className="px-3 py-1.5 border border-gray-300 text-center">
                          Total :
                        </td>
                        <td className="px-3 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                          {formatCurrency(totalScCost)}
                        </td>
                        <td className="px-3 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                          {formatCurrency(totalHcCost)}
                        </td>
                        <td className="px-3 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                          {formatCount(totalScCount)}
                        </td>
                        <td className="px-3 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                          {formatCount(totalHcCount)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default WipSoftHardCloseCatCodeReport;
