// JobProgressWithinPeriodReport.tsx
// Report: Construction New \ Job Progress with in the period
import React, { useState, useCallback, useEffect, useRef } from "react";
import { Download, Printer, X, Eye, RotateCcw } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface JobProgressWithinPeriodItem {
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
  SupEe: string | null;
  CctName: string | null;
}

const HEADERS = [
  "No",
  "Estimate No",
  "Job No",
  "Code No",
  "Fund",
  "Scheme Name",
  "Estimate",
  "EE (Sup)",
  "ES (Sup)",
  "Contractor",
  "Prog",
  "Remarks",
];

const RIGHT_COLS = new Set([6]);
const CENTER_COLS = new Set([0, 4, 10]);
const MONO_COLS = new Set([1, 2, 3, 6, 10]);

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

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const rowCells = (it: JobProgressWithinPeriodItem, index: number): string[] => [
  String(index + 1),
  it.FileNo ?? "",
  it.ProjectNo ?? "",
  it.FileRef ?? "",
  it.FundId ?? "",
  it.Decrp ?? "",
  formatNumber(it.StdCost),
  it.SupEe ?? "",
  it.SupBy ?? "",
  it.ConBy ?? "",
  formatProgress(it.CPercentage),
  it.Remarks ?? "",
];

const JobProgressWithinPeriodReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const today = new Date();
  const defaultFromDate = toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1));
  const defaultToDate = toIsoDate(today);

  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);
  const [fromNo, setFromNo] = useState("1");
  const [toNo, setToNo] = useState("100");
  const [fundId, setFundId] = useState("ALL");
  const [contractorId, setContractorId] = useState("ALL");
  const [es, setEs] = useState("ALL");

  const [fundIds, setFundIds] = useState<string[]>([]);
  const [contractors, setContractors] = useState<string[]>([]);
  const [esList, setEsList] = useState<string[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const [selectedDept, setSelectedDept] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<JobProgressWithinPeriodItem[]>([]);
  const [reportMeta, setReportMeta] = useState({
    fromDate: defaultFromDate,
    toDate: defaultToDate,
    fromNo: "1",
    toNo: "100",
    fundId: "ALL",
    contractorId: "ALL",
    es: "ALL",
  });

  const optionsRequestId = useRef(0);
  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ────── Load Filter Lookups (Fund ID, Contractor ID, ES) ────── */
  const loadFilterOptions = useCallback(async (deptId?: string) => {
    const requestId = ++optionsRequestId.current;
    setOptionsLoading(true);
    try {
      const url = deptId
        ? `/misapi/api/jobprogresswithinperiod/filter-options?costctr=${encodeURIComponent(deptId.trim())}`
        : "/misapi/api/jobprogresswithinperiod/filter-options";
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json?.errorMessage) throw new Error(json.errorDetails || json.errorMessage);
      if (requestId !== optionsRequestId.current) return;

      const payload = json?.data || {};
      const clean = (arr: any): string[] =>
        Array.isArray(arr) ? arr.map((v: any) => String(v).trim()).filter(Boolean) : [];

      setFundIds(clean(payload.fundIds));
      if (deptId) {
        setContractors(clean(payload.contractors));
        setEsList(clean(payload.esList));
      } else {
        setContractors([]);
        setEsList([]);
      }
    } catch (e: any) {
      if (requestId === optionsRequestId.current) {
        toast.error(e.message || "Failed to load filter options.");
      }
    } finally {
      if (requestId === optionsRequestId.current) {
        setOptionsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadFilterOptions();
  }, [loadFilterOptions]);

  const handleSelectDept = (dept: { id: string; name: string }) => {
    setSelectedDept(dept);
    setFundId("ALL");
    setContractorId("ALL");
    setEs("ALL");
    loadFilterOptions(dept.id);
    toast.info(`Selected Cost Centre: ${dept.id}${dept.name ? ` - ${dept.name}` : ""}`);
  };

  const handleReset = () => {
    setFromDate(defaultFromDate);
    setToDate(defaultToDate);
    setFromNo("1");
    setToNo("100");
    setFundId("ALL");
    setContractorId("ALL");
    setEs("ALL");
    setSelectedDept(null);
    setContractors([]);
    setEsList([]);
    setShowReport(false);
    setReportData([]);
    loadFilterOptions();
  };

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
  const handleViewReport = async (deptArg?: { id: string; name: string }) => {
    const dept = deptArg || selectedDept;
    if (!dept) {
      toast.error("Please select a cost center first.");
      return;
    }
    if (!fromDate || !toDate) {
      toast.error("Please select both Date From and Date To.");
      return;
    }
    if (new Date(toDate) < new Date(fromDate)) {
      toast.error("Date To cannot be earlier than Date From.");
      return;
    }

    const trimmedFrom = fromNo.trim();
    const trimmedTo = toNo.trim();
    const parsedFromNo = Number(trimmedFrom);
    const parsedToNo = Number(trimmedTo);

    if (trimmedFrom === "" || isNaN(parsedFromNo)) {
      toast.error("Please enter a valid From No (%).");
      return;
    }
    if (trimmedTo === "" || isNaN(parsedToNo)) {
      toast.error("Please enter a valid To No (%).");
      return;
    }
    if (parsedToNo < parsedFromNo) {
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
        fromDate: fromDate.replace(/-/g, "/"),
        toDate: toDate.replace(/-/g, "/"),
        fromNo: String(parsedFromNo),
        toNo: String(parsedToNo),
      });
      if (fundId && fundId !== "ALL") params.set("fundId", fundId);
      if (contractorId && contractorId !== "ALL") params.set("contractorId", contractorId);
      if (es && es !== "ALL") params.set("es", es);

      const res = await fetch(`/misapi/api/jobprogresswithinperiod?${params.toString()}`, {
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

      const items: JobProgressWithinPeriodItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No job progress records found for the selected criteria.");
        setShowReport(false);
        return;
      }

      setReportData(items);
      setReportMeta({
        fromDate,
        toDate,
        fromNo: String(parsedFromNo),
        toNo: String(parsedToNo),
        fundId: fundId || "ALL",
        contractorId: contractorId || "ALL",
        es: es || "ALL",
      });

      const dbName = items.find((i) => i.CctName)?.CctName;
      if (dbName && !dept.name) setSelectedDept({ id: dept.id, name: dbName });

      toast.success("Report loaded successfully");
    } catch (err: any) {
      const msg = err.message?.includes("Failed to fetch")
        ? "Server unreachable. Please check your connection."
        : err.message || "Unknown error";
      toast.error("Failed to load report: " + msg);
      setShowReport(false);
    } finally {
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
  };

  const reportTitle = `Progress of Jobs From ${reportMeta.fromDate} To ${reportMeta.toDate}`;
  const progressSubtitle = `Progress From : ${reportMeta.fromNo} %   To : ${reportMeta.toNo} %`;
  const filterSubtitle = `Fund ID : ${reportMeta.fundId}   |   Contractor ID : ${reportMeta.contractorId}   |   ES : ${reportMeta.es}`;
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
      csvEscape(filterSubtitle),
      csvEscape(`Branch : ${branchLabel}`),
      "",
      HEADERS.map(csvEscape).join(","),
      ...reportData.map((it, i) => rowCells(it, i).map(csvEscape).join(",")),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Job_Progress_Within_Period_${selectedDept.id.trim()}_${reportMeta.fromDate}_to_${reportMeta.toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedDept) return;

    const cell = "padding:3px 4px; border:1px solid #9ca3af; vertical-align:top;";
    const body = reportData
      .map(
        (it, i) =>
          `<tr>${rowCells(it, i)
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

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title></title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .title { margin: 10px 8px 4px; font-weight:bold; font-size:13px; text-decoration:underline; }
    .subtitle { margin: 2px 8px 4px; text-align:center; font-size:10px; }
    .filters { margin: 0 8px 6px; text-align:center; font-size:9px; color:#374151; }
    .branch { margin: 0 8px 10px; font-size:10px; }
    table { border-collapse:collapse; width:100%; font-size:7.5px; }
    th { padding:4px; border:1px solid #9ca3af; text-align:left; font-weight:bold; background:#f3f4f6; }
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
  <div class="subtitle">${htmlEscape(progressSubtitle)}</div>
  <div class="filters">${htmlEscape(filterSubtitle)}</div>
  <div class="branch"><strong>Branch :</strong> ${htmlEscape(branchLabel)}</div>
  <table>
    <thead><tr>${HEADERS.map((h, c) => `<th style="${RIGHT_COLS.has(c) ? "text-align:right;" : ""}">${htmlEscape(h)}</th>`).join("")}</tr></thead>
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
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Job Progress with in the period</h2>

      {/* ────── Parameter Selection Controls ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>Date From:</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>Date To:</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
            />
          </div>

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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>Fund ID:</label>
            <select
              value={fundId}
              onChange={(e) => setFundId(e.target.value)}
              disabled={optionsLoading}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100"
            >
              <option value="ALL">{optionsLoading ? "Loading..." : "All Fund IDs"}</option>
              {fundIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>Contractor ID:</label>
            <select
              value={contractorId}
              onChange={(e) => setContractorId(e.target.value)}
              disabled={!selectedDept || optionsLoading}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100"
            >
              <option value="ALL">
                {!selectedDept
                  ? "Select cost center first"
                  : optionsLoading
                  ? "Loading..."
                  : "All Contractors"}
              </option>
              {contractors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={`text-xs font-bold ${maroon}`}>ES:</label>
            <select
              value={es}
              onChange={(e) => setEs(e.target.value)}
              disabled={!selectedDept || optionsLoading}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100"
            >
              <option value="ALL">
                {!selectedDept
                  ? "Select cost center first"
                  : optionsLoading
                  ? "Loading..."
                  : "All ES"}
              </option>
              {esList.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleViewReport()}
              disabled={!selectedDept || optionsLoading || reportLoading}
              className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <Eye className="w-4 h-4" /> View
            </button>
            <button
              onClick={handleReset}
              className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-md bg-white hover:bg-gray-100 text-gray-700 text-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-gray-200 text-xs">
          {selectedDept ? (
            <span className="text-gray-700">
              <strong className={maroon}>Selected Cost Centre:</strong> {branchLabel}
            </span>
          ) : (
            <span className="text-gray-500">
              Click <strong>Select</strong> on a cost center below to load Contractor ID, Fund ID, and ES options, then click <strong>View</strong>.
            </span>
          )}
        </div>
      </div>

      {/* ────── Cost Center List ────── */}
      <div className="mt-4">
        <ReusableCompanyList
          fetchItems={fetchDepartments}
          onViewItem={handleSelectDept}
          idColumnTitle="Cost Center Code"
          nameColumnTitle="Cost Center Name"
          actionButtonText="Select"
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
                <p className="text-sm text-gray-600">Fetching job progress data from server</p>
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
                <p className="text-xs text-center text-gray-600 mb-2">{filterSubtitle}</p>
                <p className="text-sm font-semibold mb-4">Branch : {branchLabel}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1250px]">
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
                        {reportData.map((it, i) => (
                          <tr
                            key={`${it.FileNo}-${it.ProjectNo}-${i}`}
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

export default JobProgressWithinPeriodReport;
