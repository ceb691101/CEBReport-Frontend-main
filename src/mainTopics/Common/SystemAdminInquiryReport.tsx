// SystemAdminInquiryReport.tsx - System Admin Inquiry (document number series per cost center)
import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, {useEffect, useRef, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";

interface Department {
	DeptId: string;
	DeptName: string;
}

interface SystemAdminInquiryItem {
	FormatCd: string | null;
	OrdSieries: number | null;
	FirstNo: string | null;
	NofDocs: number | null;
	NextDocNo: string | null;
	SubTitle: string | null;
	ModiBy: string | null;
	ModiDt: string | null;
	Year: string | null;
	CctName: string | null;
	IncDocNo: string | null;
	LastIncNo: string | null;
	Status: number | null;
}

/* ────── Constants ────── */
const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;
const REPORT_TITLE = "System Admin Inquiry";
const REPORT_HEADING = "CHANGING SYSTEM GENERATED DOCUMENT NO";

/* ────── Helpers ────── */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// 2026-12-04T00:00:00 -> 04-Dec-2026
const formatDate = (dateStr: string | null): string => {
	if (!dateStr) return "";
	const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
	return m ? `${m[3]}-${MONTHS[Number(m[2]) - 1]}-${m[1]}` : String(dateStr);
};

const text = (v: string | number | null): string => (v == null ? "" : String(v));

const csvEscape = (val: string): string => (/[,\n"]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val);

const esc = (v: string): string => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Web API error bodies carry ExceptionMessage (database errors) or Message (validation errors)
const readError = async (res: Response): Promise<string> => {
	const body = await res.json().catch(() => null);
	return body?.ExceptionMessage || body?.message || body?.Message || `HTTP ${res.status}`;
};

/* ────── Report columns, in the order of the original report ────── */
const COLUMNS: {
	label: string;
	width: string;
	align: "left" | "center" | "right";
	get: (r: SystemAdminInquiryItem) => string;
}[] = [
	{label: "Format Code", width: "10%", align: "left", get: (r) => text(r.FormatCd)},
	{label: "Order Series", width: "8%", align: "right", get: (r) => text(r.OrdSieries)},
	{label: "First No", width: "7%", align: "right", get: (r) => text(r.FirstNo)},
	{label: "No. of Documents", width: "10%", align: "right", get: (r) => text(r.NofDocs)},
	{label: "Next Document No", width: "17%", align: "left", get: (r) => text(r.NextDocNo)},
	{label: "Sub Title", width: "10%", align: "center", get: (r) => text(r.SubTitle)},
	{label: "Inc_doc_No", width: "9%", align: "right", get: (r) => text(r.IncDocNo)},
	{label: "Last_Inc_No", width: "10%", align: "right", get: (r) => text(r.LastIncNo)},
	{label: "Modify by", width: "9%", align: "left", get: (r) => text(r.ModiBy)},
	{label: "Modify Date", width: "10%", align: "center", get: (r) => formatDate(r.ModiDt)},
];

/* ────── MAIN COMPONENT ────── */
const SystemAdminInquiryReport: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";

	/* ── Cost Center list state ── */
	const [departments, setDepartments] = useState<Department[]>([]);
	const [filtered, setFiltered] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [deptLoading, setDeptLoading] = useState(true);
	const [deptError, setDeptError] = useState<string | null>(null);

	/* ── Report state ── */
	const [selectedDept, setSelectedDept] = useState<Department | null>(null);
	const [reportData, setReportData] = useState<SystemAdminInquiryItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	// Blocks a second request before the disabled state of the View buttons has rendered
	const requestInFlight = useRef(false);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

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
				const res = await fetch(`/misapi/api/incomeexpenditure/departments/${epfNo}`);
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const json = await res.json();
				const raw = Array.isArray(json) ? json : json.data || json.result || json.departments || [];
				const deps: Department[] = raw.map((d: any) => ({
					DeptId: String(d.DeptId || d.deptId || ""),
					DeptName: String(d.DeptName || d.deptName || "").trim(),
				}));
				setDepartments(deps);
				setFiltered(deps);
			} catch (e: any) {
				setDeptError(e.message);
				toast.error("Failed to load cost centers.");
			} finally {
				setDeptLoading(false);
			}
		};
		fetchDepartments();
	}, [epfNo]);

	/* ────── Filter Departments ────── */
	useEffect(() => {
		const f = departments.filter(
			(d) =>
				(!searchId || d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
				(!searchName || d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
		);
		setFiltered(f);
		setPage(1);
	}, [searchId, searchName, departments]);

	/* ────── Fetch report for a selected Cost Center ────── */
	const fetchReport = async (dept: Department) => {
		if (requestInFlight.current) return;
		requestInFlight.current = true;

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		setSelectedDept(dept);
		setReportLoading(true);
		setReportData([]);

		try {
			// Query-string form: a code such as 541.00 as the last path segment can be read as a file extension by IIS
			const url = `/misapi/api/systemadmininquiry/report?costctr=${encodeURIComponent(dept.DeptId)}`;

			const res = await fetch(url, {credentials: "include", signal: controller.signal});
			if (!res.ok) throw new Error(await readError(res));

			const json = await res.json();
			if (!json.success) throw new Error(json.message || "Failed to load data");

			const items: SystemAdminInquiryItem[] = json.data || [];
			if (items.length === 0) {
				toast.warn(`No records found for cost center ${dept.DeptId}.`);
				setSelectedDept(null);
				return;
			}

			setReportData(items);
			toast.success(`${items.length} records loaded successfully.`);
		} catch (e: any) {
			if (e.name === "AbortError") {
				toast.error("Request timed out.");
			} else {
				const msg = e.message.includes("Failed to fetch") ? "Server unreachable. Please check your connection." : e.message;
				toast.error(msg);
			}
			setSelectedDept(null);
		} finally {
			clearTimeout(timeoutId);
			requestInFlight.current = false;
			setReportLoading(false);
		}
	};

	const clearAll = () => {
		setSearchId("");
		setSearchName("");
		toast.info("Filters cleared.");
	};

	const closeReport = () => {
		setReportData([]);
		setSelectedDept(null);
	};

	const cctName = reportData.find((r) => r.CctName)?.CctName || selectedDept?.DeptName || "";
	const costCtrDisplay = selectedDept?.DeptId || "";
	const year = reportData.find((r) => r.Year)?.Year || "";
	const reportHeading = `${REPORT_HEADING} ${year}`;
	const costCentreLine = `Cost Centre : ${costCtrDisplay} / ${cctName}`;

	/* ────── CSV download ────── */
	const downloadCSV = () => {
		if (reportData.length === 0) return;

		const titleRows = [
			csvEscape(reportHeading),
			csvEscape(costCentreLine),
			"",
		];
		const rows: string[] = [COLUMNS.map((c) => csvEscape(c.label)).join(",")];
		reportData.forEach((it) => rows.push(COLUMNS.map((c) => csvEscape(c.get(it))).join(",")));

		const csv = [...titleRows, ...rows].join("\n");
		const blob = createReportCsvBlob([csv], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `SystemAdminInquiry_${costCtrDisplay}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	/* ────── PDF print ────── */
	const printPDF = () => {
		if (reportData.length === 0) return;

		const head = COLUMNS.map((c) => `<th style="width:${c.width};">${c.label}</th>`).join("");
		const body = reportData
			.map(
				(it, i) =>
					`<tr style="background:${i % 2 ? "#ffffff" : "#f9fafb"};">` +
					COLUMNS.map((c) => `<td style="text-align:${c.align};">${esc(c.get(it))}</td>`).join("") +
					`</tr>`
			)
			.join("");

		const html = `
<!DOCTYPE html>
<html>
<head>
  <title>&nbsp;</title>
  <style>
    @page { size: landscape; margin: 8mm 5mm 10mm 5mm;
      @bottom-left  { content:"Printed on: ${new Date().toLocaleString("en-US", {timeZone: "Asia/Colombo"})}"; font-size:7px; color:gray; }
      @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:7px; color:gray; }
    }
    body { margin:0; font-family:Arial,Helvetica,sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .title { margin: 10px 8px 14px; text-align:center; font-weight:bold; color:#7A0000; font-size:13px; }
    .info { margin:6px 8px; font-size:9px; }
    table { border-collapse:collapse; width:100%; table-layout:fixed; font-size:8.5px; border:1px solid #d1d5db; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th, td { border:1px solid #d1d5db; padding:5px 4px; overflow-wrap:break-word; }
    th { background:linear-gradient(to right,#7A0000,#A52A2A); color:white; text-align:center; font-weight:bold; }
  </style>
</head>
<body>
  <div class="title">${esc(reportHeading)}</div>
  <div class="info"><strong>${esc(costCentreLine)}</strong></div>
  <table>
    <thead><tr>${head}</tr></thead>
    <tbody>${body}</tbody>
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

	const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	/* ────── RENDER ────── */
	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			<div className="flex justify-between items-center mb-4">
				<h2 className={`text-xl font-bold ${maroon}`}>{REPORT_TITLE}</h2>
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
						onChange={(e) => setSearchId(e.target.value)}
						className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
					/>
				</div>
				<div className="relative">
					<Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
					<input
						type="text"
						value={searchName}
						placeholder="Search by Name"
						aria-label="Search by Name"
						onChange={(e) => setSearchName(e.target.value)}
						className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
					/>
				</div>
				<button
					onClick={clearAll}
					className="ml-auto flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm"
				>
					<RotateCcw className="w-3 h-3" /> Clear All
				</button>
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
				<p className="py-6 text-center text-gray-600 text-sm">No cost centers found.</p>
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
										const isSelected = selectedDept?.DeptId === dept.DeptId;
										return (
											<tr key={dept.DeptId} className={i % 2 ? "bg-white" : "bg-gray-50"}>
												<td className="px-4 py-2 truncate">{dept.DeptId}</td>
												<td className="px-4 py-2 truncate">{dept.DeptName}</td>
												<td className="px-4 py-2 text-center">
													<button
														onClick={() => fetchReport(dept)}
														disabled={reportLoading}
														className={`px-3 py-1 rounded text-xs font-medium hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 mx-auto ${
															isSelected ? "bg-green-600 text-white" : `${maroonGrad} text-white`
														}`}
													>
														{isSelected && reportLoading ? (
															<span className="w-3 h-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
														) : (
															<Eye className="w-3 h-3" />
														)}
														{isSelected ? (reportLoading ? "Loading..." : "Viewing") : "View"}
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
			{selectedDept && reportData.length > 0 && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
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

							<h2 className={`text-lg md:text-xl font-bold text-center md:mb-2 ${maroon}`}>{reportHeading}</h2>
							<div className="text-sm font-bold mb-3 ml-5 mr-12">{costCentreLine}</div>

							<div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto print:ml-12 print:mt-12 print:overflow-visible">
								<div className="min-w-[850px] print:min-w-0">
									<table className="w-full table-fixed text-xs border-collapse">
										<thead className={`${maroonGrad} text-white`}>
											<tr>
												{COLUMNS.map((c) => (
													<th key={c.label} className="px-2 py-2 border border-gray-300 break-words" style={{width: c.width}}>
														{c.label}
													</th>
												))}
											</tr>
										</thead>
										<tbody>
											{reportData.map((it, i) => (
												<tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
													{COLUMNS.map((c) => (
														<td
															key={c.label}
															className="px-2 py-2 border border-gray-300 break-words"
															style={{textAlign: c.align}}
														>
															{c.get(it)}
														</td>
													))}
												</tr>
											))}
										</tbody>
									</table>
									<p className="text-xs text-gray-500 mt-2 text-right px-2">
										Total records: {reportData.length.toLocaleString()}
									</p>
								</div>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};

export default SystemAdminInquiryReport;
