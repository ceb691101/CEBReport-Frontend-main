// SMCEstimateJobStatusReport.tsx
// Report: SMC estimate \ Job status inquiry
import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useState, useCallback, useMemo } from "react";
import { Download, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import DateRangePicker from "../../components/utils/DateRangePicker";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface EstimateJobStatusItem {
  Status: number | null;
  TranStatus: string | null;
  ApplicationSubType: string | null;
  FundId: string | null;
  ApplicationId: string | null;
  EstimateNo: string | null;
  ProjectNo: string | null;
  DetailCost: number | null;
  StandardCost: number | null;
  Name: string | null;
  Address: string | null;
  CctName: string | null;
}

interface StatusGroup {
  status: string;
  rows: EstimateJobStatusItem[];
}

interface SubTypeGroup {
  subType: string;
  statuses: StatusGroup[];
}

const HEADERS = [
  "Item",
  "Application Sub",
  "Application No",
  "Estimate No",
  "Project No",
  "Fund ID",
  "Detail Cost (Rs.)",
  "Standard Cost (Rs.)",
  "Name",
  "Address",
];
const NUMERIC_COLS = new Set([6, 7]);

/* ────── Helpers ────── */
const formatNumber = (num: number | string | null | undefined): string => {
  const n = num === null || num === undefined ? NaN : Number(num);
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

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Group rows by Application Sub Type, then by status - keeping the order returned by the API
const groupRows = (rows: EstimateJobStatusItem[]): SubTypeGroup[] => {
  const groups: SubTypeGroup[] = [];
  rows.forEach((r) => {
    const subType = r.ApplicationSubType || "Unknown";
    const status = r.TranStatus || "Unknown";
    let g = groups.find((x) => x.subType === subType);
    if (!g) {
      g = { subType, statuses: [] };
      groups.push(g);
    }
    let s = g.statuses.find((x) => x.status === status);
    if (!s) {
      s = { status, rows: [] };
      g.statuses.push(s);
    }
    s.rows.push(r);
  });
  return groups;
};

const rowCells = (it: EstimateJobStatusItem, index: number): string[] => [
  String(index + 1),
  it.ApplicationSubType ?? "",
  it.ApplicationId ?? "",
  it.EstimateNo ?? "",
  it.ProjectNo ?? "",
  it.FundId ?? "",
  formatNumber(it.DetailCost),
  formatNumber(it.StandardCost),
  it.Name ?? "",
  it.Address ?? "",
];

const SMCEstimateJobStatusReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const today = new Date();
  const [fromDate, setFromDate] = useState(toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [toDate, setToDate] = useState(toIsoDate(today));

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<EstimateJobStatusItem[]>([]);
  // Dates the currently shown report was run with
  const [reportRange, setReportRange] = useState({ from: fromDate, to: toDate });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  const grouped = useMemo(() => groupRows(reportData), [reportData]);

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
      const url = `/misapi/api/smcestimatejobstatus?costctr=${encodeURIComponent(
        dept.id.trim()
      )}&fromDate=${fromDate.replace(/-/g, "/")}&toDate=${toDate.replace(/-/g, "/")}`;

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

      const items: EstimateJobStatusItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No estimates / jobs found for the selected period.");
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

  const reportTitle = `SMC and Solar Estimates / Job Status (After Estimate Generating) - From ${reportRange.from} To ${reportRange.to}`;
  const deptLabel = selectedDept ? `${selectedDept.id.trim()} / ${selectedDept.name}` : "";

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [csvEscape(reportTitle), csvEscape(`Cost Centre : ${deptLabel}`), "", HEADERS.map(csvEscape).join(",")];

    grouped.forEach((g) => {
      lines.push(csvEscape(`Application Sub Type - ${g.subType}`));
      g.statuses.forEach((s) => {
        lines.push(csvEscape(s.status));
        s.rows.forEach((it, i) => lines.push(rowCells(it, i).map(csvEscape).join(",")));
        lines.push(csvEscape(`No of Records : ${s.status}`) + `,${s.rows.length}`);
        lines.push("");
      });
    });
    lines.push(`Total No of Records,${reportData.length}`);

    const blob = createReportCsvBlob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SMC_Estimate_Job_Status_${selectedDept.id.trim()}_${reportRange.from}_to_${reportRange.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:3px 4px; border:1px solid #9ca3af; vertical-align:top;";
    let body = "";
    grouped.forEach((g) => {
      body += `<tr><td colspan="${HEADERS.length}" style="${cell} background:#d3d3d3; font-size:10px;">Application Sub Type - ${htmlEscape(g.subType)}</td></tr>`;
      g.statuses.forEach((s) => {
        body += `<tr><td colspan="${HEADERS.length}" style="${cell} font-size:10px; padding-top:6px;">${htmlEscape(s.status)}</td></tr>`;
        s.rows.forEach((it, i) => {
          body += `<tr>${rowCells(it, i)
            .map(
              (v, c) =>
                `<td style="${cell}${NUMERIC_COLS.has(c) ? " text-align:right; font-family:monospace;" : ""}">${htmlEscape(v)}</td>`
            )
            .join("")}</tr>`;
        });
        body += `<tr><td colspan="${HEADERS.length}" style="${cell} font-weight:bold;">No of Records &nbsp;&nbsp;:${htmlEscape(
          s.status
        )} &nbsp;${s.rows.length}</td></tr>`;
      });
    });

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 4px; text-align:center; font-weight:bold; font-size:13px; text-decoration:underline; }
    .subtitle { margin: 0 8px 14px; text-align:center; font-weight:bold; font-size:10px; }
    table { border-collapse:collapse; width:100%; font-size:8px; }
    th { padding:4px; border:1px solid #9ca3af; text-align:center; font-weight:normal; }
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
  <div class="subtitle">Cost Centre : ${htmlEscape(deptLabel)}</div>
  <table>
    <thead><tr>${HEADERS.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${body}</tbody>
    <tfoot>
      <tr><td colspan="${HEADERS.length}" style="${cell} font-weight:bold; background:#d3d3d3;">Total No of Records : ${reportData.length}</td></tr>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>SMC Estimate / Job Status Inquiry</h2>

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
                <p className="text-sm text-gray-600">Fetching estimate / job status details from server</p>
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

                <h2 className={`text-base md:text-lg font-bold text-center underline ${maroon}`}>{reportTitle}</h2>
                <p className="text-sm font-semibold text-center mb-4">Cost Centre : {deptLabel}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1200px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white sticky top-0`}>
                        <tr>
                          {HEADERS.map((h, c) => (
                            <th
                              key={h}
                              className={`px-2 py-2 border border-gray-300 ${NUMERIC_COLS.has(c) ? "text-right" : "text-left"}`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {grouped.map((g) => (
                          <React.Fragment key={g.subType}>
                            <tr className="bg-[#d3d3d3]">
                              <td colSpan={HEADERS.length} className="px-2 py-1.5 border border-gray-300 text-sm font-semibold">
                                Application Sub Type - {g.subType}
                              </td>
                            </tr>
                            {g.statuses.map((s) => (
                              <React.Fragment key={`${g.subType}-${s.status}`}>
                                <tr className="bg-gray-50">
                                  <td colSpan={HEADERS.length} className={`px-2 py-1.5 border border-gray-300 text-sm font-semibold ${maroon}`}>
                                    {s.status}
                                  </td>
                                </tr>
                                {s.rows.map((it, i) => (
                                  <tr key={`${it.EstimateNo}-${i}`} className="hover:bg-gray-50">
                                    {rowCells(it, i).map((v, c) => (
                                      <td
                                        key={c}
                                        className={`px-2 py-1 border border-gray-300 align-top ${
                                          NUMERIC_COLS.has(c) ? "text-right font-mono" : ""
                                        } ${c >= 2 && c <= 4 ? "font-mono" : ""}`}
                                      >
                                        {v}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                                <tr>
                                  <td colSpan={HEADERS.length} className="px-2 py-1.5 border border-gray-300 font-semibold">
                                    No of Records&nbsp;&nbsp;: {s.status}&nbsp;&nbsp;{s.rows.length}
                                  </td>
                                </tr>
                              </React.Fragment>
                            ))}
                          </React.Fragment>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#d3d3d3] font-bold">
                          <td colSpan={HEADERS.length} className="px-2 py-2 border border-gray-300">
                            Total No of Records : {reportData.length.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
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

export default SMCEstimateJobStatusReport;
