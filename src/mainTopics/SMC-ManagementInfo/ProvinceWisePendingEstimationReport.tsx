// ProvinceWisePendingEstimationReport.tsx
// Report: SMC - Management Information \ Province wise Pending Estimation
import React, { useState, useEffect, useCallback } from "react";
import { Download, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";

interface ApplicationTypeOption {
  Code: string;
  Description: string;
}

interface ProvincePendingEstimationItem {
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

const HEADERS = [
  "No",
  "Dept ID",
  "Application Type",
  "Application Sub Type",
  "Application ID",
  "Application No",
  "Applicant Name",
  "Applicant Address",
  "Submit Date",
  "Status",
  "Tariff",
  "Phase",
  "Connection Type",
];

const CENTER_COLS = new Set([0, 1, 2, 8, 9, 10, 11, 12]);
const MONO_COLS = new Set([1, 4, 5, 8]);
const ALL_TYPES_VALUE = "";

/* ────── Helpers ────── */
const formatDate = (dateStr: string | null | undefined): string => {
  if (!dateStr?.trim()) return "";
  const dt = dateStr.trim();
  if (dt.includes("T")) return dt.split("T")[0].replace(/-/g, "/");
  if (/^\d{8}$/.test(dt)) return `${dt.slice(0, 4)}/${dt.slice(4, 6)}/${dt.slice(6)}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dt)) return dt.replace(/-/g, "/");
  return dt;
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

const normalizeAppType = (row: Record<string, any>): ApplicationTypeOption => {
  const pick = (keys: string[]): string => {
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== null) return String(row[k]).trim();
    }
    return "";
  };
  const code = pick([
    "APPTYPE",
    "AppType",
    "Apptype",
    "APPLICATION_TYPE",
    "CODE",
    "Code",
    "ID",
  ]);
  const description = pick([
    "DESCRIPTION",
    "Description",
    "DESCR",
    "TYPE_DESCR",
    "NAME",
  ]);
  return {
    Code: code || Object.values(row)[0]?.toString().trim() || "",
    Description: description || Object.values(row)[1]?.toString().trim() || code,
  };
};

const rowCells = (it: ProvincePendingEstimationItem, index: number): string[] => [
  String(index + 1),
  it.DeptId ?? "",
  it.ApplicationType ?? "",
  it.ApplicationSubType ?? "",
  it.ApplicationId ?? "",
  it.ApplicationNo ?? "",
  it.Name ?? "",
  it.CusAddress ?? "",
  formatDate(it.SubmitDate),
  it.Status ?? "",
  it.TariffCode ?? "",
  it.Phase ?? "",
  it.ConnectionType ?? "",
];

const ProvinceWisePendingEstimationReport: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const today = new Date();
  const [fromDate, setFromDate] = useState(toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [toDate, setToDate] = useState(toIsoDate(today));

  const [appTypes, setAppTypes] = useState<ApplicationTypeOption[]>([]);
  const [appTypesLoading, setAppTypesLoading] = useState(true);
  const [appType, setAppType] = useState(ALL_TYPES_VALUE);

  const [selectedProvince, setSelectedProvince] = useState<{ id: string; name: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<ProvincePendingEstimationItem[]>([]);
  const [reportMeta, setReportMeta] = useState({
    from: fromDate,
    to: toDate,
    appType: ALL_TYPES_VALUE,
    appTypeLabel: "All Types",
  });

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ────── Load Application Types (SELECT * FROM APPLICATIONTYPES WHERE sys_type='SMC') ────── */
  useEffect(() => {
    const fetchAppTypes = async () => {
      setAppTypesLoading(true);
      try {
        const res = await fetch("/misapi/api/provincewisependingestimation/apptypes", {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json?.errorMessage) {
          throw new Error(json.errorDetails || json.errorMessage);
        }
        const raw = Array.isArray(json) ? json : json.data || [];
        const types: ApplicationTypeOption[] = raw
          .map((r: any) => normalizeAppType(r))
          .filter((t: ApplicationTypeOption) => t.Code !== "");
        setAppTypes(types);
        if (types.length > 0) setAppType(types[0].Code);
      } catch (e: any) {
        toast.error(e.message || "Failed to load application types.");
      } finally {
        setAppTypesLoading(false);
      }
    };

    fetchAppTypes();
  }, []);

  /* ────── Fetch Province List ────── */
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
        id: c.CompId?.toString().trim() || "",
        name: c.CompName?.toString().trim() || "",
      }));
    } catch (e: any) {
      toast.error(e.message || "Failed to load provinces");
      return [];
    }
  }, [epfNo]);

  /* ────── Fetch Report Data ────── */
  const handleViewReport = async (province: { id: string; name: string }) => {
    if (!fromDate || !toDate) {
      toast.error("Please select both From Date and To Date.");
      return;
    }
    if (new Date(toDate) < new Date(fromDate)) {
      toast.error("To Date cannot be earlier than From Date.");
      return;
    }

    const selectedOption = appTypes.find((t) => t.Code === appType);
    const currentAppTypeLabel =
      appType === ALL_TYPES_VALUE
        ? "All Types"
        : selectedOption?.Description
        ? `${selectedOption.Code} - ${selectedOption.Description}`
        : appType;

    setSelectedProvince(province);
    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({
        compId: province.id.trim(),
        fromDate: fromDate.replace(/-/g, "/"),
        toDate: toDate.replace(/-/g, "/"),
      });
      if (appType) {
        params.set("appType", appType);
      }

      const res = await fetch(`/misapi/api/provincewisependingestimation/report?${params.toString()}`, {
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

      const items: ProvincePendingEstimationItem[] = Array.isArray(json) ? json : json.data || [];
      if (items.length === 0) {
        toast.warn("No pending estimation records found for the selected criteria.");
        setShowReport(false);
        setSelectedProvince(null);
        return;
      }

      setReportData(items);
      setReportMeta({
        from: fromDate,
        to: toDate,
        appType,
        appTypeLabel: currentAppTypeLabel,
      });

      const dbCompName = items.find((i) => i.CompName)?.CompName;
      if (dbCompName && !province.name) {
        setSelectedProvince({ id: province.id, name: dbCompName });
      }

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

  const reportTitle = `Province Wise Pending Estimation - From ${reportMeta.from} To ${reportMeta.to}`;
  const provinceLabel = selectedProvince
    ? `${selectedProvince.id.trim()}${selectedProvince.name ? ` / ${selectedProvince.name}` : ""}`
    : "";

  /* ────── CSV Download ────── */
  const handleDownloadCSV = () => {
    if (reportData.length === 0 || !selectedProvince) {
      toast.error("No report data available to download as CSV.");
      return;
    }

    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(`Branch (Province) : ${provinceLabel}`),
      csvEscape(`Application Type : ${reportMeta.appTypeLabel}`),
      "",
      HEADERS.map(csvEscape).join(","),
      ...reportData.map((it, i) => rowCells(it, i).map(csvEscape).join(",")),
      "",
      `Total No of Records,${reportData.length}`,
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Province_Wise_Pending_Estimation_${selectedProvince.id.trim()}_${reportMeta.from}_to_${reportMeta.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF Print ────── */
  const printPDF = () => {
    if (reportData.length === 0 || !selectedProvince) return;

    const cell = "padding:3px 4px; border:1px solid #9ca3af; vertical-align:top;";
    const body = reportData
      .map(
        (it, i) =>
          `<tr>${rowCells(it, i)
            .map(
              (v, c) =>
                `<td style="${cell}${CENTER_COLS.has(c) ? " text-align:center;" : ""}${
                  MONO_COLS.has(c) ? " white-space:nowrap; font-family:monospace;" : ""
                }">${htmlEscape(v)}</td>`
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
    .subtitle { margin: 0 8px 3px; text-align:center; font-weight:bold; font-size:10px; }
    .meta { margin: 0 8px 12px; text-align:center; font-size:9px; color:#374151; }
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
  <div class="subtitle">Branch (Province) : ${htmlEscape(provinceLabel)}</div>
  <div class="meta">Application Type : ${htmlEscape(reportMeta.appTypeLabel)}</div>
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

  return (
    <div className="max-w-[95%] mx-auto p-4 bg-white rounded-xl shadow border border-gray-200 font-sans">
      <h2 className={`text-lg md:text-xl font-bold mb-6 ${maroon}`}>Province Wise Pending Estimation</h2>

      {/* ────── Parameter Selection Controls ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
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
            <label className={`text-xs font-bold ${maroon}`}>Application Type:</label>
            <select
              value={appType}
              onChange={(e) => setAppType(e.target.value)}
              disabled={appTypesLoading}
              className="pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:opacity-50"
            >
              <option value={ALL_TYPES_VALUE}>{appTypesLoading ? "Loading..." : "All Types"}</option>
              {appTypes.map((t) => (
                <option key={t.Code} value={t.Code}>
                  {t.Description ? `${t.Code} - ${t.Description}` : t.Code}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ────── Branch (Province) List ────── */}
      <div className="mt-4">
        <ReusableCompanyList
          fetchItems={fetchProvinces}
          onViewItem={(province: { id: string; name: string }) => handleViewReport(province)}
          idColumnTitle="Province Code"
          nameColumnTitle="Province Name"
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
                <p className="text-sm text-gray-600">Fetching province wise pending estimation records from server</p>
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
                <p className="text-sm font-semibold text-center">Branch (Province) : {provinceLabel}</p>
                <p className="text-xs text-gray-600 text-center mb-4">Application Type : {reportMeta.appTypeLabel}</p>

                <div className="mx-2 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <div className="min-w-[1200px]">
                    <table className="w-full text-xs border-collapse">
                      <thead className={`${maroonGrad} text-white sticky top-0`}>
                        <tr>
                          {HEADERS.map((h, c) => (
                            <th
                              key={h}
                              className={`px-2 py-2 border border-gray-300 ${
                                CENTER_COLS.has(c) ? "text-center" : "text-left"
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
                            key={`${it.DeptId}-${it.ApplicationNo}-${i}`}
                            className={i % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                          >
                            {rowCells(it, i).map((v, c) => (
                              <td
                                key={c}
                                className={`px-2 py-1 border border-gray-300 align-top ${
                                  CENTER_COLS.has(c) ? "text-center" : ""
                                } ${MONO_COLS.has(c) ? "font-mono whitespace-nowrap" : ""}`}
                              >
                                {v}
                              </td>
                            ))}
                          </tr>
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

export default ProvinceWisePendingEstimationReport;
