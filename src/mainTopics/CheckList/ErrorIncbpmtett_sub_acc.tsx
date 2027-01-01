// ErrorIncbpmtett_sub_acc.tsx
import React, {useEffect, useRef, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Loader2} from "lucide-react";
import {toast} from "react-toastify";
import {createReportCsvBlob, printReportWindow} from "../../utils/reportExport";

interface ErrorItem {
	DeptId: string | null;
	GlCd: string | null;
	SubAc: string | null;
	DocNo: string | null;
	DocDt: string | null;
	DrAmt: number | null;
	CrAmt: number | null;
}

// The dates the displayed records were fetched with.
interface Period {
	from: string;
	to: string;
}

const FETCH_TIMEOUT_MS = 120000;
const REPORT_TITLE = "Error in CBPMTETT Sub Account";
const HEADERS = [
	"Department ID",
	"GL Code",
	"Sub Account",
	"Document Number",
	"Document Date",
	"Debit Amount",
	"Credit Amount",
];
const isAmountColumn = (index: number) => index >= 5;

const formatNumber = (num: number | null | undefined): string => {
	const n = num === null || num === undefined ? NaN : Number(num);
	if (isNaN(n)) return "0.00";
	const formatted = Math.abs(n).toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return n < 0 ? `(${formatted})` : formatted;
};

// The API sends "yyyy-MM-ddTHH:mm:ss"; taking the date part avoids time zone shifts.
const formatDate = (value: string | null): string => (value ? value.slice(0, 10) : "");

// Oracle CHAR columns arrive padded with trailing spaces.
const text = (value: string | null): string => (value ?? "").trim();

const rowCells = (it: ErrorItem): string[] => [
	text(it.DeptId),
	text(it.GlCd),
	text(it.SubAc),
	text(it.DocNo),
	formatDate(it.DocDt),
	formatNumber(it.DrAmt),
	formatNumber(it.CrAmt),
];

