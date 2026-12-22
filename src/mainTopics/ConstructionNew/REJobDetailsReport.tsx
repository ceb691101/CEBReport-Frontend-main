// REJobDetailsReport.tsx
// Report: Construction New \ RE Job details
import React, { useState } from "react";
import { Download, Printer, X, Eye, RotateCcw } from "lucide-react";
import { toast } from "react-toastify";

interface REJobDetailsItem {
  Province: string | null;
  DeptId: string | null;
  District: string | null;
  SchemeNo: string | null;
  ApplicationId: string | null;
  Cost: number | null;
  FundSource: string | null;
}

const HEADERS = [
  "Province",
  "District",
  "Dept_id",
  "Scheme",
  "Application ID",
  "Standard Cost",
  "Fund Source",
];

const RIGHT_COLS = new Set([5]);
const MONO_COLS = new Set([2, 4, 5]);

const formatCurrency = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (isNaN(n)) return "";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const formatFooterDate = (): string => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "long",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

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

const REJobDetailsReport: React.FC = () => {
  const today = new Date();
  const defaultFromDate = toIsoDate(new Date(today.getFullYear(), 0, 1));
  const defaultToDate = toIsoDate(today);

  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);

  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<REJobDetailsItem[]>([]);
  const [reportMeta, setReportMeta] = useState({
    fromDate: defaultFromDate,
    toDate: defaultToDate,
  });
  const [footerDate, setFooterDate] = useState(formatFooterDate());

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  const handleReset = () => {
    setFromDate(defaultFromDate);
    setToDate(defaultToDate);
    setShowReport(false);
    setReportData([]);
  };

  const handleViewReport = async () => {
    if (!fromDate || !toDate) {
      toast.error("Please select both Date From and Date To.");
      return;
    }
    if (new Date(toDate) < new Date(fromDate)) {
      toast.error("Date To cannot be earlier than Date From.");
      return;
    }

    setReportLoading(true);
    setReportData([]);
    setShowReport(true);
    setFooterDate(formatFooterDate());

    try {
      const params = new URLSearchParams({
        fromDate: fromDate.replace(/-/g, "/"),
        toDate: toDate.replace(/-/g, "/"),
      });

      const res = await fetch(`/misapi/api/rejobdetails?${params.toString()}`, {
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

      const items: REJobDetailsItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No RE Job Details records found for the selected date range.");
        setShowReport(false);
        return;
      }

      setReportData(items);
      setReportMeta({ fromDate, toDate });
      toast.success("Report loaded successfully");
    } catch (err: any) {
      const msg = err.message?.includes("Failed to fetch")
        ? "Server unreachable. Please check your connection."
        : err.message || "Unknown error";
      toast.error("Failed to load report: " + msg);
      setShowReport(false);
    } finally {
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
  };

  const reportTitle = `RE Jobs Details   ${reportMeta.fromDate}  To  ${reportMeta.toDate}`;

  const rowCells = (it: REJobDetailsItem, idx: number, prev: REJobDetailsItem | null): string[] => {
    const currProv = it.Province ?? "";
    const prevProv = idx > 0 && prev ? prev.Province ?? "" : null;
    const displayProv = prevProv !== null && currProv === prevProv ? "" : currProv;
    return [
      displayProv,
      it.District ?? "",
      it.DeptId ?? "",
      it.SchemeNo ?? "",
      it.ApplicationId ?? "",
      formatCurrency(it.Cost),
      it.FundSource ?? "",
    ];
  };

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      "",
      HEADERS.map(csvEscape).join(","),
      ...reportData.map((it) =>
        [
          it.Province ?? "",
          it.District ?? "",
          it.DeptId ?? "",
          it.SchemeNo ?? "",
          it.ApplicationId ?? "",
          formatCurrency(it.Cost),
          it.FundSource ?? "",
        ]
          .map(csvEscape)
          .join(",")
      ),
      "",
      csvEscape(`Date :${footerDate}`),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RE_Job_Details_${reportMeta.fromDate}_to_${reportMeta.toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0) return;

    const cell = "padding:3px 4px; border:1px solid #9ca3af; vertical-align:top;";
    const body = reportData
      .map(
        (it, i) =>
          `<tr>${rowCells(it, i, i > 0 ? reportData[i - 1] : null)
            .map(
              (v, c) =>
                `<td style="${cell}${RIGHT_COLS.has(c) ? " text-align:right; font-family:monospace;" : ""}${
                  MONO_COLS.has(c) && !RIGHT_COLS.has(c) ? " white-space:nowrap; font-family:monospace;" : ""
                }">${htmlEscape(v)}</td>`
            )
            .join("")}</tr>`
      )
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title-banner { padding: 8px; text-align:center; font-weight:bold; font-size:12px; text-decoration:underline; background:#e0e7ff; border:1px solid #9ca3af; border-bottom:none; }
    table { border-collapse:collapse; width:100%; font-size:8px; }
    th { padding:4px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#e5e7eb; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 landscape;
        margin: 8mm 6mm 12mm 6mm;
        @bottom-left  { content:"Date :${htmlEscape(footerDate)}"; font-size:8px; color:#111827; }
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:8px; color:#111827; }
      }
    }
  </style>
</head>
<body>
  <div class="title-banner">${htmlEscape(reportTitle)}</div>
  <table>
    <thead><tr>${HEADERS.map((h, c) => `<th style="${RIGHT_COLS.has(c) ? "text-align:right;" : ""}">${htmlEscape(h)}</th>`).join("")}</tr></thead>
    <tbody>${body}</tbody>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>RE Job details</h2>

      {/* ────── Parameter Selection Controls ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-3xl items-end">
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

          <div className="flex items-center gap-2">
            <button
              onClick={handleViewReport}
              disabled={reportLoading}
              className={`flex items-center justify-center gap-1.5 px-5 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <Eye className="w-4 h-4" /> View
            </button>
            <button
              onClick={handleReset}
              className="flex items-center gap-1 px-4 py-1.5 border border-gray-300 rounded-md bg-white hover:bg-gray-100 text-gray-700 text-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      </div>

      {/* ────── REPORT MODAL ────── */}
      {showReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching RE job details from server</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 max-h-[80vh] overflow-y-auto">
                <div className="flex justify-end gap-3 mb-6">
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

                <div className="mx-2 mb-4 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[950px]">
                    <div className="px-3 py-2 text-center font-bold underline text-sm bg-indigo-50 border-b border-gray-300">
                      {reportTitle}
                    </div>
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white sticky top-0`}>
                        <tr>
                          {HEADERS.map((h, c) => (
                            <th
                              key={h}
                              className={`px-2 py-2 border border-gray-300 ${
                                RIGHT_COLS.has(c) ? "text-right" : "text-left"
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
                            key={`${it.ApplicationId}-${i}`}
                            className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                          >
                            {rowCells(it, i, i > 0 ? reportData[i - 1] : null).map((v, c) => (
                              <td
                                key={c}
                                className={`px-2 py-1 border border-gray-300 align-top ${
                                  RIGHT_COLS.has(c) ? "text-right" : ""
                                } ${MONO_COLS.has(c) ? "font-mono whitespace-nowrap" : ""}`}
                              >
                                {v}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="mx-2 mt-2 mb-2 text-xs text-gray-700">
                  Date : {footerDate}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default REJobDetailsReport;
