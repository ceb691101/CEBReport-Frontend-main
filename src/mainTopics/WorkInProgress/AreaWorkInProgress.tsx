// AreaWorkInProgress.tsx
// Report: Work in progress As At Now - Area
import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useState, useCallback } from "react";
import { Download, Printer, X } from "lucide-react";
import { useUser } from "../../contexts/UserContext";
import { toast } from "react-toastify";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface WipItem {
  DeptId: string | null;
  AssignmentYear: string | null;
  ProjectNo: string | null;
  CategoryCode: string | null;
  FundSource: string | null;
  WipYear: number | null;
  WipMonth: number | null;
  Status: string | null;
  LabourCost: number | null;
  MaterialCost: number | null;
  OtherCost: number | null;
  TotalCost: number | null;
  AreaName: string | null;
}

interface WipTotals {
  LabourCost: number;
  MaterialCost: number;
  OtherCost: number;
  TotalCost: number;
}

/* ────── Formatting helpers ────── */
const formatNumber = (num: number | string | null | undefined): string => {
  const n = num === null || num === undefined ? NaN : Number(num);
  if (isNaN(n)) return "0.00";
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n < 0 ? `(${formatted})` : formatted;
};

const csvEscape = (val: string | number | null | undefined): string => {
  if (val == null) return "";
  const str = String(val);
  if (/[,\n"]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

const htmlEscape = (val: string | number | null | undefined): string =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// e.g. "2026 - November - 30"
const formatAsAtDate = (d: Date): string =>
  `${d.getFullYear()} - ${MONTH_NAMES[d.getMonth()]} - ${String(d.getDate()).padStart(2, "0")}`;

const calcTotals = (rows: WipItem[]): WipTotals =>
  rows.reduce<WipTotals>(
    (acc, r) => ({
      LabourCost: acc.LabourCost + (Number(r.LabourCost) || 0),
      MaterialCost: acc.MaterialCost + (Number(r.MaterialCost) || 0),
      OtherCost: acc.OtherCost + (Number(r.OtherCost) || 0),
      TotalCost: acc.TotalCost + (Number(r.TotalCost) || 0),
    }),
    { LabourCost: 0, MaterialCost: 0, OtherCost: 0, TotalCost: 0 }
  );

const HEADERS = [
  "Year",
  "Project No.",
  "Category Code",
  "Fund Source",
  "WIP Year",
  "WIP Month",
  "Status",
  "LAB",
  "MAT",
  "OTH",
  "Total",
];

const AreaWorkInProgress: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  /* ── Report State ── */
  const [selectedArea, setSelectedArea] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<WipItem[]>([]);
  const [totals, setTotals] = useState<WipTotals>({
    LabourCost: 0,
    MaterialCost: 0,
    OtherCost: 0,
    TotalCost: 0,
  });
  const [asAtDate, setAsAtDate] = useState<Date>(new Date());

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ────── Fetch report data ────── */
  const handleViewReport = async (area: { id: string; name: string }) => {
    setSelectedArea(area);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const res = await fetch(
        `/misapi/api/areaworkinprogress/${encodeURIComponent(area.id.trim())}`,
        {
          method: "GET",
          credentials: "include",
          headers: { Accept: "application/json" },
        }
      );

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }

      const json = await res.json();
      if (json?.errorMessage) {
        throw new Error(json.errorDetails || json.errorMessage);
      }

      const items: WipItem[] = Array.isArray(json) ? json : json.data || [];

      if (items.length === 0) {
        toast.warn("No work in progress records found for the selected area.");
        setShowReport(false);
        setSelectedArea(null);
        return;
      }

      setReportData(items);
      setTotals(json.totals ?? calcTotals(items));
      setAsAtDate(new Date());

      // Prefer the name returned from the DB if the list didn't supply one
      const dbAreaName = items.find((i) => i.AreaName)?.AreaName;
      if (dbAreaName && !area.name) {
        setSelectedArea({ id: area.id, name: dbAreaName });
      }

      toast.success("Report loaded successfully");
    } catch (err: any) {
      const msg = err.message?.includes("Failed to fetch")
        ? "Server unreachable. Please check your connection."
        : err.message || "Unknown error";
      toast.error("Failed to load report: " + msg);
      setShowReport(false);
      setSelectedArea(null);
    } finally {
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
    setSelectedArea(null);
  };

  const reportTitle = `Work in Progress As At ${formatAsAtDate(asAtDate)}`;
  const areaLabel = selectedArea ? `${selectedArea.id} / ${selectedArea.name}` : "";

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedArea) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(`Area: ${areaLabel}`),
      "",
      HEADERS.join(","),
    ];

    reportData.forEach((it) => {
      lines.push(
        [
          csvEscape(it.AssignmentYear),
          csvEscape(it.ProjectNo),
          csvEscape(it.CategoryCode),
          csvEscape(it.FundSource),
          csvEscape(it.WipYear ?? 0),
          csvEscape(it.WipMonth ?? 0),
          csvEscape(it.Status),
          csvEscape(formatNumber(it.LabourCost)),
          csvEscape(formatNumber(it.MaterialCost)),
          csvEscape(formatNumber(it.OtherCost)),
          csvEscape(formatNumber(it.TotalCost)),
        ].join(",")
      );
    });

    lines.push(
      [
        "Total",
        "", "", "", "", "", "",
        csvEscape(formatNumber(totals.LabourCost)),
        csvEscape(formatNumber(totals.MaterialCost)),
        csvEscape(formatNumber(totals.OtherCost)),
        csvEscape(formatNumber(totals.TotalCost)),
      ].join(",")
    );

    const blob = createReportCsvBlob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Work_In_Progress_Area_${selectedArea.id.trim()}_${asAtDate
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedArea) return;

    const cell = "padding:4px 6px; border:1px solid #d1d5db;";
    let rows = "";
    reportData.forEach((it, i) => {
      rows += `
        <tr style="background:${i % 2 ? "#ffffff" : "#f9fafb"};">
          <td style="${cell} text-align:center;">${htmlEscape(it.AssignmentYear)}</td>
          <td style="${cell} font-family:monospace;">${htmlEscape(it.ProjectNo)}</td>
          <td style="${cell}">${htmlEscape(it.CategoryCode)}</td>
          <td style="${cell}">${htmlEscape(it.FundSource)}</td>
          <td style="${cell} text-align:center;">${htmlEscape(it.WipYear ?? 0)}</td>
          <td style="${cell} text-align:center;">${htmlEscape(it.WipMonth ?? 0)}</td>
          <td style="${cell}">${htmlEscape(it.Status)}</td>
          <td style="${cell} text-align:right; font-family:monospace;">${formatNumber(it.LabourCost)}</td>
          <td style="${cell} text-align:right; font-family:monospace;">${formatNumber(it.MaterialCost)}</td>
          <td style="${cell} text-align:right; font-family:monospace;">${formatNumber(it.OtherCost)}</td>
          <td style="${cell} text-align:right; font-family:monospace; font-weight:bold;">${formatNumber(it.TotalCost)}</td>
        </tr>`;
    });

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 16px; text-align:center; font-weight:bold; color:#7A0000; font-size:13px; }
    .info { margin:6px 8px; font-size:9px; display:flex; justify-content:space-between; }
    table { border-collapse:collapse; width:100%; font-size:8.5px; }
    th { background:#7A0000; color:white; padding:6px; border:1px solid #d1d5db; text-align:center; }
    tfoot td { background:#d3d3d3; font-weight:bold; }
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
  <div class="info">
    <div><strong>Area:</strong> ${htmlEscape(areaLabel)}</div>
    <div style="font-weight:600; color:#4B5563;">Currency : LKR</div>
  </div>
  <table>
    <thead>
      <tr>${HEADERS.map((h) => `<th>${h}</th>`).join("")}</tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="7" style="${cell} text-align:right;">Total</td>
        <td style="${cell} text-align:right; font-family:monospace;">${formatNumber(totals.LabourCost)}</td>
        <td style="${cell} text-align:right; font-family:monospace;">${formatNumber(totals.MaterialCost)}</td>
        <td style="${cell} text-align:right; font-family:monospace;">${formatNumber(totals.OtherCost)}</td>
        <td style="${cell} text-align:right; font-family:monospace;">${formatNumber(totals.TotalCost)}</td>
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

  const fetchAreas = useCallback(async () => {
    if (!epfNo) {
      toast.error("No EPF number available.");
      return [];
    }
    try {
      const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${epfNo}/50`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const txt = await res.text();
      const parsed = JSON.parse(txt);
      const raw = Array.isArray(parsed) ? parsed : parsed.data || [];
      return raw.map((c: any) => ({
        id: c.CompId,
        name: c.CompName,
      }));
    } catch (e: any) {
      toast.error(e.message || "Failed to load areas");
      return [];
    }
  }, [epfNo]);

  return (
    <div className="max-w-[95%] mx-auto p-4 bg-white rounded-xl shadow border border-gray-200 font-sans">
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>
        Work in Progress As At Now - Area
      </h2>

      {/* ── Area List ── */}
      <div className="mt-6">
        <ReusableCompanyList
          fetchItems={fetchAreas}
          onViewItem={(area: { id: string; name: string }) => handleViewReport(area)}
          idColumnTitle="Area Code"
          nameColumnTitle="Area Name"
          loadingMessage="Loading areas..."
          emptyMessage="No areas available for selection."
        />
      </div>

      {/* ────── REPORT MODAL ────── */}
      {showReport && selectedArea && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching work in progress details from server</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 max-h-[80vh] overflow-y-auto">
                <div className="flex justify-end gap-3 mb-6 md:mb-8">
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

                <h2 className={`text-lg md:text-xl font-bold text-center md:mb-6 ${maroon}`}>
                  {reportTitle}
                </h2>
                <div className="flex justify-between text-sm mb-3 ml-5 mr-12">
                  <div>
                    <span className="font-bold">Area:</span> {areaLabel}
                  </div>
                  <div className="font-semibold text-gray-600">Currency : LKR</div>
                </div>

                <div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1100px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white sticky top-0`}>
                        <tr>
                          {HEADERS.map((h, idx) => (
                            <th
                              key={h}
                              className={`px-3 py-2 border border-gray-300 ${
                                idx >= 7 ? "text-right" : "text-left"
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
                            key={`${it.DeptId}-${it.ProjectNo}-${i}`}
                            className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}
                          >
                            <td className="px-3 py-1.5 border border-gray-300">{it.AssignmentYear}</td>
                            <td className="px-3 py-1.5 border border-gray-300 font-mono">{it.ProjectNo}</td>
                            <td className="px-3 py-1.5 border border-gray-300">{it.CategoryCode}</td>
                            <td className="px-3 py-1.5 border border-gray-300">{it.FundSource}</td>
                            <td className="px-3 py-1.5 border border-gray-300 text-center">{it.WipYear ?? 0}</td>
                            <td className="px-3 py-1.5 border border-gray-300 text-center">{it.WipMonth ?? 0}</td>
                            <td className="px-3 py-1.5 border border-gray-300">{it.Status}</td>
                            <td className="px-3 py-1.5 border border-gray-300 text-right font-mono">
                              {formatNumber(it.LabourCost)}
                            </td>
                            <td className="px-3 py-1.5 border border-gray-300 text-right font-mono">
                              {formatNumber(it.MaterialCost)}
                            </td>
                            <td className="px-3 py-1.5 border border-gray-300 text-right font-mono">
                              {formatNumber(it.OtherCost)}
                            </td>
                            <td className="px-3 py-1.5 border border-gray-300 text-right font-mono font-semibold">
                              {formatNumber(it.TotalCost)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#d3d3d3] font-bold">
                          <td colSpan={7} className="px-3 py-2 text-right border border-gray-300">
                            Total
                          </td>
                          <td className="px-3 py-2 text-right font-mono border border-gray-300">
                            {formatNumber(totals.LabourCost)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono border border-gray-300">
                            {formatNumber(totals.MaterialCost)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono border border-gray-300">
                            {formatNumber(totals.OtherCost)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono border border-gray-300">
                            {formatNumber(totals.TotalCost)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                    <p className="text-xs text-gray-500 mt-2 text-right px-2">
                      Total records: {reportData.length.toLocaleString()}
                    </p>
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

export default AreaWorkInProgress;
