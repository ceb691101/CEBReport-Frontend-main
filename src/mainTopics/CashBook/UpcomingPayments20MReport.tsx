import React, { useMemo, useRef, useState } from "react";
import { Printer, FileSpreadsheet, X, Eye, RotateCcw } from "lucide-react";
import {
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from "recharts";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { printReportWindow } from "../../utils/reportExport";

interface UpcomingPayments20MItem {
    DocNo: string | null;
    Payee: string | null;
    CurCd: string | null;
    NonTaxabl: number | null;
    DueDt: string | null;
    TranStatus: string | null;
    InvAmt: number | null;
    DeptId: string | null;
    CctName: string | null;
}

interface BusinessUnitExpenditureItem {
    CompNm: string;
    Actual: number;
    Forecast: number;
    Variance: number;
}

const FETCH_TIMEOUT_MS = 180000;

const PIE_COLORS = ["#F87171", "#60A5FA", "#34D399", "#FBBF24", "#A78BFA", "#FB923C"];

const formatDueDate = (dateStr: string | null | undefined): string => {
    if (!dateStr?.trim()) return "";
    const dt = dateStr.trim();
    const datePart = dt.includes("T") ? dt.split("T")[0] : dt;
    const match = datePart.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
    if (match) {
        return `${match[3]}/${match[2]}/${match[1]}`;
    }
    return dt;
};

const formatAmount = (amount: number | null | undefined): string => {
    if (amount == null || isNaN(Number(amount))) return "0.00";
    return Number(amount).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
};

const formatAxisNumber = (value: number): string => {
    const abs = Math.abs(value);
    if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
    return `${value}`;
};

const escapeHtml = (val: string | null | undefined): string =>
    (val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

const UpcomingPayments20MTable: React.FC<{
    data: UpcomingPayments20MItem[];
    businessUnitChart: BusinessUnitExpenditureItem[];
    curDate: string;
    onClose: () => void;
}> = ({ data, businessUnitChart, curDate, onClose }) => {
    const maroon = "text-[#7A0000]";
    const titleText = `Upcoming Payments > 20 Millions - Due Date Equal or Greater than  ${curDate}`;

    const currencyPieRef = useRef<HTMLDivElement>(null);
    const currencyBarRef = useRef<HTMLDivElement>(null);
    const deptBarRef = useRef<HTMLDivElement>(null);
    const buBarRef = useRef<HTMLDivElement>(null);

    const currencySummary = useMemo(() => {
        const map = new Map<string, number>();
        data.forEach((it) => {
            const key = (it.CurCd || "N/A").trim();
            map.set(key, (map.get(key) || 0) + Number(it.InvAmt || 0));
        });
        return Array.from(map.entries()).map(([name, value]) => ({
            name,
            value: Number(value.toFixed(2)),
        }));
    }, [data]);

    const deptSummary = useMemo(() => {
        const map = new Map<string, number>();
        data.forEach((it) => {
            const key = (it.DeptId || "N/A").trim();
            map.set(key, (map.get(key) || 0) + Number(it.InvAmt || 0));
        });
        return Array.from(map.entries())
            .map(([dept, amount]) => ({ dept, amount: Number(amount.toFixed(2)) }))
            .sort((a, b) => a.dept.localeCompare(b.dept));
    }, [data]);

    const totalLkr = useMemo(
        () => data.reduce((sum, it) => sum + Number(it.NonTaxabl || 0), 0),
        [data]
    );

    const getSvgMarkup = (ref: React.RefObject<HTMLDivElement | null>): string => {
        const svg = ref.current?.querySelector("svg");
        if (!svg) return "";
        const clone = svg.cloneNode(true) as SVGElement;
        clone.setAttribute("style", "width:100%;height:auto;max-height:220px;");
        return clone.outerHTML;
    };

    const exportPDF = () => {
        const rowsHTML = data
            .map(
                (it, i) => `
        <tr class="${i % 2 ? "bg-white" : "bg-gray-50"}">
          <td style="text-align:left; font-family:monospace;">${escapeHtml(it.DocNo)}</td>
          <td style="text-align:left;">${escapeHtml(it.Payee)}</td>
          <td style="text-align:right; font-family:monospace;">${escapeHtml(formatAmount(it.NonTaxabl))}</td>
          <td style="text-align:center;">${escapeHtml(formatDueDate(it.DueDt))}</td>
          <td style="text-align:center;">${escapeHtml(it.CurCd)}</td>
          <td style="text-align:right; font-family:monospace;">${escapeHtml(formatAmount(it.InvAmt))}</td>
        </tr>`
            )
            .join("");

        const pieSvg = getSvgMarkup(currencyPieRef);
        const curBarSvg = getSvgMarkup(currencyBarRef);
        const deptSvg = getSvgMarkup(deptBarRef);
        const buSvg = getSvgMarkup(buBarRef);

        const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    @media print {
      @page { size: landscape; margin: 10mm 8mm 10mm 8mm; }
      body { margin:0; font-family:Arial,Helvetica,sans-serif; }
      .title { margin: 4px 8px 10px; text-align:center; font-weight:bold; font-size:13px; text-decoration:underline; }
      table { border-collapse:collapse; width:100%; font-size:8px; }
      th, td { border:1px solid #333; padding:3px 5px; word-wrap:break-word; }
      th { background:#f3f4f6; color:#111827; text-align:center; font-weight:bold; }
      tr.bg-gray-50 { background:#fafafa; }
      .total-row td { font-weight:bold; background:#e5e7eb; }
      .charts-grid { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; page-break-inside:avoid; }
      .chart-box { border:1px solid #9ca3af; padding:6px; box-sizing:border-box; width:calc(50% - 5px); }
      .chart-box.full { width:100%; }
      .chart-title { text-align:center; font-weight:bold; font-size:9px; margin-bottom:4px; }
    }
    body { margin:0; font-family:Arial,Helvetica,sans-serif; padding:8px; }
    .title { margin: 4px 8px 10px; text-align:center; font-weight:bold; font-size:13px; text-decoration:underline; }
    table { border-collapse:collapse; width:100%; font-size:8px; }
    th, td { border:1px solid #333; padding:3px 5px; }
    th { background:#f3f4f6; text-align:center; font-weight:bold; }
    .total-row td { font-weight:bold; background:#e5e7eb; }
    .charts-grid { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; }
    .chart-box { border:1px solid #9ca3af; padding:6px; box-sizing:border-box; width:calc(50% - 5px); }
    .chart-box.full { width:100%; }
    .chart-title { text-align:center; font-weight:bold; font-size:9px; margin-bottom:4px; }
  </style>
</head>
<body>
  <div class="title">${escapeHtml(titleText)}</div>
  <table>
    <thead>
      <tr>
        <th>Document No</th>
        <th>Payee</th>
        <th>Amount (LKR)</th>
        <th>Due Date</th>
        <th>Currency Code</th>
        <th>Currency Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHTML}
      <tr class="total-row">
        <td colspan="2" style="text-align:right;">Total (LKR)</td>
        <td style="text-align:right; font-family:monospace;">${escapeHtml(formatAmount(totalLkr))}</td>
        <td colspan="3"></td>
      </tr>
    </tbody>
  </table>
  <div class="charts-grid">
    <div class="chart-box">
      <div class="chart-title">Currency Code Vs Invoice Amount (Pie)</div>
      ${pieSvg}
    </div>
    <div class="chart-box">
      <div class="chart-title">Currency Code Vs Invoice Amount (Bar)</div>
      ${curBarSvg}
    </div>
    <div class="chart-box">
      <div class="chart-title">Dept Vs Invoice Amount</div>
      ${deptSvg}
    </div>
    <div class="chart-box full">
      <div class="chart-title">Expenditure by Business Unit</div>
      ${buSvg}
    </div>
  </div>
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

    const exportExcel = () => {
        const headers = [
            "Document No",
            "Payee",
            "Amount (LKR)",
            "Due Date",
            "Currency Code",
            "Currency Amount",
            "Dept Id",
            "Dept Name",
            "Status",
        ];

        const sheetRows: (string | number)[][] = [
            [titleText],
            [],
            headers,
            ...data.map((it) => [
                it.DocNo || "",
                it.Payee || "",
                it.NonTaxabl != null ? Number(it.NonTaxabl) : 0,
                formatDueDate(it.DueDt),
                it.CurCd || "",
                it.InvAmt != null ? Number(it.InvAmt) : 0,
                it.DeptId || "",
                it.CctName || "",
                it.TranStatus || "",
            ]),
        ];

        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }];
        ws["!cols"] = [
            { wch: 18 },
            { wch: 36 },
            { wch: 16 },
            { wch: 14 },
            { wch: 14 },
            { wch: 16 },
            { wch: 10 },
            { wch: 32 },
            { wch: 24 },
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Payments > 20M");

        if (businessUnitChart.length > 0) {
            const chartSheetRows: (string | number)[][] = [
                ["Expenditure by Business Unit"],
                [],
                ["Business Unit", "Actual", "ForeCast", "Variance"],
                ...businessUnitChart.map((b) => [
                    b.CompNm,
                    Number(b.Actual || 0),
                    Number(b.Forecast || 0),
                    Number(b.Variance || 0),
                ]),
            ];
            const wsChart = XLSX.utils.aoa_to_sheet(chartSheetRows);
            wsChart["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
            wsChart["!cols"] = [{ wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 20 }];
            XLSX.utils.book_append_sheet(wb, wsChart, "Business Unit Chart");
        }

        XLSX.writeFile(wb, `Upcoming_Payments_Over_20M_${curDate}.xlsx`);
    };

    return (
        <div className="p-2 md:p-4 max-h-[80vh] overflow-y-auto">
            {/* Action Buttons */}
            <div className="flex flex-wrap justify-end gap-2 mb-4 shrink-0">
                <button
                    onClick={exportExcel}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-emerald-400 text-emerald-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-emerald-50 transition cursor-pointer"
                >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Excel
                </button>
                <button
                    onClick={exportPDF}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50 transition cursor-pointer"
                >
                    <Printer className="w-3.5 h-3.5" />
                    PDF
                </button>
                <button
                    onClick={onClose}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-[#7A0000] hover:bg-[#A52A2A] text-white rounded-md text-xs font-medium shadow-sm transition cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                    Close
                </button>
            </div>

            {/* Centered Title & Metadata */}
            <div className="shrink-0 mb-3">
                <h2 className={`text-lg md:text-xl font-bold text-center ${maroon}`}>
                    {titleText}
                </h2>
                <div className="flex flex-wrap justify-between items-center text-xs md:text-sm text-gray-700 mt-2 px-1 gap-2">
                    <div>
                        <span className="font-bold">Total (LKR) :</span>{" "}
                        <span className="font-mono font-semibold">{formatAmount(totalLkr)}</span>
                    </div>
                    <div className="font-semibold text-gray-600">
                        Records : {data.length}
                    </div>
                </div>
            </div>

            {/* Scrollable Body (Table + Charts) */}
            <div className="space-y-6 pr-1">
                {/* Table */}
                <div className="border border-gray-200 rounded-lg overflow-x-auto">
                    <table className="w-full min-w-max border-collapse text-xs">
                        <thead className="bg-gradient-to-r from-[#7A0000] to-[#A52A2A] text-white">
                            <tr>
                                <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Document No</th>
                                <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Payee</th>
                                <th className="border border-gray-300 px-3 py-2 text-right whitespace-nowrap">Amount (LKR)</th>
                                <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Due Date</th>
                                <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Currency Code</th>
                                <th className="border border-gray-300 px-3 py-2 text-right whitespace-nowrap">Currency Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.map((it, idx) => (
                                <tr
                                    key={`${it.DocNo || ""}-${idx}`}
                                    className={idx % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                                >
                                    <td className="border border-gray-200 px-3 py-2 text-left font-mono whitespace-nowrap">{it.DocNo || ""}</td>
                                    <td className="border border-gray-200 px-3 py-2 text-left">{it.Payee || ""}</td>
                                    <td className="border border-gray-200 px-3 py-2 text-right font-mono whitespace-nowrap">{formatAmount(it.NonTaxabl)}</td>
                                    <td className="border border-gray-200 px-3 py-2 text-center whitespace-nowrap">{formatDueDate(it.DueDt)}</td>
                                    <td className="border border-gray-200 px-3 py-2 text-center whitespace-nowrap">{it.CurCd || ""}</td>
                                    <td className="border border-gray-200 px-3 py-2 text-right font-mono whitespace-nowrap">{formatAmount(it.InvAmt)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Charts Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-2">
                    {/* Chart 1: Currency Code Vs Invoice Amount (Pie) */}
                    <div className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm" ref={currencyPieRef}>
                        <h4 className="text-xs font-bold text-center text-gray-800 mb-2">
                            Currency Code Vs Invoice Amount
                        </h4>
                        <div className="w-full h-60">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={currencySummary}
                                        dataKey="value"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={80}
                                        label={(entry) => `${entry.name}: ${formatAxisNumber(entry.value)}`}
                                    >
                                        {currencySummary.map((entry, idx) => (
                                            <Cell key={`cell-${entry.name}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip formatter={(val: number) => formatAmount(val)} />
                                    <Legend />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 2: Currency Code Vs Invoice Amount (Bar) */}
                    <div className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm" ref={currencyBarRef}>
                        <h4 className="text-xs font-bold text-center text-gray-800 mb-2">
                            Currency Code Vs Invoice Amount
                        </h4>
                        <div className="w-full h-60">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={currencySummary} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                    <YAxis tickFormatter={formatAxisNumber} tick={{ fontSize: 10 }} />
                                    <Tooltip formatter={(val: number) => formatAmount(val)} />
                                    <Legend />
                                    <Bar dataKey="value" name="Invoice Amount" fill="#EF4444" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 3: Dept Vs Invoice Amount (Bar) */}
                    <div className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm lg:col-span-2" ref={deptBarRef}>
                        <h4 className="text-xs font-bold text-center text-gray-800 mb-2">
                            Dept Vs Invoice Amount
                        </h4>
                        <div className="w-full h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={deptSummary} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="dept" tick={{ fontSize: 10 }} angle={-35} textAnchor="end" interval={0} />
                                    <YAxis tickFormatter={formatAxisNumber} tick={{ fontSize: 10 }} />
                                    <Tooltip formatter={(val: number) => formatAmount(val)} />
                                    <Legend />
                                    <Bar dataKey="amount" name="Invoice Amount" fill="#EF4444" />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Chart 4: Expenditure by Business Unit (Actual, ForeCast, Variance) */}
                    <div className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm lg:col-span-2" ref={buBarRef}>
                        <h4 className="text-xs font-bold text-center text-gray-800 mb-2">
                            Expenditure by Business Unit
                        </h4>
                        {businessUnitChart.length === 0 ? (
                            <div className="h-48 flex items-center justify-center text-xs text-gray-500">
                                No business unit expenditure data available.
                            </div>
                        ) : (
                            <div className="w-full h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={businessUnitChart} margin={{ top: 10, right: 20, left: 10, bottom: 45 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis
                                            dataKey="CompNm"
                                            tick={{ fontSize: 9 }}
                                            angle={-45}
                                            textAnchor="end"
                                            interval="preserveStartEnd"
                                        />
                                        <YAxis tickFormatter={formatAxisNumber} tick={{ fontSize: 10 }} />
                                        <Tooltip formatter={(val: number) => formatAmount(val)} />
                                        <Legend verticalAlign="bottom" wrapperStyle={{ paddingTop: 28 }} />
                                        <Bar dataKey="Actual" name="Actual" fill="#EF4444" />
                                        <Bar dataKey="Forecast" name="ForeCast" fill="#3B82F6" />
                                        <Bar dataKey="Variance" name="Variance" fill="#22C55E" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

const UpcomingPayments20MReport: React.FC = () => {
    const maroon = "text-[#7A0000]";
    const today = new Date().toISOString().split("T")[0];

    const [curDate, setCurDate] = useState<string>(today);
    const [reportData, setReportData] = useState<UpcomingPayments20MItem[]>([]);
    const [businessUnitChart, setBusinessUnitChart] = useState<BusinessUnitExpenditureItem[]>([]);
    const [reportLoading, setReportLoading] = useState<boolean>(false);
    const [showReport, setShowReport] = useState<boolean>(false);

    const handleView = async () => {
        if (!curDate) {
            toast.error("Please select a Date.");
            return;
        }

        setShowReport(true);
        setReportLoading(true);
        setReportData([]);
        setBusinessUnitChart([]);

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
            const formattedDate = curDate.replace(/-/g, "/");
            const url = `/misapi/api/upcomingpayments20m?curDate=${encodeURIComponent(formattedDate)}`;
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const json = await res.json();
            if (json.errorMessage) {
                throw new Error(json.errorMessage);
            }

            const items: UpcomingPayments20MItem[] = Array.isArray(json.data) ? json.data : [];
            const chartItems: BusinessUnitExpenditureItem[] = Array.isArray(json.businessUnitChart)
                ? json.businessUnitChart
                : [];

            if (items.length === 0) {
                toast.info("No upcoming payments > 20 Millions found for the selected date.");
                setShowReport(false);
                return;
            }

            setReportData(items);
            setBusinessUnitChart(chartItems);
            toast.success(`${items.length} records loaded.`);
        } catch (e: any) {
            toast.error(
                e.name === "AbortError"
                    ? "Request timed out."
                    : e.message?.includes("Failed to fetch")
                        ? "Server unreachable."
                        : e.message || "Failed to load report."
            );
            setReportData([]);
            setBusinessUnitChart([]);
            setShowReport(false);
        } finally {
            clearTimeout(timer);
            setReportLoading(false);
        }
    };

    const handleReset = () => {
        setCurDate(today);
        setReportData([]);
        setBusinessUnitChart([]);
        setShowReport(false);
    };

    return (
        <div
            className="max-w-[95%] mx-auto p-6 bg-white rounded-lg shadow-md text-sm md:text-base relative ml-16 mt-8"
            style={{ marginLeft: "2rem" }}
        >
            <h2 className={`text-xl font-bold mb-4 ${maroon}`}>
                Up Coming Payments Grater than 20 Millions (Charts)
            </h2>

            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 max-w-xl">
                <div className="flex flex-wrap items-end gap-4">
                    <div className="flex flex-col gap-1 flex-1 min-w-[180px]">
                        <label className={`text-xs font-bold ${maroon}`}>Date :</label>
                        <input
                            type="date"
                            value={curDate}
                            onChange={(e) => setCurDate(e.target.value)}
                            className="px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
                        />
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleView}
                            className="flex items-center gap-1.5 px-4 py-2 bg-[#7A0000] text-white text-xs font-semibold rounded hover:bg-[#A52A2A] transition cursor-pointer"
                        >
                            <Eye className="w-3.5 h-3.5" />
                            View
                        </button>
                        <button
                            onClick={handleReset}
                            className="flex items-center gap-1.5 px-4 py-2 bg-gray-200 text-gray-700 text-xs font-semibold rounded hover:bg-gray-300 transition cursor-pointer"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            {/* ────── REPORT MODAL ────── */}
            {showReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
                    <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
                        {reportLoading && (
                            <div className="bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                                <p className="text-sm text-gray-600">
                                    Fetching upcoming payments &gt; 20 millions from server
                                </p>
                            </div>
                        )}
                        {!reportLoading && reportData.length > 0 && (
                            <UpcomingPayments20MTable
                                data={reportData}
                                businessUnitChart={businessUnitChart}
                                curDate={curDate}
                                onClose={() => setShowReport(false)}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default UpcomingPayments20MReport;
