import React, { useState, useEffect, useRef } from "react";
import { FaFileDownload, FaPrint } from "react-icons/fa";

import {
    BillCycleOption, Province, Division,
    TotalSolarCustomersResponse,
    RawDataForSolarResponse, NetMeteringResponse,
} from "../../components/mainTopics/PUCSLSolarConnection/pucslTypes.ts";
import { FixedSolarTestingModel, VariableSolarTestingModel } from "../../components/mainTopics/PUCSLSolarConnection/pucslTestingTypes.ts";
import {
    ALL_SOLAR_TYPES_SUPPORTED_REPORTS,
    NET_METERING_SUPPORTED_REPORTS, NO_SOLAR_TYPE_REPORTS,
    getReportTitle, getSolarTypeValue, getReportCategoryValue,
    fetchWithErrorHandling, buildAndDownloadCSV, buildTotalSolarCSV,
    buildRawDataForSolarCSV, buildNetMeteringCSV, printReportPDF,
    journalTotalColumns, journalUnitsNote, sumJournalColumns,
} from "../../components/mainTopics/PUCSLSolarConnection/pucslUtils.ts";
import FixedSolarTable from "../../components/mainTopics/PUCSLSolarConnection/FixedSolarTestingTable.tsx";
import VariableSolarTable, { VariableCapacityGroupKey } from "../../components/mainTopics/PUCSLSolarConnection/VariableSolarTestingTable.tsx";
import TotalSolarCustomersTable from "../../components/mainTopics/PUCSLSolarConnection/TotalSolarCustomersTable.tsx";
import RawDataForSolarTable from "../../components/mainTopics/PUCSLSolarConnection/RawDataForSolarTable.tsx";
import NetMeteringTable from "../../components/mainTopics/PUCSLSolarConnection/NetMeteringTable.tsx";

// ── Constants ─────────────────────────────────────────────────────────────────

