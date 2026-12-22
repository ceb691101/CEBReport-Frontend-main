// ProgressJobsReportBase.tsx
// Shared UI for the "Construction New" Progress Jobs reports (Contractor Wise, Fund Wise(All), With ES(Sup)).
// Styled to match the system's standard report layout (e.g. Physical Verification Obsolete Idle AV/7A (FIFO)).
import React, { useEffect, useMemo, useState } from "react";
import { Download, Printer, X, RotateCcw, Eye, Search } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import { printReportWindow } from "../../utils/reportExport";

export interface ProgressJobItem {
  FileNo: string | null;
  ProjectNo: string | null;
  FundId: string | null;
  Decrp: string | null;
  ConBy: string | null;
  SupBy: string | null;
  CPercentage: number | null;
  Remarks: string | null;
  FileRef: string | null;
  StdCost: number | null;
  CctName: string | null;
}

export interface ProgressJobsReportConfig {
  /** Heading shown at the top of the page, e.g. "Progress Jobs With ES (Sup)". */
  pageTitle: string;
  /** Report title before "As At <date>", e.g. "Progress of Jobs (ES)". */
  reportTitlePrefix: string;
  /** API endpoint (without query string). */
  endpoint: string;
  headers: string[];
  /** Column widths (%) for the printed A4-landscape table. */
  printColWidths: number[];
  rowCells: (it: ProgressJobItem, index: number) => string[];
  rightCols?: number[];
  centerCols?: number[];
  nowrapCols?: number[];
  /** Index of the "Estimate cost" column, used to align the Total Cost row. */
  costCol: number;
  /** Show "%" after the From / To numbers in the subtitle. */
  percentInSubtitle?: boolean;
  /** When set, rows are grouped (one PDF page per group) with a Total Cost per group. */
  group?: { label: string; key: (it: ProgressJobItem) => string | null };
  csvFilePrefix: string;
  loadingText: string;
}

interface CostCentre {
  DeptId: string;
  DeptName: string;
}

interface RowGroup {
  name: string;
  rows: ProgressJobItem[];
  totalCost: number;
}

const PAGE_SIZE = 9;
const FETCH_TIMEOUT_MS = 120000;

