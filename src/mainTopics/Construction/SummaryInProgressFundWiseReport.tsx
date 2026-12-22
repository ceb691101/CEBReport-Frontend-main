// SummaryInProgressFundWiseReport.tsx
// Report: Construction New \ Summary of IN Progress Construction jobs (Fund wise)
// One row per fund; number of jobs and estimated cost per progress band (<15%, 15%-88%, >88%) plus a total.
// Styled to match the system's standard report layout (e.g. Physical Verification Obsolete Idle AV/7A (FIFO)).
import React, { useEffect, useMemo, useState } from "react";
import { Download, Printer, X, RotateCcw, Eye, Search } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import { useRoleDistricts } from "../../hooks/useRoleDistricts";
import { printReportWindow } from "../../utils/reportExport";

interface CostCentre {
  DeptId: string;
  DeptName: string;
}

interface SummaryItem {
  FundId: string | null;
  ProgressBand: string | null;
  NoJobs: number | null;
  StdCost: number | null;
  CctName: string | null;
}

interface Cell {
  jobs: number;
  cost: number;
}

interface FundRow {
  fund: string;
  bands: Cell[]; // one per BANDS entry
  total: Cell;
}

const BANDS = ["Progress Below 15%", "Progress Between 15% and 88%", "Progress Over 88%"];

// Maps the SQL band label to its BANDS index.
const bandIndex = (label: string | null): number => {
  const l = (label || "").toLowerCase();
  if (l.includes("below")) return 0;
  if (l.includes("between")) return 1;
  return 2;
};

const PAGE_SIZE = 9;
const FETCH_TIMEOUT_MS = 120000;

