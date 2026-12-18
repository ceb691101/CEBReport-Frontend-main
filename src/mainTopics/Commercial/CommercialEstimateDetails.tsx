// CommercialEstimateDetails.tsx
// Report: Commercial Estimate Details
import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useState, useCallback } from "react";
import { Download, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import DateRangePicker from "../../components/utils/DateRangePicker";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface EstimateItem {
  ApplicationNo: string | null;
  IdNo: string | null;
  Name: string | null;
  Address: string | null;
  SchemeName: string | null;
  EstimateCost: number | null;
  District: string | null;
  Electorate: string | null;
  AgaDivision: string | null;
  GsDivision: string | null;
  ServiceDepotName: string | null;
  FundSource: string | null;
  AllocatedTo: string | null;
  EstimateCreated: string | null;
  Description: string | null;
  ApplicationStatus: string | null;
  ApprovedDate: string | null;
  AllocatedForConstruction: string | null;
  Contingency: number | null;
  Demand: string | null;
  PivNo: string | null;
  PivAmount: number | null;
  PivDate: string | null;
  ChequeNo: string | null;
  PaidDate: string | null;
  CctName: string | null;
}

interface Totals {
  EstimateCost: number;
  Contingency: number;
  PivAmount: number;
  ApplicationCount: number;
  RecordCount: number;
}

type ColumnKind = "text" | "money" | "date" | "mono";

interface Column {
  key: keyof EstimateItem;
  label: string;
  kind: ColumnKind;
  minWidth?: number;
}

// Column order follows the requested layout
const COLUMNS: Column[] = [
  { key: "ApplicationNo", label: "Application No", kind: "mono", minWidth: 120 },
  { key: "IdNo", label: "ID No", kind: "mono" },
  { key: "Name", label: "Name", kind: "text", minWidth: 140 },
  { key: "Address", label: "Address", kind: "text", minWidth: 180 },
  { key: "SchemeName", label: "Scheme Name", kind: "text", minWidth: 140 },
  { key: "EstimateCost", label: "Estimate Cost", kind: "money" },
  { key: "District", label: "District", kind: "text" },
  { key: "Electorate", label: "Electorate", kind: "text" },
  { key: "AgaDivision", label: "AGA Division", kind: "text" },
  { key: "GsDivision", label: "GS Division", kind: "text" },
  { key: "ServiceDepotName", label: "Service Depot Name", kind: "text" },
  { key: "FundSource", label: "Fund Source", kind: "text" },
  { key: "AllocatedTo", label: "Allocated To", kind: "text" },
  { key: "EstimateCreated", label: "Estimate Created", kind: "text" },
  { key: "Description", label: "Description", kind: "text", minWidth: 180 },
  { key: "ApplicationStatus", label: "Application Status", kind: "text", minWidth: 140 },
  { key: "ApprovedDate", label: "Approved Date", kind: "date" },
  { key: "AllocatedForConstruction", label: "Allocated for Construction", kind: "text" },
  { key: "Contingency", label: "Contingency", kind: "money" },
  { key: "Demand", label: "Demand", kind: "text" },
  { key: "PivNo", label: "PIV No", kind: "mono" },
  { key: "PivAmount", label: "PIV Amount", kind: "money" },
  { key: "PivDate", label: "PIV Date", kind: "date" },
  { key: "ChequeNo", label: "Cheque No", kind: "text" },
  { key: "PaidDate", label: "Paid Date", kind: "date" },
];

// Columns that get a figure in the total row
const TOTAL_KEYS: Partial<Record<keyof EstimateItem, keyof Totals>> = {
  EstimateCost: "EstimateCost",
  Contingency: "Contingency",
  PivAmount: "PivAmount",
};

/* ────── Helpers ────── */
const formatNumber = (num: number | string | null | undefined): string => {
  const n = num === null || num === undefined || num === "" ? NaN : Number(num);
  if (isNaN(n)) return "";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// "2026-01-15T00:00:00" -> "2026-01-15"
const formatDate = (value: string | null | undefined): string => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatCell = (item: EstimateItem, col: Column): string => {
  const v = item[col.key];
  if (col.kind === "money") return formatNumber(v as number | null);
  if (col.kind === "date") return formatDate(v as string | null);
  return v == null ? "" : String(v);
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

// Fallback if the API does not send totals: estimate cost / contingency once per application
const calcTotals = (rows: EstimateItem[]): Totals => {
  const seen = new Set<string>();
  const t: Totals = { EstimateCost: 0, Contingency: 0, PivAmount: 0, ApplicationCount: 0, RecordCount: rows.length };
  rows.forEach((r) => {
    t.PivAmount += Number(r.PivAmount) || 0;
    const key = r.ApplicationNo ?? "";
    if (!seen.has(key)) {
      seen.add(key);
      t.EstimateCost += Number(r.EstimateCost) || 0;
      t.Contingency += Number(r.Contingency) || 0;
    }
  });
  t.ApplicationCount = seen.size;
  return t;
};

const CommercialEstimateDetails: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const today = new Date();
  const [fromDate, setFromDate] = useState(toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [toDate, setToDate] = useState(toIsoDate(today));

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<EstimateItem[]>([]);
  const [totals, setTotals] = useState<Totals>(calcTotals([]));
  // Dates the currently shown report was run with
  const [reportRange, setReportRange] = useState({ from: fromDate, to: toDate });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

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
      const url = `/misapi/api/commercialestimatedetails?costctr=${encodeURIComponent(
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

      const items: EstimateItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No commercial estimates found for the selected period.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setTotals(json.totals ?? calcTotals(items));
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

  const reportTitle = `Estimate details (Commercial) From ${reportRange.from} To ${reportRange.to}`;
  const branchLabel = selectedDept ? `${selectedDept.id.trim()} - ${selectedDept.name}` : "";

  const totalCell = (col: Column): string => {
    const k = TOTAL_KEYS[col.key];
    return k ? formatNumber(totals[k]) : "";
  };

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(`Branch : ${branchLabel}`),
      "",
      ["No", ...COLUMNS.map((c) => c.label)].map(csvEscape).join(","),
      ...reportData.map((it, i) => [String(i + 1), ...COLUMNS.map((c) => formatCell(it, c))].map(csvEscape).join(",")),
      ["Total", ...COLUMNS.map(totalCell)].map(csvEscape).join(","),
      "",
      `No of Applications,${totals.ApplicationCount}`,
      `No of Records,${totals.RecordCount}`,
    ];

    const blob = createReportCsvBlob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Commercial_Estimate_Details_${selectedDept.id.trim()}_${reportRange.from}_to_${reportRange.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:2px 3px; border:1px solid #9ca3af; vertical-align:top;";
    const align = (c: Column) =>
      c.kind === "money" ? " text-align:right; font-family:monospace;" : c.kind === "date" ? " text-align:center;" : "";

    const rows = reportData
      .map(
        (it, i) =>
          `<tr><td style="${cell} text-align:center;">${i + 1}</td>${COLUMNS.map(
            (c) => `<td style="${cell}${align(c)}">${htmlEscape(formatCell(it, c))}</td>`
          ).join("")}</tr>`
      )
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 8px 6px 4px; font-weight:bold; font-size:12px; }
    .info { margin: 0 6px 10px; font-size:9px; display:flex; justify-content:space-between; }
    table { border-collapse:collapse; width:100%; font-size:6.5px; }
    th { padding:3px; border:1px solid #9ca3af; background:#f3f4f6; text-align:center; }
    tfoot td { background:#d3d3d3; font-weight:bold; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A3 landscape;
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
    <div><strong>Branch :</strong> ${htmlEscape(branchLabel)}</div>
    <div style="font-weight:600; color:#4B5563;">Currency : LKR</div>
  </div>
  <table>
    <thead><tr><th>No</th>${COLUMNS.map((c) => `<th>${c.label}</th>`).join("")}</tr></thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td style="${cell}">Total</td>
        ${COLUMNS.map((c) => `<td style="${cell}${align(c)}">${totalCell(c)}</td>`).join("")}
      </tr>
      <tr>
        <td colspan="${COLUMNS.length + 1}" style="${cell}">No of Applications : ${totals.ApplicationCount} &nbsp;&nbsp;|&nbsp;&nbsp; No of Records : ${totals.RecordCount}</td>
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

  const cellClass = (c: Column) =>
    c.kind === "money"
      ? "text-right font-mono whitespace-nowrap"
      : c.kind === "date"
      ? "text-center whitespace-nowrap"
      : c.kind === "mono"
      ? "font-mono whitespace-nowrap"
      : "";

  return (
    <div className="max-w-[95%] mx-auto p-4 bg-white rounded-xl shadow border border-gray-200 font-sans">
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Commercial Estimate Details</h2>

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
                <p className="text-sm text-gray-600">Fetching commercial estimate details from server</p>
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

                <h2 className={`text-base md:text-lg font-bold mb-1 ${maroon}`}>{reportTitle}</h2>
                <div className="flex justify-between text-sm mb-3 mr-4">
                  <div>
                    <span className="font-bold">Branch :</span> {branchLabel}
                  </div>
                  <div className="font-semibold text-gray-600">Currency : LKR</div>
                </div>

                <div className="mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <table className="w-max min-w-full text-xs border-collapse">
                    <thead className={`${maroonGrad} text-white sticky top-0`}>
                      <tr>
                        <th className="px-2 py-2 border border-gray-300">No</th>
                        {COLUMNS.map((c) => (
                          <th
                            key={c.key}
                            className={`px-2 py-2 border border-gray-300 ${c.kind === "money" ? "text-right" : "text-left"}`}
                            style={c.minWidth ? { minWidth: c.minWidth } : undefined}
                          >
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.map((it, i) => (
                        <tr
                          key={`${it.ApplicationNo}-${it.PivNo}-${i}`}
                          className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}
                        >
                          <td className="px-2 py-1 border border-gray-300 text-center">{i + 1}</td>
                          {COLUMNS.map((c) => (
                            <td key={c.key} className={`px-2 py-1 border border-gray-300 align-top ${cellClass(c)}`}>
                              {formatCell(it, c)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#d3d3d3] font-bold">
                        <td className="px-2 py-2 border border-gray-300">Total</td>
                        {COLUMNS.map((c) => (
                          <td key={c.key} className={`px-2 py-2 border border-gray-300 ${cellClass(c)}`}>
                            {totalCell(c)}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="text-xs text-gray-500 text-right px-2">
                  No of Applications: {totals.ApplicationCount.toLocaleString()} &nbsp;|&nbsp; No of Records:{" "}
                  {totals.RecordCount.toLocaleString()}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CommercialEstimateDetails;