/* ────── Helpers ────── */
export const formatNumber = (num: number | string | null | undefined): string => {
  const n = num === null || num === undefined || num === "" ? NaN : Number(num);
  if (isNaN(n)) return "";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

const parseApiResponse = (response: any): any[] => {
  if (Array.isArray(response)) return response;
  if (response?.data && Array.isArray(response.data)) return response.data;
  if (response?.Data && Array.isArray(response.Data)) return response.Data;
  if (response?.result && Array.isArray(response.result)) return response.result;
  return [];
};

const buildGroups = (rows: ProgressJobItem[], key: (it: ProgressJobItem) => string | null): RowGroup[] => {
  const groups: RowGroup[] = [];
  const map = new Map<string, RowGroup>();
  rows.forEach((r) => {
    const name = key(r)?.trim() || "Unspecified";
    let g = map.get(name);
    if (!g) {
      g = { name, rows: [], totalCost: 0 };
      map.set(name, g);
      groups.push(g);
    }
    g.rows.push(r);
    g.totalCost += Number(r.StdCost) || 0;
  });
  return groups;
};

/* ────── MAIN COMPONENT ────── */
const ProgressJobsReportBase: React.FC<{ config: ProgressJobsReportConfig }> = ({ config }) => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  const rightCols = useMemo(() => new Set(config.rightCols ?? []), [config.rightCols]);
  const centerCols = useMemo(() => new Set(config.centerCols ?? []), [config.centerCols]);
  const nowrapCols = useMemo(() => new Set(config.nowrapCols ?? []), [config.nowrapCols]);
  const colCount = config.headers.length;

  /* ── Cost center list state ── */
  const [data, setData] = useState<CostCentre[]>([]);
  const [filtered, setFiltered] = useState<CostCentre[]>([]);
  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* ── Selection / parameters ── */
  const [selectedDept, setSelectedDept] = useState<CostCentre | null>(null);
  const [fromNo, setFromNo] = useState("1");
  const [toNo, setToNo] = useState("100");

  /* ── Report state ── */
  const [reportData, setReportData] = useState<ProgressJobItem[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportMeta, setReportMeta] = useState({ fromNo: "1", toNo: "100", cctName: "" });
  const [generatedAt, setGeneratedAt] = useState("");

  /* ────── Fetch cost centers ────── */
  useEffect(() => {
    const fetchDepartments = async () => {
      if (!epfNo) {
        setError("No EPF number available. Please login again.");
        toast.error("No EPF number available. Please login again.");
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`, {
          method: "GET",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}, message: ${await res.text()}`);
        const raw = parseApiResponse(await res.json());
        const final: CostCentre[] = raw.map((item: any) => ({
          DeptId: item.DeptId?.toString().trim() || "",
          DeptName: item.DeptName?.toString().trim() || "",
        }));
        setData(final);
        setFiltered(final);
      } catch (e: any) {
        const msg = e.message?.includes("Failed to fetch")
          ? "Failed to connect to the server. Please check if the server is running."
          : e.message || "Failed to load cost centers.";
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    };
    fetchDepartments();
  }, [epfNo]);

  /* ────── Filter cost centers ────── */
  useEffect(() => {
    setFiltered(
      data.filter(
        (d) =>
          (!searchId || d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
          (!searchName || d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
      )
    );
    setPage(1);
  }, [searchId, searchName, data]);

  /* ────── Fetch report data ────── */
  const handleViewReport = async () => {
    if (!selectedDept) return void toast.error("Please select a cost center.");
    const parsedFrom = Number(fromNo.trim());
    const parsedTo = Number(toNo.trim());
    if (fromNo.trim() === "" || isNaN(parsedFrom)) return void toast.error("Please enter a valid From No (%).");
    if (toNo.trim() === "" || isNaN(parsedTo)) return void toast.error("Please enter a valid To No (%).");
    if (parsedTo < parsedFrom) return void toast.error("To No cannot be less than From No.");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({
        costctr: selectedDept.DeptId.trim(),
        fromNo: String(parsedFrom),
        toNo: String(parsedTo),
      });
      const res = await fetch(`${config.endpoint}?${params.toString()}`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

      const json = await res.json();
      if (json?.errorMessage) throw new Error(json.errorDetails || json.errorMessage);

      const items: ProgressJobItem[] = parseApiResponse(json);
      if (items.length === 0) {
        toast.warn("No records found for the selected criteria.");
        setShowReport(false);
        return;
      }

      setReportMeta({
        fromNo: String(parsedFrom),
        toNo: String(parsedTo),
        cctName: items.find((i) => i.CctName)?.CctName?.trim() || selectedDept.DeptName,
      });
      setGeneratedAt(formatGeneratedAt(new Date()));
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
    setSelectedDept(null);
    setFromNo("1");
    setToNo("100");
    closeReport();
    toast.info("Filters cleared.");
  };

  /* ────── Derived report values ────── */
  const groups = useMemo<RowGroup[]>(
    () =>
      config.group
        ? buildGroups(reportData, config.group.key)
        : [{ name: "", rows: reportData, totalCost: reportData.reduce((s, r) => s + (Number(r.StdCost) || 0), 0) }],
    [reportData, config.group]
  );

  const asAtLabel = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Colombo",
  });
  const reportTitle = `${config.reportTitlePrefix} As At ${asAtLabel}`;
  const pct = config.percentInSubtitle ? " %" : "";
  const progressSubtitle = `Progress From : ${reportMeta.fromNo}${pct}   To : ${reportMeta.toNo}${pct}`;
  const costCtrDisplay = selectedDept
    ? `${selectedDept.DeptId}${reportMeta.cctName ? ` - ${reportMeta.cctName}` : ""}`
    : "";
  const afterCost = colCount - config.costCol - 1;

  const alignClass = (c: number) => (rightCols.has(c) ? "text-right" : centerCols.has(c) ? "text-center" : "text-left");
  const alignCss = (c: number) => (rightCols.has(c) ? "right" : centerCols.has(c) ? "center" : "");

  /* ────── CSV download ────── */
  const downloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(progressSubtitle),
      csvEscape(`Cost Center : ${costCtrDisplay}`),
      "",
      config.headers.map(csvEscape).join(","),
    ];
    const totalLine = (t: number) =>
      [...Array(config.costCol).fill(""), csvEscape(formatNumber(t))].map((v, i) => (i === 0 ? "Total Cost" : v)).join(",");

    groups.forEach((g) => {
      if (config.group) lines.push(csvEscape(`${config.group.label} : ${g.name}`));
      g.rows.forEach((it, i) => lines.push(config.rowCells(it, i).map(csvEscape).join(",")));
      lines.push(totalLine(g.totalCost));
      if (config.group) lines.push("");
    });
    lines.push("");
    lines.push("Report Generated By :");
    lines.push("Report Certified By :");
    lines.push("Report Approved By :");
    lines.push(`Generated on,${csvEscape(generatedAt)}`);

    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${config.csvFilePrefix}_${selectedDept.DeptId.trim()}_${reportMeta.fromNo}_to_${reportMeta.toNo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const headerBlock = `
    <div class="title">${htmlEscape(reportTitle)}</div>
    <div class="header-row">
      <div class="header-left">
        <div><strong>Cost Center :</strong> ${htmlEscape(costCtrDisplay)}</div>
      </div>
      <div class="header-right">
        <div><strong>${htmlEscape(progressSubtitle)}</strong></div>
      </div>
    </div>`;

    const colHeader = `<tr>${config.headers
      .map((h, c) => `<th class="${alignCss(c)}">${htmlEscape(h)}</th>`)
      .join("")}</tr>`;

    // One section per group; with grouping, each group starts on a new page (as in the original report).
    const sections = groups
      .map((g) => {
        const rows = g.rows
          .map(
            (it, i) =>
              `<tr>${config
                .rowCells(it, i)
                .map(
                  (v, c) =>
                    `<td class="cell ${alignCss(c)}${nowrapCols.has(c) ? " nowrap" : ""}">${htmlEscape(v)}</td>`
                )
                .join("")}</tr>`
          )
          .join("");
        const groupRow = config.group
          ? `<tr class="grp-row"><td colspan="${colCount}"><strong>${htmlEscape(config.group.label)} :</strong> &nbsp; ${htmlEscape(
              g.name
            )}</td></tr>`
          : "";
        return `
  <section class="grp">
    ${headerBlock}
    <table>
      <colgroup>${config.printColWidths.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>
      <thead>${groupRow}${colHeader}</thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr>
          <td colspan="${config.costCol}" class="right">Total Cost</td>
          <td class="right nowrap">${htmlEscape(formatNumber(g.totalCost))}</td>
          ${afterCost > 0 ? `<td colspan="${afterCost}"></td>` : ""}
        </tr>
      </tfoot>
    </table>
  </section>`;
      })
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>${htmlEscape(reportTitle)}</title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; font-size:10px; color:#111; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .title { text-align:center; font-weight:bold; font-size:13px; margin-bottom:6px; }
    .header-row { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; }
    .header-left div, .header-right div { margin-bottom:3px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:8.5px; }
    .cell { border:1px solid #000; padding:4px 6px; vertical-align:top; word-wrap:break-word; overflow-wrap:anywhere; }
    .center { text-align:center; }
    .right { text-align:right; }
    .nowrap { white-space:nowrap; }
    thead { display:table-header-group; }
    tfoot { display:table-row-group; }
    tr { page-break-inside:avoid; }
    thead th { background:#e5e5e5; border:1px solid #000; padding:5px 6px; font-weight:bold; text-align:center; }
    .grp-row td { border:1px solid #000; padding:5px 6px; font-size:10px; background:#f5f5f5; }
    tfoot td { font-weight:bold; border:1px solid #000; padding:5px 6px; }
    .grp + .grp { page-break-before:always; }
    .sign-block { margin-top:16px; font-size:9px; font-weight:bold; line-height:2.6; page-break-inside:avoid; }
    @page {
      size: A4 landscape;
      margin: 10mm 8mm 14mm 8mm;
      @bottom-left { content: "Generated on: ${generatedAt}"; font-size:7px; color:#333; }
      @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size:7px; color:#333; }
    }
  </style>
</head>
<body>
  ${sections}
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
    "pl-3 pr-3 py-1.5 w-full md:w-32 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";

  /* ────── RENDER ────── */
  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <div className="flex justify-between items-center mb-4">
        <h2 className={`text-xl font-bold ${maroon}`}>{config.pageTitle}</h2>
      </div>

      {/* ────── Parameters ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="flex flex-col md:flex-row flex-wrap gap-4 items-end">
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>From No (%)</label>
            <input type="number" min={0} max={100} value={fromNo} onChange={(e) => setFromNo(e.target.value)} className={inputCls} />
          </div>
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>To No (%)</label>
            <input type="number" min={0} max={100} value={toNo} onChange={(e) => setToNo(e.target.value)} className={inputCls} />
          </div>
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>Cost Center</label>
            <div className="py-1.5 text-sm text-gray-700 min-w-[12rem]">
              {selectedDept ? `${selectedDept.DeptId} - ${selectedDept.DeptName}` : <span className="text-gray-400">Select from the list below</span>}
            </div>
          </div>

          <button
            onClick={handleViewReport}
            disabled={!selectedDept || reportLoading}
            className={`flex items-center gap-1 px-3 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow ${
              !selectedDept || reportLoading ? "opacity-50 cursor-not-allowed" : ""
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

      {/* ────── Cost Center List ────── */}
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
          <p className="mt-3 text-gray-600 text-sm">Loading cost centers...</p>
        </div>
      )}

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="text-gray-600 bg-gray-100 p-4 rounded text-sm">No cost centers found.</div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <div className="max-h-[50vh] overflow-y-auto">
              <table className="w-full table-fixed text-left text-gray-700 text-xs md:text-sm">
                <thead className={`${maroonGrad} text-white sticky top-0`}>
                  <tr>
                    <th className="px-4 py-2 w-1/2">Cost Center Code</th>
                    <th className="px-4 py-2 w-1/2">Cost Center Name</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((dept, i) => (
                    <tr
                      key={`${dept.DeptId}-${i}`}
                      onClick={() => setSelectedDept(dept)}
                      className={`cursor-pointer ${
                        selectedDept?.DeptId === dept.DeptId
                          ? "bg-[#7A0000] text-white"
                          : i % 2
                          ? "bg-white hover:bg-gray-100"
                          : "bg-gray-50 hover:bg-gray-100"
                      }`}
                    >
                      <td className="px-4 py-2 truncate min-w-0">{dept.DeptId}</td>
                      <td className="px-4 py-2 truncate min-w-0">{dept.DeptName}</td>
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
      {showReport && selectedDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">{config.loadingText}</p>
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

                <h2 className={`text-lg md:text-xl font-bold text-center md:mb-4 ${maroon}`}>{reportTitle}</h2>
                <div className="flex justify-between text-xs md:text-sm mb-4 ml-5 mr-12">
                  <div>
                    <span className="font-bold">Cost Center :</span> {costCtrDisplay}
                  </div>
                  <div className="font-bold whitespace-pre">{progressSubtitle}</div>
                </div>

                <div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1300px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white`}>
                        <tr>
                          {config.headers.map((h, c) => (
                            <th
                              key={h}
                              className={`px-4 py-2 border border-gray-300 ${alignClass(c)}`}
                              style={{ width: `${config.printColWidths[c]}%` }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {groups.map((g) => (
                          <React.Fragment key={g.name || "all"}>
                            {config.group && (
                              <tr className="bg-gray-100">
                                <td colSpan={colCount} className="px-4 py-2 border border-gray-300">
                                  <span className={`font-bold ${maroon}`}>{config.group.label} :</span>{" "}
                                  <span className="font-semibold">{g.name}</span>
                                </td>
                              </tr>
                            )}
                            {g.rows.map((it, i) => (
                              <tr key={`${g.name}-${it.FileNo}-${i}`} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                                {config.rowCells(it, i).map((v, c) => (
                                  <td
                                    key={c}
                                    className={`px-4 py-2 border-l border-r border-gray-300 align-top break-words ${alignClass(c)} ${
                                      nowrapCols.has(c) ? "font-mono whitespace-nowrap" : ""
                                    }`}
                                  >
                                    {v}
                                  </td>
                                ))}
                              </tr>
                            ))}
                            <tr className="bg-[#d3d3d3] font-bold">
                              <td colSpan={config.costCol} className="px-4 py-2 text-right border border-gray-300">
                                Total Cost
                              </td>
                              <td className="px-4 py-2 text-right font-mono whitespace-nowrap border border-gray-300">
                                {formatNumber(g.totalCost)}
                              </td>
                              {afterCost > 0 && <td colSpan={afterCost} className="px-4 py-2 border border-gray-300"></td>}
                            </tr>
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                    <p className="text-xs text-gray-500 mt-2 text-right px-2">
                      Total records: {reportData.length.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="ml-5 mr-12 mt-6 mb-2 text-xs md:text-sm space-y-3">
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

export default ProgressJobsReportBase;
