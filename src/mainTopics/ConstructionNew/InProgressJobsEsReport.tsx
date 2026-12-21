// InProgressJobsEsReport.tsx
// Report: Construction New \ InProgressJobs(ES)-Jobwise
import React, { useState, useCallback, useRef } from "react";
import { Download, Printer, X, Eye, RotateCcw } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface InProgressJobsEsItem {
  District: string | null;
  ServiceDepoName: string | null;
  Electorate: string | null;
  ProjectNo: string | null;
  FundId: string | null;
  Decrp: string | null;
  Ht: number | null;
  Lt: number | null;
  Ss: number | null;
  ConBy: string | null;
  SupBy: string | null;
  CPercentage: number | null;
  JobAssDate: string | null;
  StdCost: number | null;
  TargetDate: string | null;
  Remarks: string | null;
  CctName: string | null;
}

interface EsGroup {
  es: string;
  electorate: string;
  rows: InProgressJobsEsItem[];
  totalHt: number;
  totalLt: number;
  totalSs: number;
}

const HEADERS = [
  "No",
  "Job No",
  "Fund",
  "Scheme Name",
  "HT",
  "LT",
  "S/S",
  "Contractor",
  "Progres",
  "AssignedDate",
  "Target Date",
  "Remarks",
];

const RIGHT_COLS = new Set([4, 5, 6, 8]);
const CENTER_COLS = new Set([0, 2, 9, 10]);
const MONO_COLS = new Set([1, 4, 5, 6, 8, 9, 10]);

