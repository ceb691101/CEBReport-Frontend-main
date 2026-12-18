import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import { useEffect, useState } from "react";
import { FaFileDownload, FaPrint } from "react-icons/fa";
import type { BillCycleOption, Division, Province } from "../../components/mainTopics/PUCSLSolarConnection/pucslTypes";
import { fetchWithErrorHandling, journalUnitsNote } from "../../components/mainTopics/PUCSLSolarConnection/pucslUtils";

type ReportCategory = "Province" | "Division" | "Entire CEB";
interface LocationOption { code: string; label: string; }
interface ApiResponse<T> { data?: T | null; errorMessage?: string | null; }
interface BillCycleData { MaxBillCycle?: string; BillCycles?: string[]; ErrorMessage?: string | null; }
interface ReportRow {
  TariffCategory: string;
  Year: string;
  Month: string;
  TransactionAmount: number | null;
  Units: number | null;
  EntriesWithoutRate?: number;
}
interface ReportData { BillCycle: string; Rows: ReportRow[]; TotalTransactionAmount: number; TotalUnits: number; }
interface ReportResponse { data?: ReportData | null; errorMessage?: string | null; Message?: string; }
const solarTypes = ["Net Accounting", "Net Plus", "Net Plus Plus"];

const selectClass = "w-full px-2 py-1.5 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-[#7A0000] focus:border-transparent disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-200 disabled:cursor-not-allowed";
const labelClass = (disabled = false) => `text-xs font-medium mb-1 ${disabled ? "text-gray-400" : "text-[#7A0000]"}`;

