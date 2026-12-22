import { createReportCsvBlob, drawReportPdfTimestamp } from "../../utils/reportExport";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FaFileDownload, FaPrint } from "react-icons/fa";
import ReportTable from "../../components/shared/ReportTable";
import { useUser } from "../../contexts/UserContext";
import { isWithinUserScope } from "../../hooks/useReportScope";

type Province = { ProvinceCode: string; ProvinceName: string };
type Area = { AreaCode: string; AreaName: string; ProvCode: string; Region: string };

type WriteOffRecord = {
  AccountNumber: string;
  BillCycle: string | number | null;
  Tariff: string;
  CustomerName: string;
  Address: string;
  CurrentBalance: number | null;
  MeterNumbers: string;
};

type WriteOffReportRow = Omit<WriteOffRecord, "BillCycle"> & { BillMonth: string };

const columns = [
  { label: "Account Number", accessor: "AccountNumber" },
  { label: "Bill Month", accessor: "BillMonth" },
  { label: "Tariff", accessor: "Tariff" },
  { label: "Customer Name", accessor: "CustomerName" },
  { label: "Address", accessor: "Address" },
  { label: "Current Balance (Rs.)", accessor: "CurrentBalance", align: "right" as const },
  { label: "Meter Numbers", accessor: "MeterNumbers" },
] satisfies { label: string; accessor: keyof WriteOffReportRow; align?: "right" }[];

const rowsPerPage = 100;
const billMonthFormat = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const balanceFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const selectClass = "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs focus:ring-2 focus:ring-[#7A0000] disabled:bg-gray-100";

function formatBillMonth(value: WriteOffRecord["BillCycle"]): string {
  const cycle = Number(value);
  if (!Number.isSafeInteger(cycle) || cycle < 1) return "";

  // Cycle 1 is September 1988 in the CEB billing calendar.
  const month = new Date(Date.UTC(1988, 8 + cycle - 1, 1));
  return Number.isNaN(month.getTime()) ? "" : billMonthFormat.format(month);
}

async function getRows<T>(url: string, signal: AbortSignal, errorMessage: string): Promise<T[]> {
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.errorMessage || !Array.isArray(result?.data)) {
    throw new Error(result?.errorMessage || errorMessage);
  }
  return result.data;
}

