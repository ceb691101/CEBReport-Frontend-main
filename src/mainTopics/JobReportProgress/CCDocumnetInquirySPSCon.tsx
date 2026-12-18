// CCDocumnetInquirySPSCon.tsx
// Report: Job Progress Reports \ CC DocumnetInquirySPS Con (RepIdNo 256)
import React, { useState, useCallback, useMemo } from "react";
import { Download, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import DateRangePicker from "../../components/utils/DateRangePicker";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface CCDocumnetInquirySPSConItem {
  Status: number | null;
  FundId: string | null;
  EstimateNo: string | null;
  CatCd: string | null;
  WorkCost: number | null;
  StandardCost: number | null;
  ProjectNo: string | null;
  Descr: string | null;
  TranStatus: string | null;
  CctName: string | null;
}

interface StatusGroup {
  status: string;
  rows: CCDocumnetInquirySPSConItem[];
}

const HEADERS = [
  "Fund ID",
  "Estimate No",
  "Category Code",
  "Project No",
  "Work Estimate Cost (Rs.)",
  "Standard Cost (Rs.)",
  "Description",
];

const NUMBER_COLS = new Set([4, 5]);
const MONO_COLS = new Set([1, 3]);

/* ────── Helpers ────── */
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

// Presentation only: the API values are never modified.
const formatMoney = (v: number | null | undefined): string =>
  v == null || !Number.isFinite(Number(v))
    ? ""
    : Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Groups are built dynamically from TranStatus, in order of first appearance;
// rows keep their original (API) order inside each group.
const groupByStatus = (rows: CCDocumnetInquirySPSConItem[]): StatusGroup[] => {
  const groups: StatusGroup[] = [];
  const map = new Map<string, StatusGroup>();

  rows.forEach((r) => {
    const status = r.TranStatus?.trim() || "Unspecified";
    let group = map.get(status);
    if (!group) {
      group = { status, rows: [] };
      map.set(status, group);
      groups.push(group);
    }
    group.rows.push(r);
  });

  return groups;
};

const rowCells = (it: CCDocumnetInquirySPSConItem): string[] => [
  it.FundId ?? "",
  it.EstimateNo ?? "",
  it.CatCd ?? "",
  it.ProjectNo ?? "",
  formatMoney(it.WorkCost),
  formatMoney(it.StandardCost),
  it.Descr ?? "",
];

// CSV keeps plain 2-decimal numbers (no thousands separators) so they stay numeric in spreadsheets.
const csvCells = (it: CCDocumnetInquirySPSConItem): string[] => {
  const cells = rowCells(it);
  cells[4] = it.WorkCost == null ? "" : Number(it.WorkCost).toFixed(2);
  cells[5] = it.StandardCost == null ? "" : Number(it.StandardCost).toFixed(2);
  return cells;
};

const CCDocumnetInquirySPSCon: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const today = new Date();
  const [fromDate, setFromDate] = useState(toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [toDate, setToDate] = useState(toIsoDate(today));

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<CCDocumnetInquirySPSConItem[]>([]);
  const [reportRange, setReportRange] = useState({ from: fromDate, to: toDate });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  const grouped = useMemo(() => groupByStatus(reportData), [reportData]);

  /* ────── Fetch report data ────── */
  const handleViewReport = async (dept: { id: string; name: string }) => {
    if (!dept?.id?.trim()) {
      toast.error("Please select a cost centre.");
      return;
    }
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
      const url = `/misapi/api/ccdocumnetinquiryspscon?costctr=${encodeURIComponent(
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

      const items: CCDocumnetInquirySPSConItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No job progress records found for the selected period.");
        setShowReport(false);
        setSelectedDept(null);
        return;
      }

      setReportData(items);
      setReportRange({ from: fromDate, to: toDate });

      const dbName = items.find((i) => i.CctName)?.CctName;
      if (dbName && !dept.name) setSelectedDept({ id: dept.id, name: dbName });

      toast.success("Report loaded successfully");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "";
      const msg = message.includes("Failed to fetch")
        ? "Server unreachable. Please check your connection."
        : message || "Unknown error";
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

  const reportTitle = `CC Documnet Inquiry SPS Con - From ${reportRange.from} To ${reportRange.to}`;
  const deptLabel = selectedDept
    ? `${selectedDept.id.trim()}${selectedDept.name ? ` / ${selectedDept.name}` : ""}`
    : "";

  /* ────── CSV download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedDept) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(`Cost Centre : ${deptLabel}`),
      "",
      HEADERS.map(csvEscape).join(","),
    ];

    grouped.forEach((g) => {
      lines.push(csvEscape(g.status));
      g.rows.forEach((it) => lines.push(csvCells(it).map(csvEscape).join(",")));
      lines.push(csvEscape(`No of Records : ${g.status}`) + `,${g.rows.length}`);
      lines.push("");
    });
    lines.push(`Total No of Records,${reportData.length}`);

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CC_Documnet_Inquiry_SPS_Con_${selectedDept.id.trim()}_${reportRange.from}_to_${reportRange.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:3px 4px; border:1px solid #9ca3af; vertical-align:top;";
    let body = "";
    grouped.forEach((g) => {
      body += `<tr><td colspan="${HEADERS.length}" style="${cell} background:#f3f4f6; font-weight:bold; font-size:9px;">${htmlEscape(
        g.status
      )}</td></tr>`;
      g.rows.forEach((it) => {
        body += `<tr>${rowCells(it)
          .map(
            (v, c) =>
              `<td style="${cell}${NUMBER_COLS.has(c) ? " text-align:right; white-space:nowrap;" : ""}${
                MONO_COLS.has(c) ? " white-space:nowrap; font-family:monospace;" : ""
              }">${htmlEscape(v)}</td>`
          )
          .join("")}</tr>`;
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
    .subtitle { margin: 0 8px 12px; text-align:center; font-weight:bold; font-size:10px; }
    table { border-collapse:collapse; width:100%; font-size:8px; }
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
  <div class="subtitle">Cost Centre : ${htmlEscape(deptLabel)}</div>
  <table>
    <thead><tr>${HEADERS.map((h) => `<th>${htmlEscape(h)}</th>`).join("")}</tr></thead>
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
    win.onload = () => win.print();
    win.onafterprint = () => win.close();
  };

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
      return raw.map((d: { DeptId?: unknown; DeptName?: unknown }) => ({
        id: d.DeptId?.toString() || "",
        name: d.DeptName?.toString().trim() || "",
      }));
    } catch (e: unknown) {
      toast.error(e instanceof Error && e.message ? e.message : "Failed to load cost centers");
      return [];
    }
  }, [epfNo]);

  return (
    <div className="max-w-[95%] mx-auto p-4 bg-white rounded-xl shadow border border-gray-200 font-sans">
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>CC Documnet Inquiry SPS Con</h2>

      {/* Parameter Selection Controls: From / To dates */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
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
                <p className="text-sm text-gray-600">Fetching job progress details from server</p>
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
                              className={`px-2 py-2 border border-gray-300 ${
                                NUMBER_COLS.has(c) ? "text-right" : "text-left"
                              }`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {grouped.map((g) => (
                          <React.Fragment key={g.status}>
                            <tr className="bg-gray-100">
                              <td
                                colSpan={HEADERS.length}
                                className={`px-2 py-1.5 border border-gray-300 text-sm font-semibold ${maroon}`}
                              >
                                {g.status}
                              </td>
                            </tr>
                            {g.rows.map((it, i) => (
                              <tr
                                key={`${it.EstimateNo}-${it.ProjectNo}-${i}`}
                                className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                              >
                                {rowCells(it).map((v, c) => (
                                  <td
                                    key={c}
                                    className={`px-2 py-1 border border-gray-300 align-top ${
                                      NUMBER_COLS.has(c) ? "text-right whitespace-nowrap" : ""
                                    } ${MONO_COLS.has(c) ? "font-mono whitespace-nowrap" : ""}`}
                                  >
                                    {v}
                                  </td>
                                ))}
                              </tr>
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

export default CCDocumnetInquirySPSCon;