const MAROON = "text-[#7A0000]";
const MAROON_GRAD = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
export const DIFFERENT_SOLAR_SUMMARY_REPORT = "SolarConnectionSummaryDifferent";
const DIFFERENT_SOLAR_SUMMARY_TITLE = "Solar Connection Summary (Different)";
// RepIdNo 257 shows the four capacity bands of the original Variable report (no Aggregator).
const DIFFERENT_VARIABLE_GROUPS: VariableCapacityGroupKey[] = ["0To20", "20To100", "100To500", "Above500"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Display for the cycle after `display` ("456 - Aug 26" -> "457 - Sep 26"), used when that
// cycle is not yet in the bill cycle list. Falls back to the cycle code alone.
const nextCycleDisplay = (code: string, display: string): string => {
    const match = /^\d+ - ([A-Za-z]{3}) (\d{2})$/.exec(display.trim());
    const monthIndex = match ? MONTHS.indexOf(match[1]) : -1;
    if (!match || monthIndex < 0) return code;
    const year = Number(match[2]) + (monthIndex === 11 ? 1 : 0);
    return `${code} - ${MONTHS[(monthIndex + 1) % 12]} ${String(year % 100).padStart(2, "0")}`;
};

// Display for the cycle before `display` ("457 - Sep 26" -> "456 - Aug 26"), used when that
// cycle is not in the bill cycle list. Falls back to the cycle code alone.
const previousCycleDisplay = (code: string, display: string): string => {
    const match = /^\d+ - ([A-Za-z]{3}) (\d{2})$/.exec(display.trim());
    const monthIndex = match ? MONTHS.indexOf(match[1]) : -1;
    if (!match || monthIndex < 0) return code;
    const year = (Number(match[2]) + (monthIndex === 0 ? 99 : 0)) % 100;
    return `${code} - ${MONTHS[(monthIndex + 11) % 12]} ${String(year).padStart(2, "0")}`;
};

type SolarCycleRow = { Category: string; NetType?: string; BillCycle?: string; Year?: string; Month?: string };

const INCOMPLETE_CYCLE_DATA_MESSAGE =
    "The report service is outdated or has returned incomplete cycle data. Please rebuild and restart the backend API, then try again.";

// Report 244: true when the API rows hold every expected bill cycle for each net type returned.
// Uses the BillCycle values sent by the backend, not the labels shown on the page.
const hasBothReportCycles = (rows: unknown[], expectedCycles: string[]): boolean => {
    if (rows.length === 0) return false;
    const cyclesByNetType = new Map<string, Set<string>>();
    rows.forEach((row) => {
        const { NetType, BillCycle } = (row ?? {}) as { NetType?: unknown; BillCycle?: unknown };
        const netType = String(NetType ?? "");
        if (!cyclesByNetType.has(netType)) cyclesByNetType.set(netType, new Set());
        cyclesByNetType.get(netType)!.add(String(BillCycle ?? "").trim());
    });
    return Array.from(cyclesByNetType.values()).every((cycles) => expectedCycles.every((cycle) => cycles.has(cycle)));
};

// Labels for a row that combines several bill cycles, e.g. BillCycle "456 + 457",
// Month "8 + 9", Year "26" (or "25 + 26" across a year end). A single cycle keeps its own labels.
const combinedPeriodLabels = (parts: SolarCycleRow[]): Partial<SolarCycleRow> => {
    const byCycle = new Map<string, SolarCycleRow>();
    parts.forEach((part) => { if (part.BillCycle && !byCycle.has(part.BillCycle)) byCycle.set(part.BillCycle, part); });
    if (byCycle.size < 2) return {};
    const ordered = Array.from(byCycle.values()).sort((a, b) => Number(a.BillCycle) - Number(b.BillCycle));
    const years = ordered.map((part) => part.Year ?? "").filter((year, i, all) => year && all.indexOf(year) === i);
    return {
        BillCycle: ordered.map((part) => part.BillCycle).join(" + "),
        Month: ordered.map((part) => part.Month ?? "").join(" + "),
        Year: years.join(" + "),
    };
};

// Adds rows of the same Net Type and Tariff Category together (Report 244: previous + selected cycle).
const aggregateSolarCycleRows = <T extends SolarCycleRow>(
    rows: T[],
    numericFields: string[],
): T[] => {
    const grouped = new Map<string, { combined: Record<string, unknown>; parts: T[] }>();
    rows.forEach((row) => {
        const key = `${row.NetType || ""}|${row.Category}`;
        const group = grouped.get(key);
        if (!group) {
            grouped.set(key, { combined: { ...row }, parts: [row] });
            return;
        }
        numericFields.forEach((field) => {
            group.combined[field] = Number(group.combined[field] ?? 0) + Number(row[field as keyof T] ?? 0);
        });
        group.parts.push(row);
    });
    return Array.from(grouped.values()).map(({ combined, parts }) =>
        ({ ...combined, ...combinedPeriodLabels(parts) }) as unknown as T);
};

// ── Component ─────────────────────────────────────────────────────────────────

const PUCSLTesting: React.FC<{ differentReport?: boolean }> = ({ differentReport = false }) => {

    // ── Form state ────────────────────────────────────────────────────────────
    const [reportCategory, setReportCategory] = useState<string>("Province");
    const [categoryValue, setCategoryValue] = useState<string>("");
    const [billCycle, setBillCycle] = useState<string>("");
    const [reportType, setReportType] = useState<string>("");
    const [solarType, setSolarType] = useState<string>("");
    const [loading, setLoading] = useState(false);

    // ── Dropdown data ─────────────────────────────────────────────────────────
    const [billCycleOptions, setBillCycleOptions] = useState<BillCycleOption[]>([]);
    const [provinces, setProvinces] = useState<Province[]>([]);
    const [divisions, setDivisions] = useState<Division[]>([]);
    const [isLoadingBillCycles, setIsLoadingBillCycles] = useState(false);
    const [isLoadingProvinces, setIsLoadingProvinces] = useState(false);
    const [isLoadingDivisions, setIsLoadingDivisions] = useState(false);
    const [billCycleError, setBillCycleError] = useState<string | null>(null);
    const [provinceError, setProvinceError] = useState<string | null>(null);
    const [divisionError, setDivisionError] = useState<string | null>(null);
    const [divisionLoadAttempt, setDivisionLoadAttempt] = useState(0);

    // ── Report state ──────────────────────────────────────────────────────────
    const [reportData, setReportData] = useState<FixedSolarTestingModel[]>([]);
    const [variableReportData, setVariableReportData] = useState<VariableSolarTestingModel[]>([]);
    const [totalSolarData, setTotalSolarData] = useState<TotalSolarCustomersResponse | null>(null);
    const [rawSolarData, setRawSolarData] = useState<RawDataForSolarResponse | null>(null);
    const [netMeteringData, setNetMeteringData] = useState<NetMeteringResponse | null>(null);
    const [reportVisible, setReportVisible] = useState(false);
    const [reportError, setReportError] = useState<string | null>(null);
    const [selectedCategoryName, setSelectedCategoryName] = useState<string>("");
    const [selectedBillCycleDisplay, setSelectedBillCycleDisplay] = useState<string>("");

    const printRef = useRef<HTMLDivElement>(null);

    // ── Derived ───────────────────────────────────────────────────────────────
    const showNetMetering = NET_METERING_SUPPORTED_REPORTS.includes(reportType);
    const showAllSolarTypes = ALL_SOLAR_TYPES_SUPPORTED_REPORTS.includes(reportType);
    const showNetTypeColumn = showAllSolarTypes && solarType === "All";
    const hideSolarType = NO_SOLAR_TYPE_REPORTS.includes(reportType);
    const reportTitle = differentReport ? DIFFERENT_SOLAR_SUMMARY_TITLE : getReportTitle(reportType);
    const reportBillCycleCode = differentReport ? String(Number(billCycle) + 1) : billCycle;
    // Report 244 covers the previous cycle and the selected cycle, added together.
    const previousBillCycleCode = String(Number(billCycle) - 1);
    const previousBillCycleDisplay = billCycleOptions.find((option) => option.code === previousBillCycleCode)?.display
        || previousCycleDisplay(previousBillCycleCode, selectedBillCycleDisplay);
    const reportBillCycleDisplay = differentReport
        ? billCycleOptions.find((option) => option.code === reportBillCycleCode)?.display
            || nextCycleDisplay(reportBillCycleCode, selectedBillCycleDisplay)
        : `${previousBillCycleDisplay} + ${selectedBillCycleDisplay}`;
    // Bill cycle part of the CSV file name.
    const fileBillCycleCode = differentReport ? reportBillCycleCode : `${previousBillCycleCode}-${billCycle}`;
    // RepIdNo 257: the selected cycle is the calculation cycle; journal columns are not shown.
    const showJournalColumns = !differentReport;
    const journalRows = reportType === "FixedSolarData" ? reportData
        : reportType === "VariableSolarData" ? variableReportData : [];
    const unitsNote = showJournalColumns
        ? journalUnitsNote(journalRows.reduce((count, row) => count + (row.JournalEntriesWithoutRate ?? 0), 0))
        : "";
    const cycleInfo = differentReport
        ? `Calculation Cycle: ${selectedBillCycleDisplay} | Bill Cycle: ${reportBillCycleDisplay}`
        : `Bill Cycles: ${reportBillCycleDisplay}`;

    // ── Cascade disable logic ─────────────────────────────────────────────────
    const isLocationMissing = () =>
        !reportCategory || (reportCategory !== "Entire CEB" && !categoryValue);

    const isBillCycleDisabled = () => isLocationMissing() || isLoadingBillCycles || !!billCycleError;

    const isSolarTypeDisabled = () => isBillCycleDisabled() || !billCycle || !reportType;

    const changeReportType = (nextType: string) => {
        setReportType(nextType);
        setSolarType("");
        setReportError(null);
    };

    const canSubmit = () => {
        if (!reportCategory) return false;
        if (reportCategory !== "Entire CEB" && !categoryValue) return false;
        if (reportCategory === "Division" &&
            (isLoadingDivisions || divisionError || !divisions.some((d) => d.RegionCode === categoryValue))) return false;
        if (reportCategory === "Province" &&
            (isLoadingProvinces || provinceError || !provinces.some((p) => p.ProvinceCode === categoryValue))) return false;
        if (isBillCycleDisabled() || !billCycleOptions.some((option) => option.code === billCycle) || !reportType) return false;
        if (!hideSolarType && (!solarType || (solarType === "All" && !showAllSolarTypes))) return false;
        return true;
    };

    // ── Fetch bill cycles ─────────────────────────────────────────────────────
    useEffect(() => {
        let active = true;
        const fetchBillCycles = async () => {
            setIsLoadingBillCycles(true);
            setBillCycleError(null);
            setBillCycleOptions([]);
            try {
                const response = await fetchWithErrorHandling("/misapi/api/ordinary/areas/billcycle/min");
                const { BillCycles, MaxBillCycle } = response?.data ?? {};
                if (!Array.isArray(BillCycles) || !BillCycles.length || !MaxBillCycle)
                    throw new Error(response?.errorMessage || "No bill cycles are available.");
                const max = parseInt(MaxBillCycle);
                if (active) setBillCycleOptions(
                    BillCycles.map((cycle: string, i: number) => ({
                        display: `${max - i} - ${cycle}`,
                        code: String(max - i),
                    }))
                );
            } catch (err: any) {
                if (active) setBillCycleError(err.message || "Failed to load bill cycles");
            } finally {
                if (active) setIsLoadingBillCycles(false);
            }
        };
        fetchBillCycles();
        return () => { active = false; };
    }, []);

    // ── Fetch provinces ───────────────────────────────────────────────────────
    useEffect(() => {
        if (reportCategory !== "Province") return;
        let active = true;
        const fetchProvinces = async () => {
            setIsLoadingProvinces(true);
            setProvinceError(null);
            try {
                const response = await fetchWithErrorHandling("/misapi/api/ordinary/province");
                if (!Array.isArray(response?.data)) throw new Error("Invalid provinces data format");
                if (active) setProvinces(response.data);
            } catch (err: any) {
                if (active) setProvinceError(err.message || "Failed to load provinces");
            } finally {
                if (active) setIsLoadingProvinces(false);
            }
        };
        fetchProvinces();
        return () => { active = false; };
    }, [reportCategory]);

    // ── Fetch divisions ───────────────────────────────────────────────────────
    useEffect(() => {
        if (reportCategory !== "Division") return;
        let active = true;
        const fetchDivisions = async () => {
            setIsLoadingDivisions(true);
            setDivisionError(null);
            try {
                const response = await fetchWithErrorHandling("/misapi/api/ordinary/region");
                if (!Array.isArray(response?.data)) throw new Error("Invalid divisions data format");
                if (active) setDivisions(response.data);
            } catch (err: any) {
                if (active) {
                    setDivisions([]);
                    setDivisionError(err.message || "Failed to load divisions");
                }
            } finally {
                if (active) setIsLoadingDivisions(false);
            }
        };
        fetchDivisions();
        return () => { active = false; };
    }, [reportCategory, divisionLoadAttempt]);

    // ── Form submit ───────────────────────────────────────────────────────────
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSubmit() || loading) return;
        setLoading(true);
        setReportError(null);
        setReportData([]);
        setVariableReportData([]);
        setTotalSolarData(null);
        setRawSolarData(null);
        setNetMeteringData(null);

        try {
            const requestBody = {
                reportCategory: getReportCategoryValue(reportCategory),
                typeCode: reportCategory !== "Entire CEB" ? categoryValue : "",
                billCycle: differentReport ? reportBillCycleCode : billCycle,
                calcCycle: differentReport ? billCycle : undefined,
                reportType: differentReport ? DIFFERENT_SOLAR_SUMMARY_REPORT : reportType,
                selectedReportType: differentReport ? reportType : undefined,
                solarType: hideSolarType ? "" : getSolarTypeValue(solarType),
                ...(differentReport ? {
                    ordinaryOnly: true,
                    netTypes: ["2", "3", "4"],
                    scheme: "3",
                    generationCapacityMinExclusive: 0,
                    generationCapacityMaxInclusive: 20,
                } : {}),
            };

            const response = await fetch("/misapi/api/pucsl-testing/solarConnections", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                let msg = `HTTP error! status: ${response.status}`;
                try { const d = await response.json(); msg = d.errorMessage || d.Message || msg; } catch { }
                throw new Error(msg);
            }

            const result = await response.json();
            if (result.errorMessage) throw new Error(result.errorMessage);

            if (reportType === "FixedSolarData" || reportType === "VariableSolarData") {
                const rows: unknown = result.data;
                if (!Array.isArray(rows)) throw new Error("No data found for the selected criteria.");
                if (!differentReport && rows.some((row) => typeof row?.JournalAmount !== "number" || typeof row?.JournalUnits !== "number")) {
                    throw new Error("The report service did not return the solar journal totals.");
                }
                // Report 244: the rows must cover the previous and the selected bill cycle (by the
                // BillCycle the backend returns), for every net type, before they are added together.
                if (!differentReport && !hasBothReportCycles(rows, [previousBillCycleCode, billCycle])) {
                    throw new Error(INCOMPLETE_CYCLE_DATA_MESSAGE);
                }
                // RepIdNo 257: make sure the rows match the selected report type before rendering,
                // so a mismatched response shows an error instead of crashing the table.
                if (differentReport && reportType === "VariableSolarData"
                    && rows.some((row) => typeof row?.NoOfCustomers0To20 !== "number")) {
                    throw new Error("The report service did not return Variable Solar Data rows for Solar Connection Summary (Different). Please check that the latest report service is deployed.");
                }
            }

            // ── Route to the correct state based on report type ───────────────
            if (reportType === "TotalSolarCustomers") {
                const tsc = result.data as TotalSolarCustomersResponse;
                if (!tsc?.Ordinary && !tsc?.Bulk)
                    throw new Error("No data found for the selected criteria.");
                setTotalSolarData(tsc);
            } else if (reportType === "RawDataForSolar") {
                const rds = result.data as RawDataForSolarResponse;
                if (!rds?.Ordinary && !rds?.Bulk)
                    throw new Error("No data found for the selected criteria.");
                setRawSolarData(rds);
            } else if (reportType === "NetMetering") {
                const nm = result.data as NetMeteringResponse;
                if (!nm?.Data?.length)
                    throw new Error("No data found for the selected criteria.");
                setNetMeteringData(nm);
            } else if (reportType === "VariableSolarData") {
                const rows = result.data as VariableSolarTestingModel[];
                setVariableReportData(aggregateSolarCycleRows(rows, [
                    "NoOfCustomers0To20", "KwhUnits0To20", "PaidAmount0To20",
                    "NoOfCustomers20To100", "KwhUnits20To100", "PaidAmount20To100",
                    "NoOfCustomers100To500", "KwhUnits100To500", "PaidAmount100To500",
                    "NoOfCustomersAbove500", "KwhUnitsAbove500", "PaidAmountAbove500",
                    "NoOfCustomersAggregator", "KwhUnitsAggregator", "PaidAmountAggregator",
                    "JournalAmount", "JournalUnits", "JournalEntriesWithoutRate",
                ]));
            } else {
                const rows = result.data as FixedSolarTestingModel[];
                setReportData(aggregateSolarCycleRows(rows, [
                    "NoOfCustomers", "OrdinaryNoOfCustomers", "BulkNoOfCustomers",
                    "KwhAt1550", "KwhAt22", "KwhAt3450", "KwhAt37", "KwhAt2318", "KwhAt2706", "KwhOthers",
                    "OrdinaryKwhAt1550", "OrdinaryKwhAt22", "OrdinaryKwhAt3450", "OrdinaryKwhAt37",
                    "OrdinaryKwhAt2318", "OrdinaryKwhAt2706", "OrdinaryKwhOthers",
                    "BulkKwhAt1550", "BulkKwhAt22", "BulkKwhAt3450", "BulkKwhAt37",
                    "BulkKwhAt2318", "BulkKwhAt2706", "BulkKwhOthers",
                    "PaidAmount", "JournalAmount", "JournalUnits", "JournalEntriesWithoutRate",
                ]));
            }

            // ── Set display labels ────────────────────────────────────────────
            if (reportCategory === "Province") {
                const p = provinces.find((p) => p.ProvinceCode === categoryValue);
                setSelectedCategoryName(p ? `${p.ProvinceCode} - ${p.ProvinceName}` : categoryValue);
            } else if (reportCategory === "Division") {
                setSelectedCategoryName(categoryValue);
            } else {
                setSelectedCategoryName("Entire CEB");
            }

            const cycle = billCycleOptions.find((o) => o.code === billCycle);
            setSelectedBillCycleDisplay(cycle?.display || billCycle);
            setReportVisible(true);

        } catch (err: any) {
            setReportError(err.message || "Failed to generate report. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // ── CSV export ────────────────────────────────────────────────────────────
    const handleDownloadCSV = () => {
        const title = reportTitle;
        const locationInfo = reportCategory === "Entire CEB"
            ? "Entire CEB"
            : `${reportCategory}: ${selectedCategoryName}`;
        // RepIdNo 257 also shows its calculation cycle; the helper adds "Bill Cycle: ..." itself.
        const selectionInfo = differentReport
            ? `${locationInfo} | Calculation Cycle: ${selectedBillCycleDisplay}`
            : locationInfo;
        // Number of leading label columns (Net Type?, Tariff Category, Year, Month).
        const labelColumnCount = (showNetTypeColumn ? 1 : 0) + 3;
        const journalTotals = sumJournalColumns(journalRows);

        if (reportType === "TotalSolarCustomers" && totalSolarData) {
            buildTotalSolarCSV(title, selectionInfo, selectedBillCycleDisplay, billCycle, totalSolarData);

        } else if (reportType === "RawDataForSolar" && rawSolarData) {
            buildRawDataForSolarCSV(title, selectionInfo, selectedBillCycleDisplay, solarType, billCycle, rawSolarData);

        } else if (reportType === "NetMetering" && netMeteringData) {
            buildNetMeteringCSV(title, selectionInfo, selectedBillCycleDisplay, billCycle, netMeteringData);

        } else if (reportType === "VariableSolarData") {
            const groupLabels = [
                "0 < x <= 20 (Capacity x in kW)",
                "20 < x <= 100 (Capacity x in kW)",
                "100 < x <= 500 (Capacity x in kW)",
                "x > 500 (Capacity x in kW)",
                "Aggregator Scheme",
            ];

            const totalCust0To20 = variableReportData.reduce((sum, item) => sum + (item.NoOfCustomers0To20 || 0), 0);
            const totalKwh0To20 = variableReportData.reduce((sum, item) => sum + (item.KwhUnits0To20 || 0), 0);
            const totalPaid0To20 = variableReportData.reduce((sum, item) => sum + (item.PaidAmount0To20 || 0), 0);

            const totalCust20To100 = variableReportData.reduce((sum, item) => sum + (item.NoOfCustomers20To100 || 0), 0);
            const totalKwh20To100 = variableReportData.reduce((sum, item) => sum + (item.KwhUnits20To100 || 0), 0);
            const totalPaid20To100 = variableReportData.reduce((sum, item) => sum + (item.PaidAmount20To100 || 0), 0);

            const totalCust100To500 = variableReportData.reduce((sum, item) => sum + (item.NoOfCustomers100To500 || 0), 0);
            const totalKwh100To500 = variableReportData.reduce((sum, item) => sum + (item.KwhUnits100To500 || 0), 0);
            const totalPaid100To500 = variableReportData.reduce((sum, item) => sum + (item.PaidAmount100To500 || 0), 0);

            const totalCustAbove500 = variableReportData.reduce((sum, item) => sum + (item.NoOfCustomersAbove500 || 0), 0);
            const totalKwhAbove500 = variableReportData.reduce((sum, item) => sum + (item.KwhUnitsAbove500 || 0), 0);
            const totalPaidAbove500 = variableReportData.reduce((sum, item) => sum + (item.PaidAmountAbove500 || 0), 0);

            const totalCustAggregator = variableReportData.reduce((sum, item) => sum + (item.NoOfCustomersAggregator || 0), 0);
            const totalKwhAggregator = variableReportData.reduce((sum, item) => sum + (item.KwhUnitsAggregator || 0), 0);
            const totalPaidAggregator = variableReportData.reduce((sum, item) => sum + (item.PaidAmountAggregator || 0), 0);

            const dataRows = variableReportData.map((item) => [
                ...(showNetTypeColumn ? [item.NetType || ""] : []),
                item.Category, item.Year, item.Month,
                item.NoOfCustomers0To20, item.KwhUnits0To20, item.PaidAmount0To20,
                item.NoOfCustomers20To100, item.KwhUnits20To100, item.PaidAmount20To100,
                item.NoOfCustomers100To500, item.KwhUnits100To500, item.PaidAmount100To500,
                item.NoOfCustomersAbove500, item.KwhUnitsAbove500, item.PaidAmountAbove500,
                item.NoOfCustomersAggregator, item.KwhUnitsAggregator, item.PaidAmountAggregator,
                item.JournalAmount.toFixed(2), item.JournalUnits,
            ]);

            const totalRow = [
                "Total", ...(showNetTypeColumn ? [""] : []), "", "",
                totalCust0To20, totalKwh0To20, totalPaid0To20,
                totalCust20To100, totalKwh20To100, totalPaid20To100,
                totalCust100To500, totalKwh100To500, totalPaid100To500,
                totalCustAbove500, totalKwhAbove500, totalPaidAbove500,
                totalCustAggregator, totalKwhAggregator, totalPaidAggregator,
                journalTotals.amount.toFixed(2), journalTotals.units,
            ];

            const headerRows = [
                ["", ...(showNetTypeColumn ? [""] : []), "", "", ...groupLabels.flatMap((l) => [l, "", ""]), "", ""],
                [...(showNetTypeColumn ? ["Net Type"] : []), "Tariff Category", "Year", "Month", ...groupLabels.flatMap(() => ["No of Consumers", "kWh Units Purchased", "Paid Amount LKR"]), ...journalTotalColumns],
            ];
            // RepIdNo 257: keep the label columns and the capacity groups it shows. They are the
            // leading groups in groupLabels order, so Aggregator and the journal columns are dropped.
            const keepColumns = <T,>(row: T[]) => differentReport
                ? row.slice(0, labelColumnCount + DIFFERENT_VARIABLE_GROUPS.length * 3)
                : row;

            buildAndDownloadCSV(title, selectionInfo, reportBillCycleDisplay, solarType, fileBillCycleCode,
                headerRows.map(keepColumns),
                [...dataRows, totalRow].map(keepColumns),
                "VariableSolar", unitsNote
            );
        } else {
            const totalNoOfCustomers = reportData.reduce((sum, item) => sum + (item.NoOfCustomers || 0), 0);
            const totalKwhAt1550 = reportData.reduce((sum, item) => sum + (item.KwhAt1550 || 0), 0);
            const totalKwhAt22 = reportData.reduce((sum, item) => sum + (item.KwhAt22 || 0), 0);
            const totalKwhAt3450 = reportData.reduce((sum, item) => sum + (item.KwhAt3450 || 0), 0);
            const totalKwhAt37 = reportData.reduce((sum, item) => sum + (item.KwhAt37 || 0), 0);
            const totalKwhAt2318 = reportData.reduce((sum, item) => sum + (item.KwhAt2318 || 0), 0);
            const totalKwhAt2706 = reportData.reduce((sum, item) => sum + (item.KwhAt2706 || 0), 0);
            const totalKwhOthers = reportData.reduce((sum, item) => sum + (item.KwhOthers || 0), 0);
            const totalPaidAmount = reportData.reduce((sum, item) => sum + (item.PaidAmount || 0), 0);

            const dataRows = reportData.map((item) => [
                ...(showNetTypeColumn ? [item.NetType || ""] : []),
                item.Category, item.Year, item.Month, item.NoOfCustomers,
                item.KwhAt1550, item.KwhAt22, item.KwhAt3450, item.KwhAt37,
                item.KwhAt2318, item.KwhAt2706,
                item.KwhOthers, item.PaidAmount,
                item.JournalAmount.toFixed(2), item.JournalUnits,
            ]);

            const totalRow = [
                "Total", ...(showNetTypeColumn ? [""] : []), "", "", totalNoOfCustomers,
                totalKwhAt1550, totalKwhAt22, totalKwhAt3450, totalKwhAt37,
                totalKwhAt2318, totalKwhAt2706,
                totalKwhOthers, totalPaidAmount,
                journalTotals.amount.toFixed(2), journalTotals.units,
            ];

            const headerRows = [[...(showNetTypeColumn ? ["Net Type"] : []), "Tariff Category", "Year", "Month", "No of Customers",
                "kWh Purchased at 15.50", "kWh Purchased at 22.00", "kWh Purchased at 34.50",
                "kWh Purchased at 37.00", "kWh Purchased at 23.18", "kWh Purchased at 27.06",
                "kWh Others", "Paid Amount (Rs.)", ...journalTotalColumns]];
            // RepIdNo 257: drop the trailing journal columns.
            const keepColumns = <T,>(row: T[]) => differentReport ? row.slice(0, row.length - journalTotalColumns.length) : row;

            buildAndDownloadCSV(title, selectionInfo, reportBillCycleDisplay, solarType, fileBillCycleCode,
                headerRows.map(keepColumns),
                [...dataRows, totalRow].map(keepColumns),
                "FixedSolar", unitsNote
            );
        }
    };

    // ── PDF print ─────────────────────────────────────────────────────────────
    const handlePrint = () => {
        if (!printRef.current) return;
        const locationInfo = reportCategory === "Entire CEB"
            ? "Entire CEB"
            : `${reportCategory}: ${selectedCategoryName}`;
        // RepIdNo 257 also shows its calculation cycle; the helper adds "Bill Cycle: ..." itself.
        const selectionInfo = differentReport
            ? `${locationInfo} | Calculation Cycle: ${selectedBillCycleDisplay}`
            : locationInfo;
        printReportPDF(
            printRef.current.innerHTML,
            reportTitle,
            selectionInfo,
            reportBillCycleDisplay,
            hideSolarType ? "" : solarType
        );
    };

    // ── Select styling helpers ────────────────────────────────────────────────
    const selectClass = (disabled: boolean) =>
        `w-full px-2 py-1.5 text-xs border rounded-md focus:ring-2 focus:ring-[#7A0000] focus:border-transparent ${
            disabled ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed" : "border-gray-300"
        }`;

    const labelClass = (disabled: boolean) =>
        `text-xs font-medium mb-1 ${disabled ? "text-gray-400" : MAROON}`;

    // ── Render the correct table ──────────────────────────────────────────────
    const renderTable = () => {
        if (reportType === "TotalSolarCustomers" && totalSolarData) {
            return <TotalSolarCustomersTable data={totalSolarData} />;
        }
        if (reportType === "RawDataForSolar" && rawSolarData) {
            return <RawDataForSolarTable data={rawSolarData} />;
        }
        if (reportType === "NetMetering" && netMeteringData) {
            return <NetMeteringTable data={netMeteringData} />;
        }
        if (reportType === "VariableSolarData") {
            return differentReport
                ? <VariableSolarTable data={variableReportData} showNetType={showNetTypeColumn}
                    showJournal={false} visibleGroups={DIFFERENT_VARIABLE_GROUPS} />
                : <VariableSolarTable data={variableReportData} showNetType={showNetTypeColumn} />;
        }
        return differentReport
            ? <FixedSolarTable data={reportData} showNetType={showNetTypeColumn} showJournal={false} />
            : <FixedSolarTable data={reportData} showNetType={showNetTypeColumn} />;
    };

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <div className="p-6 bg-white rounded-lg shadow-md">

            {/* ── Form ─────────────────────────────────────────────────────── */}
            {!reportVisible && (
                <>
                    <h2 className={`text-xl font-bold mb-6 ${MAROON}`}>
                        {differentReport ? DIFFERENT_SOLAR_SUMMARY_TITLE : "PUCSL Testing Report"}
                    </h2>

                    <form onSubmit={handleSubmit} className="space-y-4">

                        {/* Row 1 — Report Category | Province/Division */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                            <div className="flex flex-col">
                                <label htmlFor="pucsl-report-category" className={`text-xs font-medium mb-1 ${MAROON}`}>
                                    Select Report Category:
                                </label>
                                <select
                                    id="pucsl-report-category"
                                    disabled={loading}
                                    value={reportCategory}
                                    onChange={(e) => {
                                        setReportCategory(e.target.value);
                                        setCategoryValue(""); setBillCycle("");
                                        setSolarType("");
                                    }}
                                    className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-[#7A0000] focus:border-transparent"
                                    required
                                >
                                    <option value="Province">Province</option>
                                    <option value="Division">Division</option>
                                    <option value="Entire CEB">Entire CEB</option>
                                </select>
                            </div>

                            {reportCategory !== "Entire CEB" && (
                                <div className="flex flex-col">
                                    <label htmlFor={reportCategory === "Province" ? "pucsl-province" : "pucsl-division"} className={`text-xs font-medium mb-1 ${MAROON}`}>
                                        {reportCategory === "Province" ? "Select Province:" : "Select Division:"}
                                    </label>

                                    {reportCategory === "Province" && (
                                        <select
                                            id="pucsl-province"
                                            disabled={loading || isLoadingProvinces || !!provinceError}
                                            value={categoryValue}
                                            onChange={(e) => {
                                                setCategoryValue(e.target.value);
                                                setBillCycle(""); setSolarType("");
                                            }}
                                            className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-[#7A0000] focus:border-transparent"
                                            required
                                        >
                                            <option value="">Select Province</option>
                                            {isLoadingProvinces ? <option value="" disabled>Loading...</option>
                                                : provinceError ? <option value="" disabled>Error loading provinces</option>
                                                : provinces.map((p) => (
                                                    <option key={p.ProvinceCode} value={p.ProvinceCode}>
                                                        {p.ProvinceCode} - {p.ProvinceName}
                                                    </option>
                                                ))
                                            }
                                        </select>
                                    )}

                                    {reportCategory === "Division" && (
                                        <>
                                            <select
                                                id="pucsl-division"
                                                aria-label="Select Division"
                                                aria-describedby={divisionError ? "pucsl-division-error" : undefined}
                                                aria-invalid={Boolean(divisionError)}
                                                disabled={loading || isLoadingDivisions || Boolean(divisionError)}
                                                value={categoryValue}
                                                onChange={(e) => {
                                                    setCategoryValue(e.target.value);
                                                    setBillCycle(""); setSolarType("");
                                                }}
                                                className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-[#7A0000] focus:border-transparent"
                                                required
                                            >
                                                <option value="" disabled>
                                                    {isLoadingDivisions ? "Loading divisions..." : divisionError ? "Unable to load divisions" : "Select Division"}
                                                </option>
                                                {!isLoadingDivisions && !divisionError && divisions.map((d) => (
                                                    <option key={d.RegionCode} value={d.RegionCode}>
                                                        {d.RegionCode}
                                                    </option>
                                                ))}
                                            </select>
                                            {divisionError && (
                                                <div id="pucsl-division-error" role="alert" className="mt-2 text-xs text-red-700">
                                                    <p>{divisionError}</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDivisionLoadAttempt((attempt) => attempt + 1)}
                                                        className="mt-1 font-medium underline"
                                                    >
                                                        Retry loading divisions
                                                    </button>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Row 2 — Bill Cycle | Report Type | Solar Type (conditional) */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                            <div className="flex flex-col">
                                <label htmlFor="pucsl-bill-cycle" className={labelClass(isBillCycleDisabled())}>Select Bill Cycle:</label>
                                <select
                                    id="pucsl-bill-cycle"
                                    value={billCycle}
                                    onChange={(e) => { setBillCycle(e.target.value); setSolarType(""); }}
                                    className={selectClass(isBillCycleDisabled())}
                                    required disabled={loading || isBillCycleDisabled()}
                                >
                                    <option value="">{isLoadingBillCycles ? "Loading bill cycles..." : "Select Bill Cycle"}</option>
                                    {billCycleOptions.map((o) => (
                                        <option key={o.code} value={o.code}>{o.display}</option>
                                    ))}
                                </select>
                                {billCycleError && <p role="alert" className="mt-1 text-xs text-red-700">{billCycleError}</p>}
                            </div>

                            <div className="flex flex-col">
                                <label htmlFor="pucsl-report-type" className={labelClass(!billCycle)}>Select Report Type:</label>
                                <select
                                    id="pucsl-report-type"
                                    value={reportType}
                                    onChange={(e) => changeReportType(e.target.value)}
                                    className={selectClass(!billCycle)}
                                    required disabled={loading || !billCycle}
                                >
                                    <option value="">Select Report Type</option>
                                    <option value="FixedSolarData">Fixed Solar Data Submission Report</option>
                                    <option value="VariableSolarData">Variable Solar Data Submission Report</option>
                                </select>
                            </div>

                            {/* Solar Type — hidden for reports that don't need it */}
                            {!hideSolarType && (
                                <div className="flex flex-col">
                                    <label htmlFor="pucsl-solar-type" className={labelClass(isSolarTypeDisabled())}>Select Solar Type:</label>
                                    <select
                                        id="pucsl-solar-type"
                                        value={solarType}
                                        onChange={(e) => setSolarType(e.target.value)}
                                        className={selectClass(isSolarTypeDisabled())}
                                        required disabled={loading || isSolarTypeDisabled()}
                                    >
                                        <option value="">Select Solar Type</option>
                                        {showAllSolarTypes && <option value="All">All</option>}
                                        {showNetMetering && <option value="Net Metering">Net Metering</option>}
                                        <option value="Net Accounting">Net Accounting</option>
                                        <option value="Net Plus">Net Plus</option>
                                        <option value="Net Plus Plus">Net Plus Plus</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        {/* Submit */}
                        <div className="flex justify-end mt-6">
                            <button
                                type="submit"
                                disabled={loading || !canSubmit()}
                                className={`px-6 py-2 rounded-md font-medium transition-opacity duration-300 shadow ${MAROON_GRAD} text-white ${
                                    loading || !canSubmit() ? "opacity-70 cursor-not-allowed" : "hover:opacity-90"
                                }`}
                            >
                                {loading ? (
                                    <span className="flex items-center">
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                        </svg>
                                        Loading...
                                    </span>
                                ) : "Generate Report"}
                            </button>
                        </div>
                    </form>

                    {reportError && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                            {reportError}
                        </div>
                    )}
                </>
            )}

            {/* ── Report ───────────────────────────────────────────────────── */}
            {reportVisible && (
                <div className="mt-6">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4">
                        <div>
            <h2 className={`text-xl font-bold ${MAROON}`}>{reportTitle}</h2>
                            <p className="text-sm text-gray-600 mt-1">
                                {reportCategory === "Entire CEB" ? "Entire CEB" : `${reportCategory}: ${selectedCategoryName}`}
                                {" "}| {cycleInfo}
                                {!hideSolarType && ` | Solar Type: ${solarType}`}
                            </p>
                        </div>
                        <div className="flex space-x-2 mt-2 md:mt-0">
                            <button onClick={handleDownloadCSV} className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50 transition">
                                <FaFileDownload className="w-3 h-3" /> CSV
                            </button>
                            <button onClick={handlePrint} className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50 transition">
                                <FaPrint className="w-3 h-3" /> PDF
                            </button>
                            <button onClick={() => setReportVisible(false)} className="px-4 py-1.5 bg-[#7A0000] hover:bg-[#A52A2A] text-xs rounded-md text-white">
                                Back to Form
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto max-h-[calc(100vh-250px)] border border-gray-300 rounded-lg">
                        <div ref={printRef} className="min-w-full py-4 px-2">
                            {renderTable()}
                            {unitsNote && <p className="mt-3 text-sm text-gray-700">{unitsNote}</p>}
                        </div>
                    </div>

                    {reportError && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                            {reportError}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default PUCSLTesting;
