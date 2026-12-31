// DivisionWisePendingEstimation.tsx
// Report: SMC - Management Information \ Division Wise Pending Estimation
import React, { useEffect, useRef, useState } from "react";
import { Download, Printer, X, RotateCcw, Eye, Search } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";

interface Division {
  CompId: string;
  CompName: string;
}

/** Mirrors DivisionWisePendingEstimationModel.cs */
interface DivisionPendingEstimationItem {
  ProvinceName: string | null;
  Province: string | null;
  DeptId: string | null;
  ApplicationType: string | null;
  ApplicationSubType: string | null;
  ApplicationNo: string | null;
  ApplicationId: string | null;
  Name: string | null;
  CusAddress: string | null;
  SubmitDate: string | null;
  Status: string | null;
  TariffCode: string | null;
  Phase: string | null;
  ConnectionType: string | null;
  CompName: string | null;
}

interface ReportResponse {
  data: DivisionPendingEstimationItem[] | null;
  errorMessage: string | null;
  errorDetails?: string;
}

interface ReportColumn {
  header: string;
  field: keyof DivisionPendingEstimationItem;
  width: string;
  center?: boolean;
  mono?: boolean;
}

/* ────── Constants ────── */
const COMPANY_NAME = "Electricity Distribution Lanka (Private) Limited";
const REPORT_TITLE = "Pending (New Connection (NC) /Cost Recovery (CR)) Estimation";
const DIVISION_PAGE_SIZE = 9;
const REPORT_PAGE_SIZE = 50;
const FETCH_TIMEOUT_MS = 200000; // longer than the API's 180s command timeout

// Displayed columns, after the row number. Widths (with 4% for "No") total 100%.
const NO_WIDTH = "4%";
const COLUMNS: ReportColumn[] = [
  { header: "Province", field: "Province", width: "6%", center: true },
  { header: "CSC No", field: "DeptId", width: "6%", center: true, mono: true },
  { header: "Type", field: "ApplicationType", width: "4%", center: true },
  { header: "Sub Type", field: "ApplicationSubType", width: "8%" },
  { header: "Application No", field: "ApplicationNo", width: "13%", mono: true },
  { header: "Applicant Name", field: "Name", width: "14%" },
  { header: "Applicant Address", field: "CusAddress", width: "22%" },
  { header: "Submitted Date", field: "SubmitDate", width: "7%", center: true, mono: true },
  { header: "Tariff", field: "TariffCode", width: "5%", center: true },
  { header: "Phase", field: "Phase", width: "4%", center: true },
  { header: "Connection Type", field: "ConnectionType", width: "7%", center: true },
];

/* ────── Helpers ────── */
const toIsoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** yyyy-MM-dd (with or without a time part) to dd/MM/yyyy. */
const formatDate = (value: string): string => value.split("T")[0].split("-").reverse().join("/");

const cellValue = (item: DivisionPendingEstimationItem, field: ReportColumn["field"]): string => {
  const value = item[field] ?? "";
  return field === "SubmitDate" ? formatDate(value) : value;
};

