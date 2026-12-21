// ProgressJobsContractorWiseReport.tsx
// Report: Construction New \ Progress Jobs Contractor Wise
import React, { useState, useCallback, useMemo } from "react";
import { Download, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface ProgressJobContractorItem {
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

interface ContractorGroup {
  contractor: string;
  rows: ProgressJobContractorItem[];
  totalCost: number;
}

const HEADERS = [
  "No",
  "Estimate No",
  "Job No",
  "Code No",
  "Supervision",
  "Scheme Name",
  "Estimate cost",
  "Fund Id",
  "Progress",
  "Remarks",
];

// Column widths (%) for the printed A4-landscape table.
const PRINT_COL_WIDTHS = [2.5, 10, 7.5, 7, 7, 28, 10, 6, 5.5, 16.5];

const RIGHT_COLS = new Set([6]);
const CENTER_COLS = new Set([0, 8]);
const MONO_COLS = new Set([1, 2, 3, 6, 8]);

/* ────── Helpers ────── */
const formatNumber = (num: number | string | null | undefined): string => {
  const n = num === null || num === undefined || num === "" ? NaN : Number(num);
  if (isNaN(n)) return "";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatProgress = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (isNaN(n)) return String(val);
  return `${Number.isInteger(n) ? n : n.toFixed(1)} %`;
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
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}.${get("minute")} ${get("dayPeriod").toUpperCase()}`;
};

const groupByContractor = (rows: ProgressJobContractorItem[]): ContractorGroup[] => {
  const groups: ContractorGroup[] = [];
  const map = new Map<string, ContractorGroup>();

  rows.forEach((r) => {
    const contractor = r.ConBy?.trim() || "Unspecified";
    let g = map.get(contractor);
    if (!g) {
      g = { contractor, rows: [], totalCost: 0 };
      map.set(contractor, g);
      groups.push(g);
    }
    g.rows.push(r);
    g.totalCost += Number(r.StdCost) || 0;
  });

  return groups;
};

const rowCells = (it: ProgressJobContractorItem, index: number): string[] => [
  String(index + 1),
  it.FileNo ?? "",
  it.ProjectNo ?? "",
  it.FileRef ?? "",
  it.SupBy ?? "",
  it.Decrp ?? "",
  formatNumber(it.StdCost),
  it.FundId ?? "",
  formatProgress(it.CPercentage),
  it.Remarks ?? "",
];

const ProgressJobsContractorWiseReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const [fromNo, setFromNo] = useState("1");
  const [toNo, setToNo] = useState("100");

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<ProgressJobContractorItem[]>([]);
  const [reportMeta, setReportMeta] = useState({ fromNo: "1", toNo: "100" });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  const grouped = useMemo(() => groupByContractor(reportData), [reportData]);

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
    const parsedFrom = Number(trimmedFrom);
    const parsedTo = Number(trimmedTo);

    if (trimmedFrom === "" || isNaN(parsedFrom)) {
      toast.error("Please enter a valid From No (%).");
      return;
    }
    if (trimmedTo === "" || isNaN(parsedTo)) {
      toast.error("Please enter a valid To No (%).");
      return;
    }
    if (parsedTo < parsedFrom) {
      toast.error("To No cannot be less than From No.");
      return;
    }

    setSelectedDept(dept);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({
        costctr: dept.id.trim(),
        fromNo: String(parsedFrom),
        toNo: String(parsedTo),
      });

      const res = await fetch(`/misapi/api/progressjobscontractorwise?${params.toString()}`, {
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

      const items: ProgressJobContractorItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No progress jobs found for the selected criteria.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setReportMeta({ fromNo: String(parsedFrom), toNo: String(parsedTo) });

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

  const asAtLabel = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Colombo",
  });
  const reportTitle = `Progress of Jobs (Contractor) As At ${asAtLabel}`;
  const progressSubtitle = `Progress From : ${reportMeta.fromNo} %   To : ${reportMeta.toNo} %`;
  const branchLabel = selectedDept
    ? `${selectedDept.id.trim()}${selectedDept.name ? ` - ${selectedDept.name}` : ""}`
    : "";

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(progressSubtitle),
      csvEscape(`Branch : ${branchLabel}`),
      "",
      HEADERS.map(csvEscape).join(","),
    ];

    grouped.forEach((g) => {
      lines.push(csvEscape(`Contractor : ${g.contractor}`));
      g.rows.forEach((it, i) => lines.push(rowCells(it, i).map(csvEscape).join(",")));
      lines.push(["Total Cost", "", "", "", "", "", csvEscape(formatNumber(g.totalCost))].join(","));
      lines.push("");
    });
    lines.push("Report Generated By :");
    lines.push("Report Certified By :");
    lines.push("Report Approved By :");
    lines.push(`Date & time of the Report Generated,${csvEscape(formatGeneratedAt(new Date()))}`);

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Progress_Jobs_Contractor_Wise_${selectedDept.id.trim()}_${reportMeta.fromNo}_to_${reportMeta.toNo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const generatedAt = formatGeneratedAt(new Date());
    const cell = "padding:3px 4px; border:1px solid #6b7280; vertical-align:top;";
    const headerBlock = `
  <div class="title">${htmlEscape(reportTitle)}</div>
  <div class="subtitle">${htmlEscape(progressSubtitle)}</div>
  <div class="branch">Branch &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:${htmlEscape(branchLabel)}</div>`;
    const colHeader = `<tr>${HEADERS.map((h, c) => `<th style="${RIGHT_COLS.has(c) ? "text-align:right;" : ""}">${htmlEscape(h)}</th>`).join("")}</tr>`;

    // One section per contractor; each starts on a new page (as in the original report).
    const sections = grouped
      .map((g) => {
        const rows = g.rows
          .map(
            (it, i) =>
              `<tr class="row">${rowCells(it, i)
                .map(
                  (v, c) =>
                    `<td style="${cell}${RIGHT_COLS.has(c) ? " text-align:right;" : ""}${
                      CENTER_COLS.has(c) ? " text-align:center;" : ""
                    }${MONO_COLS.has(c) && !RIGHT_COLS.has(c) ? " white-space:nowrap;" : ""}">${htmlEscape(v)}</td>`
                )
                .join("")}</tr>`
          )
          .join("");
        return `
<section class="grp">
  ${headerBlock}
  <table>
    <colgroup>${PRINT_COL_WIDTHS.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>
    <thead>
      <tr class="con-row"><td colspan="5" style="${cell} font-weight:bold; font-size:11px;">Contractor :</td><td colspan="5" style="${cell} font-size:11px;">${htmlEscape(g.contractor)}</td></tr>
      ${colHeader}
    </thead>
    <tbody>
      ${rows}
      <tr><td colspan="5" style="${cell} text-align:center; font-weight:bold; font-size:10px;">Total Cost</td><td colspan="2" style="${cell} text-align:right; font-size:10px; background:#fff8f6;">${htmlEscape(
        formatNumber(g.totalCost)
      )}</td><td colspan="3" style="border:none;"></td></tr>
    </tbody>
  </table>
</section>`;
      })
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 6px; font-weight:bold; font-size:13px; text-decoration:underline; }
    .subtitle { margin: 4px 8px 8px; text-align:center; font-size:11px; }
    .branch { margin: 0 8px 6px; font-size:11px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:7.5px; }
    td { word-wrap:break-word; overflow-wrap:anywhere; }
    th { padding:3px 4px; border:1px solid #6b7280; border-bottom:2px solid #000; text-align:left; font-weight:bold; font-size:9px; }
    .con-row td { background:#fdf6ee; }
    .row td { height:30px; background:#fff8f6; }
    .grp + .grp { page-break-before: always; }
    .sign-block { margin: 24px 8px 8px; font-size:10px; font-weight:bold; line-height:2.6; page-break-inside: avoid; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 landscape;
        margin: 8mm 5mm 12mm 5mm;
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:8px; color:#111827; }
      }
    }
  </style>
</head>
<body>
  ${sections}
  <div class="sign-block">
    <div>Report Generated By &nbsp;&nbsp;:</div>
    <div>Report Certified By &nbsp;&nbsp;&nbsp;:</div>
    <div>Report Approved By &nbsp;&nbsp;&nbsp;:</div>
  </div>
  <div style="margin:0 8px; font-size:10px;">Date &amp; time of the Report Generated : &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ${htmlEscape(generatedAt)}</div>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Progress Jobs Contractor Wise</h2>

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
                <p className="text-sm text-gray-600">Fetching progress jobs contractor wise data from server</p>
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
                <p className="text-sm text-center font-medium my-1">{progressSubtitle}</p>
                <p className="text-sm font-semibold mb-4">Branch : {branchLabel}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1200px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white sticky top-0`}>
                        <tr>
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
                        {grouped.map((g) => (
                          <React.Fragment key={g.contractor}>
                            <tr className="bg-amber-50/70">
                              <td colSpan={5} className={`px-2 py-1.5 border border-gray-300 text-sm font-bold ${maroon}`}>
                                Contractor :
                              </td>
                              <td colSpan={5} className={`px-2 py-1.5 border border-gray-300 text-sm font-bold ${maroon}`}>
                                {g.contractor}
                              </td>
                            </tr>
                            {g.rows.map((it, i) => (
                              <tr
                                key={`${g.contractor}-${it.FileNo}-${i}`}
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
                            <tr className="bg-gray-100 font-bold">
                              <td colSpan={6} className="px-2 py-1.5 border border-gray-300 text-center">
                                Total Cost
                              </td>
                              <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                                {formatNumber(g.totalCost)}
                              </td>
                              <td colSpan={3} className="px-2 py-1.5 border border-gray-300"></td>
                            </tr>
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="mx-2 mt-4 mb-2 text-xs font-bold text-gray-800 space-y-3">
                  <div>Report Generated By &nbsp;&nbsp;&nbsp;:</div>
                  <div>Report Certified By &nbsp;&nbsp;&nbsp;&nbsp;:</div>
                  <div>Report Approved By &nbsp;&nbsp;&nbsp;&nbsp;:</div>
                  <div className="pt-1 font-normal text-gray-600">
                    Date &amp; time of the Report Generated &nbsp;&nbsp;&nbsp; {formatGeneratedAt(new Date())}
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

export default ProgressJobsContractorWiseReport;
