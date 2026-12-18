// WorkInProgressMonthlyArea.tsx
import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, {useEffect, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";

interface Region {
	CompId: string;
	CompName: string;
}

interface MonthlyDetailItem {
	LogYr: string | null;
	LogMth: string | null;
	DeptId: string | null;
	ProjectNo: string | null;
	CatCd: string | null;
	DocPf: string | null;
	DocNo: string | null;
	AcctDt: string | null;
	DedAmount: number | null;
	ResType: string | null;
	AddAmount: number | null;
	CctName: string | null;
}

/** One report row: a document with LAB / MAT / OTHER debit + credit columns. */
interface PivotRow {
	deptId: string;
	projectNo: string;
	catCd: string;
	docPf: string;
	docNo: string;
	date: string;
	labDr: number;
	labCr: number;
	matDr: number;
	matCr: number;
	othDr: number;
	othCr: number;
	totDr: number;
	totCr: number;
}

const MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];

const parseApiResponse = (response: any): any[] => {
	if (Array.isArray(response)) return response;
	if (response.data && Array.isArray(response.data)) return response.data;
	if (response.result && Array.isArray(response.result)) return response.result;
	if (response.Data && Array.isArray(response.Data)) return response.Data;
	console.warn("Unexpected API response format:", response);
	return [];
};

/* ────── Constants ────── */
const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;

/* ────── Helpers ────── */
const formatNumber = (num: number | null | undefined): string => {
	const n = num === null || num === undefined ? NaN : Number(num);
	if (isNaN(n)) return "0.00";
	const formatted = Math.abs(n).toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return n < 0 ? `(${formatted})` : formatted;
};

