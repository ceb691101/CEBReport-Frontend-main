// CCSupplierMaster.tsx - Cost Center Wise Supplier Master Report
import { createReportCsvBlob, reportPrintTimestampHtml } from "../../utils/reportExport";
import React, {useEffect, useMemo, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";

interface CostCentre {
	DeptId: string;
	DeptName: string;
}

interface SupplierRow {
	supCd: string;
	supNm: string;
	supCat: string;
	subAc: string;
	expCd: string;
	contNo: string;
	contPrsn: string;
	addrs1: string;
	addrs2: string;
	addrs3: string;
	faxNo: string;
	cctName: string;
}

const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;
const REPORT_TITLE = "Cost Center Wise Supplier Master Report";

const parseApiResponse = (response: any): any[] => {
	if (Array.isArray(response)) return response;
	if (response.data && Array.isArray(response.data)) return response.data;
	if (response.result && Array.isArray(response.result)) return response.result;
	if (response.departments && Array.isArray(response.departments)) return response.departments;
	if (response.Data && Array.isArray(response.Data)) return response.Data;
	return [];
};

const s = (v: any): string => (v === undefined || v === null ? "" : String(v).trim());

// Sub account is numeric in the DB; the report shows it as 100.00
const fmtSubAc = (v: string): string => {
	if (v === "") return "";
	const n = Number(v);
	return isNaN(n) ? v : n.toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2});
};

const esc = (v: string): string =>
	v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Column definitions: header + value getter.
// NOTE: VAT / TIN No, NIC No and AC No are not named columns in the SQL; they are mapped to
// SUP_CAT, CONT_PRSN and FAX_NO respectively - change here if the real source columns differ.
const COLUMNS: {label: string; width: string; get: (r: SupplierRow) => string}[] = [
	{label: "Supply Code", width: "7%", get: (r) => r.supCd},
	{label: "Supply Name", width: "18%", get: (r) => r.supNm},
	{label: "VAT / TIN No", width: "8%", get: (r) => r.supCat},
	{label: "Sub Account", width: "7%", get: (r) => fmtSubAc(r.subAc)},
	{label: "Account Code", width: "7%", get: (r) => r.expCd},
	{label: "NIC No", width: "8%", get: (r) => r.contPrsn},
	{label: "Contact No", width: "8%", get: (r) => r.contNo},
	{label: "Address1", width: "13%", get: (r) => r.addrs1},
	{label: "Address2", width: "11%", get: (r) => r.addrs2},
	{label: "Address3", width: "9%", get: (r) => r.addrs3},
	{label: "AC No", width: "4%", get: (r) => r.faxNo},
];

