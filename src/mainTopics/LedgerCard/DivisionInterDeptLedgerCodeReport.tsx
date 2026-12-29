// DivisionInterDeptLedgerCodeReport.tsx
// Report: Ledger Card \ Division wise Inter department Ledger Codes
import React, { useState, useCallback } from "react";
import { Download, FileSpreadsheet, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface DivisionInterDeptLedgerCodeItem {
  ScDeptId: string | null;
  DnDeptId: string | null;
  GlCd: string | null;
  SubAc: string | null;
  Status: string | null;
  CompNm: string | null;
}

const HEADERS = [
  "Source Dept Id",
  "Destination Dept Id",
  "Ledger Code",
  "Sub Account",
  "Status",
];

const MONO_COLS = new Set([0, 1, 2, 3]);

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

const rowCells = (it: DivisionInterDeptLedgerCodeItem): string[] => [
  it.ScDeptId ?? "",
  it.DnDeptId ?? "",
  it.GlCd ?? "",
  it.SubAc ?? "",
  it.Status ?? "",
];

const DivisionInterDeptLedgerCodeReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const [selectedDivision, setSelectedDivision] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<DivisionInterDeptLedgerCodeItem[]>([]);

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ────── Fetch Divisions (Region level 70) ────── */
  const fetchDivisions = useCallback(async () => {
    if (!epfNo) {
      toast.error("No EPF number available.");
      return [];
    }
    try {
      const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${encodeURIComponent(epfNo)}/70`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = await res.json();
      const raw = Array.isArray(parsed) ? parsed : parsed.data || [];
      return raw.map((c: any) => ({
        id: (c.compId || c.CompId || "").toString().trim(),
        name: (c.CompName || c.compName || "").toString().trim(),
      }));
    } catch (e: any) {
      toast.error(e.message || "Failed to load divisions");
      return [];
    }
  }, [epfNo]);

  /* ────── Fetch Report Data ────── */
  const handleViewReport = async (division: { id: string; name: string }) => {
    setSelectedDivision(division);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({ compId: division.id.trim() });
      const res = await fetch(`/misapi/api/divisioninterdeptledgercodes?${params.toString()}`, {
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

      const items: DivisionInterDeptLedgerCodeItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No inter department ledger codes found for the selected division.");
        setShowReport(false);
        setSelectedDivision(null);
        return;
      }

      setReportData(items);
      const dbName = items.find((i) => i.CompNm)?.CompNm;
      if (dbName && !division.name) setSelectedDivision({ id: division.id, name: dbName });

      toast.success("Report loaded successfully");
    } catch (err: any) {
      const msg = err.message?.includes("Failed to fetch")
        ? "Server unreachable. Please check your connection."
        : err.message || "Unknown error";
      toast.error("Failed to load report: " + msg);
      setShowReport(false);
      setSelectedDivision(null);
    } finally {
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
    setSelectedDivision(null);
  };

  const reportTitle = "Division wise Inter Department Ledger Codes";
  const compName = reportData.find((i) => i.CompNm)?.CompNm || selectedDivision?.name || "";
  const divisionLine = selectedDivision
    ? `DIVISION : ${selectedDivision.id.trim()} / ${compName}`
    : "";

  /* ────── Excel download ────── */
  const handleDownloadExcel = async () => {
    if (reportData.length === 0 || !selectedDivision) {
      toast.error("No report data available to export.");
      return;
    }
    try {
      const XLSX = await import("xlsx");
      const aoa: (string | number)[][] = [
        [reportTitle],
        [divisionLine],
        [],
        HEADERS,
        ...reportData.map((it) => rowCells(it)),
      ];
      const sheet = XLSX.utils.aoa_to_sheet(aoa);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Inter Dept Ledger Codes");
      XLSX.writeFile(book, `Division_Inter_Dept_Ledger_Codes_${selectedDivision.id.trim()}.xlsx`);
    } catch {
      toast.error("Failed to export Excel file.");
    }
  };

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDivision) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(divisionLine),
      "",
      HEADERS.map(csvEscape).join(","),
      ...reportData.map((it) => rowCells(it).map(csvEscape).join(",")),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Division_Inter_Dept_Ledger_Codes_${selectedDivision.id.trim()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDivision) return;

    const cell = "padding:3px 6px; border:1px solid #d1d5db; vertical-align:top;";
    const body = reportData
      .map(
        (it) =>
          `<tr>${rowCells(it)
            .map(
              (v, c) =>
                `<td style="${cell}${MONO_COLS.has(c) ? " white-space:nowrap; font-family:monospace;" : ""}">${htmlEscape(
                  v
                )}</td>`
            )
            .join("")}</tr>`
      )
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 4px; text-align:center; font-weight:bold; font-size:13px; text-decoration:underline; }
    .sub { margin: 0 8px 10px; text-align:center; font-weight:bold; font-size:11px; }
    table { border-collapse:collapse; width:100%; font-size:8.5px; }
    th { padding:4px 6px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#f3f4f6; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 portrait;
        margin: 10mm 8mm 12mm 8mm;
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
  <div class="sub">${htmlEscape(divisionLine)}</div>
  <table>
    <thead><tr>${HEADERS.map((h) => `<th>${htmlEscape(h)}</th>`).join("")}</tr></thead>
    <tbody>${body}</tbody>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Division wise Inter department Ledger Codes</h2>

      {/* ────── Division (Region) List ────── */}
      <div className="mt-2">
        <ReusableCompanyList
          fetchItems={fetchDivisions}
          onViewItem={(division: { id: string; name: string }) => handleViewReport(division)}
          idColumnTitle="Division (Region) Code"
          nameColumnTitle="Division (Region) Name"
          loadingMessage="Loading divisions..."
          emptyMessage="No divisions available for selection."
        />
      </div>

      {/* ────── REPORT MODAL ────── */}
      {showReport && selectedDivision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-6xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching inter department ledger codes from server</p>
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
                <p className="text-sm font-bold text-center mt-1 mb-4">{divisionLine}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className={`${maroonGrad} text-white sticky top-0`}>
                      <tr>
                        {HEADERS.map((h) => (
                          <th key={h} className="px-3 py-2 border border-gray-300 text-left">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.map((it, i) => (
                        <tr
                          key={`${it.ScDeptId}-${it.DnDeptId}-${it.GlCd}-${i}`}
                          className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                        >
                          {rowCells(it).map((v, c) => (
                            <td
                              key={c}
                              className={`px-3 py-1.5 border border-gray-300 align-top ${
                                MONO_COLS.has(c) ? "font-mono whitespace-nowrap" : ""
                              }`}
                            >
                              {v}
                            </td>
                          ))}
                        </tr>
                      ))}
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

export default DivisionInterDeptLedgerCodeReport;