const csvEscape = (val: string | number | null | undefined): string => {
	if (val == null) return "";
	const str = String(val);
	if (/[,\n"]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
	return str;
};

const formatDate = (d: string | null): string => (d ? d.substring(0, 10) : "");

/* ────── MAIN COMPONENT ────── */
const WorkInProgressMonthlyArea: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";

	/* ── Region (company) list state ── */
	const [regions, setRegions] = useState<Region[]>([]);
	const [filtered, setFiltered] = useState<Region[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);

	/* ── Year / month ── */
	const now = new Date();
	const [year, setYear] = useState<number>(now.getFullYear());
	const [month, setMonth] = useState<number>(now.getMonth() + 1);
	const yearOptions = Array.from({length: 15}, (_, i) => now.getFullYear() - i);

	/* ── Report state ── */
	const [reportData, setReportData] = useState<MonthlyDetailItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);
	// Period the loaded report was generated for (so the title doesn't change while editing the filters)
	const [reportPeriod, setReportPeriod] = useState({year: now.getFullYear(), month: now.getMonth() + 1});

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	/* ────── Fetch areas (role-scoped by the server, level 50 = areas) ────── */
	useEffect(() => {
		const fetchRegions = async () => {
			if (!epfNo) {
				setError("No EPF number available. Please login again.");
				toast.error("No EPF number available. Please login again.");
				setLoading(false);
				return;
			}

			setLoading(true);
			setError(null);
			try {
				const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${encodeURIComponent(epfNo)}/50`, {
					method: "GET",
					headers: {"Content-Type": "application/json", Accept: "application/json"},
					credentials: "include",
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const parsed = await res.json();
				const rawData = parseApiResponse(parsed);
				const final: Region[] = rawData.map((item: any) => ({
					CompId: item.CompId?.toString().trim() || "",
					CompName: item.CompName?.toString().trim() || "",
				}));
				setRegions(final);
				setFiltered(final);
			} catch (e: any) {
				const msg = e.message.includes("Failed to fetch")
					? "Failed to connect to the server. Please check if the server is running."
					: e.message;
				setError(msg);
				toast.error(msg);
			} finally {
				setLoading(false);
			}
		};
		fetchRegions();
	}, [epfNo]);

	/* ────── Filter regions ────── */
	useEffect(() => {
		const f = regions.filter(
			(r) =>
				(!searchId || r.CompId.toLowerCase().includes(searchId.toLowerCase())) &&
				(!searchName || r.CompName.toLowerCase().includes(searchName.toLowerCase()))
		);
		setFiltered(f);
		setPage(1);
	}, [searchId, searchName, regions]);

	/* ────── Fetch report ────── */
	const fetchReport = async (region: Region) => {
		setSelectedRegion(region);

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		setReportLoading(true);
		setReportData([]);
		setShowReport(true);
		setReportPeriod({year, month});

		try {
			const url = `/misapi/api/workinprogressmonthlyarea/${encodeURIComponent(region.CompId)}/${year}/${month}`;

			const res = await fetch(url, {credentials: "include", signal: controller.signal});
			clearTimeout(timeoutId);

			if (!res.ok) {
				const txt = await res.text();
				throw new Error(`HTTP ${res.status}: ${txt}`);
			}

			const json = await res.json();
			if (json.errorMessage) throw new Error(json.errorMessage);

			const items: MonthlyDetailItem[] = parseApiResponse(json);
			if (items.length === 0) {
				toast.warn("No records found for the selected criteria.");
				setShowReport(false);
				return;
			}

			setReportData(items);
			toast.success(`${items.length} records loaded successfully.`);
		} catch (e: any) {
			if (e.name === "AbortError") {
				toast.error("Request timed out.");
			} else {
				const msg = e.message.includes("Failed to fetch")
					? "Server unreachable. Please check your connection."
					: e.message;
				toast.error(msg);
			}
			setReportData([]);
			setShowReport(false);
		} finally {
			setReportLoading(false);
		}
	};

	const clearFilters = () => {
		setSearchId("");
		setSearchName("");
	};

	const closeReport = () => {
		setShowReport(false);
		setReportData([]);
		setReportLoading(false);
	};

	/* ────── Pivot LAB / MAT / OTHER into one row per document ────── */
	const pivotRows: PivotRow[] = (() => {
		const map = new Map<string, PivotRow>();
		reportData.forEach((r) => {
			const key = [r.DeptId, r.ProjectNo, r.CatCd, r.DocPf, r.DocNo, formatDate(r.AcctDt)].join("|");
			let row = map.get(key);
			if (!row) {
				row = {
					deptId: r.DeptId || "",
					projectNo: r.ProjectNo || "",
					catCd: r.CatCd || "",
					docPf: r.DocPf || "",
					docNo: r.DocNo || "",
					date: formatDate(r.AcctDt),
					labDr: 0,
					labCr: 0,
					matDr: 0,
					matCr: 0,
					othDr: 0,
					othCr: 0,
					totDr: 0,
					totCr: 0,
				};
				map.set(key, row);
			}
			// Debit = ADD amount, Credit = DED amount
			const dr = r.AddAmount || 0;
			const cr = r.DedAmount || 0;
			if (r.ResType === "LAB") {
				row.labDr += dr;
				row.labCr += cr;
			} else if (r.ResType === "MAT") {
				row.matDr += dr;
				row.matCr += cr;
			} else {
				row.othDr += dr;
				row.othCr += cr;
			}
			row.totDr += dr;
			row.totCr += cr;
		});
		return Array.from(map.values());
	})();

	const totals = pivotRows.reduce(
		(t, r) => ({
			labDr: t.labDr + r.labDr,
			labCr: t.labCr + r.labCr,
			matDr: t.matDr + r.matDr,
			matCr: t.matCr + r.matCr,
			othDr: t.othDr + r.othDr,
			othCr: t.othCr + r.othCr,
			totDr: t.totDr + r.totDr,
			totCr: t.totCr + r.totCr,
		}),
		{labDr: 0, labCr: 0, matDr: 0, matCr: 0, othDr: 0, othCr: 0, totDr: 0, totCr: 0}
	);

	const regionName = reportData.find((r) => r.CctName)?.CctName || selectedRegion?.CompName || "";
	const regionDisplay = selectedRegion?.CompId || "";
	const reportTitle = `Work in Progress - Monthly Detail Report (Area Wise) for ${MONTHS[reportPeriod.month - 1]} / ${
		reportPeriod.year
	}`;

	/** Dept Id is only shown on the first row of each department. */
	const showDept = (i: number) => i === 0 || pivotRows[i].deptId !== pivotRows[i - 1].deptId;

	/* ────── CSV download ────── */
	const downloadCSV = () => {
		if (pivotRows.length === 0) return;

		const titleRows = [
			csvEscape(reportTitle),
			csvEscape(`Area: ${regionDisplay}/${regionName}`),
			"Currency: LKR",
			"",
		];

		const groupHeader = ",,,,,,LAB,,MAT,,OTHER,,Total,";
		const headers = [
			"Dept Id",
			"Project No.",
			"Cat Code",
			"Document Profile",
			"Document No.",
			"Date",
			"Debit",
			"Credit",
			"Debit",
			"Credit",
			"Debit",
			"Credit",
			"Debit",
			"Credit",
		];

		const rows: string[] = [groupHeader, headers.join(",")];
		pivotRows.forEach((r, i) => {
			rows.push(
				[
					csvEscape(showDept(i) ? r.deptId : ""),
					csvEscape(r.projectNo),
					csvEscape(r.catCd),
					csvEscape(r.docPf),
					csvEscape(r.docNo),
					csvEscape(r.date),
					csvEscape(formatNumber(r.labDr)),
					csvEscape(formatNumber(r.labCr)),
					csvEscape(formatNumber(r.matDr)),
					csvEscape(formatNumber(r.matCr)),
					csvEscape(formatNumber(r.othDr)),
					csvEscape(formatNumber(r.othCr)),
					csvEscape(formatNumber(r.totDr)),
					csvEscape(formatNumber(r.totCr)),
				].join(",")
			);
		});

		rows.push(
			[
				"Total",
				"",
				"",
				"",
				"",
				"",
				csvEscape(formatNumber(totals.labDr)),
				csvEscape(formatNumber(totals.labCr)),
				csvEscape(formatNumber(totals.matDr)),
				csvEscape(formatNumber(totals.matCr)),
				csvEscape(formatNumber(totals.othDr)),
				csvEscape(formatNumber(totals.othCr)),
				csvEscape(formatNumber(totals.totDr)),
				csvEscape(formatNumber(totals.totCr)),
			].join(",")
		);

		const csv = [...titleRows, ...rows].join("\n");
		const blob = createReportCsvBlob([csv], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `WIPMonthlyArea_${regionDisplay}_${reportPeriod.year}_${String(reportPeriod.month).padStart(
			2,
			"0"
		)}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	/* ────── PDF print ──────
	   This HTML is written into a new window, so it can't use Tailwind – everything is inline / <style>.
	*/
	const printPDF = () => {
		if (pivotRows.length === 0) return;

		const cell = "padding:4px 6px; border:1px solid #d1d5db; font-size:8px;";
		const num = `${cell} text-align:right; font-family:monospace;`;

		let rows = "";
		pivotRows.forEach((r, i) => {
			rows += `
        <tr style="background:${i % 2 ? "#ffffff" : "#f9fafb"};">
          <td style="${cell}">${showDept(i) ? r.deptId : ""}</td>
          <td style="${cell}">${r.projectNo}</td>
          <td style="${cell}">${r.catCd}</td>
          <td style="${cell}">${r.docPf}</td>
          <td style="${cell}">${r.docNo}</td>
          <td style="${cell} text-align:center;">${r.date}</td>
          <td style="${num}">${formatNumber(r.labDr)}</td>
          <td style="${num}">${formatNumber(r.labCr)}</td>
          <td style="${num}">${formatNumber(r.matDr)}</td>
          <td style="${num}">${formatNumber(r.matCr)}</td>
          <td style="${num}">${formatNumber(r.othDr)}</td>
          <td style="${num}">${formatNumber(r.othCr)}</td>
          <td style="${num}">${formatNumber(r.totDr)}</td>
          <td style="${num}">${formatNumber(r.totCr)}</td>
        </tr>`;
		});

		const th = "padding:4px 6px; border:1px solid #d1d5db; text-align:center;";
		const html = `
<!DOCTYPE html>
<html>
<head>
  <title>${reportTitle}</title>
  <style>
    @media print {
      @page { size: landscape; margin: 8mm 5mm 10mm 5mm; }
      body { margin:0; font-family:Arial,Helvetica,sans-serif; }
      thead { display: table-header-group; }
      tr { page-break-inside: avoid; }
      @page {
        @bottom-left  { content:"Printed on: ${new Date().toLocaleString("en-US", {timeZone: "Asia/Colombo"})}"; font-size:7px; color:gray; }
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:7px; color:gray; }
      }
    }
  </style>
</head>
<body>
  <div style="margin:10px 8px 14px; text-align:center; font-weight:bold; color:#7A0000; font-size:13px;">${reportTitle}</div>
  <div style="margin:6px 8px; font-size:9px; display:flex; justify-content:space-between;">
    <div><strong>Area:</strong> ${regionDisplay}/${regionName}</div>
    <div style="font-weight:600; color:#4B5563;">Currency : LKR</div>
  </div>
  <table style="width:100%; border-collapse:collapse; font-size:8px; border:1px solid #d1d5db;">
    <thead>
      <tr style="background:#7A0000; color:white;">
        <th colspan="6" style="${th}"></th>
        <th colspan="2" style="${th}">LAB</th>
        <th colspan="2" style="${th}">MAT</th>
        <th colspan="2" style="${th}">OTHER</th>
        <th colspan="2" style="${th}">Total</th>
      </tr>
      <tr style="background:#7A0000; color:white;">
        <th style="${th} text-align:left;">Dept Id</th>
        <th style="${th} text-align:left;">Project No.</th>
        <th style="${th} text-align:left;">Cat Code</th>
        <th style="${th} text-align:left;">Document Profile</th>
        <th style="${th} text-align:left;">Document No.</th>
        <th style="${th}">Date</th>
        <th style="${th}">Debit</th><th style="${th}">Credit</th>
        <th style="${th}">Debit</th><th style="${th}">Credit</th>
        <th style="${th}">Debit</th><th style="${th}">Credit</th>
        <th style="${th}">Debit</th><th style="${th}">Credit</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr style="background:#d3d3d3; font-weight:bold;">
        <td colspan="6" style="${cell} text-align:right;">Total</td>
        <td style="${num}">${formatNumber(totals.labDr)}</td>
        <td style="${num}">${formatNumber(totals.labCr)}</td>
        <td style="${num}">${formatNumber(totals.matDr)}</td>
        <td style="${num}">${formatNumber(totals.matCr)}</td>
        <td style="${num}">${formatNumber(totals.othDr)}</td>
        <td style="${num}">${formatNumber(totals.othCr)}</td>
        <td style="${num}">${formatNumber(totals.totDr)}</td>
        <td style="${num}">${formatNumber(totals.totCr)}</td>
      </tr>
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
		win.onload = () => printReportWindow(win);
		win.onafterprint = () => win.close();
	};

	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	const thBase = "px-2 py-2 border border-gray-300";
	const tdNum = "px-2 py-1.5 text-right font-mono border-r border-gray-300";

	/* ────── RENDER ────── */
	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			{/* Header */}
			<div className="flex justify-between items-center mb-4">
				<div>
					<h2 className={`text-xl font-bold ${maroon}`}>
						Work in Progress - Monthly Detail Report (Area Wise) - Area Selection
					</h2>
				</div>
			</div>

			{/* Search Controls */}
			<div className="flex flex-wrap gap-3 justify-end items-end mb-4">
				<div className="flex flex-col">
					<label className={`text-xs font-bold ${maroon} mb-1`}>Year</label>
					<select
						value={year}
						onChange={(e) => setYear(Number(e.target.value))}
						className="pl-3 pr-3 py-1.5 w-28 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
					>
						{yearOptions.map((y) => (
							<option key={y} value={y}>
								{y}
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-col">
					<label className={`text-xs font-bold ${maroon} mb-1`}>Month</label>
					<select
						value={month}
						onChange={(e) => setMonth(Number(e.target.value))}
						className="pl-3 pr-3 py-1.5 w-36 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
					>
						{MONTHS.map((m, i) => (
							<option key={m} value={i + 1}>
								{m}
							</option>
						))}
					</select>
				</div>
				<div className="relative">
					<Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
					<input
						type="text"
						value={searchId}
						placeholder="Search by Code"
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
						onClick={clearFilters}
						className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm"
					>
						<RotateCcw className="w-3 h-3" /> Clear
					</button>
				)}
			</div>

			{loading && (
				<div className="text-center py-8">
					<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7A0000] mx-auto"></div>
					<p className="mt-2 text-gray-600">Loading areas...</p>
				</div>
			)}

			{error && (
				<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">Error: {error}</div>
			)}

			{!loading && !error && filtered.length === 0 && (
				<div className="text-gray-600 bg-gray-100 p-4 rounded">No areas found.</div>
			)}

			{!loading && !error && filtered.length > 0 && (
				<>
					<div className="overflow-x-auto rounded-lg border border-gray-200">
						<div className="max-h-[50vh] overflow-y-auto">
							<table className="w-full table-fixed text-left text-gray-700 text-sm">
								<thead className={`${maroonGrad} text-white sticky top-0`}>
									<tr>
										<th className="px-4 py-2 w-1/4">Area Code</th>
										<th className="px-4 py-2 w-1/2">Area Name</th>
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
													className={`px-3 py-1 ${
														selectedRegion?.CompId === region.CompId
															? "bg-green-600 text-white"
															: maroonGrad + " text-white"
													} rounded-md text-xs font-medium hover:brightness-110 transition shadow`}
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

					{/* Pagination */}
					<div className="flex justify-end items-center gap-2 mt-1">
						<button
							onClick={() => setPage((p) => Math.max(1, p - 1))}
							disabled={page === 1}
							className="px-2 py-0.5 border rounded bg-white text-gray-600 text-[10px] hover:bg-gray-100 disabled:opacity-40"
						>
							Previous
						</button>
						<span className="text-[10px] text-gray-500">
							Page {page} of {Math.ceil(filtered.length / PAGE_SIZE)}
						</span>
						<button
							onClick={() => setPage((p) => Math.min(Math.ceil(filtered.length / PAGE_SIZE), p + 1))}
							disabled={page >= Math.ceil(filtered.length / PAGE_SIZE)}
							className="px-2 py-0.5 border rounded bg-white text-gray-600 text-[10px] hover:bg-gray-100 disabled:opacity-40"
						>
							Next
						</button>
					</div>
				</>
			)}

			{/* ────── REPORT MODAL ────── */}
			{showReport && selectedRegion && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4">
								<div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
								<p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
								<p className="text-sm text-gray-600">Fetching work in progress data from server</p>
							</div>
						)}
						{!reportLoading && reportData.length > 0 && (
							<div className="p-2 md:p-2 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible print:mt-10 print:ml-12">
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

								<h2 className={`text-lg md:text-xl font-bold text-center md:mb-2 ${maroon}`}>{reportTitle}</h2>
								<div className="flex justify-between text-sm mb-3 ml-5 mr-12">
									<div>
										<span className="font-bold">Area:</span> {regionDisplay}/{regionName}
									</div>
									<div className="font-semibold text-gray-600">Currency : LKR</div>
								</div>

								<div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto print:ml-12 print:mt-12 print:overflow-visible">
									<div className="min-w-[1400px]">
										<table className="w-full text-xs border-collapse">
											<thead className={`${maroonGrad} text-white`}>
												<tr>
													<th colSpan={6} className={thBase}></th>
													<th colSpan={2} className={`${thBase} text-center`}>LAB</th>
													<th colSpan={2} className={`${thBase} text-center`}>MAT</th>
													<th colSpan={2} className={`${thBase} text-center`}>OTHER</th>
													<th colSpan={2} className={`${thBase} text-center`}>Total</th>
												</tr>
												<tr>
													<th className={`${thBase} text-left`}>Dept Id</th>
													<th className={`${thBase} text-left`}>Project No.</th>
													<th className={`${thBase} text-left`}>Cat Code</th>
													<th className={`${thBase} text-left`}>Document Profile</th>
													<th className={`${thBase} text-left`}>Document No.</th>
													<th className={`${thBase} text-center`}>Date</th>
													{[0, 1, 2, 3].map((g) => (
														<React.Fragment key={g}>
															<th className={`${thBase} text-right`}>Debit</th>
															<th className={`${thBase} text-right`}>Credit</th>
														</React.Fragment>
													))}
												</tr>
											</thead>
											<tbody>
												{pivotRows.map((r, i) => {
													const first = showDept(i);
													return (
														<tr
															key={i}
															className={`${i % 2 === 0 ? "bg-white" : "bg-gray-50"} ${
																first && i > 0 ? "border-t border-gray-400" : ""
															}`}
														>
															<td className="px-2 py-1.5 font-mono border-l border-r border-gray-300">{first ? r.deptId : ""}</td>
															<td className="px-2 py-1.5 border-r border-gray-300">{r.projectNo}</td>
															<td className="px-2 py-1.5 border-r border-gray-300">{r.catCd}</td>
															<td className="px-2 py-1.5 border-r border-gray-300">{r.docPf}</td>
															<td className="px-2 py-1.5 border-r border-gray-300">{r.docNo}</td>
															<td className="px-2 py-1.5 text-center border-r border-gray-300">{r.date}</td>
															<td className={tdNum}>{formatNumber(r.labDr)}</td>
															<td className={tdNum}>{formatNumber(r.labCr)}</td>
															<td className={tdNum}>{formatNumber(r.matDr)}</td>
															<td className={tdNum}>{formatNumber(r.matCr)}</td>
															<td className={tdNum}>{formatNumber(r.othDr)}</td>
															<td className={tdNum}>{formatNumber(r.othCr)}</td>
															<td className={tdNum}>{formatNumber(r.totDr)}</td>
															<td className={tdNum}>{formatNumber(r.totCr)}</td>
														</tr>
													);
												})}
											</tbody>
											<tfoot>
												<tr className="bg-[#d3d3d3] font-bold">
													<td colSpan={6} className="px-2 py-2 text-right border border-gray-300">Total</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.labDr)}</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.labCr)}</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.matDr)}</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.matCr)}</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.othDr)}</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.othCr)}</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.totDr)}</td>
													<td className="px-2 py-2 text-right font-mono border border-gray-300">{formatNumber(totals.totCr)}</td>
												</tr>
											</tfoot>
										</table>
										<p className="text-xs text-gray-500 mt-2 text-right px-2">
											Total records: {pivotRows.length.toLocaleString()}
										</p>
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

export default WorkInProgressMonthlyArea;
