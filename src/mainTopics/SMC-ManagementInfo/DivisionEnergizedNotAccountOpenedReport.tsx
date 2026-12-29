// DivisionEnergizedNotAccountOpenedReport.tsx
// SMC Management Info → "Devision wise Energized account not opened"
// Energized (connected) SMC jobs whose consumer account has not been opened yet, for a Division and an energized-date range.
// Styled to match the system's standard report layout (e.g. Physical Verification Obsolete Idle AV/7A (FIFO)).
import React, { useEffect, useMemo, useState } from "react";
import { Download, Printer, X, RotateCcw, Eye, Search } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import { printReportWindow } from "../../utils/reportExport";

interface Division {
  CompId: string;
  CompName: string;
}

interface EnergizedItem {
  ProvinceName: string;
  Province: string;
  DeptId: string;
  SubmitDate: string;
  ApplicationId: string;
  PivDate1: string;
  ApplicationNo: string;
  PivDate2: string;
  PivDateLn: string;
  ProjectNo: string;
  IsLoanApp: string;
  MeterNo1: string;
  CompName: string;
  ConnectedDate: string;
  SentForBilling: string;
}

const PAGE_SIZE = 9;
const FETCH_TIMEOUT_MS = 180000;
const ENDPOINT = "/misapi/api/divisionenergizednotaccountopened";

const HEADERS = [
  "Item",
  "Province",
  "CSC No",
  "Application No",
  "Sub.Date",
  "Estimate No",
  "PIV 2 Date",
  "PIV Date(LN)",
  "Project No",
  "Meter No1",
  "Energized",
  "Bill. Sent",
];
/** Column widths (%) for the printed A4-landscape table. */
const PRINT_COL_WIDTHS = [4, 6, 6, 12, 7, 13, 7, 7, 14, 9, 7, 8];
const CENTER_COLS = new Set([0, 1, 2, 4, 6, 7, 10, 11]);

const today = new Date();
const maxDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

/* ────── Helpers ────── */
const s = (v: any): string => (v === undefined || v === null ? "" : String(v).trim());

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

/** "2026-09-01" (or an ISO date-time) → "01/09/2026". */
const formatDate = (v: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : v || "";
};