const CCSupplierMaster: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";

	const [departments, setDepartments] = useState<CostCentre[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [deptLoading, setDeptLoading] = useState(true);
	const [deptError, setDeptError] = useState<string | null>(null);
	const [selectedDept, setSelectedDept] = useState<CostCentre | null>(null);

	const [rows, setRows] = useState<SupplierRow[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	/* ────── Cost centers ────── */
	useEffect(() => {
		const load = async () => {
			if (!epfNo) {
				setDeptError("No EPF number available. Please login again.");
				toast.error("No EPF number available. Please login again.");
				setDeptLoading(false);
				return;
			}
			setDeptLoading(true);
			try {
				const res = await fetch(`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`, {
					method: "GET",
					headers: {"Content-Type": "application/json", Accept: "application/json"},
					credentials: "include",
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const raw = parseApiResponse(await res.json());
				setDepartments(
					raw.map((i: any) => ({
						DeptId: i.DeptId?.toString() || "",
						DeptName: i.DeptName?.toString().trim() || "",
					}))
				);
			} catch (e: any) {
				const msg = e.message.includes("Failed to fetch")
					? "Failed to connect to the server. Please check if the server is running."
					: e.message;
				setDeptError(msg);
				toast.error(msg);
			} finally {
				setDeptLoading(false);
			}
		};
		load();
	}, [epfNo]);

	const filtered = useMemo(
		() =>
			departments.filter(
				(d) =>
					(!searchId || d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
					(!searchName || d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
			),
		[departments, searchId, searchName]
	);

	useEffect(() => setPage(1), [searchId, searchName]);

	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	/* ────── Report ────── */
	const fetchReport = async (dept: CostCentre) => {
		setSelectedDept(dept);
		setReportLoading(true);
		setRows([]);
		setShowReport(true);

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		try {
			const res = await fetch(`/misapi/api/ccsuppliermaster/${encodeURIComponent(dept.DeptId)}`, {
				credentials: "include",
				signal: controller.signal,
			});
			clearTimeout(timeoutId);
			if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

			const json = await res.json();
			if (json.errorMessage) {
				throw new Error(json.errorDetails ? `${json.errorMessage} (${json.errorDetails})` : json.errorMessage);
			}

			const mapped: SupplierRow[] = parseApiResponse(json).map((i: any) => ({
				supCd: s(i.supCd ?? i.SupCd),
				supNm: s(i.supNm ?? i.SupNm),
				supCat: s(i.supCat ?? i.SupCat),
				subAc: s(i.subAc ?? i.SubAc),
				expCd: s(i.expCd ?? i.ExpCd),
				contNo: s(i.contNo ?? i.ContNo),
				contPrsn: s(i.contPrsn ?? i.ContPrsn),
				addrs1: s(i.addrs1 ?? i.Addrs1),
				addrs2: s(i.addrs2 ?? i.Addrs2),
				addrs3: s(i.addrs3 ?? i.Addrs3),
				faxNo: s(i.faxNo ?? i.FaxNo),
				cctName: s(i.cctName ?? i.CctName),
			}));

			if (mapped.length === 0) {
				toast.warn("No suppliers found for the selected cost center.");
				setShowReport(false);
				return;
			}
			setRows(mapped);
			toast.success(`${mapped.length} records loaded successfully.`);
		} catch (e: any) {
			clearTimeout(timeoutId);
			toast.error(
				e.name === "AbortError"
					? "Request timed out."
					: e.message.includes("Failed to fetch")
					? "Server unreachable. Please check your connection."
					: e.message
			);
			setRows([]);
			setShowReport(false);
		} finally {
			setReportLoading(false);
		}
	};

	const closeReport = () => {
		setShowReport(false);
		setRows([]);
		setReportLoading(false);
	};

	const cctName = rows.find((r) => r.cctName)?.cctName || selectedDept?.DeptName || "";
	const costCtrDisplay = selectedDept?.DeptId || "";

	/* ────── CSV ────── */
	const downloadCSV = () => {
		if (!rows.length) return;
		const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
		const lines = [
			q(REPORT_TITLE),
			q(`Cost Center: ${costCtrDisplay}/${cctName}`),
			"",
			COLUMNS.map((c) => q(c.label)).join(","),
			...rows.map((r) => COLUMNS.map((c) => q(c.get(r))).join(",")),
		];
		const blob = createReportCsvBlob([lines.join("\r\n")], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `CCSupplierMaster_${costCtrDisplay}.csv`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	};

	/* ────── PDF (print window, inline styles only) ────── */
	const printPDF = () => {
		if (!rows.length) return;
		const head = COLUMNS.map((c) => `<th style="width:${c.width};">${c.label}</th>`).join("");
		const body = rows
			.map(
				(r, i) =>
					`<tr style="background:${i % 2 ? "#f9fafb" : "#fff"};">` +
					COLUMNS.map((c) => `<td>${esc(c.get(r))}</td>`).join("") +
					`</tr>`
			)
			.join("");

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
  .info { font-size: 10px; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { background: #7A0000; color: #fff; border: 1px solid #5a0000; padding: 3px 4px; text-align: left; }
  td { border: 1px solid #d1d5db; padding: 3px 4px; word-wrap: break-word; }
</style></head><body>${reportPrintTimestampHtml()}
<h2>${REPORT_TITLE}</h2>
<div class="info"><strong>Cost Center:</strong> ${esc(costCtrDisplay)} / ${esc(cctName)}</div>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
<script>window.onload = function () { window.print(); };</script>
</body></html>`);
		win.document.close();
	};

	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			{/* Header */}
			<div className="flex justify-between items-center mb-4">
				<h2 className={`text-xl font-bold ${maroon}`}>{REPORT_TITLE} - Cost Center Selection</h2>
			</div>

			{/* Search */}
			<div className="flex flex-wrap gap-3 justify-end items-end mb-4">
				<div className="relative">
					<Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
					<input
						type="text"
						value={searchId}
						placeholder="Search by Dept ID"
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

			{deptLoading && (
				<div className="text-center py-8">
					<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7A0000] mx-auto"></div>
					<p className="mt-2 text-gray-600">Loading departments...</p>
				</div>
			)}

			{deptError && (
				<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">Error: {deptError}</div>
			)}

			{!deptLoading && !deptError && filtered.length === 0 && (
				<div className="text-gray-600 bg-gray-100 p-4 rounded">No departments found.</div>
			)}

			{!deptLoading && !deptError && filtered.length > 0 && (
				<>
					<div className="overflow-x-auto rounded-lg border border-gray-200">
						<div className="max-h-[50vh] overflow-y-auto">
							<table className="w-full table-fixed text-left text-gray-700 text-sm">
								<thead className={`${maroonGrad} text-white sticky top-0`}>
									<tr>
										<th className="px-4 py-2 w-1/4">Cost Center Code</th>
										<th className="px-4 py-2 w-1/2">Cost Center Name</th>
										<th className="px-4 py-2 w-1/4 text-center">Action</th>
									</tr>
								</thead>
								<tbody>
									{paginated.map((dept, i) => (
										<tr
											key={`${dept.DeptId}-${i}`}
											className={`${i % 2 ? "bg-white" : "bg-gray-50"} ${
												selectedDept?.DeptId === dept.DeptId ? "ring-2 ring-[#7A0000] ring-inset" : ""
											}`}
										>
											<td className="px-4 py-2 truncate font-mono">{dept.DeptId}</td>
											<td className="px-4 py-2 truncate">{dept.DeptName}</td>
											<td className="px-4 py-2 text-center">
												<button
													onClick={() => fetchReport(dept)}
													className={`px-3 py-1 ${
														selectedDept?.DeptId === dept.DeptId ? "bg-green-600 text-white" : maroonGrad + " text-white"
													} rounded-md text-xs font-medium hover:brightness-110 transition shadow`}
												>
													<Eye className="inline-block mr-1 w-3 h-3" />
													{selectedDept?.DeptId === dept.DeptId ? "Viewing" : "View Report"}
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

						{!reportLoading && rows.length > 0 && (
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
								<div className="text-sm mb-3">
									<span className="font-bold">Cost Center:</span> {costCtrDisplay} / {cctName}
								</div>

								<div className="border border-gray-200 rounded-lg overflow-x-auto">
									<table className="w-full min-w-[1100px] text-xs border-collapse">
										<thead className={`${maroonGrad} text-white`}>
											<tr>
												{COLUMNS.map((c) => (
													<th key={c.label} className="px-3 py-2 border border-gray-300 text-left" style={{width: c.width}}>
														{c.label}
													</th>
												))}
											</tr>
										</thead>
										<tbody>
											{rows.map((r, i) => (
												<tr key={`${r.supCd}-${i}`} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
													{COLUMNS.map((c) => (
														<td key={c.label} className="px-3 py-2 border border-gray-200 break-words">
															{c.get(r)}
														</td>
													))}
												</tr>
											))}
										</tbody>
									</table>
								</div>
								<p className="text-xs text-gray-500 mt-2 text-right">Total records: {rows.length.toLocaleString()}</p>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
};

export default CCSupplierMaster;