const csvEscape = (val: string): string => (/[,\r\n"]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val);

const escapeHtml = (val: string): string =>
	val.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const maxDate = (() => {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
})();

const ErrorIncbpmtettSubAcc: React.FC = () => {
	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
	const inputCls =
		"pl-3 pr-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";

	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");
	const [reportData, setReportData] = useState<ErrorItem[]>([]);
	const [period, setPeriod] = useState<Period | null>(null);
	const [loading, setLoading] = useState(false);
	const requestRef = useRef<AbortController | null>(null);

	// Cancel a request that is still running if the report card is closed.
	useEffect(() => () => requestRef.current?.abort(), []);

	const validateInputs = (): boolean => {
		if (!fromDate) return toast.error("Please select 'From Date'"), false;
		if (!toDate) return toast.error("Please select 'To Date'"), false;
		// Both are yyyy-MM-dd, so string order is date order.
		if (toDate < fromDate) return toast.error("'To Date' cannot be earlier than 'From Date'"), false;
		return true;
	};

	const fetchReport = async () => {
		if (requestRef.current || !validateInputs()) return;

		const controller = new AbortController();
		requestRef.current = controller;
		let timedOut = false;
		const timeoutId = setTimeout(() => {
			timedOut = true;
			controller.abort();
		}, FETCH_TIMEOUT_MS);

		setLoading(true);
		setReportData([]);
		setPeriod(null);

		try {
			const qs = new URLSearchParams({fromDate, toDate});
			const res = await fetch(`/misapi/api/errorincbpmtettsubacc/report?${qs.toString()}`, {
				credentials: "include",
				signal: controller.signal,
			});
			const json = await res.json().catch(() => null);

			// Web API errors carry the reason in Message / ExceptionMessage.
			if (!res.ok) throw new Error(json?.ExceptionMessage || json?.Message || `HTTP ${res.status}`);
			if (!json?.success) throw new Error(json?.message || "Failed to load data");

			const items: ErrorItem[] = json.data || [];
			if (items.length === 0) {
				toast.warn("No records found for the selected date range.");
				return;
			}

			setReportData(items);
			setPeriod({from: fromDate, to: toDate});
			toast.success(`${items.length} records loaded successfully.`);
		} catch (e) {
			if (controller.signal.aborted) {
				if (timedOut) toast.error("Request timed out.");
				return;
			}
			const message = e instanceof Error ? e.message : "Unknown error";
			toast.error(
				message.includes("Failed to fetch")
					? "Server unreachable. Please check your connection."
					: message
			);
		} finally {
			clearTimeout(timeoutId);
			if (requestRef.current === controller) {
				requestRef.current = null;
				setLoading(false);
			}
		}
	};

	const closeReport = () => {
		setReportData([]);
		setPeriod(null);
	};

	const clearAll = () => {
		requestRef.current?.abort();
		requestRef.current = null;
		setLoading(false);
		setFromDate("");
		setToDate("");
		closeReport();
		toast.info("Filters cleared.");
	};

	const periodLabel = period ? `From ${period.from} To ${period.to}` : "";

	const downloadCSV = () => {
		if (!period || reportData.length === 0) return;
		const lines = [
			csvEscape(REPORT_TITLE),
			csvEscape(periodLabel),
			"",
			HEADERS.join(","),
			...reportData.map((it) => rowCells(it).map(csvEscape).join(",")),
		];
		const blob = createReportCsvBlob(["\uFEFF" + lines.join("\n")], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "ErrorIncbpmtett_sub_acc.csv";
		a.click();
		URL.revokeObjectURL(url);
	};

	const printPDF = () => {
		if (!period || reportData.length === 0) return;
		const rows = reportData
			.map((it, i) => {
				const cells = rowCells(it)
					.map((v, j) => `<td class="${isAmountColumn(j) ? "amount" : ""}">${escapeHtml(v)}</td>`)
					.join("");
				return `<tr style="background:${i % 2 ? "#fff" : "#f9fafb"}">${cells}</tr>`;
			})
			.join("");

		const html = `<!DOCTYPE html><html><head><title>ErrorIncbpmtett_sub_acc</title><style>
@media print { @page { size: A4 landscape; margin: 8mm 5mm 10mm 5mm; @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 7px; color: gray; } } }
body{font-family:Arial,Helvetica,sans-serif;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.title{margin:10px 8px 4px;text-align:center;font-weight:bold;color:#7A0000;font-size:13px}
.info{margin:4px 8px;text-align:center;font-size:9.5px}
table{border-collapse:collapse;width:100%;font-size:8.5px;margin-top:10px}
thead{display:table-header-group}
tr{page-break-inside:avoid}
th{background:#7A0000;color:#fff;border:1px solid #d1d5db;padding:6px;text-align:center}
td{border:1px solid #d1d5db;padding:5px 6px;word-break:break-word}
.amount{text-align:right}
</style></head><body>
<div class="title">${escapeHtml(REPORT_TITLE)}</div>
<div class="info">${escapeHtml(periodLabel)}</div>
<table><thead><tr>${HEADERS.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
<div class="info">Total records: ${reportData.length.toLocaleString()}</div>
</body></html>`;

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

	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			<h2 className={`text-xl font-bold mb-4 ${maroon}`}>{REPORT_TITLE}</h2>

			<div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
					<div className="flex items-center gap-2">
						<label htmlFor="cbpmtett-from" className={`text-xs font-bold ${maroon} whitespace-nowrap`}>From Date:</label>
						<input id="cbpmtett-from" type="date" value={fromDate} max={maxDate} onChange={(e) => setFromDate(e.target.value)} className={`${inputCls} w-full`} />
					</div>
					<div className="flex items-center gap-2">
						<label htmlFor="cbpmtett-to" className={`text-xs font-bold ${maroon} whitespace-nowrap`}>To Date:</label>
						<input id="cbpmtett-to" type="date" value={toDate} max={maxDate} onChange={(e) => setToDate(e.target.value)} className={`${inputCls} w-full`} />
					</div>
				</div>
				<div className="flex mt-4">
					<button
						onClick={fetchReport}
						disabled={loading}
						className={`px-3 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1`}
					>
						{loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
						{loading ? "Loading..." : "View"}
					</button>
				</div>
				<div className="flex justify-end mt-4">
					<button onClick={clearAll} className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm">
						<RotateCcw className="w-3 h-3" /> Clear All
					</button>
				</div>
			</div>

			{period && reportData.length > 0 && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						<div className="p-2 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
							<div className="flex justify-end gap-3 mb-6 print:hidden">
								<button onClick={downloadCSV} className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50"><Download className="w-4 h-4" /> CSV</button>
								<button onClick={printPDF} className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50"><Printer className="w-4 h-4" /> PDF</button>
								<button onClick={closeReport} className="flex items-center gap-1 px-3 py-1.5 border border-red-400 text-red-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-red-50"><X className="w-4 h-4" /> Close</button>
							</div>

							<h2 className={`text-base md:text-lg font-bold text-center mb-1 ${maroon}`}>{REPORT_TITLE}</h2>
							<div className="text-sm text-center mb-3">{periodLabel}</div>

							<div className="ml-5 mr-5 mb-4 border border-gray-200 rounded-lg overflow-x-auto">
								<table className="w-full text-xs border-collapse min-w-[900px]">
									<thead className={`${maroonGrad} text-white`}>
										<tr>
											{HEADERS.map((h, j) => (
												<th key={h} className={`px-3 py-2 border border-gray-300 ${isAmountColumn(j) ? "text-right" : ""}`}>{h}</th>
											))}
										</tr>
									</thead>
									<tbody>
										{reportData.map((it, i) => (
											<tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
												{rowCells(it).map((v, j) => (
													<td key={j} className={`px-3 py-2 border border-gray-300 ${isAmountColumn(j) ? "text-right font-mono" : ""}`}>{v}</td>
												))}
											</tr>
										))}
									</tbody>
								</table>
								<p className="text-xs text-gray-500 mt-2 text-right px-2">Total records: {reportData.length.toLocaleString()}</p>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};

export default ErrorIncbpmtettSubAcc;
