// WipBothCloseOngoingReport.tsx
// Report: Work In Progress \ WIP-both Close & Ongoing
import React, { useState, useCallback, useMemo } from "react";
import { Download, FileSpreadsheet, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface WipBothCloseOngoingItem {
  PrjAssDt: string | null;
  ProjectNo: string | null;
  Status: string | null;
  ResourceType: string | null;
  CommitedCost: number | null;
  CctName: string | null;
}

interface PivotRow {
  dateKey: string;
  displayDate: string;
  projectNo: string;
  status: string;
  costs: Record<string, number>;
}

const formatCurrency = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "0.00";
  const n = Number(val);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDateDMY = (val: string | null | undefined): string => {
  if (!val) return "";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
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

const WipBothCloseOngoingReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const currentYear = new Date().getFullYear();
  const years = useMemo(
    () => Array.from({ length: 15 }, (_, idx) => String(currentYear + 1 - idx)),
    [currentYear]
  );

  const [repyear, setRepyear] = useState(String(currentYear));
  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<WipBothCloseOngoingItem[]>([]);
  const [reportYear, setReportYear] = useState(String(currentYear));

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
    const trimmedYear = repyear.trim();
    if (!/^\d{4}$/.test(trimmedYear)) {
      toast.error("Please select a valid 4-digit Year.");
      return;
    }

    setSelectedDept(dept);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({
        costctr: dept.id.trim(),
        repyear: trimmedYear,
      });

      const res = await fetch(`/misapi/api/wipbothcloseongoing?${params.toString()}`, {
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

      const items: WipBothCloseOngoingItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No WIP Close & Ongoing records found for the selected criteria.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setReportYear(trimmedYear);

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

  /* ────── Pivot into Crosstab by Resource Type ────── */
  const { resourceColumns, pivotRows, columnTotals, grandTotal } = useMemo(() => {
    const colSet = new Set<string>();
    const rowMap = new Map<string, PivotRow>();

    for (const item of reportData) {
      const resType = (item.ResourceType || "").trim() || "OTHER";
      colSet.add(resType);

      const dateStr = formatDateDMY(item.PrjAssDt);
      const proj = (item.ProjectNo || "").trim();
      const status = (item.Status || "").trim();
      const key = `${dateStr}||${proj}||${status}`;

      let row = rowMap.get(key);
      if (!row) {
        row = {
          dateKey: dateStr,
          displayDate: dateStr,
          projectNo: proj,
          status,
          costs: {},
        };
        rowMap.set(key, row);
      }

      row.costs[resType] = (row.costs[resType] || 0) + Number(item.CommitedCost || 0);
    }

    const cols = Array.from(colSet).sort((a, b) => a.localeCompare(b));
    const rows = Array.from(rowMap.values());
    const totals: Record<string, number> = {};
    for (const c of cols) totals[c] = 0;
    let grand = 0;
    for (const r of rows) {
      for (const c of cols) {
        const val = r.costs[c] || 0;
        totals[c] += val;
        grand += val;
      }
    }

    return { resourceColumns: cols, pivotRows: rows, columnTotals: totals, grandTotal: grand };
  }, [reportData]);

  const headers = ["Year", "Project No.", "Status/Closed date", ...resourceColumns, "Total"];
  const reportTitle = `Fund Balances for (Open / Closed ) Jobs - All ${reportYear}`;
  const cctName = reportData.find((i) => i.CctName)?.CctName || selectedDept?.name || "";
  const costCentreLine = selectedDept ? `Cost Centre : ${selectedDept.id.trim()} / ${cctName}` : "";

  const buildDisplayRows = () =>
    pivotRows.map((r, i) => {
      const prevDate = i > 0 ? pivotRows[i - 1].dateKey : null;
      const showDate = prevDate !== null && r.dateKey === prevDate ? "" : r.displayDate;
      const rowTotal = resourceColumns.reduce((sum, col) => sum + (r.costs[col] || 0), 0);
      return [
        showDate,
        r.projectNo,
        r.status,
        ...resourceColumns.map((col) => formatCurrency(r.costs[col] || 0)),
        formatCurrency(rowTotal),
      ];
    });

  /* ────── Excel download ────── */
  const handleDownloadExcel = async () => {
    if (pivotRows.length === 0 || !selectedDept) {
      toast.error("No report data available to export.");
      return;
    }
    try {
      const XLSX = await import("xlsx");
      const aoa: (string | number)[][] = [
        [reportTitle],
        [costCentreLine],
        [],
        headers,
        ...buildDisplayRows(),
        ["Total", "", "", ...resourceColumns.map((col) => formatCurrency(columnTotals[col] || 0)), formatCurrency(grandTotal)],
      ];
      const sheet = XLSX.utils.aoa_to_sheet(aoa);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "WIP Close & Ongoing");
      XLSX.writeFile(book, `WIP_Both_Close_Ongoing_${selectedDept.id.trim()}_${reportYear}.xlsx`);
    } catch {
      toast.error("Failed to export Excel file.");
    }
  };

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (pivotRows.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(costCentreLine),
      "",
      headers.map(csvEscape).join(","),
      ...buildDisplayRows().map((row) => row.map(csvEscape).join(",")),
      ["Total", "", "", ...resourceColumns.map((col) => formatCurrency(columnTotals[col] || 0)), formatCurrency(grandTotal)]
        .map(csvEscape)
        .join(","),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `WIP_Both_Close_Ongoing_${selectedDept.id.trim()}_${reportYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (pivotRows.length === 0 || !selectedDept) return;

    const cell = "padding:3px 4px; border:1px solid #9ca3af; vertical-align:top;";
    const body = buildDisplayRows()
      .map(
        (row) =>
          `<tr>${row
            .map(
              (v, c) =>
                `<td style="${cell}${c >= 3 ? " text-align:right; font-family:monospace;" : ""}${
                  c <= 1 ? " white-space:nowrap; font-family:monospace;" : ""
                }">${htmlEscape(v)}</td>`
            )
            .join("")}</tr>`
      )
      .join("");

    const totalRow = `<tr style="background:#fdf6ee; font-weight:bold;">
      <td colspan="3" style="${cell} text-align:center;">Total</td>
      ${resourceColumns
        .map(
          (col) =>
            `<td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(
              formatCurrency(columnTotals[col] || 0)
            )}</td>`
        )
        .join("")}
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(grandTotal))}</td>
    </tr>`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 3px; text-align:center; font-weight:bold; font-size:13px; }
    .sub { margin: 0 8px 10px; text-align:center; font-size:11px; }
    table { border-collapse:collapse; width:100%; font-size:7.5px; }
    th { padding:4px; border:1px solid #9ca3af; text-align:center; font-weight:bold; background:#f3f4f6; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 landscape;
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
  <div class="sub">${htmlEscape(costCentreLine)}</div>
  <table>
    <thead><tr>${headers.map((h) => `<th>${htmlEscape(h)}</th>`).join("")}</tr></thead>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>WIP-both Close &amp; Ongoing</h2>

      {/* ────── Parameter Selection Controls ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="max-w-xs flex flex-col gap-1">
          <label className={`text-xs font-bold ${maroon}`}>Year:</label>
          <select
            value={repyear}
            onChange={(e) => setRepyear(e.target.value)}
            className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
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
                <p className="text-sm text-gray-600">Fetching WIP fund balance data from server</p>
              </div>
            )}
            {!reportLoading && pivotRows.length > 0 && (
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

                <h2 className={`text-base md:text-lg font-bold text-center ${maroon}`}>{reportTitle}</h2>
                <p className="text-sm font-semibold text-center mb-4">{costCentreLine}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1250px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white sticky top-0`}>
                        <tr>
                          {headers.map((h, c) => (
                            <th
                              key={h}
                              className={`px-2 py-2 border border-gray-300 ${
                                c >= 3 ? "text-right" : "text-left"
                              }`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {buildDisplayRows().map((row, i) => (
                          <tr
                            key={`${row[1]}-${i}`}
                            className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                          >
                            {row.map((v, c) => (
                              <td
                                key={c}
                                className={`px-2 py-1 border border-gray-300 align-top ${
                                  c >= 3 ? "text-right font-mono whitespace-nowrap" : ""
                                } ${c <= 1 ? "font-mono whitespace-nowrap" : ""}`}
                              >
                                {v}
                              </td>
                            ))}
                          </tr>
                        ))}
                        <tr className="bg-[#fdf6ee] font-bold">
                          <td colSpan={3} className="px-2 py-1.5 border border-gray-300 text-center">
                            Total
                          </td>
                          {resourceColumns.map((col) => (
                            <td key={col} className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                              {formatCurrency(columnTotals[col] || 0)}
                            </td>
                          ))}
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(grandTotal)}
                          </td>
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

export default WipBothCloseOngoingReport;
