// AnnualBudgetOpex.tsx
// Income & Expenditure → "Annual Budget (OPEX)"
// Income & OPEX budget preparation sheet for a cost centre: previous-year actual, current-year Jan-July actual,
// approved budget, plus blank columns (Aug-Dec estimate, total, next-year budget) to be filled in.
// Styled to match the system's standard report layout (e.g. Physical Verification Obsolete Idle AV/7A (FIFO)).
import React, { useEffect, useMemo, useState } from "react";
import { Download, Printer, X, RotateCcw, Eye, Search } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import { printReportWindow } from "../../utils/reportExport";

interface CostCentre {
  DeptId: string;
  DeptName: string;
}

interface BudgetItem {
  CatFlag: string;
  TitleCd: string;
  CatCode: string;
  Account: string;
  CatName: string;
  ActualPrv: number | null;
  Actual: number | null;
  TotalBudget: number | null;
  CctName: string;
}

interface Category {
  titleCd: string;
  name: string;
  rows: BudgetItem[];
  actualPrv: number;
  actual: number;
  budget: number;
}

/** A bold total line: label over Cost Code + Description, then the six amount cells. */
interface TotalLine {
  label: string;
  cells: string[];
  shaded: boolean;
}

interface Section {
  flag: string;
  label: string;
  categories: Category[];
  actualPrv: number;
  actual: number;
  budget: number;
}

const PAGE_SIZE = 9;
const FETCH_TIMEOUT_MS = 180000;
const ENDPOINT = "/misapi/api/annualbudgetopex";
const COL_COUNT = 8;
/** Column widths (%) for the printed A4-landscape table. */
const PRINT_COL_WIDTHS = [8, 28, 9, 9, 9, 9, 9, 9];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 11 }, (_, i) => CURRENT_YEAR - i);

/* ────── Helpers ────── */
const s = (v: any): string => (v === undefined || v === null ? "" : String(v).trim());
const num = (v: any): number | null => (v === undefined || v === null || v === "" || isNaN(Number(v)) ? null : Number(v));

const formatAmount = (v: number | null | undefined): string =>
  v === null || v === undefined ? "" : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