/* ────── Helpers ────── */
const formatNumber = (num: number | null | undefined): string =>
  (Number(num) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

// "22/12/2026 02.45 PM"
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

// "2026-December-22" (as in the original report)
const formatAsAt = (d: Date): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "long",
    year: "numeric",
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

const emptyCell = (): Cell => ({ jobs: 0, cost: 0 });

const buildRows = (items: SummaryItem[]): FundRow[] => {
  const map = new Map<string, FundRow>();
  const rows: FundRow[] = [];
  items.forEach((it) => {
    const fund = it.FundId?.trim() || "-";
    let r = map.get(fund);
    if (!r) {
      r = { fund, bands: BANDS.map(emptyCell), total: emptyCell() };
      map.set(fund, r);
      rows.push(r);
    }
    const jobs = Number(it.NoJobs) || 0;
    const cost = Number(it.StdCost) || 0;
    const b = r.bands[bandIndex(it.ProgressBand)];
    b.jobs += jobs;
    b.cost += cost;
    r.total.jobs += jobs;
    r.total.cost += cost;
  });
  return rows.sort((a, b) => a.fund.localeCompare(b.fund));
};

/* ────── MAIN COMPONENT ────── */
const SummaryInProgressFundWiseReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";
  const { districts, loading: districtsLoading } = useRoleDistricts();

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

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
  const [district, setDistrict] = useState("");

  /* ── Report state ── */
  const [reportData, setReportData] = useState<SummaryItem[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportMeta, setReportMeta] = useState({ district: "", cctName: "" });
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

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({ costctr: selectedDept.DeptId.trim() });
      if (district) params.set("district", district);

      const res = await fetch(`/misapi/api/summaryinprogressfundwise?${params.toString()}`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

      const json = await res.json();
      if (json?.errorMessage) throw new Error(json.errorDetails || json.errorMessage);

      const items: SummaryItem[] = parseApiResponse(json);
      if (items.length === 0) {
        toast.warn("No in progress construction jobs found for the selected criteria.");
        setShowReport(false);
        return;
      }

      setReportMeta({
        district,
        cctName: items.find((i) => i.CctName)?.CctName?.trim() || selectedDept.DeptName,
      });
      setGeneratedAt(formatGeneratedAt(new Date()));
      setReportData(items);
      toast.success("Report loaded successfully.");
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
    setDistrict("");
    closeReport();
    toast.info("Filters cleared.");
  };

  /* ────── Derived report values ────── */
  const rows = useMemo(() => buildRows(reportData), [reportData]);
  const grand = useMemo(() => {
    const bands = BANDS.map(emptyCell);
    const total = emptyCell();
    rows.forEach((r) => {
      r.bands.forEach((c, i) => {
        bands[i].jobs += c.jobs;
        bands[i].cost += c.cost;
      });
      total.jobs += r.total.jobs;
      total.cost += r.total.cost;
    });
    return { bands, total };
  }, [rows]);

  const reportTitle = `Summary of In Progress Construction Jobs As At ${formatAsAt(new Date())}`;
  const costCtrDisplay = selectedDept ? `${selectedDept.DeptId} / ${reportMeta.cctName}` : "";
  const districtDisplay = reportMeta.district || "All District";
  const allCells = (r: { bands: Cell[]; total: Cell }) => [...r.bands, r.total];

  /* ────── CSV download ────── */
  const downloadCSV = () => {
    if (rows.length === 0 || !selectedDept) return;
    const cellCsv = (c: Cell) => [String(c.jobs), csvEscape(formatNumber(c.cost))];
    const lines = [
      csvEscape(reportTitle),
      csvEscape(`Cost Centre : ${costCtrDisplay}`),
      csvEscape(`District : ${districtDisplay}`),
      "",
      ["Fund ID", ...[...BANDS, "Total"].flatMap((b) => [csvEscape(b), ""])].join(","),
      ["", ...[...BANDS, "Total"].flatMap(() => ["No of Jobs", "Estimated Cost (Rs.)"])].join(","),
      ...rows.map((r) => [csvEscape(r.fund), ...allCells(r).flatMap(cellCsv)].join(",")),
      ["Total :", ...allCells(grand).flatMap(cellCsv)].join(","),
      "",
      "Report Generated By :",
      "Report Certified By :",
      "Report Approved By :",
      `Generated on,${csvEscape(generatedAt)}`,
    ];
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Summary_InProgress_Construction_FundWise_${selectedDept.DeptId.trim()}${
      reportMeta.district ? `_${reportMeta.district}` : ""
    }.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (rows.length === 0 || !selectedDept) return;

    const cellHtml = (c: Cell) => `<td class="center">${c.jobs}</td><td class="right">${formatNumber(c.cost)}</td>`;
    const body = rows
      .map((r) => `<tr><td>${htmlEscape(r.fund)}</td>${allCells(r).map(cellHtml).join("")}</tr>`)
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
    .header-row div div { margin-bottom:3px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:9px; }
    td { border:1px solid #000; padding:5px 6px; vertical-align:top; white-space:nowrap; }
    .center { text-align:center; }
    .right { text-align:right; }
    thead th { background:#e5e5e5; border:1px solid #000; padding:5px 6px; font-weight:bold; text-align:center; }
    tfoot td { font-weight:bold; }
    tr { page-break-inside:avoid; }
    .sign-block { margin-top:24px; font-size:9px; font-weight:bold; line-height:2.6; page-break-inside:avoid; }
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
  <div class="header-row">
    <div>
      <div><strong>Cost Centre :</strong> ${htmlEscape(costCtrDisplay)}</div>
      <div><strong>District :</strong> ${htmlEscape(districtDisplay)}</div>
    </div>
  </div>
  <table>
    <colgroup><col style="width:10%">${[0, 1, 2, 3].map(() => `<col style="width:7%"><col style="width:15.5%">`).join("")}</colgroup>
    <thead>
      <tr><th rowspan="2">Fund ID</th>${[...BANDS, "Total"].map((b) => `<th colspan="2">${htmlEscape(b)}</th>`).join("")}</tr>
      <tr>${[0, 1, 2, 3].map(() => `<th>No of Jobs</th><th>Estimated Cost (Rs.)</th>`).join("")}</tr>
    </thead>
    <tbody>${body}</tbody>
    <tfoot><tr><td class="right">Total :</td>${allCells(grand).map(cellHtml).join("")}</tr></tfoot>
  </table>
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

  const CellTds: React.FC<{ c: Cell }> = ({ c }) => (
    <>
      <td className="px-4 py-2 border-l border-gray-300 text-center font-mono">{c.jobs}</td>
      <td className="px-4 py-2 border-r border-gray-300 text-right font-mono whitespace-nowrap">{formatNumber(c.cost)}</td>
    </>
  );

  /* ────── RENDER ────── */
  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <div className="flex justify-between items-center mb-4">
        <h2 className={`text-xl font-bold ${maroon}`}>Summary of In Progress Construction Jobs (Fund Wise)</h2>
      </div>

      {/* ────── Parameters ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="flex flex-col md:flex-row flex-wrap gap-4 items-end">
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>District</label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              disabled={districtsLoading}
              className="pl-3 pr-3 py-1.5 w-full md:w-48 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100"
            >
              <option value="">{districtsLoading ? "Loading..." : "All District"}</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>Cost Center</label>
            <div className="py-1.5 text-sm text-gray-700 min-w-[12rem]">
              {selectedDept ? (
                `${selectedDept.DeptId} - ${selectedDept.DeptName}`
              ) : (
                <span className="text-gray-400">Select from the list below</span>
              )}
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
                <p className="text-sm text-gray-600">Fetching in progress construction summary from server</p>
              </div>
            )}
            {!reportLoading && rows.length > 0 && (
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
                <div className="text-xs md:text-sm mb-4 ml-5 mr-12">
                  <div>
                    <span className="font-bold">Cost Centre :</span> {costCtrDisplay}
                  </div>
                  <div>
                    <span className="font-bold">District :</span> {districtDisplay}
                  </div>
                </div>

                <div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1100px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white`}>
                        <tr>
                          <th rowSpan={2} className="px-4 py-2 border border-gray-300 text-left" style={{ width: "10%" }}>
                            Fund ID
                          </th>
                          {[...BANDS, "Total"].map((b) => (
                            <th key={b} colSpan={2} className="px-4 py-2 border border-gray-300 text-center">
                              {b}
                            </th>
                          ))}
                        </tr>
                        <tr>
                          {[0, 1, 2, 3].map((k) => (
                            <React.Fragment key={k}>
                              <th className="px-4 py-1.5 border border-gray-300 text-center font-medium" style={{ width: "7%" }}>
                                No of Jobs
                              </th>
                              <th className="px-4 py-1.5 border border-gray-300 text-right font-medium" style={{ width: "15.5%" }}>
                                Estimated Cost (Rs.)
                              </th>
                            </React.Fragment>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={r.fund} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                            <td className="px-4 py-2 border-l border-r border-gray-300 font-semibold">{r.fund}</td>
                            {allCells(r).map((c, k) => (
                              <CellTds key={k} c={c} />
                            ))}
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#d3d3d3] font-bold">
                          <td className="px-4 py-2 text-right border border-gray-300">Total :</td>
                          {allCells(grand).map((c, k) => (
                            <React.Fragment key={k}>
                              <td className="px-4 py-2 text-center font-mono border border-gray-300">{c.jobs}</td>
                              <td className="px-4 py-2 text-right font-mono whitespace-nowrap border border-gray-300">
                                {formatNumber(c.cost)}
                              </td>
                            </React.Fragment>
                          ))}
                        </tr>
                      </tfoot>
                    </table>
                    <p className="text-xs text-gray-500 mt-2 text-right px-2">Total funds: {rows.length.toLocaleString()}</p>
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

export default SummaryInProgressFundWiseReport;