// "16/07/2026 11.14 AM"
const formatGeneratedAt = (d: Date): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour").padStart(2, "0")}.${get("minute")} ${get(
    "dayPeriod"
  ).toUpperCase()}`;
};

// "2026-December-22"
const formatPrintDate = (d: Date): string => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "long",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

const parseApiResponse = (response: any): any[] => {
  if (Array.isArray(response)) return response;
  if (response?.data && Array.isArray(response.data)) return response.data;
  if (response?.Data && Array.isArray(response.Data)) return response.Data;
  if (response?.result && Array.isArray(response.result)) return response.result;
  return [];
};

const rowCells = (it: EnergizedItem, i: number): string[] => [
  String(i + 1),
  it.Province,
  it.DeptId,
  it.ApplicationId,
  formatDate(it.SubmitDate),
  it.ApplicationNo,
  formatDate(it.PivDate2),
  formatDate(it.PivDateLn),
  it.ProjectNo,
  it.MeterNo1,
  formatDate(it.ConnectedDate),
  formatDate(it.SentForBilling),
];

/* ────── MAIN COMPONENT ────── */
const DivisionEnergizedNotAccountOpenedReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ── Division list ── */
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* ── Parameters ── */
  const [selectedDivision, setSelectedDivision] = useState<Division | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  /* ── Report ── */
  const [reportData, setReportData] = useState<EnergizedItem[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportMeta, setReportMeta] = useState({ from: "", to: "", compId: "", compName: "" });
  const [generatedAt, setGeneratedAt] = useState("");
  const [printDate, setPrintDate] = useState("");

  /* ────── Fetch divisions (company level 70) ────── */
  useEffect(() => {
    const load = async () => {
      if (!epfNo) {
        setError("No EPF number available. Please login again.");
        toast.error("No EPF number available. Please login again.");
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${encodeURIComponent(epfNo)}/70`, {
          method: "GET",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}, message: ${await res.text()}`);
        const raw = parseApiResponse(await res.json());
        setDivisions(
          raw
            .map((i: any) => ({
              CompId: s(i.CompId ?? i.compId ?? i.COMP_ID),
              CompName: s(i.CompName ?? i.compName ?? i.CompNm ?? i.COMP_NM),
            }))
            .filter((d: Division) => d.CompId !== "")
        );
      } catch (e: any) {
        const msg = e.message?.includes("Failed to fetch")
          ? "Failed to connect to the server. Please check if the server is running."
          : e.message || "Failed to load divisions.";
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [epfNo]);

  const filtered = useMemo(
    () =>
      divisions.filter(
        (d) =>
          (!searchId || d.CompId.toLowerCase().includes(searchId.toLowerCase())) &&
          (!searchName || d.CompName.toLowerCase().includes(searchName.toLowerCase()))
      ),
    [divisions, searchId, searchName]
  );

  useEffect(() => setPage(1), [searchId, searchName]);

  /* ────── Fetch report ────── */
  const handleViewReport = async () => {
    if (!selectedDivision) return void toast.error("Please select a division.");
    if (!fromDate || !toDate) return void toast.error("Please select both From Date and To Date.");
    if (new Date(toDate) < new Date(fromDate)) return void toast.error("'To Date' cannot be earlier than 'From Date'.");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({ compId: selectedDivision.CompId, fromDate, toDate });
      const res = await fetch(`${ENDPOINT}?${params.toString()}`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

      const json = await res.json();
      if (json?.errorMessage) throw new Error(json.errorDetails || json.errorMessage);

      const items: EnergizedItem[] = parseApiResponse(json).map((i: any) => ({
        ProvinceName: s(i.ProvinceName ?? i.provinceName),
        Province: s(i.Province ?? i.province),
        DeptId: s(i.DeptId ?? i.deptId),
        SubmitDate: s(i.SubmitDate ?? i.submitDate),
        ApplicationId: s(i.ApplicationId ?? i.applicationId),
        PivDate1: s(i.PivDate1 ?? i.pivDate1),
        ApplicationNo: s(i.ApplicationNo ?? i.applicationNo),
        PivDate2: s(i.PivDate2 ?? i.pivDate2),
        PivDateLn: s(i.PivDateLn ?? i.pivDateLn),
        ProjectNo: s(i.ProjectNo ?? i.projectNo),
        IsLoanApp: s(i.IsLoanApp ?? i.isLoanApp),
        MeterNo1: s(i.MeterNo1 ?? i.meterNo1),
        CompName: s(i.CompName ?? i.compName),
        ConnectedDate: s(i.ConnectedDate ?? i.connectedDate),
        SentForBilling: s(i.SentForBilling ?? i.sentForBilling),
      }));

      if (items.length === 0) {
        toast.warn("No records found for the selected criteria.");
        setShowReport(false);
        return;
      }

      setReportMeta({
        from: fromDate,
        to: toDate,
        compId: selectedDivision.CompId,
        compName: items.find((i) => i.CompName)?.CompName || selectedDivision.CompName,
      });
      const now = new Date();
      setGeneratedAt(formatGeneratedAt(now));
      setPrintDate(formatPrintDate(now));
      setReportData(items);
      toast.success(`${items.length} records loaded successfully.`);
    } catch (err: any) {
      toast.error(
        err.name === "AbortError"
          ? "Request timed out."
          : err.message?.includes("Failed to fetch")
          ? "Server unreachable. Please check your connection."
          : err.message || "Unknown error"
      );
      setReportData([]);
      setShowReport(false);
    } finally {
      clearTimeout(timeoutId);
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
    setReportLoading(false);
  };

  const clearFilters = () => {
    setSearchId("");
    setSearchName("");
  };

  const clearAll = () => {
    clearFilters();
    setSelectedDivision(null);
    setFromDate("");
    setToDate("");
    closeReport();
    toast.info("Filters cleared.");
  };

  /* ────── Derived values ────── */
  const reportTitle = `Energized - Not Account Opened Details -Energized Date From ${reportMeta.from} To ${reportMeta.to}`;
  const divisionDisplay = `${reportMeta.compId}${reportMeta.compName ? ` - ${reportMeta.compName}` : ""}`;
  const subTitle = `CEYLON ELECTRICITY BOARD / ${divisionDisplay}`;
  const cells = useMemo(() => reportData.map((it, i) => rowCells(it, i)), [reportData]);

  /* ────── CSV ────── */
  const downloadCSV = () => {
    if (reportData.length === 0) return;
    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(subTitle),
      "",
      HEADERS.map(csvEscape).join(","),
      ...cells.map((row) => row.map(csvEscape).join(",")),
      "",
      `Total Records,${reportData.length}`,
      "",
      "Report Generated By :",
      "Report Certified By :",
      "Report Approved By :",
      `Print Date,${csvEscape(printDate)}`,
      `Generated on,${csvEscape(generatedAt)}`,
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `EnergizedNotAccountOpened_${reportMeta.compId}_${reportMeta.from}_to_${reportMeta.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0) return;

    const colHeader = `<tr>${HEADERS.map((h) => `<th>${htmlEscape(h)}</th>`).join("")}</tr>`;
    const rows = cells
      .map(
        (row) =>
          `<tr>${row
            .map((v, c) => `<td class="cell${CENTER_COLS.has(c) ? " center nowrap" : ""}">${htmlEscape(v)}</td>`)
            .join("")}</tr>`
      )
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>${htmlEscape(reportTitle)}</title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; font-size:10px; color:#111; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .title { text-align:center; font-weight:bold; font-size:13px; margin-bottom:4px; }
    .subtitle { text-align:center; font-weight:bold; font-size:11px; margin-bottom:8px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:8.5px; }
    .cell { border:1px solid #000; padding:3px 5px; vertical-align:top; word-wrap:break-word; overflow-wrap:anywhere; }
    .center { text-align:center; }
    .nowrap { white-space:nowrap; }
    thead { display:table-header-group; }
    tfoot { display:table-row-group; }
    tr { page-break-inside:avoid; }
    thead th { background:#e5e5e5; border:1px solid #000; padding:5px 4px; font-weight:bold; text-align:center; }
    tfoot td { font-weight:bold; border:1px solid #000; padding:5px 6px; }
    .print-date { margin-top:10px; font-size:9px; font-weight:bold; }
    .sign-block { margin-top:12px; font-size:9px; font-weight:bold; line-height:2.6; page-break-inside:avoid; }
    @page {
      size: A4 landscape;
      margin: 10mm 8mm 14mm 8mm;
      @bottom-left { content: "Generated on: ${generatedAt}"; font-size:7px; color:#333; }
      @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size:7px; color:#333; }
    }
  </style>
</head>
<body>
  <div class="title">${htmlEscape(reportTitle)}</div>
  <div class="subtitle">${htmlEscape(subTitle)}</div>
  <table>
    <colgroup>${PRINT_COL_WIDTHS.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>
    <thead>${colHeader}</thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr><td colspan="${HEADERS.length}">Total Records : ${reportData.length.toLocaleString()}</td></tr>
    </tfoot>
  </table>
  <div class="print-date">Print Date :${htmlEscape(printDate)}</div>
  <div class="sign-block">
    <div>Report Generated By &nbsp;&nbsp;: ..............................................</div>
    <div>Report Certified By &nbsp;&nbsp;&nbsp;: ..............................................</div>
    <div>Report Approved By &nbsp;&nbsp;&nbsp;: ..............................................</div>
  </div>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) return void toast.error("Popup blocked. Please allow popups.");
    win.document.write(html);
    win.document.close();
    win.onload = () => printReportWindow(win);
    win.onafterprint = () => win.close();
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const inputCls =
    "pl-3 pr-3 py-1.5 w-full md:w-40 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";

  /* ────── RENDER ────── */
  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <div className="flex justify-between items-center mb-4">
        <h2 className={`text-xl font-bold ${maroon}`}>Division Wise Energized - Account Not Opened</h2>
      </div>

      {/* ────── Parameters ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="flex flex-col md:flex-row flex-wrap gap-4 items-end">
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>From Date</label>
            <input type="date" value={fromDate} max={maxDate} onChange={(e) => setFromDate(e.target.value)} className={inputCls} />
          </div>
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>To Date</label>
            <input type="date" value={toDate} max={maxDate} onChange={(e) => setToDate(e.target.value)} className={inputCls} />
          </div>
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>Division</label>
            <div className="py-1.5 text-sm text-gray-700 min-w-[12rem]">
              {selectedDivision ? (
                `${selectedDivision.CompId} - ${selectedDivision.CompName}`
              ) : (
                <span className="text-gray-400">Select from the list below</span>
              )}
            </div>
          </div>

          <button
            onClick={handleViewReport}
            disabled={!selectedDivision || !fromDate || !toDate || reportLoading}
            className={`flex items-center gap-1 px-3 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow ${
              !selectedDivision || !fromDate || !toDate || reportLoading ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            <Eye className="w-4 h-4" /> View
          </button>
        </div>

        <div className="flex justify-end mt-4">
          <button
            onClick={clearAll}
            className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm"
          >
            <RotateCcw className="w-3 h-3" /> Clear All
          </button>
        </div>
      </div>

      {/* ────── Division List ────── */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchId}
            placeholder="Search by ID"
            onChange={(e) => setSearchId(e.target.value)}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
            autoComplete="off"
          />
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchName}
            placeholder="Search by Name"
            onChange={(e) => setSearchName(e.target.value)}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
            autoComplete="off"
          />
        </div>
        {(searchId || searchName) && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1 px-3 py-1.5 border rounded bg-gray-100 hover:bg-gray-200 text-xs"
          >
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-[#7A0000]"></div>
          <p className="mt-3 text-gray-600 text-sm">Loading divisions...</p>
        </div>
      )}

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="text-gray-600 bg-gray-100 p-4 rounded text-sm">No divisions found.</div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <div className="max-h-[50vh] overflow-y-auto">
              <table className="w-full table-fixed text-left text-gray-700 text-xs md:text-sm">
                <thead className={`${maroonGrad} text-white sticky top-0`}>
                  <tr>
                    <th className="px-4 py-2 w-1/2">Division Code</th>
                    <th className="px-4 py-2 w-1/2">Division Name</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((d, i) => (
                    <tr
                      key={`${d.CompId}-${i}`}
                      onClick={() => setSelectedDivision(d)}
                      className={`cursor-pointer ${
                        selectedDivision?.CompId === d.CompId
                          ? "bg-[#7A0000] text-white"
                          : i % 2
                          ? "bg-white hover:bg-gray-100"
                          : "bg-gray-50 hover:bg-gray-100"
                      }`}
                    >
                      <td className="px-4 py-2 truncate min-w-0">{d.CompId}</td>
                      <td className="px-4 py-2 truncate min-w-0">{d.CompName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end items-center gap-3 mt-3">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-gray-600">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}

      {/* ────── REPORT MODAL ────── */}
      {showReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching energized jobs with no account opened...</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 md:p-2 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
                <div className="flex justify-end gap-3 mb-6 md:mb-8 print:hidden">
                  <button
                    onClick={downloadCSV}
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

                <h2 className={`text-lg md:text-xl font-bold text-center md:mb-1 ${maroon}`}>{reportTitle}</h2>
                <div className="text-center text-xs md:text-sm font-bold mb-4">{subTitle}</div>

                <div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1300px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white`}>
                        <tr>
                          {HEADERS.map((h, c) => (
                            <th
                              key={h}
                              className="px-4 py-2 border border-gray-300 text-center whitespace-nowrap"
                              style={{ width: `${PRINT_COL_WIDTHS[c]}%` }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {cells.map((row, i) => (
                          <tr key={`${reportData[i].ApplicationId}-${i}`} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                            {row.map((v, c) => (
                              <td
                                key={c}
                                className={`px-4 py-2 border-l border-r border-gray-300 align-top break-words ${
                                  CENTER_COLS.has(c) ? "text-center whitespace-nowrap" : "text-left"
                                }`}
                              >
                                {v}
                              </td>
                            ))}
                          </tr>
                        ))}
                        <tr className="bg-[#d3d3d3] font-bold">
                          <td colSpan={HEADERS.length} className="px-4 py-2 border border-gray-300">
                            Total Records : {reportData.length.toLocaleString()}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="ml-5 mr-12 mt-6 mb-2 text-xs md:text-sm space-y-3">
                  <div className="font-semibold">Print Date :{printDate}</div>
                  <div className="font-semibold">Report Generated By &nbsp;&nbsp;: ................................</div>
                  <div className="font-semibold">Report Certified By &nbsp;&nbsp;&nbsp;: ................................</div>
                  <div className="font-semibold">Report Approved By &nbsp;&nbsp;&nbsp;: ................................</div>
                  <div className="text-gray-500 pt-1">Generated on: {generatedAt}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DivisionEnergizedNotAccountOpenedReport;
