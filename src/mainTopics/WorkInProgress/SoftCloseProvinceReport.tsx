// SoftCloseProvinceReport.tsx
// Report: Work In Progress \ Soft Close as at now (Province wise)
import React, { useState, useCallback, useMemo } from "react";
import { FileSpreadsheet, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface SoftCloseProvinceItem {
  ProjectNo: string | null;
  StdCost: number | null;
  Descr: string | null;
  FundId: string | null;
  ChrgGlCd: string | null;
  CatCd: string | null;
  DeptId: string | null;
  Area: string | null;
  AprDt1: string | null;
  ResourceType: string | null;
  CommitedCost: number | null;
  CctName: string | null;
}

interface PivotRow {
  projectNo: string;
  chrgGlCd: string;
  area: string;
  catCd: string;
  fundId: string;
  stdCost: number;
  descr: string;
  deptId: string;
  aprDt1: string;
  lab: number;
  mat: number;
  oth: number;
  total: number;
}

const HEADERS = [
  "Project No",
  "acc_code",
  "Area",
  "Cat Cd",
  "Fund Id",
  "Estimated Cost",
  "Description",
  "Dept Id",
  "Soft Close Date",
  "LAB",
  "MAT",
  "OTH",
  "Total",
];

const RIGHT_COLS = new Set([5, 9, 10, 11, 12]);
const CENTER_COLS = new Set([2, 3, 4, 7, 8]);
const MONO_COLS = new Set([0, 1, 5, 7, 8, 9, 10, 11, 12]);

const formatCurrency = (val: number | string | null | undefined): string => {
  const n = Number(val ?? 0);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDateDMY = (val: string | null | undefined): string => {
  if (!val) return "";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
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

const rowCells = (r: PivotRow): string[] => [
  r.projectNo,
  r.chrgGlCd,
  r.area,
  r.catCd,
  r.fundId,
  formatCurrency(r.stdCost),
  r.descr,
  r.deptId,
  r.aprDt1,
  formatCurrency(r.lab),
  formatCurrency(r.mat),
  formatCurrency(r.oth),
  formatCurrency(r.total),
];

const SoftCloseProvinceReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const [selectedProvince, setSelectedProvince] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<SoftCloseProvinceItem[]>([]);
  const [asAtDate, setAsAtDate] = useState(formatAsAtDate());

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ────── Fetch Provinces (level 60) ────── */
  const fetchProvinces = useCallback(async () => {
    if (!epfNo) {
      toast.error("No EPF number available.");
      return [];
    }
    try {
      const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${encodeURIComponent(epfNo)}/60`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = await res.json();
      const raw = Array.isArray(parsed) ? parsed : parsed.data || [];
      return raw.map((c: any) => ({
        id: (c.CompId || c.compId || "").toString().trim(),
        name: (c.CompName || c.compName || "").toString().trim(),
      }));
    } catch (e: any) {
      toast.error(e.message || "Failed to load provinces");
      return [];
    }
  }, [epfNo]);

  /* ────── Fetch Report Data ────── */
  const handleViewReport = async (province: { id: string; name: string }) => {
    setSelectedProvince(province);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);
    setAsAtDate(formatAsAtDate());

    try {
      const params = new URLSearchParams({ compId: province.id.trim() });
      const res = await fetch(`/misapi/api/softcloseprovince?${params.toString()}`, {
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

      const items: SoftCloseProvinceItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No soft closed jobs found for the selected province.");
        setShowReport(false);
        setSelectedProvince(null);
        return;
      }

      setReportData(items);
      const dbName = items.find((i) => i.CctName)?.CctName;
      if (dbName && !province.name) setSelectedProvince({ id: province.id, name: dbName });

      toast.success("Report loaded successfully");
    } catch (err: any) {
      const msg = err.message?.includes("Failed to fetch")
        ? "Server unreachable. Please check your connection."
        : err.message || "Unknown error";
      toast.error("Failed to load report: " + msg);
      setShowReport(false);
      setSelectedProvince(null);
    } finally {
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
    setSelectedProvince(null);
  };

  /* ────── Pivot into Crosstab by Project (LAB / MAT / OTH / Total) ────── */
  const { pivotRows, totals } = useMemo(() => {
    const map = new Map<string, PivotRow>();

    for (const item of reportData) {
      const proj = (item.ProjectNo || "").trim();
      const dept = (item.DeptId || "").trim();
      const dateStr = formatDateDMY(item.AprDt1);
      const key = `${proj}||${dept}||${dateStr}`;

      let row = map.get(key);
      if (!row) {
        row = {
          projectNo: proj,
          chrgGlCd: (item.ChrgGlCd || "").trim(),
          area: (item.Area || "").trim(),
          catCd: (item.CatCd || "").trim(),
          fundId: (item.FundId || "").trim(),
          stdCost: Number(item.StdCost || 0),
          descr: (item.Descr || "").trim(),
          deptId: dept,
          aprDt1: dateStr,
          lab: 0,
          mat: 0,
          oth: 0,
          total: 0,
        };
        map.set(key, row);
      }

      const amt = Number(item.CommitedCost || 0);
      const resType = (item.ResourceType || "").trim().toUpperCase();
      if (resType === "LAB") row.lab += amt;
      else if (resType === "MAT") row.mat += amt;
      else row.oth += amt;
      row.total = row.lab + row.mat + row.oth;
    }

    const rows = Array.from(map.values());
    const sum = {
      stdCost: rows.reduce((s, r) => s + r.stdCost, 0),
      lab: rows.reduce((s, r) => s + r.lab, 0),
      mat: rows.reduce((s, r) => s + r.mat, 0),
      oth: rows.reduce((s, r) => s + r.oth, 0),
      total: rows.reduce((s, r) => s + r.total, 0),
    };

    return { pivotRows: rows, totals: sum };
  }, [reportData]);

  const reportTitle = `SCHEDULE OF SOFT CLOSED JOBS AS AT ${asAtDate}`;
  const provinceName = reportData.find((i) => i.CctName)?.CctName || selectedProvince?.name || "";
  const provinceLine = selectedProvince
    ? `PROVINCE : ${selectedProvince.id.trim()} / ${provinceName}`
    : "";

  /* ────── Excel download ────── */
  const handleDownloadExcel = async () => {
    if (pivotRows.length === 0 || !selectedProvince) {
      toast.error("No report data available to export.");
      return;
    }
    try {
      const XLSX = await import("xlsx");
      const aoa: (string | number)[][] = [
        [reportTitle],
        [provinceLine],
        [],
        HEADERS,
        ...pivotRows.map(rowCells),
        [
          "Total",
          "",
          "",
          "",
          "",
          formatCurrency(totals.stdCost),
          "",
          "",
          "",
          formatCurrency(totals.lab),
          formatCurrency(totals.mat),
          formatCurrency(totals.oth),
          formatCurrency(totals.total),
        ],
      ];
      const sheet = XLSX.utils.aoa_to_sheet(aoa);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Soft Close Province");
      XLSX.writeFile(book, `Soft_Close_Province_${selectedProvince.id.trim()}.xlsx`);
    } catch {
      toast.error("Failed to export Excel file.");
    }
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (pivotRows.length === 0 || !selectedProvince) return;

    const cell = "padding:2px 3px; border:1px solid #9ca3af; vertical-align:top;";
    const body = pivotRows
      .map(
        (r) =>
          `<tr>${rowCells(r)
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

    const totalRow = `<tr style="background:#fdf6ee; font-weight:bold;">
      <td colspan="5" style="${cell} text-align:center;">Total</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totals.stdCost))}</td>
      <td colspan="3" style="${cell}"></td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totals.lab))}</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totals.mat))}</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totals.oth))}</td>
      <td style="${cell} text-align:right; font-family:monospace;">${htmlEscape(formatCurrency(totals.total))}</td>
    </tr>`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 8px 6px 3px; text-align:center; font-weight:bold; font-size:11px; text-decoration:underline; }
    .sub { margin: 0 6px 8px; text-align:center; font-weight:bold; font-size:9.5px; }
    table { border-collapse:collapse; width:100%; font-size:6.5px; }
    th { padding:3px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#f3f4f6; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    @media print {
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page {
        size: A4 landscape;
        margin: 6mm 4mm 10mm 4mm;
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
  <div class="sub">${htmlEscape(provinceLine)}</div>
  <table>
    <thead><tr>${HEADERS.map((h, c) => `<th style="${RIGHT_COLS.has(c) ? "text-align:right;" : ""}">${htmlEscape(h)}</th>`).join("")}</tr></thead>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Soft Close as at now (Province wise)</h2>

      {/* ────── Branch (Province) List ────── */}
      <div className="mt-2">
        <ReusableCompanyList
          fetchItems={fetchProvinces}
          onViewItem={(province: { id: string; name: string }) => handleViewReport(province)}
          idColumnTitle="Branch (Province) Code"
          nameColumnTitle="Branch (Province) Name"
          loadingMessage="Loading provinces..."
          emptyMessage="No provinces available for selection."
        />
      </div>

      {/* ────── REPORT MODAL ────── */}
      {showReport && selectedProvince && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Fetching soft closed jobs from server</p>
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
                <p className="text-sm font-bold text-center mt-1 mb-4">{provinceLine}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1400px]">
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
                        {pivotRows.map((r, i) => (
                          <tr
                            key={`${r.projectNo}-${r.deptId}-${i}`}
                            className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                          >
                            {rowCells(r).map((v, c) => (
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
                          <td colSpan={5} className="px-2 py-1.5 border border-gray-300 text-center">
                            Total
                          </td>
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(totals.stdCost)}
                          </td>
                          <td colSpan={3} className="px-2 py-1.5 border border-gray-300"></td>
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(totals.lab)}
                          </td>
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(totals.mat)}
                          </td>
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(totals.oth)}
                          </td>
                          <td className="px-2 py-1.5 border border-gray-300 text-right font-mono whitespace-nowrap">
                            {formatCurrency(totals.total)}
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

export default SoftCloseProvinceReport;
