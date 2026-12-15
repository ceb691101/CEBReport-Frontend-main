// MaterialFlowProvStoresReport.tsx
import React, {useEffect, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";

interface Department {
	DeptId: string;
	DeptName: string;
}

interface FlowItem {
	MatCd: string | null;
	DocPf: string | null;
	DocNo: string | null;
	Ref1: string | null;
	Ref2: string | null;
	Ref3: string | null;
	TrxDate: string | null;
	TrxQty: number | null;
	CctName: string | null;
}

const MAX_RECORDS = 5000;
const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;

const formatNumber = (num: number | string | null | undefined): string => {
	const n = num === null || num === undefined ? NaN : Number(num);
	if (isNaN(n)) return "0.00";
	const formatted = Math.abs(n).toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return n < 0 ? `(${formatted})` : formatted;
};

const formatDate = (dateStr: string | null): string => {
	if (!dateStr) return "";
	const d = new Date(dateStr);
	if (isNaN(d.getTime())) return "";
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const csvEscape = (val: string | number | null | undefined): string => {
	if (val == null) return "";
	const str = String(val);
	return /[,\n"]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const escapeHtml = (val: string | null | undefined): string =>
	(val ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const parseApiResponse = (response: any): any[] => {
	if (Array.isArray(response)) return response;
	for (const k of ["data", "result", "departments", "Data"]) {
		if (response?.[k] && Array.isArray(response[k])) return response[k];
	}
	return [];
};

const maxDate = formatDate(new Date().toISOString());

const MaterialFlowProvStoresReport: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
	const inputCls =
		"pl-3 pr-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";

	const [departments, setDepartments] = useState<Department[]>([]);
	const [filtered, setFiltered] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [deptLoading, setDeptLoading] = useState(true);
	const [deptError, setDeptError] = useState<string | null>(null);
	const [selectedDept, setSelectedDept] = useState<Department | null>(null);

	const [materialCode, setMaterialCode] = useState("");
	const [toCostCenter, setToCostCenter] = useState("");
	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");

	const [reportData, setReportData] = useState<FlowItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);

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
				const raw = parseApiResponse(await res.json());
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

	const validateInputs = (): boolean => {
		if (!selectedDept) return toast.error("Please select a cost center."), false;
		if (!materialCode.trim()) return toast.error("Please enter a material code."), false;
		if (!toCostCenter.trim()) return toast.error("Please enter the 'To Cost Center'."), false;
		if (!fromDate) return toast.error("Please select 'From Date'"), false;
		if (!toDate) return toast.error("Please select 'To Date'"), false;
		if (new Date(toDate) < new Date(fromDate))
			return toast.error("'To Date' cannot be earlier than 'From Date'"), false;
		return true;
	};

	const fetchReport = async () => {
		if (!validateInputs()) return;

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		setReportLoading(true);
		setReportData([]);
		setShowReport(true);

		try {
			const qs = new URLSearchParams({
				fromDate,
				toDate,
				costCtr: selectedDept!.DeptId,
				subAc: toCostCenter.trim(),
				matCode: materialCode.trim(),
			});
			const res = await fetch(`/misapi/api/materialflowprovstores/report?${qs.toString()}`, {
				credentials: "include",
				signal: controller.signal,
			});
			clearTimeout(timeoutId);

			if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

			const json = await res.json();
			if (!json.success) throw new Error(json.message || "Failed to load data");

			const items: FlowItem[] = json.data || [];
			if (items.length > MAX_RECORDS)
				throw new Error(`Too many records (${items.length}). Please refine your search.`);

			if (items.length === 0) {
				toast.warn("No transactions found for the selected criteria.");
				setShowReport(false);
				return;
			}

			setReportData(items);
			toast.success(`${items.length} records loaded successfully.`);
		} catch (e: any) {
			if (e.name === "AbortError") toast.error("Request timed out.");
			else
				toast.error(
					e.message.includes("Failed to fetch")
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
		setMaterialCode("");
		setToCostCenter("");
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

	const cctName = reportData.find((r) => r.CctName)?.CctName?.trim() || selectedDept?.DeptName || "";
	const costCtrDisplay = selectedDept?.DeptId || "";
	const title = `Issue & Issue Cancellation From ${fromDate} To ${toDate}`;
	const headers = [
		"Material Code",
		"Document PF",
		"Document No",
		"Ref 1",
		"Ref 2",
		"Ref 3",
		"Transaction Date",
		"Quantity",
	];
	const rowCells = (it: FlowItem): string[] => [
		it.MatCd || "",
		it.DocPf || "",
		it.DocNo || "",
		it.Ref1 || "",
		it.Ref2 || "",
		it.Ref3 || "",
		formatDate(it.TrxDate),
		formatNumber(it.TrxQty),
	];

	const downloadCSV = () => {
		if (reportData.length === 0) return;
		const lines = [
			csvEscape(title),
			csvEscape(`Cost Centre : ${costCtrDisplay} / ${cctName}`),
			csvEscape(`MAT CODE : ${materialCode}`),
			csvEscape(`Issued Cost Center: ${toCostCenter}`),
			"",
			headers.join(","),
			...reportData.map((it) => rowCells(it).map(csvEscape).join(",")),
		];
		const blob = new Blob([lines.join("\n")], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `MaterialFlowProvStores_${materialCode}_${fromDate}_${toDate}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	const printPDF = () => {
		if (reportData.length === 0) return;
		const rows = reportData
			.map((it, i) => {
				const c = rowCells(it);
				return `<tr style="background:${i % 2 ? "#fff" : "#f9fafb"}">${c
					.map(
						(v, j) =>
							`<td style="border:1px solid #d1d5db;padding:5px 6px;text-align:${
								j === 7 ? "right" : j === 6 ? "center" : "left"
							}">${escapeHtml(v)}</td>`
					)
					.join("")}</tr>`;
			})
			.join("");

		const html = `<!DOCTYPE html><html><head><style>
@media print { @page { margin: 8mm 5mm 10mm 5mm; } }
body{font-family:Arial,Helvetica,sans-serif;margin:0}
.title{margin:10px 8px 6px;text-align:center;font-weight:bold;color:#7A0000;font-size:13px}
.info{margin:4px 8px;font-size:9.5px}.info div{margin-bottom:3px}
table{border-collapse:collapse;width:100%;font-size:8.5px;margin-top:10px}
th{background:linear-gradient(to right,#7A0000,#A52A2A);color:#fff;border:1px solid #d1d5db;padding:6px;text-align:center}
</style></head><body>
<div class="title">${escapeHtml(title)}</div>
<div class="info">
<div><strong>Cost Centre :</strong> ${escapeHtml(costCtrDisplay)} / ${escapeHtml(cctName)}</div>
<div><strong>MAT CODE :</strong> ${escapeHtml(materialCode)}</div>
<div><strong>Issued Cost Center:</strong> ${escapeHtml(toCostCenter)}</div>
</div>
<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
</body></html>`;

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

	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			<h2 className={`text-xl font-bold mb-4 ${maroon}`}>
				Material Flow Province Stores to Selected Cost Center
			</h2>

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
					<div className="flex flex-col">
						<label className={`text-xs font-bold ${maroon} mb-1`}>Material Code</label>
						<input type="text" value={materialCode} onChange={(e) => setMaterialCode(e.target.value)} placeholder="e.g. EBG120007G" className={`${inputCls} w-full md:w-48`} />
					</div>
					<div className="flex flex-col">
						<label className={`text-xs font-bold ${maroon} mb-1`}>To Cost Center</label>
						<input type="text" value={toCostCenter} onChange={(e) => setToCostCenter(e.target.value)} placeholder="e.g. 520.10" className={`${inputCls} w-full md:w-40`} />
					</div>
					<div className="flex flex-col">
						<label className={`text-xs font-bold ${maroon} mb-1`}>Selected Cost Center</label>
						<div className={`${inputCls} w-full md:w-64 bg-gray-100 truncate`}>
							{selectedDept ? `${selectedDept.DeptId} / ${selectedDept.DeptName}` : "— select from table below —"}
						</div>
					</div>
					<button
						onClick={fetchReport}
						disabled={!selectedDept || !materialCode.trim() || !toCostCenter.trim() || !fromDate || !toDate || reportLoading}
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
			{deptError && (
				<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">{deptError}</div>
			)}

			{!deptLoading && !deptError && filtered.length > 0 && (
				<>
					<p className="text-xs text-gray-500 mb-2">Select the cost center (province stores) from the table below.</p>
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
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 py-16">
								<div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
								<p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
							</div>
						)}
						{!reportLoading && reportData.length > 0 && (
							<div className="p-2 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
								<div className="flex justify-end gap-3 mb-6 print:hidden">
									<button onClick={downloadCSV} className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50"><Download className="w-4 h-4" /> CSV</button>
									<button onClick={printPDF} className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50"><Printer className="w-4 h-4" /> PDF</button>
									<button onClick={closeReport} className="flex items-center gap-1 px-3 py-1.5 border border-red-400 text-red-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-red-50"><X className="w-4 h-4" /> Close</button>
								</div>

								<h2 className={`text-lg md:text-xl font-bold text-center mb-3 ${maroon}`}>{title}</h2>
								<div className="text-sm mb-1 ml-5"><span className="font-bold">Cost Centre :</span> {costCtrDisplay} / {cctName}</div>
								<div className="text-sm mb-1 ml-5"><span className="font-bold">MAT CODE :</span> {materialCode}</div>
								<div className="text-sm mb-3 ml-5"><span className="font-bold">Issued Cost Center:</span> {toCostCenter}</div>

								<div className="ml-5 mr-5 mb-4 border border-gray-200 rounded-lg overflow-x-auto">
									<table className="w-full text-xs border-collapse min-w-[900px]">
										<thead className={`${maroonGrad} text-white`}>
											<tr>
												{headers.map((h, j) => (
													<th key={h} className={`px-3 py-2 border border-gray-300 ${j === 7 ? "text-right" : ""}`}>{h}</th>
												))}
											</tr>
										</thead>
										<tbody>
											{reportData.map((it, i) => {
												const c = rowCells(it);
												return (
													<tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
														{c.map((v, j) => (
															<td key={j} className={`px-3 py-2 border border-gray-300 ${j === 7 ? "text-right font-mono" : j === 6 ? "text-center" : ""}`}>{v}</td>
														))}
													</tr>
												);
											})}
										</tbody>
									</table>
									<p className="text-xs text-gray-500 mt-2 text-right px-2">Total records: {reportData.length.toLocaleString()}</p>
								</div>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
};

export default MaterialFlowProvStoresReport;
