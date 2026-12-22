// InProgressJobs(Contractors_CEB Sites)_JobWise.tsx
import React, {useEffect, useRef, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";
import {reportExportTimestamp} from "../../utils/reportExport";

interface Department {
	DeptId: string;
	DeptName: string;
}

interface InProgressJobItem {
	District: string | null;
	ServiceDepoName: string | null;
	Electorate: string | null;
	FileNo: string | null;
	ProjectNo: string | null;
	FundId: string | null;
	Decrp: string | null;
	Ht: number | null;
	Lt: number | null;
	Ss: number | null;
	SupBy: string | null;
	CPercentage: number | null;
	JobAssDate: string | null;
	StdCost: number | null;
	TargetDate: string | null;
	ConBy: string | null;
	Remarks: string | null;
	CodeNumber: string | null;
	CctName: string | null;
}

interface ReportSummary {
	totalRecords: number;
	totalStdCost: number;
}

/* ────── Constants ────── */
const API_BASE = "/misapi/api/inprogressjobs-contractors-jobwise";
const MAX_RECORDS = 5000;
const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;
const ALL_OPTION = "ALL";
const COMPANY_NAME = "Electricity Distribution Lanka Private Limited";
const REPORT_TITLE = "InProgressJobs (Contractors_CEB Sites) - JobWise";

/* ────── Formatting helpers ────── */
const formatNumber = (num: number | string | null | undefined): string => {
	const n = num === null || num === undefined ? NaN : Number(num);
	if (isNaN(n)) return "";
	const formatted = Math.abs(n).toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return n < 0 ? `(${formatted})` : formatted;
};

// Backend returns CPERCENTAGE / 100 (a fraction), so scale back to a percentage for display.
const formatPercent = (num: number | string | null | undefined): string => {
	const n = num === null || num === undefined ? NaN : Number(num);
	if (isNaN(n)) return "";
	return `${(n * 100).toFixed(2)}%`;
};

const formatDate = (dateStr: string | null): string => {
	if (!dateStr) return "";
	const d = new Date(dateStr);
	if (isNaN(d.getTime())) return "";
	const month = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${d.getFullYear()}-${month}-${day}`;
};

const csvEscape = (val: string | number | null | undefined): string => {
	if (val == null) return "";
	const str = String(val);
	if (/[,\n"]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
	return str;
};

const escapeHtml = (val: string | number | null | undefined): string =>
	String(val ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const parseApiResponse = (response: any): any[] => {
	if (Array.isArray(response)) return response;
	if (response.data && Array.isArray(response.data)) return response.data;
	if (response.result && Array.isArray(response.result)) return response.result;
	if (response.departments && Array.isArray(response.departments)) return response.departments;
	if (response.Data && Array.isArray(response.Data)) return response.Data;
	console.warn("Unexpected API response format:", response);
	return [];
};

const ALIGN_CLASS = {left: "text-left", right: "text-right", center: "text-center"} as const;

/* Report columns – single source of truth for the table, CSV and print views */
const COLUMNS: {
	label: string;
	align: "left" | "right" | "center";
	mono?: boolean;
	value: (it: InProgressJobItem) => string;
}[] = [
	{label: "District", align: "left", value: (it) => it.District || ""},
	{label: "Service Depot Name", align: "left", value: (it) => it.ServiceDepoName || ""},
	{label: "Electorate", align: "left", value: (it) => it.Electorate || ""},
	{label: "File No", align: "left", mono: true, value: (it) => it.FileNo || ""},
	{label: "Project No", align: "left", mono: true, value: (it) => it.ProjectNo || ""},
	{label: "Fund ID", align: "left", value: (it) => it.FundId || ""},
	{label: "Description", align: "left", value: (it) => it.Decrp || ""},
	{label: "HT", align: "right", mono: true, value: (it) => formatNumber(it.Ht)},
	{label: "LT", align: "right", mono: true, value: (it) => formatNumber(it.Lt)},
	{label: "SS", align: "right", mono: true, value: (it) => formatNumber(it.Ss)},
	{label: "Supervisor", align: "left", value: (it) => it.SupBy || ""},
	{label: "Completion %", align: "center", value: (it) => formatPercent(it.CPercentage)},
	{label: "Job Assignment Date", align: "center", value: (it) => formatDate(it.JobAssDate)},
	{label: "Standard Cost", align: "right", mono: true, value: (it) => formatNumber(it.StdCost)},
	{label: "Target Date", align: "center", value: (it) => formatDate(it.TargetDate)},
	{label: "Contractor", align: "left", value: (it) => it.ConBy || ""},
	{label: "Remarks", align: "left", value: (it) => it.Remarks || ""},
	{label: "Code Number", align: "left", mono: true, value: (it) => it.CodeNumber || ""},
	{label: "Cost Centre Name", align: "left", value: (it) => it.CctName || ""},
];

/* The on-screen table and the PDF show this subset of COLUMNS (the CSV keeps all of them). "No" is the row number. */
const column = (label: string) => COLUMNS.find((c) => c.label === label)!;

const SCREEN_COLUMNS = [
	{...column("File No"), width: "10%"},
	{...column("Fund ID"), label: "Fund", width: "6%"},
	{...column("Description"), label: "Scheme Name", width: "18%"},
	{...column("HT"), width: "5%"},
	{...column("LT"), width: "5%"},
	{...column("SS"), label: "S/S", width: "4%"},
	{...column("Supervisor"), label: "ES", width: "8%"},
	{...column("Completion %"), label: "Progress", width: "7%"},
	{...column("Job Assignment Date"), label: "Assigned Date", width: "8%"},
	{...column("Target Date"), width: "8%"},
	{...column("Remarks"), width: "12%"},
	{...column("Code Number"), label: "Code No", width: "6%"},
];

/* ────── MAIN COMPONENT ────── */
const InProgressJobsContractorsJobWiseReport: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	/* ── Cost Center list state ── */
	const [departments, setDepartments] = useState<Department[]>([]);
	const [filtered, setFiltered] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [deptLoading, setDeptLoading] = useState(true);
	const [deptError, setDeptError] = useState<string | null>(null);
	const [selectedDept, setSelectedDept] = useState<Department | null>(null);

	/* ── Contractor / District dropdown state (dependent on cost centre) ── */
	const [contractors, setContractors] = useState<string[]>([]);
	const [districts, setDistricts] = useState<string[]>([]);
	const [optionsLoading, setOptionsLoading] = useState(false);
	const [optionsError, setOptionsError] = useState<string | null>(null);
	const [optionsReady, setOptionsReady] = useState(false);
	const [selectedContractor, setSelectedContractor] = useState(ALL_OPTION);
	const [selectedDistrict, setSelectedDistrict] = useState(ALL_OPTION);

	/* ── Report state ── */
	const [reportData, setReportData] = useState<InProgressJobItem[]>([]);
	const [reportSummary, setReportSummary] = useState<ReportSummary | null>(null);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);

	// Identifies the latest filter-options request so a slow response for a
	// previously selected cost centre can never overwrite the current options.
	const optionsRequestId = useRef(0);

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
			try {
				const res = await fetch(`/misapi/api/incomeexpenditure/departments/${epfNo}`);
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const json = await res.json();
				const raw = parseApiResponse(json);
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

	/* ────── Fetch Contractor / District options when cost centre changes ────── */
	useEffect(() => {
		const requestId = ++optionsRequestId.current;

		// Reset everything that depended on the previous cost centre
		setContractors([]);
		setDistricts([]);
		setSelectedContractor(ALL_OPTION);
		setSelectedDistrict(ALL_OPTION);
		setOptionsError(null);
		setOptionsReady(false);
		setShowReport(false);
		setReportData([]);
		setReportSummary(null);

		if (!selectedDept) {
			setOptionsLoading(false);
			return;
		}

		const fetchOptions = async () => {
			setOptionsLoading(true);
			try {
				const res = await fetch(
					`${API_BASE}/filter-options?costCtr=${encodeURIComponent(selectedDept.DeptId)}`,
					{credentials: "include"}
				);
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const json = await res.json();
				if (!json.success) throw new Error(json.message || "Failed to load filter options");

				if (requestId !== optionsRequestId.current) return; // stale response

				const clean = (arr: any): string[] =>
					Array.isArray(arr) ? arr.map((v: any) => String(v).trim()).filter(Boolean) : [];
				setContractors(clean(json.data?.contractors));
				setDistricts(clean(json.data?.districts));
				setOptionsReady(true);
			} catch (e: any) {
				if (requestId !== optionsRequestId.current) return;
				const msg = e.message.includes("Failed to fetch")
					? "Server unreachable. Please check your connection."
					: e.message;
				setOptionsError(`Failed to load contractors and districts: ${msg}`);
				toast.error("Failed to load contractors and districts.");
			} finally {
				if (requestId === optionsRequestId.current) setOptionsLoading(false);
			}
		};
		fetchOptions();
	}, [selectedDept]);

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

	/* ────── Fetch report ────── */
	const fetchReport = async () => {
		if (!selectedDept) {
			toast.error("Please select a cost center.");
			return;
		}
		if (!optionsReady) {
			toast.error("Contractor and district options are not loaded.");
			return;
		}

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		setReportLoading(true);
		setReportData([]);
		setReportSummary(null);
		setShowReport(true);

		try {
			const params = new URLSearchParams({
				costCtr: selectedDept.DeptId,
				contractor: selectedContractor,
				district: selectedDistrict,
				csc: ALL_OPTION, // this report has no CSC filter
			});
			const res = await fetch(`${API_BASE}/report?${params.toString()}`, {
				credentials: "include",
				signal: controller.signal,
			});
			clearTimeout(timeoutId);

			if (!res.ok) {
				const txt = await res.text();
				throw new Error(`HTTP ${res.status}: ${txt}`);
			}

			const json = await res.json();
			if (!json.success) throw new Error(json.message || "Failed to load data");

			const items: InProgressJobItem[] = json.data || [];
			if (items.length > MAX_RECORDS)
				throw new Error(`Too many records (${items.length}). Please refine your search.`);

			setReportData(items);
			setReportSummary(json.summary || null);

			if (items.length === 0) {
				toast.warn("No in-progress jobs found for the selected criteria.");
				setShowReport(false);
			} else {
				toast.success(`${items.length} records loaded successfully.`);
			}
		} catch (e: any) {
			clearTimeout(timeoutId);
			if (e.name === "AbortError") {
				toast.error("Request timed out.");
			} else {
				const msg = e.message.includes("Failed to fetch")
					? "Server unreachable. Please check your connection."
					: e.message;
				toast.error(msg);
			}
			setReportData([]);
			setReportSummary(null);
			setShowReport(false);
		} finally {
			setReportLoading(false);
		}
	};

	const clearFilters = () => {
		setSearchId("");
		setSearchName("");
	};

	const clearAll = () => {
		setSelectedDept(null); // the selectedDept effect resets options, selections and report
		setSearchId("");
		setSearchName("");
		setShowReport(false);
		setReportData([]);
		setReportSummary(null);
		toast.info("Filters cleared.");
	};

	const closeReport = () => {
		setShowReport(false);
		setReportData([]);
		setReportSummary(null);
		setReportLoading(false);
	};

	const cctName = reportData.find((r) => r.CctName)?.CctName || selectedDept?.DeptName || "";
	const costCtrDisplay = selectedDept?.DeptId || "";
	const totalStdCost =
		reportSummary?.totalStdCost ?? reportData.reduce((s, r) => s + (Number(r.StdCost) || 0), 0);
	const contractorLabel = selectedContractor === ALL_OPTION ? "All" : selectedContractor;
	const districtLabel = selectedDistrict === ALL_OPTION ? "All" : selectedDistrict;
	const filtersDisabled = !selectedDept || optionsLoading || !optionsReady;

	/* ────── CSV download ────── */
	const downloadCSV = () => {
		if (reportData.length === 0) return;

		const rows: string[] = [
			REPORT_TITLE,
			`Cost Center: ${costCtrDisplay}/${cctName}`,
			`Contractor: ${contractorLabel}`,
			`District: ${districtLabel}`,
			"",
			["Item", ...COLUMNS.map((c) => c.label)].join(","),
		];
		reportData.forEach((it, i) => {
			rows.push([csvEscape(i + 1), ...COLUMNS.map((c) => csvEscape(c.value(it)))].join(","));
		});
		rows.push("", `Total Standard Cost:,${csvEscape(formatNumber(totalStdCost))}`);

		const blob = new Blob([rows.join("\n")], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `InProgressJobs_JobWise_${costCtrDisplay}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	/* ────── PDF print ────── */
	const printPDF = () => {
		if (reportData.length === 0) return;

		const cols = [`<col style="width:3%">`, ...SCREEN_COLUMNS.map((c) => `<col style="width:${c.width}">`)].join("");
		const head = ["No", ...SCREEN_COLUMNS.map((c) => c.label)].map((h) => `<th>${escapeHtml(h)}</th>`).join("");
		const body = reportData
			.map(
				(it, i) =>
					`<tr style="background:${i % 2 ? "#fff" : "#f9fafb"}"><td style="text-align:center;">${i + 1}</td>${SCREEN_COLUMNS.map(
						(c) =>
							`<td style="text-align:${c.align};${c.mono ? "font-family:monospace;" : ""}">${escapeHtml(
								c.value(it)
							)}</td>`
					).join("")}</tr>`
			)
			.join("");
		// Taken when the PDF is produced; same Asia/Colombo DD/MM/YYYY HH:mm:ss format as other exports.
		const printedOn = reportExportTimestamp().replace("Generated on:", "Printed on:");

		const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    @page {
      size: A4 landscape;
      margin: 8mm 6mm 12mm 6mm;
      @bottom-left { content:"${printedOn}"; font:8px Arial,Helvetica,sans-serif; color:#374151; }
      @bottom-right { content:"Page " counter(page) " of " counter(pages); font:8px Arial,Helvetica,sans-serif; color:#374151; }
    }
    body { margin:0; font-family:Arial,Helvetica,sans-serif; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .company { margin:0 0 4px; text-align:center; font-weight:bold; color:#374151; font-size:11px; letter-spacing:0.3px; }
    .title { margin:0 0 10px; text-align:center; font-weight:bold; color:#7A0000; font-size:15px; }
    .info { margin:0; font-size:9.5px; }
    .info div { margin-bottom:3px; }
    table { border-collapse:collapse; table-layout:fixed; width:100%; font-size:8px; margin-top:8px; }
    thead { display:table-header-group; }
    tr { break-inside:avoid; }
    th, td { border:1px solid #d1d5db; padding:3px; vertical-align:top; overflow-wrap:anywhere; }
    th { background:linear-gradient(to right,#7A0000,#A52A2A); color:white; text-align:center; }
    .total { margin:8px 0 0; font-size:9.5px; font-weight:bold; }
  </style>
</head>
<body>
  <div class="company">${COMPANY_NAME}</div>
  <div class="title">${REPORT_TITLE}</div>
  <div class="info">
    <div><strong>Cost Center:</strong> ${escapeHtml(costCtrDisplay)}/${escapeHtml(cctName)}</div>
    <div><strong>Contractor:</strong> ${escapeHtml(contractorLabel)}</div>
    <div><strong>District:</strong> ${escapeHtml(districtLabel)}</div>
  </div>
  <table><colgroup>${cols}</colgroup><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
  <div class="total">Total Standard Cost: ${formatNumber(totalStdCost)}</div>
</body>
</html>`;

		const win = window.open("", "_blank");
		if (!win) {
			toast.error("Popup blocked. Please allow popups.");
			return;
		}
		win.document.write(html);
		win.document.close();
		win.onload = () => win.print();
		win.onafterprint = () => win.close();
	};

	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	/* ────── RENDER ────── */
	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			<div className="flex justify-between items-center mb-4">
				<h2 className={`text-xl font-bold ${maroon}`}>{REPORT_TITLE}</h2>
			</div>

			{/* ────── Filters (always visible, same panel) ────── */}
			{(
				<div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
					<div className="text-sm mb-3">
						<span className="font-bold">Cost center:</span>{" "}
						{selectedDept
							? `${selectedDept.DeptId} / ${selectedDept.DeptName}`
							: "Select a cost center from the list below"}
					</div>

					<div className="flex flex-col md:flex-row flex-wrap gap-4 items-end">
						<div className="flex flex-col">
							<label className={`text-xs font-bold ${maroon} mb-1`}>Contractor</label>
							<select
								value={selectedContractor}
								onChange={(e) => setSelectedContractor(e.target.value)}
								disabled={filtersDisabled}
								className="pl-3 pr-3 py-1.5 w-full md:w-64 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100"
							>
								<option value={ALL_OPTION}>
									{optionsLoading ? "Loading..." : selectedDept ? "All Contractors" : "Select cost center first"}
								</option>
								{contractors.map((c) => (
									<option key={c} value={c}>
										{c}
									</option>
								))}
							</select>
						</div>

						<div className="flex flex-col">
							<label className={`text-xs font-bold ${maroon} mb-1`}>District</label>
							<select
								value={selectedDistrict}
								onChange={(e) => setSelectedDistrict(e.target.value)}
								disabled={filtersDisabled}
								className="pl-3 pr-3 py-1.5 w-full md:w-48 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100"
							>
								<option value={ALL_OPTION}>{optionsLoading ? "Loading..." : selectedDept ? "All Districts" : "Select cost center first"}</option>
								{districts.map((d) => (
									<option key={d} value={d}>
										{d}
									</option>
								))}
							</select>
						</div>

						<button
							onClick={fetchReport}
							disabled={filtersDisabled || reportLoading}
							className={`px-3 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1`}
						>
							<Eye className="w-3 h-3" /> View
						</button>

						<button
							onClick={clearAll}
							className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm"
						>
							<RotateCcw className="w-3 h-3" /> Clear All
						</button>
					</div>

					{optionsLoading && (
						<p className="text-xs text-gray-600 mt-3">Loading contractors and districts...</p>
					)}
					{optionsError && (
						<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mt-3 text-sm">
							{optionsError}
						</div>
					)}
					{optionsReady && contractors.length === 0 && districts.length === 0 && (
						<p className="text-xs text-gray-500 mt-3">
							No in-progress jobs found for this cost center.
						</p>
					)}
				</div>
			)}

			{/* ────── Cost Center List ────── */}
			<>
					<div className="flex flex-wrap gap-2 mb-4">
						<div className="relative">
							<Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
							<input
								type="text"
								value={searchId}
								placeholder="Search by ID"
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
								onChange={(e) => setSearchName(e.target.value)}
								className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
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
						<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">
							{deptError}
						</div>
					)}

					{!deptLoading && !deptError && filtered.length === 0 && (
						<p className="text-xs text-gray-500">No cost centers found.</p>
					)}

					{!deptLoading && !deptError && filtered.length > 0 && (
						<>
							<p className="text-xs text-gray-500 mb-2">
								Click a cost center to select it (this loads the Contractor and District lists), then click View.
							</p>
							<div className="overflow-x-auto rounded-lg border border-gray-200">
								<div className="max-h-[50vh] overflow-y-auto">
									<table className="w-full table-fixed text-left text-xs md:text-sm">
										<thead className={`${maroonGrad} text-white sticky top-0`}>
											<tr>
												<th className="px-4 py-2 w-1/2">Cost Center Code</th>
												<th className="px-4 py-2 w-1/2">Cost Center Name</th>
											</tr>
										</thead>
										<tbody>
											{paginated.map((dept, i) => (
												<tr
													key={dept.DeptId}
													onClick={() => setSelectedDept(dept)}
													className={`cursor-pointer ${
														selectedDept?.DeptId === dept.DeptId
															? "bg-[#7A0000] text-white"
															: i % 2
															? "bg-white hover:bg-gray-100"
															: "bg-gray-50 hover:bg-gray-100"
													}`}
												>
													<td className="px-4 py-2 truncate">{dept.DeptId}</td>
													<td className="px-4 py-2 truncate">{dept.DeptName}</td>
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
									Page {page} of {Math.ceil(filtered.length / PAGE_SIZE)}
								</span>
								<button
									onClick={() => setPage((p) => Math.min(Math.ceil(filtered.length / PAGE_SIZE), p + 1))}
									disabled={page >= Math.ceil(filtered.length / PAGE_SIZE)}
									className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
								>
									Next
								</button>
							</div>
						</>
					)}
				</>

			{/* ────── REPORT MODAL ────── */}
			{showReport && selectedDept && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[200px]">
								<div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
								<p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
								<p className="text-sm text-gray-600">Fetching in-progress jobs from server</p>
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

								<h2 className={`text-lg md:text-xl font-bold text-center md:mb-2 ${maroon}`}>{REPORT_TITLE}</h2>
								<div className="text-sm mb-2 ml-5 mr-12">
									<span className="font-bold">Cost center:</span> {costCtrDisplay}/{cctName}
								</div>
								<div className="text-sm mb-1 ml-5 mr-12">
									<span className="font-bold">Contractor:</span> {contractorLabel}
								</div>
								<div className="text-sm mb-3 ml-5 mr-12">
									<span className="font-bold">District:</span> {districtLabel}
								</div>

								<div className="ml-5 mt-1 mb-3 border border-gray-200 rounded-lg overflow-x-auto print:ml-12 print:mt-12 print:overflow-visible">
									<div className="min-w-[1000px] print:min-w-0">
										<table className="w-full table-fixed text-xs border-collapse break-words">
											<colgroup>
												<col style={{width: "3%"}} />
												{SCREEN_COLUMNS.map((c) => (
													<col key={c.label} style={{width: c.width}} />
												))}
											</colgroup>
											<thead className={`${maroonGrad} text-white`}>
												<tr>
													<th className="px-2 py-2 border border-gray-300">No</th>
													{SCREEN_COLUMNS.map((c) => (
														<th
															key={c.label}
															className={`px-2 py-2 border border-gray-300 ${ALIGN_CLASS[c.align]}`}
														>
															{c.label}
														</th>
													))}
												</tr>
											</thead>
											<tbody>
												{reportData.map((it, i) => (
													<tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
														<td className="px-2 py-2 text-center border-l border-r border-gray-300">
															{i + 1}
														</td>
														{SCREEN_COLUMNS.map((c) => (
															<td
																key={c.label}
																className={`px-2 py-2 border-r border-gray-300 ${ALIGN_CLASS[c.align]} ${
																	c.mono ? "font-mono" : ""
																}`}
															>
																{c.value(it)}
															</td>
														))}
													</tr>
												))}
												<tr className={`${maroonGrad} text-white font-bold`}>
													<td className="px-2 py-2 text-right" colSpan={SCREEN_COLUMNS.length + 1}>
													Total Standard Cost: <span className="font-mono">{formatNumber(totalStdCost)}</span>
												</td>
												</tr>
											</tbody>
										</table>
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

export default InProgressJobsContractorsJobWiseReport;