const csvEscape = (val: string | number): string => {
  const str = String(val).replace(/\r\n|\n|\r/g, " ");
  return /[,"]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const htmlEscape = (val: string | number): string =>
  String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const today = new Date();
const maxDate = toIsoDate(today);
const minDate = toIsoDate(new Date(today.getFullYear() - 20, today.getMonth(), today.getDate()));

/* ────── MAIN COMPONENT ────── */
const DivisionWisePendingEstimation: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  /* ── Division list state ── */
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);
  const [divisionLoading, setDivisionLoading] = useState(true);
  const [divisionError, setDivisionError] = useState<string | null>(null);

  /* ── Report state ── */
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedDivision, setSelectedDivision] = useState<Division | null>(null);
  const [reportData, setReportData] = useState<DivisionPendingEstimationItem[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportPage, setReportPage] = useState(1);

  // Set while a report request is in flight; blocks duplicate requests.
  const requestRef = useRef<AbortController | null>(null);

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
  const inputClass =
    "pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";
  const searchClass =
    "pl-10 pr-3 py-1.5 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm";
  const pagerClass =
    "px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40";

  /* ────── Fetch Divisions (same source as Cheque Cancellation (Division)) ────── */
  useEffect(() => {
    const fetchDivisions = async () => {
      if (!epfNo) {
        setDivisionError("No EPF number available.");
        setDivisionLoading(false);
        return;
      }

      setDivisionLoading(true);
      setDivisionError(null);
      try {
        const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${encodeURIComponent(epfNo)}/70`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const parsed = await res.json();
        const raw: Partial<Division>[] = Array.isArray(parsed) ? parsed : parsed.data || [];
        setDivisions(
          raw.map((c) => ({
            CompId: String(c.CompId ?? "").trim(),
            CompName: String(c.CompName ?? "").trim(),
          }))
        );
      } catch (e) {
        setDivisionError(e instanceof Error ? e.message : "Failed to load divisions.");
        toast.error("Failed to load divisions.");
      } finally {
        setDivisionLoading(false);
      }
    };
    fetchDivisions();
  }, [epfNo]);

  // Cancel any pending report request when leaving the page.
  useEffect(() => () => requestRef.current?.abort(), []);

  const filteredDivisions = divisions.filter(
    (d) =>
      d.CompId.toLowerCase().includes(searchId.toLowerCase()) &&
      d.CompName.toLowerCase().includes(searchName.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filteredDivisions.length / DIVISION_PAGE_SIZE));
  const paginated = filteredDivisions.slice((page - 1) * DIVISION_PAGE_SIZE, page * DIVISION_PAGE_SIZE);

  /* ────── Input validation ────── */
  const validateInputs = (): boolean => {
    if (!fromDate) {
      toast.error("Please select 'From Date'");
      return false;
    }
    if (!toDate) {
      toast.error("Please select 'To Date'");
      return false;
    }
    if (toDate < fromDate) {
      toast.error("'To Date' cannot be earlier than 'From Date'");
      return false;
    }
    return true;
  };

  const closeReport = () => {
    requestRef.current?.abort();
    requestRef.current = null;
    setSelectedDivision(null);
    setReportData([]);
    setReportLoading(false);
    setReportPage(1);
  };

  /* ────── Fetch report for a selected Division ────── */
  const fetchReport = async (division: Division) => {
    if (requestRef.current || !validateInputs()) return;

    const controller = new AbortController();
    requestRef.current = controller;
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, FETCH_TIMEOUT_MS);

    setSelectedDivision(division);
    setReportData([]);
    setReportPage(1);
    setReportLoading(true);

    try {
      const params = new URLSearchParams({ compId: division.CompId, fromDate, toDate });
      const res = await fetch(`/misapi/api/divisionwisependingestimation/report?${params.toString()}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

      // The API reports validation and database errors in errorMessage with HTTP 200.
      const json: ReportResponse = await res.json();
      if (json.errorMessage) {
        throw new Error(json.errorDetails ? `${json.errorMessage} ${json.errorDetails}` : json.errorMessage);
      }
      if (requestRef.current !== controller) return;

      const items = json.data ?? [];
      if (items.length === 0) {
        toast.warn("No records found for the selected criteria.");
        setSelectedDivision(null);
        return;
      }

      setReportData(items);
      toast.success(`${items.length} records loaded successfully.`);
    } catch (e) {
      // Closed or cleared by the user: nothing to report.
      if (requestRef.current !== controller) return;

      const message = e instanceof Error ? e.message : "Unknown error";
      if (timedOut) {
        toast.error("Request timed out.");
      } else if (message.includes("Failed to fetch")) {
        toast.error("Server unreachable. Please check your connection.");
      } else {
        toast.error(message);
      }
      setSelectedDivision(null);
    } finally {
      clearTimeout(timeoutId);
      if (requestRef.current === controller) {
        requestRef.current = null;
        setReportLoading(false);
      }
    }
  };

  const clearFilters = () => {
    setSearchId("");
    setSearchName("");
    setPage(1);
  };

  const clearAll = () => {
    closeReport();
    clearFilters();
    setFromDate("");
    setToDate("");
    toast.info("Filters cleared.");
  };

  /* ────── Report pagination and headings ────── */
  const reportTotalPages = Math.max(1, Math.ceil(reportData.length / REPORT_PAGE_SIZE));
  const firstRow = (reportPage - 1) * REPORT_PAGE_SIZE;
  const visibleRows = reportData.slice(firstRow, firstRow + REPORT_PAGE_SIZE);

  const divisionName =
    selectedDivision?.CompName || reportData.find((r) => r.CompName)?.CompName || selectedDivision?.CompId || "";
  const divisionLabel = `Division: ${divisionName}`;
  const periodLabel = `From: ${formatDate(fromDate)} | To: ${formatDate(toDate)}`;

  // CSV and PDF contain every record, not only the current page.
  const exportRow = (item: DivisionPendingEstimationItem, index: number): string[] => [
    String(index + 1),
    ...COLUMNS.map((c) => cellValue(item, c.field)),
  ];
  const exportHeaders = ["No", ...COLUMNS.map((c) => c.header)];

  /* ────── CSV download ────── */
  const downloadCSV = () => {
    if (reportData.length === 0 || !selectedDivision) return;

    const lines = [
      csvEscape(COMPANY_NAME),
      csvEscape(REPORT_TITLE),
      csvEscape(divisionLabel),
      csvEscape(periodLabel),
      "",
      exportHeaders.map(csvEscape).join(","),
      ...reportData.map((item, i) => exportRow(item, i).map(csvEscape).join(",")),
      "",
      `Total No of Records,${reportData.length}`,
    ];

    const blob = createReportCsvBlob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DivisionWisePendingEstimation_${selectedDivision.CompId}_${fromDate}_${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0) return;

    const rows = reportData
      .map((item, i) => `<tr>${exportRow(item, i).map((v) => `<td>${htmlEscape(v)}</td>`).join("")}</tr>`)
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin:10px 8px 4px; text-align:center; font-weight:bold; font-size:13px; }
    .subtitle { margin:0 8px 4px; text-align:center; font-weight:bold; font-size:11px; }
    .details { margin:0 8px 3px; text-align:center; font-size:9px; }
    .details:last-of-type { margin-bottom:10px; }
    .info { margin:6px 8px; font-size:9px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:7.5px; }
    th, td { border:1px solid #9ca3af; padding:3px; vertical-align:top; word-break:break-word; }
    th { background:#f3f4f6; }
    thead { display:table-header-group; }
    tr { page-break-inside:avoid; }
    @media print {
      * { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      @page {
        size: A4 landscape;
        margin: 8mm 5mm 10mm 5mm;
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:7px; color:gray; }
      }
    }
  </style>
</head>
<body>
  <div class="title">${htmlEscape(COMPANY_NAME)}</div>
  <div class="subtitle">${htmlEscape(REPORT_TITLE)}</div>
  <div>
    <div class="details">${htmlEscape(divisionLabel)}</div>
    <div class="details">${htmlEscape(periodLabel)}</div>
  </div>
  <table>
    <colgroup>${[NO_WIDTH, ...COLUMNS.map((c) => c.width)].map((w) => `<col style="width:${w}">`).join("")}</colgroup>
    <thead><tr>${exportHeaders.map((h) => `<th>${htmlEscape(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="info"><strong>Total No of Records : ${reportData.length}</strong></div>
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

  /* ────── RENDER ────── */
  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <div className="flex justify-between items-center mb-4">
        <h2 className={`text-xl font-bold ${maroon}`}>Division Wise Pending Estimation</h2>
      </div>

      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="flex items-center gap-2">
            <label htmlFor="dwpe-from-date" className={`text-xs font-bold ${maroon} whitespace-nowrap`}>
              From Date:
            </label>
            <input
              id="dwpe-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              disabled={reportLoading}
              min={minDate}
              max={maxDate}
              className={inputClass}
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="dwpe-to-date" className={`text-xs font-bold ${maroon} whitespace-nowrap`}>
              To Date:
            </label>
            <input
              id="dwpe-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              disabled={reportLoading}
              min={minDate}
              max={maxDate}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex justify-end mt-4">
          <button
            onClick={clearAll}
            className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm"
          >
            <RotateCcw className="w-3 h-3" /> Clear All
          </button>
        </div>
      </div>

      {/* ────── Division List ────── */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchId}
            placeholder="Search by ID"
            aria-label="Search by ID"
            onChange={(e) => {
              setSearchId(e.target.value);
              setPage(1);
            }}
            className={`${searchClass} w-40`}
          />
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchName}
            placeholder="Search by Name"
            aria-label="Search by Name"
            onChange={(e) => {
              setSearchName(e.target.value);
              setPage(1);
            }}
            className={`${searchClass} w-40`}
          />
        </div>
        {(searchId || searchName) && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1 px-3 py-1.5 border rounded bg-gray-100 hover:bg-gray-200 text-xs"
          >
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {divisionLoading && (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-[#7A0000]"></div>
          <p className="mt-3 text-gray-600 text-sm">Loading divisions...</p>
        </div>
      )}

      {divisionError && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">
          {divisionError}
        </div>
      )}

      {!divisionLoading && !divisionError && filteredDivisions.length === 0 && (
        <div className="text-center py-12 text-gray-500">No divisions found.</div>
      )}

      {!divisionLoading && !divisionError && filteredDivisions.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <div className="max-h-[50vh] overflow-y-auto">
              <table className="w-full table-fixed text-left text-xs md:text-sm">
                <thead className={`${maroonGrad} text-white sticky top-0`}>
                  <tr>
                    <th className="px-4 py-2 w-1/4">Division Code</th>
                    <th className="px-4 py-2 w-1/2">Division Name</th>
                    <th className="px-4 py-2 w-1/4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((division, i) => {
                    const selected = selectedDivision?.CompId === division.CompId;
                    return (
                      <tr key={division.CompId} className={i % 2 ? "bg-white" : "bg-gray-50"}>
                        <td className="px-4 py-2 truncate">{division.CompId}</td>
                        <td className="px-4 py-2 truncate">{division.CompName}</td>
                        <td className="px-4 py-2 text-center">
                          <button
                            onClick={() => fetchReport(division)}
                            disabled={!fromDate || !toDate || reportLoading}
                            className={`px-3 py-1 rounded text-xs font-medium text-white hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 mx-auto ${
                              selected && !reportLoading ? "bg-green-600" : maroonGrad
                            }`}
                          >
                            {selected && reportLoading ? (
                              <>
                                <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                                Loading...
                              </>
                            ) : (
                              <>
                                <Eye className="w-3 h-3" />
                                {selected ? "Viewing" : "View"}
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end items-center gap-3 mt-3">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className={pagerClass}>
              Previous
            </button>
            <span className="text-xs text-gray-600">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className={pagerClass}
            >
              Next
            </button>
          </div>
        </>
      )}

      {/* ────── REPORT MODAL (shown once records have arrived) ────── */}
      {selectedDivision && reportData.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
            <div className="p-2 max-h-[80vh] overflow-y-auto">
              <div className="flex justify-end gap-3 mx-5 mb-4">
                <button
                  onClick={downloadCSV}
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

              <h2 className={`text-lg md:text-xl font-bold text-center mx-5 ${maroon}`}>{COMPANY_NAME}</h2>
              <p className="text-sm font-semibold text-center mx-5 mt-1">{REPORT_TITLE}</p>
              <p className="text-xs text-gray-700 text-center mx-5 mt-1">{divisionLabel}</p>
              <p className="text-xs text-gray-700 text-center mx-5 mb-4">{periodLabel}</p>

              <div className="mx-5 border border-gray-200 rounded-lg overflow-x-auto">
                <table className="min-w-[1300px] w-full table-fixed text-xs border-collapse">
                  <colgroup>
                    <col style={{ width: NO_WIDTH }} />
                    {COLUMNS.map((c) => (
                      <col key={c.field} style={{ width: c.width }} />
                    ))}
                  </colgroup>
                  <thead className={`${maroonGrad} text-white`}>
                    <tr>
                      <th className="px-2 py-2 border border-gray-300">No</th>
                      {COLUMNS.map((c) => (
                        <th
                          key={c.field}
                          className={`px-2 py-2 border border-gray-300 ${c.center ? "text-center" : "text-left"}`}
                        >
                          {c.header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((item, i) => (
                      <tr key={firstRow + i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="px-2 py-2 border border-gray-300 text-center align-top">{firstRow + i + 1}</td>
                        {COLUMNS.map((c) => (
                          <td
                            key={c.field}
                            className={`px-2 py-2 border border-gray-300 align-top break-words ${c.center ? "text-center" : ""} ${
                              c.mono ? "font-mono" : ""
                            }`}
                          >
                            {cellValue(item, c.field)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-3 mx-5 my-3">
                <p className="text-xs text-gray-500">
                  Total records: {reportData.length.toLocaleString()}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                    disabled={reportPage === 1}
                    className={pagerClass}
                  >
                    Previous
                  </button>
                  <span className="text-xs text-gray-600">
                    Page {reportPage} of {reportTotalPages}
                  </span>
                  <button
                    onClick={() => setReportPage((p) => Math.min(reportTotalPages, p + 1))}
                    disabled={reportPage >= reportTotalPages}
                    className={pagerClass}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DivisionWisePendingEstimation;
