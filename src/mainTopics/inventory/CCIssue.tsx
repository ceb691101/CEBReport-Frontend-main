// CCIssue.tsx
// Report: Inventory \ CC Issue
import React, { useEffect, useRef, useState } from "react";
import { Download, Printer, X, RotateCcw, Eye, Search } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import { createReportCsvBlob } from "../../utils/reportExport";

interface Department {
	DeptId: string;
	DeptName: string;
}

/** Mirrors CCIssueModel.cs */
interface CCIssueItem {
	Type: string | null;
	YrInd: number | null;
	MthInd: number | null;
	TrxType: string | null;
	TrxDt: string | null;
	DocPf: string | null;
	DocNo: string | null;
	Ref1: string | null;
	Ref2: string | null;
	Ref3: string | null;
	Ref4: string | null;
	Total: number | null;
	Remarks: string | null;
	IsRef: string | null;
	CctName: string | null;
}

interface ReportColumn {
	header: string;
	field: keyof CCIssueItem;
	width: string;
	align?: "center" | "right";
	mono?: boolean;
}

/* ────── Constants ────── */
const COMPANY_NAME = "Electricity Distribution Lanka (Private) Limited";
const REPORT_TITLE = "CC Issue";
const MAX_RECORDS = 5000;
const FETCH_TIMEOUT_MS = 310000; // longer than the API's 300s command timeout
const PAGE_SIZE = 9;

// Table, CSV and PDF columns. CctName is shown in the report heading. Widths total 100%.
const COLUMNS: ReportColumn[] = [
	{ header: "TYPE", field: "Type", width: "7%", align: "center" },
	{ header: "TRX_TYPE", field: "TrxType", width: "7%", align: "center" },
	{ header: "TRX_DATE", field: "TrxDt", width: "8%", align: "center", mono: true },
	{ header: "DOC_NO", field: "DocNo", width: "11%", mono: true },
	{ header: "Category/Job No", field: "IsRef", width: "9%" },
	{ header: "Ref1", field: "Ref1", width: "9%" },
	{ header: "Ref2", field: "Ref2", width: "8%" },
	{ header: "Ref3", field: "Ref3", width: "9%" },
	{ header: "Ref4", field: "Ref4", width: "7%" },
	{ header: "AMOUNT", field: "Total", width: "9%", align: "right", mono: true },
	{ header: "REMARKS", field: "Remarks", width: "16%" },
];
const TOTAL_INDEX = COLUMNS.findIndex((c) => c.field === "Total");

/* ────── Formatting helpers ────── */
const formatNumber = (num: number | null | undefined): string => {
	const n = Number(num ?? 0);
	const formatted = Math.abs(n).toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return n < 0 ? `(${formatted})` : formatted;
};