const SolarJournalsRetailFormat2 = () => {
  const [category, setCategory] = useState<ReportCategory>("Province");
  const [locationCode, setLocationCode] = useState("");
  const [billCycle, setBillCycle] = useState("");
  const [solarType, setSolarType] = useState("");
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [billCycles, setBillCycles] = useState<BillCycleOption[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [cyclesLoading, setCyclesLoading] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [cycleError, setCycleError] = useState<string | null>(null);
  const [locationAttempt, setLocationAttempt] = useState(0);
  const [cycleAttempt, setCycleAttempt] = useState(0);
  const [report, setReport] = useState<ReportData | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [selectionLabel, setSelectionLabel] = useState("");

  useEffect(() => {
    let active = true;
    const loadBillCycles = async () => {
      setCyclesLoading(true);
      setCycleError(null);
      setBillCycles([]);
      try {
        let response: ApiResponse<BillCycleData>;
        try {
          response = await fetchWithErrorHandling("/misapi/api/pucsl/solarJournalsRetailFormat2/billcycles");
        } catch {
          // Use the shared cycles endpoint while the Format 2 API is being deployed.
          response = await fetchWithErrorHandling("/misapi/api/ordinary/areas/billcycle/min");
        }
        const error = response.errorMessage || response.data?.ErrorMessage;
        if (error) throw new Error(error);
        const maxCycle = Number(response.data?.MaxBillCycle);
        const cycles = response.data?.BillCycles;
        if (!Number.isInteger(maxCycle) || maxCycle <= 0 || !Array.isArray(cycles) || !cycles.length) throw new Error("No bill cycles are available.");
        if (active) setBillCycles(cycles.map((cycle, index) => ({
          code: String(maxCycle - index),
          display: `${maxCycle - index} - ${cycle}`,
        })));
      } catch (error) {
        if (active) setCycleError(error instanceof Error ? error.message : "Failed to load bill cycles.");
      } finally {
        if (active) setCyclesLoading(false);
      }
    };
    void loadBillCycles();
    return () => { active = false; };
  }, [cycleAttempt]);

  useEffect(() => {
    let active = true;
    setLocations([]);
    setLocationError(null);
    if (category === "Entire CEB") {
      setLocationsLoading(false);
      return;
    }
    const loadLocations = async () => {
      setLocationsLoading(true);
      try {
        let options: LocationOption[];
        if (category === "Province") {
          const response: ApiResponse<Province[]> = await fetchWithErrorHandling("/misapi/api/ordinary/province");
          const error = response.errorMessage || response.data?.find((row) => row.ErrorMessage)?.ErrorMessage;
          if (error) throw new Error(error);
          if (!Array.isArray(response.data)) throw new Error("Unable to load provinces.");
          options = response.data.map((row) => ({ code: row.ProvinceCode, label: `${row.ProvinceCode} - ${row.ProvinceName}` }));
        } else {
          const response: ApiResponse<Division[]> = await fetchWithErrorHandling("/misapi/api/ordinary/region");
          const error = response.errorMessage || response.data?.find((row) => row.ErrorMessage)?.ErrorMessage;
          if (error) throw new Error(error);
          if (!Array.isArray(response.data)) throw new Error("Unable to load divisions.");
          options = response.data.map((row) => ({ code: row.RegionCode, label: row.RegionCode }));
        }
        options = options.filter((option) => option.code).sort((a, b) => a.label.localeCompare(b.label));
        if (!options.length) throw new Error(`No ${category.toLowerCase()} choices are available.`);
        if (active) setLocations(options);
      } catch (error) {
        if (active) setLocationError(error instanceof Error ? error.message : "Failed to load locations.");
      } finally {
        if (active) setLocationsLoading(false);
      }
    };
    void loadLocations();
    return () => { active = false; };
  }, [category, locationAttempt]);

  const locationReady = category === "Entire CEB" ||
    (!locationsLoading && !locationError && locations.some((location) => location.code === locationCode));
  const cycleDisabled = !locationReady || cyclesLoading || !!cycleError;
  const solarDisabled = cycleDisabled || !billCycles.some((cycle) => cycle.code === billCycle);

  const generateReport = async () => {
    if (!locationReady || !billCycles.some((cycle) => cycle.code === billCycle) || !solarTypes.includes(solarType) || reportLoading) return;
    setReport(null);
    setReportError(null);
    setReportLoading(true);
    try {
      const response = await fetch("/misapi/api/pucsl/solarJournalsRetailFormat2", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          reportCategory: category === "Division" ? "Division" : category,
          locationCode: category === "Entire CEB" ? "" : locationCode,
          billCycle,
          solarType: solarType === "Net Accounting" ? "NetAccounting" : solarType === "Net Plus" ? "NetPlus" : "NetPlusPlus",
        }),
      });
      const responseText = await response.text();
      if (!responseText.trim()) {
        throw new Error(response.ok
          ? "The report service returned an empty response. Check that the Format 2 API is running and try again."
          : `Failed to generate report (HTTP ${response.status}). Check that the Format 2 API is running.`);
      }
      let result: ReportResponse;
      try {
        result = JSON.parse(responseText) as ReportResponse;
      } catch {
        const detail = responseText.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
        throw new Error(response.ok
          ? `The report service returned an invalid response${detail ? `: ${detail}` : "."}`
          : `Failed to generate report (HTTP ${response.status})${detail ? `: ${detail}` : "."}`);
      }
      if (!response.ok || result.errorMessage || !result.data || !Array.isArray(result.data.Rows)) {
        throw new Error(result.errorMessage || result.Message || `Failed to generate report (HTTP ${response.status}).`);
      }
      setReport(result.data);
      const location = category === "Entire CEB" ? category : `${category}: ${locations.find((option) => option.code === locationCode)?.label ?? locationCode}`;
      setSelectionLabel(`${location} | Bill Cycle: ${billCycles.find((cycle) => cycle.code === billCycle)?.display ?? billCycle} | ${solarType}`);
    } catch (error) {
      setReportError(error instanceof Error ? error.message : "Failed to generate report.");
    } finally {
      setReportLoading(false);
    }
  };

  const unitsNote = journalUnitsNote(report?.Rows.reduce((count, row) => count + (row.EntriesWithoutRate ?? 0), 0) ?? 0);

  const downloadCsv = () => {
    if (!report) return;
    const rows = [
      ["Solar Journals - Retail (Format 2)"], [selectionLabel], ...(unitsNote ? [[unitsNote]] : []), [],
      ["Tariff Category", "Year", "Month", "Transaction Amount (Rs.)", "Units"],
      ...report.Rows.map((row) => [row.TariffCategory, row.Year, row.Month, (row.TransactionAmount ?? 0).toFixed(2), (row.Units ?? 0).toFixed(0)]),
      ["Total", "", "", report.TotalTransactionAmount.toFixed(2), report.TotalUnits.toFixed(0)],
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(createReportCsvBlob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Solar_Journals_Retail_Format_2_${billCycle}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const printReport = () => {
    if (!report) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) { setReportError("Please allow pop-ups to print or save the report as PDF."); return; }
    const escape = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
    const body = report.Rows.map((row) => `<tr><td>${escape(row.TariffCategory)}</td><td>${escape(row.Year)}</td><td>${escape(row.Month)}</td><td>${(row.TransactionAmount ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td>${(row.Units ?? 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}</td></tr>`).join("");
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Solar Journals - Retail (Format 2)</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px Arial,sans-serif;color:#222}h1{color:#7a0000;font-size:18px}p{color:#555}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:right}th{background:#f1f5f9}th:first-child,td:first-child{text-align:left}tfoot{font-weight:bold}tr{break-inside:avoid}</style></head><body><h1>Solar Journals - Retail (Format 2)</h1><p>${escape(selectionLabel)}</p><table><thead><tr><th>Tariff Category</th><th>Year</th><th>Month</th><th>Transaction Amount (Rs.)</th><th>Units</th></tr></thead><tbody>${body}</tbody><tfoot><tr><td colspan="3">Total</td><td>${report.TotalTransactionAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td>${report.TotalUnits.toLocaleString("en-US", { maximumFractionDigits: 0 })}</td></tr></tfoot></table>${unitsNote ? `<p>${escape(unitsNote)}</p>` : ""}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printReportWindow(printWindow);
  };

  return (
    <section aria-label="Solar Journals - Retail (Format 2)" className="p-6 bg-white rounded-lg shadow-md">
      {!report && <h2 className="text-xl font-bold mb-6 text-[#7A0000]">Solar Journals - Retail (Format 2)</h2>}
      {!report && <>
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col">
            <label htmlFor="retail-format-2-category" className={labelClass()}>Select Report Category:</label>
            <select
              id="retail-format-2-category"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value as ReportCategory);
                setLocationCode("");
                setBillCycle("");
                setSolarType("");
                setReportError(null);
              }}
              className={selectClass}
            >
              <option value="Province">Province</option>
              <option value="Division">Division</option>
              <option value="Entire CEB">Entire CEB</option>
            </select>
          </div>
          {category !== "Entire CEB" && (
            <div className="flex flex-col">
              <label htmlFor="retail-format-2-location" className={labelClass()}>Select {category}:</label>
              <select
                id="retail-format-2-location"
                value={locationCode}
                onChange={(event) => {
                  setLocationCode(event.target.value);
                  setBillCycle("");
                  setSolarType("");
                  setReportError(null);
                }}
                disabled={locationsLoading || !!locationError}
                aria-describedby={locationError ? "retail-format-2-location-error" : undefined}
                className={selectClass}
              >
                <option value="">{locationsLoading ? "Loading locations..." : `Select ${category}`}</option>
                {locations.map((location) => <option key={location.code} value={location.code}>{location.label}</option>)}
              </select>
              {locationError && (
                <div id="retail-format-2-location-error" role="alert" className="mt-2 text-xs text-red-700">
                  <p>{locationError}</p>
                  <button type="button" onClick={() => setLocationAttempt((attempt) => attempt + 1)} className="mt-1 underline font-medium">Retry loading locations</button>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col">
            <label htmlFor="retail-format-2-bill-cycle" className={labelClass(cycleDisabled)}>Select Bill Cycle:</label>
            <select
              id="retail-format-2-bill-cycle"
              value={billCycle}
              onChange={(event) => { setBillCycle(event.target.value); setSolarType(""); }}
              disabled={cycleDisabled}
              aria-describedby={cycleError ? "retail-format-2-cycle-error" : undefined}
              className={selectClass}
            >
              <option value="">{cyclesLoading ? "Loading bill cycles..." : "Select Bill Cycle"}</option>
              {billCycles.map((cycle) => <option key={cycle.code} value={cycle.code}>{cycle.display}</option>)}
            </select>
            {cycleError && (
              <div id="retail-format-2-cycle-error" role="alert" className="mt-2 text-xs text-red-700">
                <p>{cycleError}</p>
                <button type="button" onClick={() => setCycleAttempt((attempt) => attempt + 1)} className="mt-1 underline font-medium">Retry loading bill cycles</button>
              </div>
            )}
          </div>
          <div className="flex flex-col">
            <label htmlFor="retail-format-2-solar-type" className={labelClass(solarDisabled)}>Select Solar Type:</label>
            <select id="retail-format-2-solar-type" value={solarType} onChange={(event) => { setSolarType(event.target.value); setReportError(null); }} disabled={solarDisabled} className={selectClass}>
              <option value="">Select Solar Type</option>
              <option value="Net Accounting">Net Accounting</option>
              <option value="Net Plus">Net Plus</option>
              <option value="Net Plus Plus">Net Plus Plus</option>
            </select>
          </div>
        </div>
      </div>
      <div className="mt-6 flex justify-end">
        <button type="button" onClick={() => void generateReport()} disabled={solarDisabled || !solarTypes.includes(solarType) || reportLoading} className="px-6 py-2 rounded-md font-medium shadow text-white bg-gradient-to-r from-[#7A0000] to-[#A52A2A] enabled:hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed">
          {reportLoading ? "Generating..." : "Generate Report"}
        </button>
      </div>
      {reportError && <p role="alert" className="mt-4 text-sm text-red-700">{reportError}</p>}
      </>}
      {report && <section aria-label="Solar Journals Format 2 results">
        <div className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div><h2 className="text-xl font-bold text-[#7A0000]">Solar Journals - Retail (Format 2) Report</h2><p className="text-xs text-gray-600">{selectionLabel}</p></div>
          <div className="flex gap-2">
            <button type="button" onClick={downloadCsv} disabled={!report.Rows.length} className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 rounded-md text-xs disabled:opacity-50"><FaFileDownload /> CSV</button>
            <button type="button" onClick={printReport} disabled={!report.Rows.length} className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 rounded-md text-xs disabled:opacity-50"><FaPrint /> PDF</button>
            <button type="button" onClick={() => { setReport(null); setReportError(null); }} className="px-4 py-1.5 bg-[#7A0000] text-xs rounded-md text-white">Back to Form</button>
          </div>
        </div>
        {report.Rows.length === 0 ? (
          <p role="status" className="text-gray-600">No tariff categories are configured.</p>
        ) : (
          <div className="w-fit max-w-full overflow-x-auto rounded-md border border-gray-200">
            <table className="w-max border-collapse whitespace-nowrap text-xs">
              <thead className="bg-gray-100">
                <tr>
                  <th scope="col" className="border border-gray-300 px-2 py-1.5 text-left">Tariff Category</th>
                  <th scope="col" className="border border-gray-300 px-2 py-1.5 text-center">Year</th>
                  <th scope="col" className="border border-gray-300 px-2 py-1.5 text-center">Month</th>
                  <th scope="col" className="border border-gray-300 px-2 py-1.5 text-right">Transaction Amount (Rs.)</th>
                  <th scope="col" className="border border-gray-300 px-2 py-1.5 text-right">Units</th>
                </tr>
              </thead>
              <tbody>
                {report.Rows.map((row, index) => (
                  <tr key={`${row.TariffCategory}-${row.Year}-${row.Month}-${index}`} className="even:bg-gray-50">
                    <td className="border border-gray-300 px-2 py-1.5">{row.TariffCategory}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-center">{row.Year}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-center">{row.Month}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                      {(row.TransactionAmount ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                      {(row.Units ?? 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-200 font-semibold">
                <tr>
                  <th scope="row" colSpan={3} className="border border-gray-300 px-2 py-1.5 text-right">Total:</th>
                  <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                    {report.TotalTransactionAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                    {report.TotalUnits.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {unitsNote && <p className="mt-3 text-sm text-gray-700">{unitsNote}</p>}
      </section>}
    </section>
  );
};

export default SolarJournalsRetailFormat2;