const formatDecimal = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "0.00";
  const n = Number(val);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDate = (val: string | null | undefined): string => {
  if (!val) return "";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatAsAtDate = (): string =>
  new Date().toLocaleDateString("en-US", {
    timeZone: "Asia/Colombo",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

const formatGeneratedAt = (): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}.${get("minute")} ${get("dayPeriod").toUpperCase()}`;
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

const rowCells = (it: InProgressJobsEsItem, idx: number): string[] => [
  String(idx + 1),
  it.ProjectNo ?? "",
  it.FundId ?? "",
  it.Decrp ?? "",
  formatDecimal(it.Ht),
  formatDecimal(it.Lt),
  formatDecimal(it.Ss),
  it.ConBy ?? "",
  formatDecimal(it.CPercentage),
  formatDate(it.JobAssDate),
  formatDate(it.TargetDate),
  it.Remarks ?? "",
];

const groupByEs = (items: InProgressJobsEsItem[]): EsGroup[] => {
  const map = new Map<string, EsGroup>();
  for (const item of items) {
    const esKey = (item.SupBy || "").trim() || "UNASSIGNED";
    let grp = map.get(esKey);
    if (!grp) {
      grp = {
        es: esKey,
        electorate: (item.Electorate || "").trim() || "NULL",
        rows: [],
        totalHt: 0,
        totalLt: 0,
        totalSs: 0,
      };
      map.set(esKey, grp);
    }
    grp.rows.push(item);
    grp.totalHt += Number(item.Ht || 0);
    grp.totalLt += Number(item.Lt || 0);
    grp.totalSs += Number(item.Ss || 0);
  }
  return Array.from(map.values());
};

const InProgressJobsEsReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const [es, setEs] = useState("ALL");
  const [esList, setEsList] = useState<string[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<InProgressJobsEsItem[]>([]);
  const [asAtDate, setAsAtDate] = useState(formatAsAtDate());
  const [generatedAt, setGeneratedAt] = useState(formatGeneratedAt());

  const optionsRequestId = useRef(0);
  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ────── Fetch ES Options for Selected Cost Center ────── */
  const loadEsOptions = useCallback(async (deptId: string) => {
    const reqId = ++optionsRequestId.current;
    setOptionsLoading(true);
    setEsList([]);
    try {
      const res = await fetch(
        `/misapi/api/inprogressjobses/es-options?costctr=${encodeURIComponent(deptId.trim())}`,
        { credentials: "include" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json?.errorMessage) throw new Error(json.errorDetails || json.errorMessage);
      if (reqId !== optionsRequestId.current) return;

      const list: string[] = Array.isArray(json?.data)
        ? json.data.map((v: any) => String(v).trim()).filter(Boolean)
        : [];
      setEsList(list);
    } catch (e: any) {
      if (reqId === optionsRequestId.current) {
        toast.error(e.message || "Failed to load ES options.");
      }
    } finally {
      if (reqId === optionsRequestId.current) {
        setOptionsLoading(false);
      }
    }
  }, []);

  const handleSelectDept = (dept: { id: string; name: string }) => {
    setSelectedDept(dept);
    setEs("ALL");
    loadEsOptions(dept.id);
    toast.info(`Selected Cost Centre: ${dept.id}${dept.name ? ` - ${dept.name}` : ""}`);
  };

  const handleReset = () => {
    setSelectedDept(null);
    setEs("ALL");
    setEsList([]);
    setShowReport(false);
    setReportData([]);
  };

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
  const handleViewReport = async () => {
    if (!selectedDept) {
      toast.error("Please select a cost center first.");
      return;
    }

    setReportLoading(true);
    setReportData([]);
    setShowReport(true);
    setAsAtDate(formatAsAtDate());
    setGeneratedAt(formatGeneratedAt());

    try {
      const params = new URLSearchParams({ costctr: selectedDept.id.trim() });
      if (es && es !== "ALL") params.set("es", es);

      const res = await fetch(`/misapi/api/inprogressjobses?${params.toString()}`, {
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

      const items: InProgressJobsEsItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No in-progress jobs found for the selected criteria.");
        setShowReport(false);
        return;
      }

      setReportData(items);
      const dbName = items.find((i) => i.CctName)?.CctName;
      if (dbName && !selectedDept.name) setSelectedDept({ id: selectedDept.id, name: dbName });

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

  const reportTitle = `In Progress Jobs (ES) As At ${asAtDate}`;
  const branchLabel = selectedDept
    ? `${selectedDept.id.trim()}${selectedDept.name ? ` - ${selectedDept.name}` : ""}`
    : "";
  const groups = groupByEs(reportData);
  const grandTotalHt = groups.reduce((s, g) => s + g.totalHt, 0);
  const grandTotalLt = groups.reduce((s, g) => s + g.totalLt, 0);
  const grandTotalSs = groups.reduce((s, g) => s + g.totalSs, 0);

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [csvEscape(reportTitle), csvEscape(`Branch : ${branchLabel}`), ""];
    for (const grp of groups) {
      lines.push(csvEscape(`Electorate : ${grp.electorate}`));
      lines.push(`${csvEscape("ES Name (Supervisor) :")},${csvEscape(grp.es)}`);
      lines.push(HEADERS.map(csvEscape).join(","));
      grp.rows.forEach((it, idx) => lines.push(rowCells(it, idx).map(csvEscape).join(",")));
      lines.push(
        [
          "ES Total",
          "",
          "",
          "",
          formatDecimal(grp.totalHt),
          formatDecimal(grp.totalLt),
          formatDecimal(grp.totalSs),
        ]
          .map(csvEscape)
          .join(",")
      );
      lines.push("");
    }
    lines.push(
      [
        "Grand Total",
        "",
        "",
        "",
        formatDecimal(grandTotalHt),
        formatDecimal(grandTotalLt),
        formatDecimal(grandTotalSs),
      ]
        .map(csvEscape)
        .join(",")
    );
    lines.push("");
    lines.push(csvEscape("Report Generated By :"));
    lines.push(csvEscape("Report Certified By :"));
    lines.push(csvEscape("Report Approved By:"));
    lines.push(csvEscape(`Date & time of the Report Generated : ${generatedAt}`));

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `InProgressJobs_ES_${selectedDept.id.trim()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:3px 4px; border:1px solid #9ca3af; vertical-align:top;";
    const sections = groups
      .map((grp, gIdx) => {
        const bodyRows = grp.rows
          .map(
            (it, idx) =>
              `<tr>${rowCells(it, idx)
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

        return `
        <div class="${gIdx > 0 ? "group-break" : ""}">
          <div class="title">${htmlEscape(reportTitle)}</div>
          <div class="branch"><strong>Branch &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:</strong> ${htmlEscape(branchLabel)}</div>
          <div class="electorate">Electorate : ${htmlEscape(grp.electorate)}</div>
          <table>
            <thead>
              <tr class="es-banner">
                <th colspan="4" style="text-align:left;">ES &nbsp;Name (Supervisor) :</th>
                <th colspan="8" style="text-align:left;">${htmlEscape(grp.es)}</th>
              </tr>
              <tr>${HEADERS.map((h, c) => `<th style="${RIGHT_COLS.has(c) ? "text-align:right;" : ""}">${htmlEscape(h)}</th>`).join("")}</tr>
            </thead>
            <tbody>
              ${bodyRows}
              <tr class="total-row">
                <td colspan="4" style="${cell} text-align:center; font-weight:bold;">ES Total</td>
                <td style="${cell} text-align:right; font-family:monospace; font-weight:bold;">${htmlEscape(formatDecimal(grp.totalHt))}</td>
                <td style="${cell} text-align:right; font-family:monospace; font-weight:bold;">${htmlEscape(formatDecimal(grp.totalLt))}</td>
                <td style="${cell} text-align:right; font-family:monospace; font-weight:bold;">${htmlEscape(formatDecimal(grp.totalSs))}</td>
                <td colspan="5" style="border:none;"></td>
              </tr>
              ${
                gIdx === groups.length - 1
                  ? `<tr class="total-row">
                <td colspan="4" style="${cell} text-align:center; font-weight:bold;">Grand Total</td>
                <td style="${cell} text-align:right; font-family:monospace; font-weight:bold;">${htmlEscape(formatDecimal(grandTotalHt))}</td>
                <td style="${cell} text-align:right; font-family:monospace; font-weight:bold;">${htmlEscape(formatDecimal(grandTotalLt))}</td>
                <td style="${cell} text-align:right; font-family:monospace; font-weight:bold;">${htmlEscape(formatDecimal(grandTotalSs))}</td>
                <td colspan="5" style="border:none;"></td>
              </tr>`
                  : ""
              }
            </tbody>
          </table>
          ${
            gIdx === groups.length - 1
              ? `<div class="sign-block">
            <div>Report Generated By &nbsp;&nbsp;:</div>
            <div>Report Certified By &nbsp;&nbsp;&nbsp;:</div>
            <div>Report Approved By:</div>
          </div>`
              : ""
          }
        </div>`;
      })
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .group-break { page-break-before: always; }
    .title { margin: 8px 8px 6px; font-weight:bold; font-size:12px; text-decoration:underline; }
    .branch { margin: 0 8px 6px; font-size:10px; }
    .electorate { margin: 0 8px 8px; font-size:10px; }
    table { border-collapse:collapse; width:100%; font-size:7.5px; }
    th { padding:4px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#f3f4f6; }
    .es-banner th { background:#f9fafb; font-size:9px; padding:4px; }
    .total-row td { background:#fdf6ee; }
    .sign-block { margin: 14px 8px 6px; font-size:9.5px; font-weight:bold; line-height:2.4; page-break-inside: avoid; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 landscape;
        margin: 8mm 5mm 12mm 5mm;
        @bottom-left  { content:"Date & time of the Report Generated :   ${htmlEscape(generatedAt)}"; font-size:8px; color:#111827; }
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:8px; color:#111827; }
      }
    }
  </style>
</head>
<body>${sections}</body>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>InProgressJobs(ES)-Jobwise</h2>

      {/* ────── Parameter Selection Controls ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>ES:</label>
            <select
              value={es}
              onChange={(e) => setEs(e.target.value)}
              disabled={!selectedDept || optionsLoading}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100"
            >
              <option value="ALL">
                {!selectedDept
                  ? "Select cost center first"
                  : optionsLoading
                  ? "Loading..."
                  : "All ES"}
              </option>
              {esList.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleViewReport}
              disabled={!selectedDept || optionsLoading || reportLoading}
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

        <div className="pt-2 border-t border-gray-200 text-xs">
          {selectedDept ? (
            <span className="text-gray-700">
              <strong className={maroon}>Selected Cost Centre:</strong> {branchLabel}
            </span>
          ) : (
            <span className="text-gray-500">
              Click <strong>Select</strong> on a cost center below to load ES options, then click <strong>View</strong>.
            </span>
          )}
        </div>
      </div>

      {/* ────── Cost Center List ────── */}
      <div className="mt-4">
        <ReusableCompanyList
          fetchItems={fetchDepartments}
          onViewItem={handleSelectDept}
          idColumnTitle="Cost Center Code"
          nameColumnTitle="Cost Center Name"
          actionButtonText="Select"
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
                <p className="text-sm text-gray-600">Fetching in-progress ES jobs from server</p>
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

                <h2 className={`text-base md:text-lg font-bold underline ${maroon}`}>{reportTitle}</h2>
                <p className="text-sm font-semibold mt-1 mb-4">Branch : {branchLabel}</p>

                <div className="space-y-6 mx-2 mb-5">
                  {groups.map((grp, gIdx) => (
                    <div key={grp.es} className="border border-gray-200 rounded-lg overflow-x-auto">
                      <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-200 text-xs font-medium">
                        Electorate : {grp.electorate}
                      </div>
                      <div className="min-w-[1200px]">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-gray-100 text-gray-800">
                              <th colSpan={4} className="px-2 py-1.5 border border-gray-300 text-left font-bold">
                                ES Name (Supervisor) :
                              </th>
                              <th colSpan={8} className="px-2 py-1.5 border border-gray-300 text-left font-bold">
                                {grp.es}
                              </th>
                            </tr>
                            <tr className={`${maroonGrad} text-white`}>
                              {HEADERS.map((h, c) => (
                                <th
                                  key={h}
                                  className={`px-2 py-2 border border-gray-300 ${
                                    RIGHT_COLS.has(c) ? "text-right" : CENTER_COLS.has(c) ? "text-center" : "text-left"
                                  }`}
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {grp.rows.map((it, i) => (
                              <tr
                                key={`${grp.es}-${it.ProjectNo}-${i}`}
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
                              <td colSpan={4} className="px-2 py-1.5 border border-gray-300 text-center">
                                ES Total
                              </td>
                              <td className="px-2 py-1.5 border border-gray-300 text-right font-mono">
                                {formatDecimal(grp.totalHt)}
                              </td>
                              <td className="px-2 py-1.5 border border-gray-300 text-right font-mono">
                                {formatDecimal(grp.totalLt)}
                              </td>
                              <td className="px-2 py-1.5 border border-gray-300 text-right font-mono">
                                {formatDecimal(grp.totalSs)}
                              </td>
                              <td colSpan={5} className="px-2 py-1.5 border border-gray-300"></td>
                            </tr>
                            {gIdx === groups.length - 1 && (
                              <tr className="bg-[#fdf6ee] font-bold">
                                <td colSpan={4} className="px-2 py-1.5 border border-gray-300 text-center">
                                  Grand Total
                                </td>
                                <td className="px-2 py-1.5 border border-gray-300 text-right font-mono">
                                  {formatDecimal(grandTotalHt)}
                                </td>
                                <td className="px-2 py-1.5 border border-gray-300 text-right font-mono">
                                  {formatDecimal(grandTotalLt)}
                                </td>
                                <td className="px-2 py-1.5 border border-gray-300 text-right font-mono">
                                  {formatDecimal(grandTotalSs)}
                                </td>
                                <td colSpan={5} className="px-2 py-1.5 border border-gray-300"></td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mx-2 mt-4 mb-2 text-xs font-bold text-gray-800 space-y-3">
                  <div>Report Generated By &nbsp;&nbsp;:</div>
                  <div>Report Certified By &nbsp;&nbsp;&nbsp;:</div>
                  <div>Report Approved By:</div>
                  <div className="pt-1 font-normal text-gray-700">
                    Date &amp; time of the Report Generated : &nbsp;&nbsp;{generatedAt}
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

export default InProgressJobsEsReport;