const cellValue = (item: CCIssueItem, field: keyof CCIssueItem): string => {
	if (field === "Total") return formatNumber(item.Total);
	// A missing Ref4 is printed as "null", as in the original report.
	if (field === "Ref4" && item.Ref4 == null) return "null";
	// Oracle CHAR columns arrive padded with trailing spaces.
	const value = String(item[field] ?? "").trim();
	if (field === "TrxDt") return value.split("T")[0].replace(/-/g, "/");
	// The leading digit of Type only controls the sort order.
	if (field === "Type") return value.replace(/^\d/, "");
	return value;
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

const alignClass = (c: ReportColumn): string =>
	c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left";

const toIsoDate = (d: Date): string =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const today = new Date();
const maxDate = toIsoDate(today);
const minDate = toIsoDate(new Date(today.getFullYear() - 20, today.getMonth(), today.getDate()));

/* ────── MAIN COMPONENT ────── */
const CCIssue: React.FC = () => {
	const { user } = useUser();
	const epfNo = user?.Userno || "";

	/* ── Cost Center list state ── */
	const [departments, setDepartments] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [deptLoading, setDeptLoading] = useState(true);
	const [deptError, setDeptError] = useState<string | null>(null);

	/* ── Report state ── */
	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");
	const [selectedDept, setSelectedDept] = useState<Department | null>(null);
	const [reportData, setReportData] = useState<CCIssueItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);

	// Set while a report request is in flight; blocks duplicate requests.
	const requestRef = useRef<AbortController | null>(null);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
	const inputClass =
		"pl-3 pr-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";
	const searchClass =
		"pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm";
	const pagerClass =
		"px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40";

	/* ────── Fetch Departments ────── */
	useEffect(() => {
		const fetchDepartments = async () => {
			if (!epfNo) {
				setDeptError("No EPF number available.");
				toast.error("Login required.");
				setDeptLoading(false);
				return;
			}

			setDeptLoading(true);
			setDeptError(null);
			try {
				const res = await fetch(`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`);
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const json = await res.json();
				const raw = Array.isArray(json) ? json : json.data || json.result || json.departments || [];
				setDepartments(
					raw.map((d: Partial<Department> & { deptId?: string; deptName?: string }) => ({
						DeptId: String(d.DeptId || d.deptId || "").trim(),
						DeptName: String(d.DeptName || d.deptName || "").trim(),
					}))
				);
			} catch (e) {
				setDeptError(e instanceof Error ? e.message : "Failed to load cost centers.");
				toast.error("Failed to load cost centers.");
			} finally {
				setDeptLoading(false);
			}
		};
		fetchDepartments();
	}, [epfNo]);

	// Cancel any pending report request when leaving the page.
	useEffect(() => () => requestRef.current?.abort(), []);

	const filtered = departments.filter(
		(d) =>
			d.DeptId.toLowerCase().includes(searchId.toLowerCase()) &&
			d.DeptName.toLowerCase().includes(searchName.toLowerCase())
	);
	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
		setSelectedDept(null);
		setReportData([]);
		setReportLoading(false);
	};

	/* ────── Fetch report for a selected Cost Center ────── */
	const fetchReport = async (dept: Department) => {
		if (requestRef.current || !validateInputs()) return;

		const controller = new AbortController();
		requestRef.current = controller;
		let timedOut = false;
		const timeoutId = setTimeout(() => {
			timedOut = true;
			controller.abort();
		}, FETCH_TIMEOUT_MS);

		setSelectedDept(dept);
		setReportData([]);
		setReportLoading(true);

		try {
			const params = new URLSearchParams({
				costctr: dept.DeptId,
				fromDate: fromDate.replace(/-/g, "/"),
				toDate: toDate.replace(/-/g, "/"),
			});
			const res = await fetch(`/misapi/api/ccissue/report?${params.toString()}`, {
				credentials: "include",
				headers: { Accept: "application/json" },
				signal: controller.signal,
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

			const json = await res.json();
			if (!json.success) throw new Error(json.message || "Failed to load data");
			if (requestRef.current !== controller) return;

			const items: CCIssueItem[] = json.data || [];
			if (items.length === 0) {
				toast.warn("No records found for the selected criteria.");
				setSelectedDept(null);
				return;
			}
			if (items.length > MAX_RECORDS) {
				throw new Error(`Too many records (${items.length}). Please refine your search.`);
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
			setSelectedDept(null);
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

	/* ────── Report headings and totals ────── */
	const costCtrDisplay = selectedDept?.DeptId || "";
	const cctName = (reportData.find((r) => r.CctName)?.CctName || selectedDept?.DeptName || "").trim();
	const periodLabel = `From: ${fromDate} To: ${toDate}`;
	const grandTotal = reportData.reduce((s, r) => s + (r.Total || 0), 0);
	const exportHeaders = COLUMNS.map((c) => c.header);
	const exportRow = (item: CCIssueItem): string[] => COLUMNS.map((c) => cellValue(item, c.field));

	/* ────── CSV download ────── */
	const downloadCSV = () => {
		if (reportData.length === 0) return;

		// "Total" label in the first column, the amount under the AMOUNT column.
		const totalRow = COLUMNS.map((c, i) => (c.field === "Total" ? formatNumber(grandTotal) : i === 0 ? "Total" : ""));
		const lines = [
			csvEscape(REPORT_TITLE),
			csvEscape(`Cost Center: ${costCtrDisplay} / ${cctName}`),
			csvEscape(periodLabel),
			"",
			exportHeaders.map(csvEscape).join(","),
			...reportData.map((item) => exportRow(item).map(csvEscape).join(",")),
			totalRow.map(csvEscape).join(","),
		];

		const blob = createReportCsvBlob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `CCIssue_${costCtrDisplay}_${fromDate}_${toDate}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	/* ────── PDF print ────── */
	const printPDF = () => {
		if (reportData.length === 0) return;

		const cellClass = (c: ReportColumn) => `${alignClass(c)}${c.mono ? " font-mono" : ""}`;
		const rows = reportData
			.map(
				(item) =>
					`<tr>${COLUMNS.map(
						(c) => `<td class="${cellClass(c)}">${htmlEscape(cellValue(item, c.field))}</td>`
					).join("")}</tr>`
			)
			.join("");

		const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { margin:0; font-family:Arial,Helvetica,sans-serif; }
    .company { margin:10px 8px 2px; text-align:center; font-weight:bold; color:#7A0000; font-size:14px; }
    .title { margin:2px 8px 4px; text-align:center; font-weight:bold; color:#7A0000; font-size:12px; }
    .info { margin:6px 8px; font-size:9px; display:flex; justify-content:space-between; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:7.5px; }
    th, td { border:1px solid #d1d5db; padding:3px; vertical-align:top; word-break:break-word; }
    th { background:#7A0000; color:white; }
    thead { display:table-header-group; }
    tr { page-break-inside:avoid; }
    .total td { background:#d3d3d3; font-weight:bold; }
    .text-left { text-align:left; }
    .text-center { text-align:center; }
    .text-right { text-align:right; }
    .font-mono { font-family:monospace; }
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
  <div class="company">${htmlEscape(COMPANY_NAME)}</div>
  <div class="title">${htmlEscape(REPORT_TITLE)} - ${htmlEscape(periodLabel)}</div>
  <div class="info">
    <div><strong>Cost Center:</strong> ${htmlEscape(costCtrDisplay)} / ${htmlEscape(cctName)}</div>
    <div style="font-weight:600; color:#4B5563;">Currency : LKR</div>
  </div>
  <table>
    <colgroup>${COLUMNS.map((c) => `<col style="width:${c.width}">`).join("")}</colgroup>
    <thead><tr>${exportHeaders.map((h) => `<th>${htmlEscape(h)}</th>`).join("")}</tr></thead>
    <tbody>
      ${rows}
      <tr class="total">
        <td colspan="${TOTAL_INDEX}" class="text-right">Total</td>
        <td class="text-right font-mono">${formatNumber(grandTotal)}</td>
        <td colspan="${COLUMNS.length - TOTAL_INDEX - 1}"></td>
      </tr>
    </tbody>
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
		// Printed directly: printReportWindow() would add a "Generated on" line.
		win.onload = () => win.print();
		win.onafterprint = () => win.close();
	};

	/* ────── RENDER ────── */
	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			<div className="flex justify-between items-center mb-4">
				<h2 className={`text-xl font-bold ${maroon}`}>{REPORT_TITLE}</h2>
			</div>

			<div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
					<div className="flex items-center gap-2">
						<label htmlFor="ccissue-from-date" className={`text-xs font-bold ${maroon} whitespace-nowrap`}>
							From Date:
						</label>
						<input
							id="ccissue-from-date"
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
						<label htmlFor="ccissue-to-date" className={`text-xs font-bold ${maroon} whitespace-nowrap`}>
							To Date:
						</label>
						<input
							id="ccissue-to-date"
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

			{/* ────── Cost Center List ────── */}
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
						className={searchClass}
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
						className={searchClass}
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

			{deptLoading && (
				<div className="flex flex-col items-center justify-center py-12">
					<div className="animate-spin rounded-full h-12 w-12 border-b-4 border-[#7A0000]"></div>
					<p className="mt-3 text-gray-600 text-sm">Loading cost centers...</p>
				</div>
			)}

			{deptError && (
				<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">{deptError}</div>
			)}

			{!deptLoading && !deptError && filtered.length === 0 && (
				<div className="text-center py-12 text-gray-500">No cost centers found.</div>
			)}

			{!deptLoading && !deptError && filtered.length > 0 && (
				<>
					<div className="overflow-x-auto rounded-lg border border-gray-200">
						<div className="max-h-[50vh] overflow-y-auto">
							<table className="w-full table-fixed text-left text-xs md:text-sm">
								<thead className={`${maroonGrad} text-white sticky top-0`}>
									<tr>
										<th className="px-4 py-2 w-1/4">Cost Center Code</th>
										<th className="px-4 py-2 w-1/2">Cost Center Name</th>
										<th className="px-4 py-2 w-1/4 text-center">Action</th>
									</tr>
								</thead>
								<tbody>
									{paginated.map((dept, i) => {
										const selected = selectedDept?.DeptId === dept.DeptId;
										return (
											<tr key={dept.DeptId} className={i % 2 ? "bg-white" : "bg-gray-50"}>
												<td className="px-4 py-2 truncate">{dept.DeptId}</td>
												<td className="px-4 py-2 truncate">{dept.DeptName}</td>
												<td className="px-4 py-2 text-center">
													<button
														onClick={() => fetchReport(dept)}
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
			{selectedDept && reportData.length > 0 && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto">
						<div className="p-2 max-h-[80vh] overflow-y-auto">
							<div className="flex justify-end gap-3 mb-6 md:mb-8">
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

							<h2 className={`text-lg md:text-xl font-bold text-center md:mb-2 ${maroon}`}>
								{REPORT_TITLE} - {periodLabel}
							</h2>
							<div className="flex justify-between text-sm mb-3 ml-5 mr-12">
								<div>
									<span className="font-bold">Cost Center:</span> {costCtrDisplay} / {cctName}
								</div>
								<div className="font-semibold text-gray-600">Currency : LKR</div>
							</div>

							<div className="mx-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
								<table className="min-w-[1500px] w-full table-fixed text-xs border-collapse">
									<colgroup>
										{COLUMNS.map((c) => (
											<col key={c.field} style={{ width: c.width }} />
										))}
									</colgroup>
									<thead className={`${maroonGrad} text-white`}>
										<tr>
											{COLUMNS.map((c) => (
												<th key={c.field} className={`px-2 py-2 border border-gray-300 ${alignClass(c)}`}>
													{c.header}
												</th>
											))}
										</tr>
									</thead>
									<tbody>
										{reportData.map((item, i) => (
											<tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
												{COLUMNS.map((c) => (
													<td
														key={c.field}
														className={`px-2 py-2 border border-gray-300 align-top break-words ${alignClass(c)} ${
															c.mono ? "font-mono" : ""
														}`}
													>
														{cellValue(item, c.field)}
													</td>
												))}
											</tr>
										))}
									</tbody>
									<tfoot>
										<tr className="bg-[#d3d3d3] font-bold">
											<td colSpan={TOTAL_INDEX} className="px-2 py-2 text-right border border-gray-300">
												Total
											</td>
											<td className="px-2 py-2 text-right font-mono border border-gray-300">
												{formatNumber(grandTotal)}
											</td>
											<td colSpan={COLUMNS.length - TOTAL_INDEX - 1} className="border border-gray-300"></td>
										</tr>
									</tfoot>
								</table>
							</div>
							<p className="text-xs text-gray-500 mx-5 mb-2 text-right">
								Total records: {reportData.length.toLocaleString()}
							</p>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};

export default CCIssue;