export default function WriteOffRecords() {
  const { user } = useUser();
  const level = user.Level ?? 0;
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedArea, setSelectedArea] = useState("");
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [locationsError, setLocationsError] = useState("");
  const [reportError, setReportError] = useState("");
  const [records, setRecords] = useState<WriteOffReportRow[] | null>(null);
  const [page, setPage] = useState(0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState("");
  const reportRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const request = new AbortController();
    const loadLocations = async () => {
      try {
        const [provinceList, areaList] = await Promise.all([
          getRows<Province>("/misapi/api/ordinary/province", request.signal, "Unable to load provinces."),
          getRows<Area>("/misapi/api/ordinary/areas", request.signal, "Unable to load areas."),
        ]);
        if (request.signal.aborted) return;
        setProvinces(provinceList);
        setAreas(areaList);
      } catch (error) {
        if (!request.signal.aborted) setLocationsError(error instanceof Error ? error.message : "Unable to load locations.");
      } finally {
        if (!request.signal.aborted) setLoadingLocations(false);
      }
    };
    void loadLocations();
    return () => {
      request.abort();
      reportRequest.current?.abort();
    };
  }, []);

  const accessibleAreas = areas.filter((area) =>
    isWithinUserScope(user, area.AreaCode, area.ProvCode, area.Region)
  );
  const provinceOptions = provinces.filter((province) =>
    accessibleAreas.some((area) => area.ProvCode === province.ProvinceCode)
  );
  const provinceCode = level < 70 ? provinceOptions[0]?.ProvinceCode ?? "" : selectedProvince;
  const areaOptions = accessibleAreas.filter((area) => area.ProvCode === provinceCode);
  const areaCode = level < 60 ? areaOptions[0]?.AreaCode ?? "" : selectedArea;
  const area = areaOptions.find((option) => option.AreaCode === areaCode);
  const selectedLocation = `${provinceOptions.find((option) => option.ProvinceCode === provinceCode)?.ProvinceName ?? ""} | ${area?.AreaCode} - ${area?.AreaName}`;
  const pageCount = Math.ceil((records?.length ?? 0) / rowsPerPage);

  const generateReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!area || loadingReport) return;

    const request = new AbortController();
    reportRequest.current = request;
    setLoadingReport(true);
    setReportError("");
    setRecords(null);
    setPage(0);
    try {
      const rows = await getRows<WriteOffRecord>(
        `/misapi/api/customerdetails/write-off-records?areaCode=${encodeURIComponent(area.AreaCode)}`,
        request.signal,
        "Unable to load write-off records."
      );
      if (!request.signal.aborted) {
        setRecords(rows.map(({ BillCycle, ...record }) => ({
          ...record,
          BillMonth: formatBillMonth(BillCycle),
        })));
      }
    } catch (error) {
      if (!request.signal.aborted) setReportError(error instanceof Error ? error.message : "Unable to load write-off records.");
    } finally {
      if (!request.signal.aborted) setLoadingReport(false);
    }
  };

  const exportRows = (rows: WriteOffReportRow[]) => rows.map((row) => columns.map(({ accessor }) => {
    const value = row[accessor];
    return typeof value === "number" ? value.toFixed(2) : value ?? "";
  }));

  const downloadCsv = () => {
    if (!records?.length) return;
    const csv = [columns.map(({ label }) => label), ...exportRows(records)]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(createReportCsvBlob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Write_Off_Records_${areaCode}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = async () => {
    if (!records?.length || exportingPdf) return;
    setExportingPdf(true);
    setExportError("");
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const pdf = new jsPDF({ orientation: "landscape" });
      drawReportPdfTimestamp(pdf);
      pdf.setTextColor(122, 0, 0);
      pdf.text("Write Off Records", 14, 14);
      pdf.setTextColor(60, 60, 60);
      pdf.setFontSize(10);
      pdf.text(selectedLocation, 14, 21);
      autoTable(pdf, {
        startY: 27,
        head: [columns.map(({ label }) => label)],
        body: exportRows(records),
        styles: { fontSize: 7 },
        headStyles: { fillColor: [122, 0, 0] },
        columnStyles: { 5: { halign: "right" } },
      });
      pdf.save(`Write_Off_Records_${areaCode}.pdf`);
    } catch {
      setExportError("Unable to generate the PDF. Please try again.");
    } finally {
      setExportingPdf(false);
    }
  };

  if (records && area) {
    const firstRow = page * rowsPerPage;
    const lastRow = Math.min(firstRow + rowsPerPage, records.length);
    return (
      <div className="mx-auto max-w-7xl rounded-xl border border-gray-200 bg-white p-4 shadow">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#7A0000]">Write Off Records Report</h2>
            <p className="mt-1 text-sm text-gray-600">{selectedLocation}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadCsv} disabled={!records.length}
              className="flex items-center gap-1 rounded-md border border-blue-400 px-3 py-1.5 text-xs text-blue-700 hover:bg-blue-50 disabled:opacity-50">
              <FaFileDownload aria-hidden="true" /> CSV
            </button>
            <button type="button" onClick={downloadPdf} disabled={!records.length || exportingPdf}
              className="flex items-center gap-1 rounded-md border border-green-400 px-3 py-1.5 text-xs text-green-700 hover:bg-green-50 disabled:opacity-50">
              <FaPrint aria-hidden="true" /> {exportingPdf ? "Generating PDF…" : "PDF"}
            </button>
            <button type="button" onClick={() => { setRecords(null); setExportError(""); }}
              className="rounded-md bg-[#7A0000] px-4 py-1.5 text-xs text-white hover:bg-[#A52A2A]">
              Back to Form
            </button>
          </div>
        </div>
        {exportError && <p role="alert" className="mb-3 text-sm text-red-700">{exportError}</p>}
        <div className="max-h-[65vh] overflow-auto rounded-lg border border-gray-300">
          <ReportTable columns={columns} data={records.slice(firstRow, lastRow).map((record) => ({
            ...record,
            CurrentBalance: record.CurrentBalance == null ? "" : balanceFormat.format(record.CurrentBalance),
          }))} emptyMessage="No write-off records were found for the selected area." />
        </div>
        {pageCount > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
            <span>{(firstRow + 1).toLocaleString()}–{lastRow.toLocaleString()} of {records.length.toLocaleString()} records</span>
            {pageCount > 1 && (
              <div className="flex items-center gap-2">
                <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}
                  className="rounded border border-gray-300 px-3 py-1 disabled:opacity-50">Previous</button>
                <span>Page {page + 1} of {pageCount}</span>
                <button type="button" disabled={page + 1 === pageCount} onClick={() => setPage(page + 1)}
                  className="rounded border border-gray-300 px-3 py-1 disabled:opacity-50">Next</button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl rounded-xl border border-gray-200 bg-white p-4 text-sm shadow">
      <h2 className="mb-6 text-xl font-bold text-[#7A0000]">Write Off Records</h2>
      <form onSubmit={generateReport} className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="write-off-province" className="mb-1 block text-xs font-medium text-[#7A0000]">Province</label>
          <select id="write-off-province" value={provinceCode} className={selectClass}
            disabled={loadingLocations || loadingReport || level < 70 || provinceOptions.length === 0}
            onChange={(event) => {
              setSelectedProvince(event.target.value);
              setSelectedArea("");
              setRecords(null);
              setReportError("");
            }}>
            <option value="">{loadingLocations ? "Loading provinces…" : "Select Province"}</option>
            {provinceOptions.map((option) => <option key={option.ProvinceCode} value={option.ProvinceCode}>{option.ProvinceName}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="write-off-area" className="mb-1 block text-xs font-medium text-[#7A0000]">Area</label>
          <select id="write-off-area" value={areaCode} className={selectClass}
            disabled={loadingLocations || loadingReport || level < 60 || areaOptions.length === 0}
            onChange={(event) => {
              setSelectedArea(event.target.value);
              setRecords(null);
              setReportError("");
            }}>
            <option value="">Select Area</option>
            {areaOptions.map((option) => <option key={option.AreaCode} value={option.AreaCode}>{option.AreaCode} - {option.AreaName}</option>)}
          </select>
        </div>
        <div className="mt-2 flex justify-end md:col-span-2">
          <button type="submit" disabled={!area || loadingReport}
            className="rounded-md bg-gradient-to-r from-[#7A0000] to-[#A52A2A] px-6 py-2 font-medium text-white shadow hover:opacity-90 disabled:opacity-60">
            {loadingReport ? "Generating…" : "Generate Report"}
          </button>
        </div>
      </form>
      {(locationsError || reportError) && (
        <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{locationsError || reportError}</p>
      )}
      {!loadingLocations && !locationsError && provinceOptions.length === 0 && (
        <p className="mt-4 text-sm text-gray-600">No report areas are available for your account.</p>
      )}
    </div>
  );
}
