// ConstructionCompletedDetailReport.tsx
import React, {useEffect, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";

interface Department {
	DeptId: string;
	DeptName: string;
}

interface DetailItem {
	District: string | null;
	ServiceDepoName: string | null;
	Electorate: string | null;
	ProjectNo: string | null;
	FundId: string | null;
	FileNo: string | null;
	Decrp: string | null;
	Ht33: number | null;
	Ht11: number | null;
	Lt3Phase: number | null;
	LtSPhase: number | null;
	Lt13: number | null;
	Abc5W: number | null;
	Abc4W: number | null;
	AbcSecct: number | null;
	Sub33: number | null;
	Sub11: number | null;
	ConBy: string | null;
	SupBy: string | null;
	CPercentage: number | null;
	StdCost: number | null;
	EstBy: string | null;
	CompDate: string | null;
	CctName: string | null;
}

const MAX_RECORDS = 5000;
const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;
const ALL = "";

const fmt = (num: number | string | null | undefined): string => {
	const n = num === null || num === undefined ? NaN : Number(num);
	if (isNaN(n)) return "0.00";
	return n.toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2});
};

const fmtDate = (s: string | null): string => {
	if (!s) return "";
	const d = new Date(s);
	if (isNaN(d.getTime())) return "";
	return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

const isoDate = (d: Date): string =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const csvEscape = (val: string | number | null | undefined): string => {
	if (val == null) return "";
	const str = String(val);
	return /[,\n"]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const esc = (val: string | null | undefined): string =>
	(val ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const parseList = (response: any): any[] => {
	if (Array.isArray(response)) return response;
	for (const k of ["data", "result", "departments", "Data"]) {
		if (response?.[k] && Array.isArray(response[k])) return response[k];
	}
	return [];
};

const HEADERS = [
	"No", "Fund Id", "File No", "Job No", "Scheme Name", "Estimated Cost", "Date of Completed",
	"Progress %", "ES Estimate", "ES Supervisor", "Contractor",
	"11 kv", "33 kv", "3 ph", "1 ph", "1 ph to 3 ph", "5 W", "4 W", "SECC", "Pre Capacity", "New Capacity",
];

// Column widths (%) for the printed A4-landscape table; sums to 100 so the whole table fits the page.
const PRINT_COL_WIDTHS = [2.5, 3.5, 6, 7, 11.5, 7.5, 5.5, 4, 5, 5, 7.5, 3.2, 3.2, 3.2, 3.2, 3.8, 3.2, 3.2, 3.2, 3.8, 3.8];

const maxDate = isoDate(new Date());

const ConstructionCompletedDetailReport: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";
	const roleId = (user as any)?.RoleId || "";

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
	const inputCls =
		"pl-3 pr-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100";

	const [departments, setDepartments] = useState<Department[]>([]);
	const [filtered, setFiltered] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [deptLoading, setDeptLoading] = useState(true);
	const [deptError, setDeptError] = useState<string | null>(null);
	const [selectedDept, setSelectedDept] = useState<Department | null>(null);

	const [fundIds, setFundIds] = useState<string[]>([]);
	const [districts, setDistricts] = useState<string[]>([]);
	const [contractors, setContractors] = useState<string[]>([]);
	const [esList, setEsList] = useState<string[]>([]);
	const [lookupLoading, setLookupLoading] = useState(false);

	const [fundId, setFundId] = useState(ALL);
	const [contractor, setContractor] = useState(ALL);
	const [es, setEs] = useState(ALL);
	const [district, setDistrict] = useState(ALL);
	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");

	// Values the report was generated with (so the header doesn't change while editing the form)
	const [used, setUsed] = useState({fundId: "", district: "", fromDate: "", toDate: ""});
	const [reportData, setReportData] = useState<DetailItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);
	const [generatedAt, setGeneratedAt] = useState("");

	useEffect(() => {
		const load = async () => {
			if (!epfNo) {
				setDeptError("No EPF number available.");
				toast.error("Login required.");
				setDeptLoading(false);
				return;
			}
			try {
				const res = await fetch(`/misapi/api/incomeexpenditure/departments/${epfNo}`);
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const deps: Department[] = parseList(await res.json()).map((d: any) => ({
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
		load();
	}, [epfNo]);

	// Fund IDs (once)
	useEffect(() => {
		fetch(`/misapi/api/constructioncompleted/lookups/fundids`, {credentials: "include"})
			.then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
			// The lookup can return the same fund twice with different padding (e.g. " VSL" and "VSL").
			// The report query matches with TRIM(), so collapse them after trimming to keep keys unique.
			.then((j) => setFundIds(Array.from(new Set<string>(parseList(j).map((f: any) => String(f).trim()).filter(Boolean)))))
			.catch(() => toast.error("Failed to load fund IDs."));
	}, []);

	// Districts (needs role)
	useEffect(() => {
		if (!roleId) return;
		fetch(`/misapi/api/constructioncompleted/lookups/districts/${encodeURIComponent(roleId)}`, {credentials: "include"})
			.then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
			.then((j) => setDistricts(parseList(j).map((d: any) => String(d).trim()).filter(Boolean)))
			.catch(() => toast.error("Failed to load districts."));
	}, [roleId]);

	// Contractors + ES depend on the selected cost center
	useEffect(() => {
		setContractors([]);
		setEsList([]);
		setContractor(ALL);
		setEs(ALL);
		if (!selectedDept) return;

		let cancelled = false;
		const deptId = encodeURIComponent(selectedDept.DeptId);
		const get = async (kind: string): Promise<string[]> => {
			const res = await fetch(`/misapi/api/constructioncompleted/lookups/${kind}/${deptId}`, {credentials: "include"});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			return parseList(await res.json()).map((x: any) => String(x).trim()).filter(Boolean);
		};
		setLookupLoading(true);
		Promise.all([get("contractors"), get("es")])
			.then(([c, e]) => {
				if (cancelled) return;
				setContractors(c);
				setEsList(e);
			})
			.catch(() => !cancelled && toast.error("Failed to load contractors / ES."))
			.finally(() => !cancelled && setLookupLoading(false));
		return () => {
			cancelled = true;
		};
	}, [selectedDept]);

	useEffect(() => {
		setFiltered(
			departments.filter(
				(d) =>
					(!searchId || d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
					(!searchName || d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
			)
		);
		setPage(1);
	}, [searchId, searchName, departments]);

	const fetchReport = async () => {
		if (!selectedDept) return void toast.error("Please select a cost center.");
		if (!fromDate) return void toast.error("Please select 'From Date'");
		if (!toDate) return void toast.error("Please select 'To Date'");
		if (new Date(toDate) < new Date(fromDate)) return void toast.error("'To Date' cannot be earlier than 'From Date'");

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		setReportLoading(true);
		setReportData([]);
		setShowReport(true);

		try {
			const qs = new URLSearchParams({costCtr: selectedDept.DeptId, fromDate, toDate});
			if (fundId) qs.set("fundId", fundId);
			if (contractor) qs.set("contractor", contractor);
			if (es) qs.set("es", es);
			if (district) qs.set("district", district);

			const res = await fetch(`/misapi/api/constructioncompleteddetail/report?${qs.toString()}`, {
				credentials: "include",
				signal: controller.signal,
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

			const json = await res.json();
			if (!json.success) throw new Error(json.message || "Failed to load data");

			const items: DetailItem[] = json.data || [];
			if (items.length > MAX_RECORDS) throw new Error(`Too many records (${items.length}). Please refine your search.`);
			if (items.length === 0) {
				toast.warn("No completed constructions found for the selected criteria.");
				setShowReport(false);
				return;
			}

			setUsed({fundId, district, fromDate, toDate});
			setGeneratedAt(new Date().toLocaleString("en-GB", {timeZone: "Asia/Colombo"}));
			setReportData(items);
			toast.success(`${items.length} records loaded successfully.`);
		} catch (e: any) {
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
			clearTimeout(timeoutId);
			setReportLoading(false);
		}
	};

	const clearAll = () => {
		setSelectedDept(null);
		setFundId(ALL);
		setDistrict(ALL);
		setFromDate("");
		setToDate("");
		setSearchId("");
		setSearchName("");
		setShowReport(false);
		setReportData([]);
		toast.info("Filters cleared.");
	};

	const closeReport = () => {
		setShowReport(false);
		setReportData([]);
		setReportLoading(false);
	};

	/* ── derived report values ── */
	const cctName = reportData.find((r) => r.CctName)?.CctName?.trim() || selectedDept?.DeptName || "";
	const electorates = Array.from(new Set(reportData.map((r) => r.Electorate?.trim() || "NULL")));
	const electorateText = electorates.length === 1 ? electorates[0] : "All Electorates";
	const districtText = used.district || "All District";
	const grandTotal = reportData.reduce((s, r) => s + (Number(r.StdCost) || 0), 0);
	const title = `Construction Completed (Detail Report)  FUND ID:  ${used.fundId || "ALL"}  From  ${used.fromDate} To ${used.toDate}`;

	const rowCells = (it: DetailItem, i: number): string[] => [
		String(i + 1) + ".",
		it.FundId || "",
		it.FileNo || "",
		it.ProjectNo || "",
		it.Decrp || "",
		fmt(it.StdCost),
		fmtDate(it.CompDate),
		fmt(it.CPercentage),
		it.EstBy || "",
		it.SupBy || "",
		it.ConBy || "",
		fmt(it.Ht11),
		fmt(it.Ht33),
		fmt(it.Lt3Phase),
		fmt(it.LtSPhase),
		fmt(it.Lt13),
		fmt(it.Abc5W),
		fmt(it.Abc4W),
		fmt(it.AbcSecct),
		fmt(it.Sub33),
		fmt(it.Sub11),
	];

	const downloadCSV = () => {
		if (reportData.length === 0) return;
		const lines = [
			csvEscape(title),
			csvEscape(`Branch: ${selectedDept?.DeptId} - ${cctName}`),
			csvEscape(`District: ${districtText}`),
			csvEscape(`Electorate: ${electorateText}`),
			"",
			HEADERS.map(csvEscape).join(","),
			...reportData.map((it, i) => rowCells(it, i).map(csvEscape).join(",")),
			["", "", "", "", "Grand Total", fmt(grandTotal)].map(csvEscape).join(","),
			"",
			"Report Generated By :",
			"Report Certified By :",
			"Report Approved By:",
			`Date & time of the Report Generated : ${generatedAt}`,
		];
		const blob = new Blob(["﻿" + lines.join("\n")], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `ConstructionCompletedDetail_${selectedDept?.DeptId}_${used.fromDate}_${used.toDate}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	// two-row grouped header, shared by screen + print
	const groupHeaderHtml = `
<tr>
  ${["No", "Fund Id", "File No", "Job No", "Scheme Name", "Estimated Cost", "Date of Completed", "Progress %", "ES Estimate", "ES Supervisor", "Contractor"]
		.map((h) => `<th rowspan="4">${h}</th>`)
		.join("")}
  <th colspan="10">Line Details</th>
</tr>
<tr><th colspan="2">HT kms</th><th colspan="6">LT kms</th><th colspan="2">LT kms</th></tr>
<tr><th rowspan="2">11 kv</th><th rowspan="2">33 kv</th><th colspan="3">Fly</th><th colspan="3">ABC</th><th rowspan="2">Pre Capacity</th><th rowspan="2">New Capacity</th></tr>
<tr><th>3 ph</th><th>1 ph</th><th>1 ph to 3 ph</th><th>5 W</th><th>4 W</th><th>SECC</th></tr>`;

	const printPDF = () => {
		if (reportData.length === 0) return;
		const rows = reportData
			.map((it, i) => {
				const c = rowCells(it, i);
				return `<tr>${c
					.map((v, j) => `<td class="${[5, 7].includes(j) || j >= 11 ? "r" : j === 6 ? "c" : ""}">${esc(v)}</td>`)
					.join("")}</tr>`;
			})
			.join("");

		const html = `<!DOCTYPE html><html><head><style>
@page { size: A4 landscape; margin: 6mm; }
html,body{width:100%;margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;font-size:7px}
.title{font-weight:bold;font-size:12px;border-bottom:2px solid #000;display:inline-block;margin:6px 0 10px}
.info div{font-size:10px;margin-bottom:3px}
table{border-collapse:collapse;width:100%;table-layout:fixed;margin-top:8px}
th,td{border:1px solid #999;padding:2px 3px;vertical-align:top;word-wrap:break-word;overflow-wrap:anywhere;word-break:break-word}
thead{display:table-header-group}tr{page-break-inside:avoid}
th{background:#f3f3f3;text-align:center}
td.r{text-align:right}td.c{text-align:center}
.tot td{font-weight:bold;font-size:11px;text-align:center;background:#fdf6ee}
.sig{margin-top:14px;font-weight:bold;font-size:9px}.sig div{margin-bottom:16px}
</style></head><body>
<div class="title">${esc(title)}</div>
<div class="info">
<div><strong>Branch</strong> &nbsp; : ${esc(selectedDept?.DeptId)} - ${esc(cctName)}</div>
<div>District : ${esc(districtText)}</div>
<div>Electorate : ${esc(electorateText)}</div>
</div>
<table><colgroup>${PRINT_COL_WIDTHS.map((w) => `<col style="width:${w}%">`).join("")}</colgroup><thead>${groupHeaderHtml}</thead>
<tbody>${rows}
<tr class="tot"><td colspan="5">Grand Total</td><td class="r">${fmt(grandTotal)}</td><td colspan="15"></td></tr>
</tbody></table>
<div class="sig"><div>Report Generated By &nbsp;:</div><div>Report Certified By &nbsp;&nbsp;:</div><div>Report Approved By:</div></div>
<div style="font-size:9px;display:flex;justify-content:space-between"><span>Date &amp; time of the Report Generated : ${esc(generatedAt)}</span></div>
</body></html>`;

		const win = window.open("", "_blank");
		if (!win) return void toast.error("Popup blocked. Please allow popups.");
		win.document.write(html);
		win.document.close();
		win.onload = () => win.print();
		win.onafterprint = () => win.close();
	};

	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
	const th = "px-2 py-1 border border-gray-300 text-center";

	const Select: React.FC<{
		label: string;
		value: string;
		onChange: (v: string) => void;
		options: string[];
		allLabel: string;
		disabled?: boolean;
		width?: string;
	}> = ({label, value, onChange, options, allLabel, disabled, width = "md:w-48"}) => (
		<div className="flex flex-col">
			<label className={`text-xs font-bold ${maroon} mb-1`}>{label}</label>
			<select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={`${inputCls} w-full ${width}`}>
				<option value={ALL}>{allLabel}</option>
				{options.map((o) => (
					<option key={o} value={o}>{o}</option>
				))}
			</select>
		</div>
	);

	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			<h2 className={`text-xl font-bold mb-4 ${maroon}`}>Construction Completed (Detail Report)</h2>

			<div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end mb-4">
					<div className="flex items-center gap-2">
						<label className={`text-xs font-bold ${maroon} whitespace-nowrap`}>From Date:</label>
						<input type="date" value={fromDate} max={maxDate} onChange={(e) => setFromDate(e.target.value)} className={`${inputCls} w-full`} />
					</div>
					<div className="flex items-center gap-2">
						<label className={`text-xs font-bold ${maroon} whitespace-nowrap`}>To Date:</label>
						<input type="date" value={toDate} max={maxDate} onChange={(e) => setToDate(e.target.value)} className={`${inputCls} w-full`} />
					</div>
				</div>

				<div className="flex flex-col md:flex-row flex-wrap gap-4 items-end">
					<Select label="Fund ID" value={fundId} onChange={setFundId} options={fundIds} allLabel="All Funds" width="md:w-36" />
					<Select label="District" value={district} onChange={setDistrict} options={districts} allLabel="All District" />
					<Select label="Contractor" value={contractor} onChange={setContractor} options={contractors} allLabel={selectedDept ? "All Contractors" : "Select cost center first"} disabled={!selectedDept || lookupLoading} width="md:w-64" />
					<Select label="ES" value={es} onChange={setEs} options={esList} allLabel={selectedDept ? "All ES" : "Select cost center first"} disabled={!selectedDept || lookupLoading} width="md:w-56" />
					<button
						onClick={fetchReport}
						disabled={!selectedDept || !fromDate || !toDate || reportLoading}
						className={`px-3 py-1.5 ${maroonGrad} text-white rounded-md text-sm font-medium hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1`}
					>
						<Eye className="w-3 h-3" /> View
					</button>
				</div>

				<div className="flex justify-end mt-4">
					<button onClick={clearAll} className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm">
						<RotateCcw className="w-3 h-3" /> Clear All
					</button>
				</div>
			</div>

			<div className="flex flex-wrap gap-2 mb-4">
				<div className="relative">
					<Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
					<input type="text" value={searchId} placeholder="Search by ID" onChange={(e) => setSearchId(e.target.value)} className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm" />
				</div>
				<div className="relative">
					<Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
					<input type="text" value={searchName} placeholder="Search by Name" onChange={(e) => setSearchName(e.target.value)} className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm" />
				</div>
				{(searchId || searchName) && (
					<button onClick={() => {setSearchId(""); setSearchName("");}} className="flex items-center gap-1 px-3 py-1.5 border rounded bg-gray-100 hover:bg-gray-200 text-xs">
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
			{deptError && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">{deptError}</div>}

			{!deptLoading && !deptError && filtered.length > 0 && (
				<>
					<p className="text-xs text-gray-500 mb-2">Click a cost center to select it (this loads the Contractor and ES lists), then click View.</p>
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
						<button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40">Previous</button>
						<span className="text-xs text-gray-600">Page {page} of {totalPages}</span>
						<button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40">Next</button>
					</div>
				</>
			)}

			{showReport && selectedDept && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] max-w-[95vw] lg:ml-64 rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 py-16">
								<div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
								<p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
							</div>
						)}
						{!reportLoading && reportData.length > 0 && (
							<div className="p-3 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
								<div className="flex justify-end gap-3 mb-4 print:hidden">
									<button onClick={downloadCSV} className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50"><Download className="w-4 h-4" /> CSV</button>
									<button onClick={printPDF} className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50"><Printer className="w-4 h-4" /> PDF</button>
									<button onClick={closeReport} className="flex items-center gap-1 px-3 py-1.5 border border-red-400 text-red-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-red-50"><X className="w-4 h-4" /> Close</button>
								</div>

								<h2 className="text-base font-bold mb-3 inline-block border-b-2 border-black whitespace-pre">{title}</h2>
								<div className="text-sm mb-1"><span className="font-semibold">Branch</span> &nbsp;&nbsp;&nbsp;: {selectedDept.DeptId} - {cctName}</div>
								<div className="text-sm mb-1">District : {districtText}</div>
								<div className="text-sm mb-3">Electorate : {electorateText}</div>

								<div className="overflow-x-auto border border-gray-200">
									<table className="w-full text-[11px] border-collapse min-w-[1400px]">
										<thead className="bg-gray-100">
											<tr>
												{["No", "Fund Id", "File No", "Job No", "Scheme Name", "Estimated Cost", "Date of Completed", "Progress %", "ES Estimate", "ES Supervisor", "Contractor"].map((h) => (
													<th key={h} rowSpan={4} className={th}>{h}</th>
												))}
												<th colSpan={10} className={th}>Line Details</th>
											</tr>
											<tr>
												<th colSpan={2} className={th}>HT kms</th>
												<th colSpan={6} className={th}>LT kms</th>
												<th colSpan={2} className={th}>LT kms</th>
											</tr>
											<tr>
												<th rowSpan={2} className={th}>11 kv</th>
												<th rowSpan={2} className={th}>33 kv</th>
												<th colSpan={3} className={th}>Fly</th>
												<th colSpan={3} className={th}>ABC</th>
												<th rowSpan={2} className={th}>Pre Capacity</th>
												<th rowSpan={2} className={th}>New Capacity</th>
											</tr>
											<tr>
												{["3 ph", "1 ph", "1 ph to 3 ph", "5 W", "4 W", "SECC"].map((h) => (
													<th key={h} className={th}>{h}</th>
												))}
											</tr>
										</thead>
										<tbody>
											{reportData.map((it, i) => (
												<tr key={i} className={i % 2 ? "bg-white" : "bg-orange-50/40"}>
													{rowCells(it, i).map((v, j) => (
														<td key={j} className={`px-2 py-1 border border-gray-300 align-top ${[5, 7].includes(j) || j >= 11 ? "text-right font-mono" : j === 6 ? "text-center" : ""}`}>{v}</td>
													))}
												</tr>
											))}
											<tr className="bg-orange-50">
												<td colSpan={5} className="px-2 py-3 border border-gray-300 text-center text-base font-bold">Grand Total</td>
												<td className="px-2 py-3 border border-gray-300 text-right font-mono font-semibold">{fmt(grandTotal)}</td>
												<td colSpan={15}></td>
											</tr>
										</tbody>
									</table>
								</div>

								<div className="mt-4 text-xs font-semibold space-y-6">
									<div>Report Generated By &nbsp;:</div>
									<div>Report Certified By &nbsp;&nbsp;:</div>
									<div>Report Approved By:</div>
								</div>
								<div className="mt-6 text-xs">Date &amp; time of the Report Generated : {generatedAt}</div>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
};

export default ConstructionCompletedDetailReport;
