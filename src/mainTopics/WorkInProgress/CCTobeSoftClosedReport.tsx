// CCTobeSoftClosedReport.tsx
// Report: Work In Progress \ C/C wise To be soft closed
import React, { useState, useCallback } from "react";
import { FileSpreadsheet, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface CCTobeSoftClosedItem {
  CatCd: string | null;
  ProjectNo: string | null;
  EstimateNo: string | null;
  DeptId: string | null;
  FundSource: string | null;
  Descr: string | null;
  StdCost: number | null;
  Status: string | null;
  CctName: string | null;
}

const HEADERS = [
  "Category",
  "Project No",
  "Fund Id",
  "Description",
  "Status",
  "Standard Cost",
];

const RIGHT_COLS = new Set([5]);
const CENTER_COLS = new Set([0, 2, 4]);
const MONO_COLS = new Set([1, 5]);

const formatCurrency = (val: number | string | null | undefined): string => {
  const n = Number(val ?? 0);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatAsAtDate = (): string =>
  new Date().toLocaleDateString("en-US", {
    timeZone: "Asia/Colombo",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

const htmlEscape = (val: string | number | null | undefined): string =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const rowCells = (it: CCTobeSoftClosedItem): string[] => [
  it.CatCd ?? "",
  it.ProjectNo ?? "",
  it.FundSource ?? "",
  it.Descr ?? "",
  it.Status ?? "",
  formatCurrency(it.StdCost),
];

const CCTobeSoftClosedReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<CCTobeSoftClosedItem[]>([]);
  const [asAtDate, setAsAtDate] = useState(formatAsAtDate());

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
    setSelectedDept(dept);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);
    setAsAtDate(formatAsAtDate());

    try {
      const params = new URLSearchParams({ costctr: dept.id.trim() });
      const res = await fetch(`/misapi/api/cctobesoftclosed?${params.toString()}`, {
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

      const items: CCTobeSoftClosedItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No jobs to be soft closed found for the selected cost center.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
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

  const totalCost = reportData.reduce((s, r) => s + Number(r.StdCost || 0), 0);
  const reportTitle = `Tobe Soft Closed As At ${asAtDate}`;
  const cctName = reportData.find((i) => i.CctName)?.CctName || selectedDept?.name || "";
  const costCentreLine = selectedDept ? `Cost Centre : ${selectedDept.id.trim()} / ${cctName}` : "";

  /* ────── Excel download (only Excel, no CSV) ────── */
  const handleDownloadExcel = async () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to export.");
      return;
    }
    try {
      const XLSX = await import("xlsx");
      const aoa: (string | number)[][] = [
        [reportTitle],
        [costCentreLine],
        [],
        HEADERS,
        ...reportData.map(rowCells),
        ["Total", "", "", "", "", formatCurrency(totalCost)],
      ];
      const sheet = XLSX.utils.aoa_to_sheet(aoa);
      sheet["!cols"] = [
        { wch: 12 },
        { wch: 22 },
        { wch: 12 },
        { wch: 45 },
        { wch: 16 },
        { wch: 16 },
      ];
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "To Be Soft Closed");
      XLSX.writeFile(book, `CC_To_Be_Soft_Closed_${selectedDept.id.trim()}.xlsx`);
    } catch {
      toast.error("Failed to export Excel file.");
    }
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:3px 5px; border:1px solid #9ca3af; vertical-align:top;";
    const body = reportData
      .map(
        (it) =>
          `<tr>${rowCells(it)
            .map(
              (v, c) =>
                `<td style="${cell}${RIGHT_COLS.has(c) ? " text-align:right; font-family:monospace;" : ""}${
                  CENTER_COLS.has(c) ? " text-align:center;" : ""
                }${MONO_COLS.has(c) && !RIGHT_COLS.has(c) ? " white-space:nowrap; font-family:monospace;" : ""}${
                  c === 3 ? " word-wrap:break-word; overflow-wrap:anywhere; white-space:normal;" : ""
                }">${htmlEscape(
                  v
                )}</td>`
            )
            .join("")}</tr>`
      )
      .join("");

    const totalRow = `<tr style="background:#fdf6ee; font-weight:bold;">
      <td colspan="5" style="${cell} text-align:center;">Total</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totalCost))}</td>
    </tr>`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 3px; text-align:center; font-weight:bold; font-size:12px; }
    .sub { margin: 0 8px 10px; text-align:center; font-size:10px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:7.5px; }
    th { padding:4px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#f3f4f6; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 portrait;
        margin: 8mm 6mm 10mm 6mm;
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
    <colgroup>
      <col style="width:10%;" />
      <col style="width:18%;" />
      <col style="width:9%;" />
      <col style="width:35%;" />
      <col style="width:12%;" />
      <col style="width:16%;" />
    </colgroup>
    <thead><tr>${HEADERS.map((h, c) => `<th style="${RIGHT_COLS.has(c) ? "text-align:right;" : CENTER_COLS.has(c) ? "text-align:center;" : ""}">${htmlEscape(h)}</th>`).join("")}</tr></thead>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>C/C wise To be soft closed</h2>

      {/* ────── Cost Center List ────── */}
      <div className="mt-2">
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
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-6xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching jobs to be soft closed from server</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 max-h-[80vh] overflow-y-auto">
                <div className="flex justify-end gap-3 mb-6">
                  <button
                    onClick={handleDownloadExcel}
                    className="flex items-center gap-1 px-3 py-1.5 border border-emerald-400 text-emerald-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-emerald-50"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> Excel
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
                <p className="text-sm font-semibold text-center mt-1 mb-4">{costCentreLine}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className={`${maroonGrad} text-white sticky top-0`}>
                      <tr>
                        {HEADERS.map((h, c) => (
                          <th
                            key={h}
                            className={`px-3 py-2 border border-gray-300 ${
                              RIGHT_COLS.has(c) ? "text-right" : CENTER_COLS.has(c) ? "text-center" : "text-left"
                            } ${c === 3 ? "w-[260px] max-w-[260px]" : ""}`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.map((it, i) => (
                        <tr
                          key={`${it.ProjectNo}-${i}`}
                          className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                        >
                          {rowCells(it).map((v, c) => (
                            <td
                              key={c}
                              className={`px-3 py-1.5 border border-gray-300 align-top ${
                                RIGHT_COLS.has(c) ? "text-right font-mono whitespace-nowrap" : CENTER_COLS.has(c) ? "text-center" : ""
                              } ${MONO_COLS.has(c) && !RIGHT_COLS.has(c) ? "font-mono whitespace-nowrap" : ""} ${
                                c === 3 ? "w-[260px] max-w-[260px] whitespace-normal break-words" : ""
                              }`}
                            >
                              {v}
                            </td>
                          ))}
                        </tr>
                      ))}
                      <tr className="bg-[#fdf6ee] font-bold">
                        <td colSpan={5} className="px-3 py-1.5 border border-gray-300 text-center">
                          Total
                        </td>
                        <td className="px-3 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                          {formatCurrency(totalCost)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CCTobeSoftClosedReport;