// "16/07/2026 11.14 AM"
const formatGeneratedAt = (d: Date): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour").padStart(2, "0")}.${get("minute")} ${get(
    "dayPeriod"
  ).toUpperCase()}`;
};

const parseApiResponse = (response: any): any[] => {
  if (Array.isArray(response)) return response;
  if (response?.data && Array.isArray(response.data)) return response.data;
  if (response?.Data && Array.isArray(response.Data)) return response.Data;
  if (response?.result && Array.isArray(response.result)) return response.result;
  return [];
};

const flagLabel = (flag: string): string => (flag === "X" ? "EXPENDITURE" : flag === "I" ? "INCOME" : flag || "OTHER");

/** Rows arrive ordered by flag (X before I), title, account: build flag → category groups with sub totals. */
const buildSections = (rows: BudgetItem[]): Section[] => {
  const sections: Section[] = [];
  rows.forEach((r) => {
    let sec = sections[sections.length - 1];
    if (!sec || sec.flag !== r.CatFlag) {
      sec = { flag: r.CatFlag, label: flagLabel(r.CatFlag), categories: [], actualPrv: 0, actual: 0, budget: 0 };
      sections.push(sec);
    }
    let cat = sec.categories[sec.categories.length - 1];
    if (!cat || cat.titleCd !== r.TitleCd) {
      cat = { titleCd: r.TitleCd, name: r.CatCode || r.TitleCd, rows: [], actualPrv: 0, actual: 0, budget: 0 };
      sec.categories.push(cat);
    }
    cat.rows.push(r);
    cat.actualPrv += r.ActualPrv || 0;
    cat.actual += r.Actual || 0;
    cat.budget += r.TotalBudget || 0;
    sec.actualPrv += r.ActualPrv || 0;
    sec.actual += r.Actual || 0;
    sec.budget += r.TotalBudget || 0;
  });
  return sections;
};

/* ────── MAIN COMPONENT ────── */
const AnnualBudgetOpex: React.FC = () => {
  const { user } = useUser();
  const epfNo = user?.Userno || "";

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  /* ── Cost centre list ── */
  const [data, setData] = useState<CostCentre[]>([]);
  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* ── Parameters ── */
  const [selectedDept, setSelectedDept] = useState<CostCentre | null>(null);
  const [year, setYear] = useState<number>(CURRENT_YEAR);
  const [month, setMonth] = useState<number>(12);

  /* ── Report ── */
  const [reportData, setReportData] = useState<BudgetItem[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportMeta, setReportMeta] = useState({ year: CURRENT_YEAR, month: 12, deptId: "", cctName: "" });
  const [generatedAt, setGeneratedAt] = useState("");

  /* ────── Fetch cost centres ────── */
  useEffect(() => {
    const load = async () => {
      if (!epfNo) {
        setError("No EPF number available. Please login again.");
        toast.error("No EPF number available. Please login again.");
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`, {
          method: "GET",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}, message: ${await res.text()}`);
        const raw = parseApiResponse(await res.json());
        setData(
          raw.map((item: any) => ({
            DeptId: s(item.DeptId ?? item.deptId),
            DeptName: s(item.DeptName ?? item.deptName),
          }))
        );
      } catch (e: any) {
        const msg = e.message?.includes("Failed to fetch")
          ? "Failed to connect to the server. Please check if the server is running."
          : e.message || "Failed to load cost centers.";
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [epfNo]);

  const filtered = useMemo(
    () =>
      data.filter(
        (d) =>
          (!searchId || d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
          (!searchName || d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
      ),
    [data, searchId, searchName]
  );

  useEffect(() => setPage(1), [searchId, searchName]);

  /* ────── Fetch report ────── */
  const handleViewReport = async () => {
    if (!selectedDept) return void toast.error("Please select a cost center.");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    setReportLoading(true);
    setReportData([]);
    setShowReport(true);

    try {
      const params = new URLSearchParams({ costctr: selectedDept.DeptId, year: String(year), month: String(month) });
      const res = await fetch(`${ENDPOINT}?${params.toString()}`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

      const json = await res.json();
      if (json?.errorMessage) throw new Error(json.errorDetails || json.errorMessage);

      const items: BudgetItem[] = parseApiResponse(json).map((i: any) => ({
        CatFlag: s(i.CatFlag ?? i.catFlag),
        TitleCd: s(i.TitleCd ?? i.titleCd),
        CatCode: s(i.CatCode ?? i.catCode),
        Account: s(i.Account ?? i.account),
        CatName: s(i.CatName ?? i.catName),
        ActualPrv: num(i.ActualPrv ?? i.actualPrv),
        Actual: num(i.Actual ?? i.actual),
        TotalBudget: num(i.TotalBudget ?? i.totalBudget),
        CctName: s(i.CctName ?? i.cctName),
      }));

      if (items.length === 0) {
        toast.warn("No records found for the selected criteria.");
        setShowReport(false);
        return;
      }

      setReportMeta({
        year,
        month,
        deptId: selectedDept.DeptId,
        cctName: items.find((i) => i.CctName)?.CctName || selectedDept.DeptName,
      });
      setGeneratedAt(formatGeneratedAt(new Date()));
      setReportData(items);
      toast.success(`${items.length} accounts loaded successfully.`);
    } catch (err: any) {
      toast.error(
        err.name === "AbortError"
          ? "Request timed out."
          : err.message?.includes("Failed to fetch")
          ? "Server unreachable. Please check your connection."
          : err.message || "Unknown error"
      );
      setReportData([]);
      setShowReport(false);
    } finally {
      clearTimeout(timeoutId);
      setReportLoading(false);
    }
  };

  const closeReport = () => {
    setShowReport(false);
    setReportData([]);
    setReportLoading(false);
  };

  const clearFilters = () => {
    setSearchId("");
    setSearchName("");
  };

  const clearAll = () => {
    clearFilters();
    setSelectedDept(null);
    setYear(CURRENT_YEAR);
    setMonth(12);
    closeReport();
    toast.info("Filters cleared.");
  };

  /* ────── Derived values ────── */
  const sections = useMemo(() => buildSections(reportData), [reportData]);
  const curYear = reportMeta.year;
  const prvYear = curYear - 1;
  const nextYear = curYear + 1;
  const reportTitle = `Annual Budget ${nextYear}`;
  const subTitle = "Income & OPEX Budget";
  const costCentreLine = `Cost Centre : ${reportMeta.deptId}${reportMeta.cctName ? ` / ${reportMeta.cctName}` : ""}`;

  /** Amount cells of one line: Actual prev | Jan-Jul | Aug-Dec (blank) | Total (blank) | Approved budget | Next budget (blank). */
  const amountCells = (prv: number | null, act: number | null, bgt: number | null): string[] => [
    formatAmount(prv),
    formatAmount(act),
    "",
    "",
    formatAmount(bgt),
    "",
  ];

  const subTotalLabel = (catName: string) => `SUB TOTAL OF ${catName.toUpperCase()}`;
  /** Section total shown in the body: only expenditure — the income totals are in the closing total rows. */
  const sectionTotal = (sec: Section): TotalLine | null =>
    sec.flag === "X" ? { label: "TOTAL EXPENDITURE", cells: amountCells(sec.actualPrv, sec.actual, sec.budget), shaded: true } : null;

  const expSec = sections.find((x) => x.flag === "X");
  const incSec = sections.find((x) => x.flag === "I");
  const incPrv = incSec?.actualPrv ?? 0;
  const incAct = incSec?.actual ?? 0;
  const incBgt = incSec?.budget ?? 0;
  /** Closing total rows, at the end of the same table (as in the original report). */
  const summaryLines: TotalLine[] = [
    { label: "TOTAL INCOME EXCLUDING LICENCEE ADJ.", cells: ["", "", "", "", "", ""], shaded: false },
    { label: "TOTAL INCOME INCLUDING LICENCEE ADJ.", cells: amountCells(incPrv, incAct, incBgt), shaded: true },
    {
      // GL balances are signed (income = credit / negative, expenditure = debit / positive),
      // so the net result is the plain sum — same as IncomeExpenditureRegionDetailed.
      label: "INCOME OVER EXPENDITURE",
      cells: amountCells(
        incPrv + (expSec?.actualPrv ?? 0),
        incAct + (expSec?.actual ?? 0),
        incBgt + (expSec?.budget ?? 0)
      ),
      shaded: false,
    },
  ];

  /* ────── CSV ────── */
  const downloadCSV = () => {
    if (reportData.length === 0) return;
    const lines: string[] = [
      csvEscape(reportTitle),
      csvEscape(subTitle),
      csvEscape(costCentreLine),
      "Currency: LKR",
      "",
      [
        "Cost Code",
        "Description",
        `Actual ${prvYear}`,
        `Current Year ${curYear} Jan - July (Actual)`,
        `Current Year ${curYear} Aug - Dec (Estimate)`,
        `Total ${curYear}`,
        `Approved Budget ${curYear}`,
        `Budget ${nextYear}`,
      ]
        .map(csvEscape)
        .join(","),
    ];
    // CSV keeps raw numbers (no thousands separators) so it can be summed in Excel.
    const raw = (v: number | null) => (v === null ? "" : v.toFixed(2));
    sections.forEach((sec) => {
      sec.categories.forEach((cat) => {
        lines.push(csvEscape(cat.name));
        cat.rows.forEach((r) =>
          lines.push([r.Account, r.CatName, raw(r.ActualPrv), raw(r.Actual), "", "", raw(r.TotalBudget), ""].map(csvEscape).join(","))
        );
        lines.push([subTotalLabel(cat.name), "", raw(cat.actualPrv), raw(cat.actual), "", "", raw(cat.budget), ""].map(csvEscape).join(","));
      });
      const st = sectionTotal(sec);
      if (st) lines.push([st.label, "", ...st.cells.map((c) => c.replace(/,/g, ""))].map(csvEscape).join(","));
      lines.push("");
    });
    summaryLines.forEach((l) => lines.push([l.label, "", ...l.cells.map((c) => c.replace(/,/g, ""))].map(csvEscape).join(",")));
    lines.push("");
    lines.push("Report Generated By :");
    lines.push("Report Certified By :");
    lines.push("Report Approved By :");
    lines.push(`Generated on,${csvEscape(generatedAt)}`);

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AnnualBudgetOPEX_${reportMeta.deptId}_${nextYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ────── PDF print ────── */
  const printPDF = () => {
    if (reportData.length === 0) return;

    const amountTds = (cells: string[]) => cells.map((v) => `<td class="cell right nowrap">${htmlEscape(v)}</td>`).join("");
    const totalTr = (l: TotalLine) =>
      `<tr class="tot-row${l.shaded ? " shaded" : ""}"><td class="cell" colspan="2">${htmlEscape(l.label)}</td>${amountTds(l.cells)}</tr>`;
    const body = sections
      .map((sec) => {
        const cats = sec.categories
          .map((cat) => {
            const rows = cat.rows
              .map(
                (r) =>
                  `<tr><td class="cell">${htmlEscape(r.Account)}</td><td class="cell">${htmlEscape(r.CatName)}</td>${amountTds(
                    amountCells(r.ActualPrv, r.Actual, r.TotalBudget)
                  )}</tr>`
              )
              .join("");
            return (
              `<tr class="cat-row"><td colspan="${COL_COUNT}">${htmlEscape(cat.name)}</td></tr>` +
              rows +
              totalTr({ label: subTotalLabel(cat.name), cells: amountCells(cat.actualPrv, cat.actual, cat.budget), shaded: true })
            );
          })
          .join("");
        const st = sectionTotal(sec);
        return cats + (st ? totalTr(st) : "");
      })
      .join("");
    const summaryBody = summaryLines.map(totalTr).join("");
    const colgroup = `<colgroup>${PRINT_COL_WIDTHS.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>`;
    const thead = `
    <thead>
      <tr>
        <th rowspan="2">Cost Code</th>
        <th rowspan="2">Description</th>
        <th rowspan="2">Actual ${prvYear}</th>
        <th colspan="2">Current Year ${curYear}</th>
        <th rowspan="2">Total ${curYear}</th>
        <th rowspan="2">Approved Budget ${curYear}</th>
        <th rowspan="2">Budget ${nextYear}</th>
      </tr>
      <tr>
        <th>Jan - July (Actual)</th>
        <th>Aug - Dec (Estimate)</th>
      </tr>
    </thead>`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>${htmlEscape(`${reportTitle} - ${reportMeta.deptId}`)}</title>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; font-size:10px; color:#111; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .title { font-weight:bold; font-size:16px; text-decoration:underline; margin-bottom:4px; }
    .subtitle { font-weight:bold; font-size:12px; text-decoration:underline; margin-bottom:4px; }
    .cct { font-weight:bold; font-size:11px; margin-bottom:2px; }
    .currency { text-align:right; font-size:10px; margin-bottom:4px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:8.5px; }
    .cell { border:1px solid #000; padding:3px 5px; vertical-align:top; word-wrap:break-word; overflow-wrap:anywhere; }
    .right { text-align:right; }
    .nowrap { white-space:nowrap; }
    thead { display:table-header-group; }
    tr { page-break-inside:avoid; }
    thead th { background:#e5e5e5; border:1px solid #000; padding:4px 5px; font-weight:bold; text-align:center; }
    .cat-row td { background:#d3d3d3; border:1px solid #000; padding:4px 5px; font-weight:bold; }
    .tot-row td { font-weight:bold; font-size:9.5px; padding:7px 5px; vertical-align:bottom; }
    .tot-row.shaded td { background:#d3d3d3; }
    .sign-block { margin-top:16px; font-size:9px; font-weight:bold; line-height:2.6; page-break-inside:avoid; }
    @page {
      size: A4 landscape;
      margin: 10mm 8mm 14mm 8mm;
      @bottom-left { content: "Generated on: ${generatedAt}"; font-size:7px; color:#333; }
      @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size:7px; color:#333; }
    }
  </style>
</head>
<body>
  <div class="title">${htmlEscape(reportTitle)}</div>
  <div class="subtitle">${htmlEscape(subTitle)}</div>
  <div class="cct">${htmlEscape(costCentreLine)}</div>
  <div class="currency">Currency: LKR</div>
  <table>${colgroup}${thead}<tbody>${body}${summaryBody}</tbody></table>
  <div class="sign-block">
    <div>Report Generated By &nbsp;&nbsp;: ..............................................</div>
    <div>Report Certified By &nbsp;&nbsp;&nbsp;: ..............................................</div>
    <div>Report Approved By &nbsp;&nbsp;&nbsp;: ..............................................</div>
  </div>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) return void toast.error("Popup blocked. Please allow popups.");
    win.document.write(html);
    win.document.close();
    win.onload = () => printReportWindow(win);
    win.onafterprint = () => win.close();
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const inputCls =
    "pl-3 pr-3 py-1.5 w-full md:w-36 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";
  const tdAmt = "px-4 py-2 border border-gray-300 text-right font-mono whitespace-nowrap";
  const tableHead = (
    <thead className={`${maroonGrad} text-white`}>
      <tr>
        <th rowSpan={2} className="px-4 py-2 border border-gray-300 w-[8%]">Cost Code</th>
        <th rowSpan={2} className="px-4 py-2 border border-gray-300 w-[28%]">Description</th>
        <th rowSpan={2} className="px-4 py-2 border border-gray-300 text-right">Actual {prvYear}</th>
        <th colSpan={2} className="px-4 py-1 border border-gray-300 text-center">Current Year {curYear}</th>
        <th rowSpan={2} className="px-4 py-2 border border-gray-300 text-right">Total {curYear}</th>
        <th rowSpan={2} className="px-4 py-2 border border-gray-300 text-right">Approved Budget {curYear}</th>
        <th rowSpan={2} className="px-4 py-2 border border-gray-300 text-right">Budget {nextYear}</th>
      </tr>
      <tr>
        <th className="px-4 py-1 border border-gray-300 text-right font-normal">Jan - July (Actual)</th>
        <th className="px-4 py-1 border border-gray-300 text-right font-normal">Aug - Dec (Estimate)</th>
      </tr>
    </thead>
  );
  const renderTotal = (l: TotalLine, key: string) => (
    <tr key={key} className={`font-bold ${l.shaded ? "bg-[#d3d3d3]" : "bg-white"}`}>
      <td colSpan={2} className="px-4 py-3 border border-gray-300">
        {l.label}
      </td>
      {l.cells.map((v, c) => (
        <td key={c} className={`${tdAmt} align-bottom`}>
          {v}
        </td>
      ))}
    </tr>
  );

  /* ────── RENDER ────── */
  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <div className="flex justify-between items-center mb-4">
        <h2 className={`text-xl font-bold ${maroon}`}>Annual Budget (OPEX)</h2>
      </div>

      {/* ────── Parameters ────── */}
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="flex flex-col md:flex-row flex-wrap gap-4 items-end">
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>Year</label>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={inputCls}>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>Month</label>
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={inputCls}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col">
            <label className={`text-xs font-bold ${maroon} mb-1`}>Cost Center</label>
            <div className="py-1.5 text-sm text-gray-700 min-w-[12rem]">
              {selectedDept ? (
                `${selectedDept.DeptId} - ${selectedDept.DeptName}`
              ) : (
                <span className="text-gray-400">Select from the list below</span>
              )}
            </div>
          </div>

          <button
            onClick={handleViewReport}
            disabled={!selectedDept || reportLoading}
            className={`flex items-center gap-1 px-3 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow ${
              !selectedDept || reportLoading ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            <Eye className="w-4 h-4" /> View
          </button>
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

      {/* ────── Cost Center List ────── */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchId}
            placeholder="Search by ID"
            onChange={(e) => setSearchId(e.target.value)}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
            autoComplete="off"
          />
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchName}
            placeholder="Search by Name"
            onChange={(e) => setSearchName(e.target.value)}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
            autoComplete="off"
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

      {loading && (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-[#7A0000]"></div>
          <p className="mt-3 text-gray-600 text-sm">Loading cost centers...</p>
        </div>
      )}

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="text-gray-600 bg-gray-100 p-4 rounded text-sm">No cost centers found.</div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <div className="max-h-[50vh] overflow-y-auto">
              <table className="w-full table-fixed text-left text-gray-700 text-xs md:text-sm">
                <thead className={`${maroonGrad} text-white sticky top-0`}>
                  <tr>
                    <th className="px-4 py-2 w-1/2">Cost Center Code</th>
                    <th className="px-4 py-2 w-1/2">Cost Center Name</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((dept, i) => (
                    <tr
                      key={`${dept.DeptId}-${i}`}
                      onClick={() => setSelectedDept(dept)}
                      className={`cursor-pointer ${
                        selectedDept?.DeptId === dept.DeptId
                          ? "bg-[#7A0000] text-white"
                          : i % 2
                          ? "bg-white hover:bg-gray-100"
                          : "bg-gray-50 hover:bg-gray-100"
                      }`}
                    >
                      <td className="px-4 py-2 truncate min-w-0">{dept.DeptId}</td>
                      <td className="px-4 py-2 truncate min-w-0">{dept.DeptName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end items-center gap-3 mt-3">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-gray-600">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}

      {/* ────── REPORT MODAL ────── */}
      {showReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
          <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
            {reportLoading && (
              <div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                <p className="text-sm text-gray-600">Preparing the income &amp; OPEX budget sheet...</p>
              </div>
            )}
            {!reportLoading && reportData.length > 0 && (
              <div className="p-2 md:p-2 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
                <div className="flex justify-end gap-3 mb-6 md:mb-8 print:hidden">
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

                <div className="ml-5 mr-12 mb-3">
                  <h2 className={`text-lg md:text-xl font-bold underline ${maroon}`}>{reportTitle}</h2>
                  <div className="font-bold underline text-sm md:text-base">{subTitle}</div>
                  <div className="flex justify-between items-end mt-1 text-xs md:text-sm">
                    <span className="font-bold">{costCentreLine}</span>
                    <span>Currency: LKR</span>
                  </div>
                </div>

                <div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
                  <table className="w-full min-w-[1100px] text-xs border-collapse">
                    {tableHead}
                    <tbody>
                      {sections.map((sec) => (
                        <React.Fragment key={sec.flag}>
                          {sec.categories.map((cat) => (
                            <React.Fragment key={`${sec.flag}-${cat.titleCd}`}>
                              <tr className="bg-gray-200">
                                <td colSpan={COL_COUNT} className={`px-4 py-2 border border-gray-300 font-bold ${maroon}`}>
                                  {cat.name}
                                </td>
                              </tr>
                              {cat.rows.map((r, i) => (
                                <tr key={`${r.Account}-${i}`} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                                  <td className="px-4 py-2 border border-gray-300 font-mono whitespace-nowrap">{r.Account}</td>
                                  <td className="px-4 py-2 border border-gray-300 break-words">{r.CatName}</td>
                                  {amountCells(r.ActualPrv, r.Actual, r.TotalBudget).map((v, c) => (
                                    <td key={c} className={tdAmt}>
                                      {v}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                              {renderTotal(
                                { label: subTotalLabel(cat.name), cells: amountCells(cat.actualPrv, cat.actual, cat.budget), shaded: true },
                                `sub-${sec.flag}-${cat.titleCd}`
                              )}
                            </React.Fragment>
                          ))}
                          {(() => {
                            const st = sectionTotal(sec);
                            return st ? renderTotal(st, `sec-${sec.flag}`) : null;
                          })()}
                        </React.Fragment>
                      ))}
                      {summaryLines.map((l, i) => renderTotal(l, `sum-${i}`))}
                    </tbody>
                  </table>
                  <p className="text-xs text-gray-500 mt-2 text-right px-2">
                    Total accounts: {reportData.length.toLocaleString()}
                  </p>
                </div>

                <div className="ml-5 mr-12 mt-6 mb-2 text-xs md:text-sm space-y-3">
                  <div className="font-semibold">Report Generated By &nbsp;&nbsp;: ................................</div>
                  <div className="font-semibold">Report Certified By &nbsp;&nbsp;&nbsp;: ................................</div>
                  <div className="font-semibold">Report Approved By &nbsp;&nbsp;&nbsp;: ................................</div>
                  <div className="text-gray-500 pt-1">Generated on: {generatedAt}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnnualBudgetOpex;
