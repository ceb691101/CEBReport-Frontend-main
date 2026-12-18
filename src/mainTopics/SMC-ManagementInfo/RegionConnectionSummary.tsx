// RegionConnectionSummary.tsx - Region Wise SMC Connection Summary Report
import { createReportCsvBlob, reportPrintTimestampHtml } from "../../utils/reportExport";
import React, {useEffect, useMemo, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";

interface Region {
	CompId: string;
	CompName: string;
}

interface SummaryItem {
	DeptProvince: string | null;
	DeptArea: string | null;
	DeptNm: string | null;
	Phase: string | null;
	ConnectionType: string | null;
	CommitedCost: number | null;
	CctName: string | null;
}

/** One report row (a CSC) with a count per Phase/Connection-type column. */
interface PivotRow {
	province: string;
	area: string;
	csc: string;
	counts: Record<string, number>;
	total: number;
}

const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;
const REPORT_TITLE = "Region Wise SMC Connection Summary Report";

const today = new Date();
const maxDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

const parseApiResponse = (response: any): any[] => {
	if (Array.isArray(response)) return response;
	if (response.data && Array.isArray(response.data)) return response.data;
	if (response.result && Array.isArray(response.result)) return response.result;
	if (response.Data && Array.isArray(response.Data)) return response.Data;
	return [];
};

const s = (v: any): string => (v === undefined || v === null ? "" : String(v).trim());
const esc = (v: string): string => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const RegionConnectionSummary: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";

	const [regions, setRegions] = useState<Region[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [regionLoading, setRegionLoading] = useState(true);
	const [regionError, setRegionError] = useState<string | null>(null);
	const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);

	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");
	const [period, setPeriod] = useState({from: "", to: ""});

	const [reportData, setReportData] = useState<SummaryItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	/* ────── Regions ────── */
	useEffect(() => {
		const load = async () => {
			if (!epfNo) {
				setRegionError("No EPF number available. Please login again.");
				toast.error("No EPF number available. Please login again.");
				setRegionLoading(false);
				return;
			}
			setRegionLoading(true);
			try {
				const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${encodeURIComponent(epfNo)}/70`, {
					method: "GET",
					headers: {"Content-Type": "application/json", Accept: "application/json"},
					credentials: "include",
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const raw = parseApiResponse(await res.json());
				setRegions(
					raw
						.map((i: any) => ({
							CompId: s(i.CompId ?? i.compId ?? i.COMP_ID),
							CompName: s(i.CompName ?? i.compName ?? i.CompNm ?? i.COMP_NM),
						}))
						.filter((r: Region) => r.CompId !== "")
				);
			} catch (e: any) {
				const msg = e.message.includes("Failed to fetch")
					? "Failed to connect to the server. Please check if the server is running."
					: e.message;
				setRegionError(msg);
				toast.error(msg);
			} finally {
				setRegionLoading(false);
			}
		};
		load();
	}, [epfNo]);

	const filtered = useMemo(
		() =>
			regions.filter(
				(r) =>
					(!searchId || r.CompId.toLowerCase().includes(searchId.toLowerCase())) &&
					(!searchName || r.CompName.toLowerCase().includes(searchName.toLowerCase()))
			),
		[regions, searchId, searchName]
	);

	useEffect(() => setPage(1), [searchId, searchName]);

	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	/* ────── Fetch report ────── */
	const fetchReport = async (region: Region) => {
		if (!fromDate || !toDate) {
			toast.error("Please select both From Date and To Date");
			return;
		}
		if (new Date(toDate) < new Date(fromDate)) {
			toast.error("'To Date' cannot be earlier than 'From Date'");
			return;
		}

		setSelectedRegion(region);
		setReportLoading(true);
		setReportData([]);
		setShowReport(true);
		setPeriod({from: fromDate, to: toDate});

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		try {
			const url = `/misapi/api/regionconnectionsummary/${encodeURIComponent(region.CompId)}/${encodeURIComponent(
				fromDate
			)}/${encodeURIComponent(toDate)}`;
			const res = await fetch(url, {credentials: "include", signal: controller.signal});
			clearTimeout(timeoutId);
			if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

			const json = await res.json();
			if (json.errorMessage) {
				throw new Error(json.errorDetails ? `${json.errorMessage} (${json.errorDetails})` : json.errorMessage);
			}

			const items: SummaryItem[] = parseApiResponse(json).map((i: any) => ({
				DeptProvince: s(i.deptProvince ?? i.DeptProvince),
				DeptArea: s(i.deptArea ?? i.DeptArea),
				DeptNm: s(i.deptNm ?? i.DeptNm),
				Phase: s(i.phase ?? i.Phase),
				ConnectionType: s(i.connectionType ?? i.ConnectionType),
				CommitedCost: i.commitedCost ?? i.CommitedCost ?? null,
				CctName: s(i.cctName ?? i.CctName),
			}));

			if (items.length === 0) {
				toast.warn("No records found for the selected criteria.");
				setShowReport(false);
				return;
			}
			setReportData(items);
			toast.success(`${items.length} records loaded successfully.`);
		} catch (e: any) {
			clearTimeout(timeoutId);
			toast.error(
				e.name === "AbortError"
					? "Request timed out."
					: e.message.includes("Failed to fetch")
					? "Server unreachable. Please check your connection."
					: e.message
			);
			setReportData([]);
			setShowReport(false);
		} finally {
			setReportLoading(false);
		}
	};

	const closeReport = () => {
		setShowReport(false);
		setReportData([]);
		setReportLoading(false);
	};

	/* ────── Pivot: one row per CSC, one column per Phase/Connection type ────── */
	const {columns, pivotRows, colTotals, grandTotal} = useMemo(() => {
		const colKey = (r: SummaryItem) => `${r.Phase}|${r.ConnectionType}`;
		const colSet = new Map<string, {phase: string; type: string}>();
		reportData.forEach((r) => colSet.set(colKey(r), {phase: r.Phase || "", type: r.ConnectionType || ""}));
		const cols = Array.from(colSet.entries())
			.sort((a, b) => {
				const pa = Number(a[1].phase),
					pb = Number(b[1].phase);
				if (pa !== pb && !isNaN(pa) && !isNaN(pb)) return pa - pb;
				const ta = Number(a[1].type),
					tb = Number(b[1].type);
				if (ta !== tb && !isNaN(ta) && !isNaN(tb)) return ta - tb;
				return a[0].localeCompare(b[0]);
			})
			.map(([key, v]) => ({key, label: `${v.phase} - ${v.type}`}));

		const map = new Map<string, PivotRow>();
		reportData.forEach((r) => {
			const k = [r.DeptProvince, r.DeptArea, r.DeptNm].join("|");
			let row = map.get(k);
			if (!row) {
				row = {province: r.DeptProvince || "", area: r.DeptArea || "", csc: r.DeptNm || "", counts: {}, total: 0};
				map.set(k, row);
			}
			const n = Number(r.CommitedCost) || 0;
			row.counts[colKey(r)] = (row.counts[colKey(r)] || 0) + n;
			row.total += n;
		});
		const rowsArr = Array.from(map.values());

		const totals: Record<string, number> = {};
		let grand = 0;
		rowsArr.forEach((r) => {
			cols.forEach((c) => (totals[c.key] = (totals[c.key] || 0) + (r.counts[c.key] || 0)));
			grand += r.total;
		});
		return {columns: cols, pivotRows: rowsArr, colTotals: totals, grandTotal: grand};
	}, [reportData]);

	const regionName = reportData.find((r) => r.CctName)?.CctName || selectedRegion?.CompName || "";
	const regionDisplay = selectedRegion?.CompId || "";

	/** Province / area are only shown on the first row of each group. */
	const showProvince = (i: number) => i === 0 || pivotRows[i].province !== pivotRows[i - 1].province;
	const showArea = (i: number) =>
		showProvince(i) || pivotRows[i].area !== pivotRows[i - 1].area;

	/* ────── CSV ────── */
	const downloadCSV = () => {
		if (!pivotRows.length) return;
		const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
		const lines = [
			q(REPORT_TITLE),
			q(`Division/Region : ${regionDisplay}/${regionName}`),
			q(`From ${period.from} To ${period.to}`),
			"",
			["Province", "Area", "CSC", ...columns.map((c) => `Phase/ Connection Type ${c.label}`), "Total"].map(q).join(","),
			...pivotRows.map((r, i) =>
				[
					showProvince(i) ? r.province : "",
					showArea(i) ? r.area : "",
					r.csc,
					...columns.map((c) => r.counts[c.key] || 0),
					r.total,
				]
					.map(q)
					.join(",")
			),
			["Total", "", "", ...columns.map((c) => colTotals[c.key] || 0), grandTotal].map(q).join(","),
		];
		const blob = createReportCsvBlob([lines.join("\r\n")], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `RegionConnectionSummary_${regionDisplay}_${period.from}_${period.to}.csv`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	};

	/* ────── PDF (print window, inline styles only) ────── */
	const printPDF = () => {
		if (!pivotRows.length) return;
		const head =
			`<tr><th rowspan="2">Province</th><th rowspan="2">Area</th><th rowspan="2">CSC</th>` +
			columns.map(() => `<th>Phase/ Connection Type</th>`).join("") +
			`<th rowspan="2">Total</th></tr><tr>` +
			columns.map((c) => `<th>${esc(c.label)}</th>`).join("") +
			`</tr>`;
		const body = pivotRows
			.map(
				(r, i) =>
					`<tr style="background:${i % 2 ? "#f9fafb" : "#fff"};"><td>${showProvince(i) ? esc(r.province) : ""}</td><td>${
						showArea(i) ? esc(r.area) : ""
					}</td><td>${esc(r.csc)}</td>` +
					columns.map((c) => `<td style="text-align:center;">${r.counts[c.key] || 0}</td>`).join("") +
					`<td style="text-align:center;font-weight:bold;">${r.total}</td></tr>`
			)
			.join("");
		const totalRow =
			`<tr style="font-weight:bold;background:#f3e8e8;"><td colspan="3" style="text-align:right;">Total</td>` +
			columns.map((c) => `<td style="text-align:center;">${colTotals[c.key] || 0}</td>`).join("") +
			`<td style="text-align:center;">${grandTotal}</td></tr>`;

		const win = window.open("", "_blank");
		if (!win) {
			toast.error("Please allow pop-ups to print the report.");
			return;
		}
		win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${REPORT_TITLE}</title>
<style>
  @page { size: landscape; margin: 10mm 8mm; }
  body { font-family: Arial, sans-serif; font-size: 9px; margin: 0; padding: 4px;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h2 { text-align: center; color: #7A0000; font-size: 14px; margin: 0 0 6px 0; }
  .info { font-size: 10px; margin-bottom: 8px; display: flex; justify-content: space-between; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { background: #7A0000; color: #fff; border: 1px solid #5a0000; padding: 3px 4px; text-align: center; }
  td { border: 1px solid #d1d5db; padding: 3px 4px; }
</style></head><body>${reportPrintTimestampHtml()}
<h2>${REPORT_TITLE}</h2>
<div class="info"><div><strong>Division/Region :</strong> ${esc(regionDisplay)}/${esc(regionName)}</div>
<div><strong>From:</strong> ${period.from} <strong>To:</strong> ${period.to}</div></div>
<table><thead>${head}</thead><tbody>${body}${totalRow}</tbody></table>
<script>window.onload = function () { window.print(); };</script>
</body></html>`);
		win.document.close();
	};

	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			{/* Header */}
			<div className="flex justify-between items-center mb-4">
				<h2 className={`text-xl font-bold ${maroon}`}>{REPORT_TITLE} - Region Selection</h2>
			</div>

			{/* Date + search controls */}
			<div className="flex flex-wrap gap-3 justify-end items-end mb-4">
				<div className="flex flex-col">
					<label className={`text-xs font-bold ${maroon} mb-1`}>From Date</label>
					<input
						type="date"
						value={fromDate}
						max={maxDate}
						onChange={(e) => setFromDate(e.target.value)}
						className="pl-3 pr-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
					/>
				</div>
				<div className="flex flex-col">
					<label className={`text-xs font-bold ${maroon} mb-1`}>To Date</label>
					<input
						type="date"
						value={toDate}
						max={maxDate}
						onChange={(e) => setToDate(e.target.value)}
						className="pl-3 pr-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
					/>
				</div>
				<div className="relative">
					<Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
					<input
						type="text"
						value={searchId}
						placeholder="Search by Region ID"
						onChange={(e) => setSearchId(e.target.value)}
						className="pl-8 pr-3 py-1.5 w-40 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
						autoComplete="off"
					/>
				</div>
				<div className="relative">
					<Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
					<input
						type="text"
						value={searchName}
						placeholder="Search by Name"
						onChange={(e) => setSearchName(e.target.value)}
						className="pl-8 pr-3 py-1.5 w-40 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
						autoComplete="off"
					/>
				</div>
				{(searchId || searchName) && (
					<button
						onClick={() => {
							setSearchId("");
							setSearchName("");
						}}
						className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm"
					>
						<RotateCcw className="w-3 h-3" /> Clear
					</button>
				)}
			</div>

			{regionLoading && (
				<div className="text-center py-8">
					<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7A0000] mx-auto"></div>
					<p className="mt-2 text-gray-600">Loading regions...</p>
				</div>
			)}

			{regionError && (
				<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">Error: {regionError}</div>
			)}

			{!regionLoading && !regionError && filtered.length === 0 && (
				<div className="text-gray-600 bg-gray-100 p-4 rounded">No regions found.</div>
			)}

			{!regionLoading && !regionError && filtered.length > 0 && (
				<>
					<div className="overflow-x-auto rounded-lg border border-gray-200">
						<div className="max-h-[50vh] overflow-y-auto">
							<table className="w-full table-fixed text-left text-gray-700 text-sm">
								<thead className={`${maroonGrad} text-white sticky top-0`}>
									<tr>
										<th className="px-4 py-2 w-1/4">Region Code</th>
										<th className="px-4 py-2 w-1/2">Region Name</th>
										<th className="px-4 py-2 w-1/4 text-center">Action</th>
									</tr>
								</thead>
								<tbody>
									{paginated.map((region, i) => (
										<tr
											key={`${region.CompId}-${i}`}
											className={`${i % 2 ? "bg-white" : "bg-gray-50"} ${
												selectedRegion?.CompId === region.CompId ? "ring-2 ring-[#7A0000] ring-inset" : ""
											}`}
										>
											<td className="px-4 py-2 truncate font-mono">{region.CompId}</td>
											<td className="px-4 py-2 truncate">{region.CompName}</td>
											<td className="px-4 py-2 text-center">
												<button
													onClick={() => fetchReport(region)}
													disabled={!fromDate || !toDate}
													className={`px-3 py-1 ${
														selectedRegion?.CompId === region.CompId ? "bg-green-600 text-white" : maroonGrad + " text-white"
													} rounded-md text-xs font-medium hover:brightness-110 transition shadow disabled:opacity-50`}
												>
													<Eye className="inline-block mr-1 w-3 h-3" />
													{selectedRegion?.CompId === region.CompId ? "Viewing" : "View Report"}
												</button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>

					<div className="flex justify-end items-center gap-2 mt-1">
						<button
							onClick={() => setPage((p) => Math.max(1, p - 1))}
							disabled={page === 1}
							className="px-2 py-0.5 border rounded bg-white text-gray-600 text-[10px] hover:bg-gray-100 disabled:opacity-40"
						>
							Previous
						</button>
						<span className="text-[10px] text-gray-500">
							Page {page} of {totalPages}
						</span>
						<button
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
							disabled={page >= totalPages}
							className="px-2 py-0.5 border rounded bg-white text-gray-600 text-[10px] hover:bg-gray-100 disabled:opacity-40"
						>
							Next
						</button>
					</div>
				</>
			)}

			{/* Report modal */}
			{showReport && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="p-16 flex flex-col items-center justify-center gap-4">
								<div className="animate-spin rounded-full h-14 w-14 border-b-4 border-[#7A0000]"></div>
								<p className="text-lg font-bold text-[#7A0000]">Loading Report...</p>
							</div>
						)}

						{!reportLoading && pivotRows.length > 0 && (
							<div className="p-2 md:p-2 max-h-[80vh] overflow-y-auto">
								<div className="flex justify-end gap-3 mb-4">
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

								<h2 className={`text-lg md:text-xl font-bold text-center mb-2 ${maroon}`}>{REPORT_TITLE}</h2>
								<div className="flex justify-between text-sm mb-3 ml-5 mr-12 flex-wrap gap-2">
									<div>
										<span className="font-bold">Division/Region :</span> {regionDisplay}/{regionName}
									</div>
									<div>
										<span className="font-bold">From:</span> {period.from}{" "}
										<span className="font-bold ml-2">To:</span> {period.to}
									</div>
								</div>

								<div className="ml-5 mb-5 border border-gray-200 rounded-lg overflow-x-auto">
									<table className="w-full min-w-[900px] text-xs border-collapse">
										<thead className={`${maroonGrad} text-white`}>
											<tr>
												<th rowSpan={2} className="px-3 py-2 border border-gray-300">Province</th>
												<th rowSpan={2} className="px-3 py-2 border border-gray-300">Area</th>
												<th rowSpan={2} className="px-3 py-2 border border-gray-300">CSC</th>
												{columns.map((c) => (
													<th key={c.key} className="px-3 py-1 border border-gray-300 text-center font-normal">
														Phase/ Connection Type
													</th>
												))}
												<th rowSpan={2} className="px-3 py-2 border border-gray-300 text-center">Total</th>
											</tr>
											<tr>
												{columns.map((c) => (
													<th key={c.key} className="px-3 py-1 border border-gray-300 text-center">
														{c.label}
													</th>
												))}
											</tr>
										</thead>
										<tbody>
											{pivotRows.map((r, i) => (
												<tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
													<td className="px-3 py-2 border border-gray-200">{showProvince(i) ? r.province : ""}</td>
													<td className="px-3 py-2 border border-gray-200">{showArea(i) ? r.area : ""}</td>
													<td className="px-3 py-2 border border-gray-200">{r.csc}</td>
													{columns.map((c) => (
														<td key={c.key} className="px-3 py-2 border border-gray-200 text-center">
															{r.counts[c.key] || 0}
														</td>
													))}
													<td className="px-3 py-2 border border-gray-200 text-center font-bold">{r.total}</td>
												</tr>
											))}
											<tr className="bg-red-50 font-bold">
												<td colSpan={3} className="px-3 py-2 border border-gray-300 text-right">
													Total
												</td>
												{columns.map((c) => (
													<td key={c.key} className="px-3 py-2 border border-gray-300 text-center">
														{colTotals[c.key] || 0}
													</td>
												))}
												<td className="px-3 py-2 border border-gray-300 text-center">{grandTotal}</td>
											</tr>
										</tbody>
									</table>
								</div>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
};

export default RegionConnectionSummary;
