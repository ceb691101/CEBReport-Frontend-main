// MaterialFlowProvincialStore.tsx
import React, {useEffect, useState} from "react";
import {Download, Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";
import {useUser} from "../../contexts/UserContext";

interface Department {
	DeptId: string;
	DeptName: string;
}

interface MaterialFlowItem {
	DesDeptId: string | null;
	MatCd: string | null;
	MatNm: string | null;
	CommitedCost: number | null;
	CctName: string | null;
	DesCctName: string | null;
	Area: string | null;
}

/* ────── Constants ────── */
const MAX_RECORDS = 5000;
const FETCH_TIMEOUT_MS = 120000;
const PAGE_SIZE = 9;

/* ────── Helpers ────── */
const formatQty = (num: number | string | null | undefined): string => {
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

const htmlEscape = (val: string | null | undefined): string =>
	String(val ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");

const today = new Date();
const currentYear = today.getFullYear();
const currentMonth = String(today.getMonth() + 1).padStart(2, "0");
const currentDay = String(today.getDate()).padStart(2, "0");
const maxDate = `${currentYear}-${currentMonth}-${currentDay}`;
const minDate = `${currentYear - 20}-${currentMonth}-${currentDay}`;

/* ────── MAIN COMPONENT ────── */
const MaterialFlowProvincialStore: React.FC = () => {
	const {user} = useUser();
	const epfNo = user?.Userno || "";

	/* ── Cost Centre list ── */
	const [departments, setDepartments] = useState<Department[]>([]);
	const [filtered, setFiltered] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [page, setPage] = useState(1);
	const [deptLoading, setDeptLoading] = useState(true);
	const [deptError, setDeptError] = useState<string | null>(null);

	/* ── The four inputs ── */
	const [materialCode, setMaterialCode] = useState("");
	const [selectedDept, setSelectedDept] = useState<Department | null>(null);
	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");

	/* ── Report state ── */
	const [reportData, setReportData] = useState<MaterialFlowItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);
	const [reportParams, setReportParams] = useState<{
		matCode: string;
		dept: Department;
		fromDate: string;
		toDate: string;
	} | null>(null);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	/* ────── Fetch cost centres (role based) ────── */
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
				const res = await fetch(
					`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`,
					{credentials: "include"}
				);
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const json = await res.json();
				const raw = Array.isArray(json)
					? json
					: json.data || json.result || json.departments || [];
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

	/* ────── Filter cost centres ────── */
	useEffect(() => {
		const f = departments.filter(
			(d) =>
				(!searchId ||
					d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
				(!searchName ||
					d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
		);
		setFiltered(f);
		setPage(1);
	}, [searchId, searchName, departments]);

	/* ────── Validation ────── */
	const datesValid =
		!!fromDate && !!toDate && new Date(toDate) >= new Date(fromDate);
	const dateOrderError =
		!!fromDate && !!toDate && new Date(toDate) < new Date(fromDate);
	const allValid = materialCode.trim() !== "" && !!selectedDept && datesValid;

	/* ────── Fetch report ────── */
	const fetchReport = async () => {
		if (!allValid || !selectedDept) return;

		const params = {
			matCode: materialCode.trim(),
			dept: selectedDept,
			fromDate,
			toDate,
		};

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		setReportParams(params);
		setReportLoading(true);
		setReportData([]);
		setShowReport(true);

		try {
			const qs =
				`matCode=${encodeURIComponent(params.matCode)}` +
				`&costCtr=${encodeURIComponent(params.dept.DeptId)}` +
				`&fromDate=${encodeURIComponent(params.fromDate)}` +
				`&toDate=${encodeURIComponent(params.toDate)}`;
			const res = await fetch(
				`/misapi/api/materialflowprovincialstore/report?${qs}`,
				{credentials: "include", signal: controller.signal}
			);
			clearTimeout(timeoutId);

			if (!res.ok) {
				const txt = await res.text();
				throw new Error(`HTTP ${res.status}: ${txt}`);
			}

			const json = await res.json();
			if (!json.success)
				throw new Error(json.message || "Failed to load data");

			const items: MaterialFlowItem[] = json.data || [];
			if (items.length > MAX_RECORDS)
				throw new Error(
					`Too many records (${items.length}). Please refine your search.`
				);

			if (items.length === 0) {
				toast.warn("No records found for the selected criteria.");
				setShowReport(false);
				setReportParams(null);
				return;
			}

			setReportData(items);
			toast.success(`${items.length} records loaded successfully.`);
		} catch (e: any) {
			clearTimeout(timeoutId);
			if (e.name === "AbortError") {
				toast.error("Request timed out.");
			} else {
				toast.error(
					e.message.includes("Failed to fetch")
						? "Server unreachable. Please check your connection."
						: e.message
				);
			}
			setReportData([]);
			setShowReport(false);
			setReportParams(null);
		} finally {
			setReportLoading(false);
		}
	};

	const clearAll = () => {
		setMaterialCode("");
		setSelectedDept(null);
		setFromDate("");
		setToDate("");
		setSearchId("");
		setSearchName("");
		closeReport();
		toast.info("Filters cleared.");
	};

	function closeReport() {
		setShowReport(false);
		setReportData([]);
		setReportParams(null);
		setReportLoading(false);
	}

	/* ────── Derived report values ────── */
	const sortedData = [...reportData].sort(
		(a, b) =>
			(a.MatCd || "").localeCompare(b.MatCd || "") ||
			(a.DesDeptId || "").localeCompare(b.DesDeptId || "") ||
			(a.MatNm || "").localeCompare(b.MatNm || "")
	);
	const distinctMaterials = new Set(reportData.map((r) => r.MatCd)).size;
	// A grand total is only meaningful when every row is the same material.
	const showTotal = distinctMaterials === 1;
	const grandTotal = reportData.reduce((s, r) => s + (r.CommitedCost || 0), 0);
	const cctName =
		reportData.find((r) => r.CctName)?.CctName ||
		reportParams?.dept.DeptName ||
		"";
	const costCtrDisplay = reportParams?.dept.DeptId || "";
	const title = "Material Flow Provincial Store to ALL CSCs";

	/* ────── CSV ────── */
	const downloadCSV = () => {
		if (reportData.length === 0 || !reportParams) return;

		const titleRows = [
			`${title} - ${reportParams.fromDate} To ${reportParams.toDate}`,
			`Material Code: ${reportParams.matCode}`,
			`Cost centre: ${costCtrDisplay}/${cctName}`,
			"",
		];
		const headers = [
			"No",
			"Destination Cost Centre ID",
			"Destination Cost Centre Name",
			"Area",
			"Material Code",
			"Material Name",
			"Quantity",
		];
		const rows: string[] = [headers.join(",")];
		sortedData.forEach((it, i) => {
			rows.push(
				[
					csvEscape(i + 1),
					csvEscape(it.DesDeptId),
					csvEscape(it.DesCctName),
					csvEscape(it.Area),
					csvEscape(it.MatCd),
					csvEscape(it.MatNm),
					csvEscape(formatQty(it.CommitedCost)),
				].join(",")
			);
		});
		if (showTotal) rows.push(`Total,,,,,,${csvEscape(formatQty(grandTotal))}`);

		const csv = [...titleRows, ...rows].join("\n");
		const blob = new Blob([csv], {type: "text/csv;charset=utf-8;"});
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `MaterialFlowProvincialStore_${reportParams.fromDate}_${reportParams.toDate}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	/* ────── PDF (print window) ────── */
	const printPDF = () => {
		if (reportData.length === 0 || !reportParams) return;

		let rows = "";
		sortedData.forEach((it, i) => {
			rows += `
          <tr style="background:${i % 2 ? "#fff" : "#f9fafb"}">
            <td style="text-align:center">${i + 1}</td>
            <td>${htmlEscape(it.DesDeptId)}</td>
            <td>${htmlEscape(it.DesCctName)}</td>
            <td>${htmlEscape(it.Area)}</td>
            <td style="font-family:monospace">${htmlEscape(it.MatCd)}</td>
            <td>${htmlEscape(it.MatNm)}</td>
            <td style="text-align:right;font-family:monospace">${formatQty(it.CommitedCost)}</td>
          </tr>`;
		});

		const totalRow = showTotal
			? `<tr class="total-row">
          <td colspan="6" style="text-align:right">Total</td>
          <td style="text-align:right;font-family:monospace">${formatQty(grandTotal)}</td>
        </tr>`
			: "";

		const printedOn = new Date().toLocaleString("en-US", {
			timeZone: "Asia/Colombo",
		});

		const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    @media print {
      @page {
        size: A4 landscape;
        margin: 8mm 6mm 10mm 6mm;
        @bottom-left { content:"Printed on: ${printedOn}"; font-size:8px; color:#666; font-family:Arial,sans-serif; }
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:8px; color:#666; font-family:Arial,sans-serif; }
      }
      body { margin:0; font-family:Arial,Helvetica,sans-serif; font-size:8.5px; color:#111827; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
      .company-title { text-align:center; font-size:8.5px; color:#333333; margin:0 0 6px 0; text-transform:uppercase; letter-spacing:0.5px; }
      .title { margin:0 0 6px 0; text-align:center; font-weight:bold; color:#7A0000; font-size:13px; text-decoration:underline; }
      .cost-centre { text-align:center; font-weight:bold; font-size:9.5px; margin-bottom:6px; }
      .info { margin:4px 0 8px; font-size:8.5px; display:flex; justify-content:space-between; border-bottom:1px solid #e5e7eb; padding-bottom:4px; }
      table { border-collapse:collapse; width:100%; font-size:8.5px; table-layout:fixed; }
      thead { display:table-header-group; }
      tr { page-break-inside:avoid; }
      th, td { border:1px solid #d1d5db; padding:4px 6px; word-wrap:break-word; }
      th { background:linear-gradient(to right,#7A0000,#A52A2A); color:white; text-align:center; font-weight:bold; font-size:8px; }
      .total-row td { background-color:#d3d3d3; font-weight:bold; }
      .signoff { margin-top:30px; padding:0 20px; font-size:8.5px; page-break-inside:avoid; display:flex; justify-content:space-between; }
      .signoff-col { width:45%; }
    }
  </style>
</head>
<body>
  <div class="company-title">Electricity Distribution Lanka (Private) Limited</div>
  <div class="title">${title} - ${reportParams.fromDate} To ${reportParams.toDate}</div>
  <div class="cost-centre">Cost Centre : ${htmlEscape(costCtrDisplay)} / ${htmlEscape(cctName)}</div>
  <div class="info">
    <div><strong>Material Code : </strong>${htmlEscape(reportParams.matCode)}</div>
    <div><strong>Period : </strong>${reportParams.fromDate} to ${reportParams.toDate}</div>
    <div style="font-weight:600;color:#4B5563;">Quantity</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:5%">No</th>
        <th style="width:12%">Destination Cost Centre ID</th>
        <th style="width:22%">Destination Cost Centre Name</th>
        <th style="width:16%">Area</th>
        <th style="width:12%">Material Code</th>
        <th style="width:22%">Material Name</th>
        <th style="width:11%;text-align:right">Quantity</th>
      </tr>
    </thead>
    <tbody>${rows}${totalRow}</tbody>
  </table>
  <div class="signoff">
    <div class="signoff-col"><strong>Prepared By:</strong> ____________________</div>
    <div class="signoff-col"><strong>Checked By:</strong> ____________________</div>
  </div>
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

	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	/* ────── RENDER ────── */
	return (
		<div className="max-w-[95%] mx-auto p-2 md:p-4 bg-white rounded-xl shadow border border-gray-200 text-sm md:text-base font-sans">
			<h2 className={`text-lg md:text-xl font-bold mb-4 ${maroon}`}>
				{title}
			</h2>

			{/* ── Inputs: Material Code, Date From, Date To (+ selected Cost Centre) ── */}
			<div className="flex flex-col md:flex-row flex-wrap gap-2 md:gap-3 mb-2 justify-end items-end">
				<div className="flex w-full md:w-auto items-center gap-2">
					<label className={`text-xs md:text-sm font-bold ${maroon} whitespace-nowrap`}>
						Material Code:
					</label>
					<input
						type="text"
						value={materialCode}
						onChange={(e) => setMaterialCode(e.target.value.toUpperCase())}
						placeholder="Material code"
						className="pl-2 md:pl-3 pr-2 md:pr-3 py-1 md:py-1.5 w-full md:w-48 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-xs md:text-sm"
					/>
				</div>

				<div className="flex w-full md:w-auto items-center gap-2">
					<label className={`text-xs md:text-sm font-bold ${maroon} whitespace-nowrap`}>
						Date From:
					</label>
					<input
						type="date"
						value={fromDate}
						onChange={(e) => setFromDate(e.target.value)}
						min={minDate}
						max={maxDate}
						className="pl-2 md:pl-3 pr-2 md:pr-3 py-1 md:py-1.5 w-full md:w-40 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-xs md:text-sm"
					/>
				</div>

				<div className="flex w-full md:w-auto items-center gap-2">
					<label className={`text-xs md:text-sm font-bold ${maroon} whitespace-nowrap`}>
						Date To:
					</label>
					<input
						type="date"
						value={toDate}
						onChange={(e) => setToDate(e.target.value)}
						min={minDate}
						max={maxDate}
						className="pl-2 md:pl-3 pr-2 md:pr-3 py-1 md:py-1.5 w-full md:w-40 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-xs md:text-sm"
					/>
				</div>

				<button
					onClick={clearAll}
					className="flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 border border-gray-300 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs md:text-sm"
				>
					<RotateCcw className="w-3 h-3" /> Clear All
				</button>
			</div>

			{dateOrderError && (
				<p className="text-xs text-red-600 text-right mb-2">
					Date To cannot be earlier than Date From.
				</p>
			)}

			<div className="flex flex-wrap items-center justify-between gap-2 mb-3">
				<div className="text-xs md:text-sm text-gray-700">
					<span className={`font-bold ${maroon}`}>Cost Centre:</span>{" "}
					{selectedDept ? (
						`${selectedDept.DeptId} / ${selectedDept.DeptName}`
					) : (
						<span className="text-gray-500">
							Select a cost centre from the list below
						</span>
					)}
				</div>

				{/* View button appears only after all four inputs are provided and valid */}
				{allValid && (
					<button
						onClick={fetchReport}
						disabled={reportLoading}
						className={`px-3 py-1 ${maroonGrad} text-white rounded-md text-xs md:text-sm font-medium hover:brightness-110 transition shadow disabled:opacity-50 disabled:cursor-not-allowed`}
					>
						<Eye className="inline-block mr-1 w-3 h-3" />
						{reportLoading ? "Loading..." : "View"}
					</button>
				)}
			</div>

			{/* ── Cost centre search ── */}
			<div className="flex flex-col md:flex-row flex-wrap gap-2 md:gap-3 mb-2 md:mb-4">
				<div className="relative w-full md:w-auto">
					<Search className="absolute left-2 md:left-3 top-1/2 -translate-y-1/2 text-gray-400 w-3 h-3" />
					<input
						type="text"
						value={searchId}
						placeholder="Search by ID"
						onChange={(e) => setSearchId(e.target.value)}
						className="pl-8 pr-2 md:pr-3 py-1 md:py-1.5 w-full md:w-40 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-xs md:text-sm"
						autoComplete="off"
					/>
				</div>
				<div className="relative w-full md:w-auto">
					<Search className="absolute left-2 md:left-3 top-1/2 -translate-y-1/2 text-gray-400 w-3 h-3" />
					<input
						type="text"
						value={searchName}
						placeholder="Search by Name"
						onChange={(e) => setSearchName(e.target.value)}
						className="pl-8 pr-2 md:pr-3 py-1 md:py-1.5 w-full md:w-40 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-xs md:text-sm"
						autoComplete="off"
					/>
				</div>
				{(searchId || searchName) && (
					<button
						onClick={() => {
							setSearchId("");
							setSearchName("");
						}}
						className="flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 border border-gray-300 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs md:text-sm"
					>
						<RotateCcw className="w-3 h-3" /> Clear
					</button>
				)}
			</div>

			{deptLoading && (
				<div className="text-center py-4 md:py-8">
					<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7A0000] mx-auto"></div>
					<p className="mt-2 text-gray-600 text-xs md:text-sm">Loading cost centers...</p>
				</div>
			)}

			{deptError && (
				<div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-xs md:text-sm">
					Error: {deptError}
				</div>
			)}

			{!deptLoading && !deptError && filtered.length === 0 && (
				<div className="text-gray-600 bg-gray-100 p-4 rounded text-xs md:text-sm">
					No cost centers found.
				</div>
			)}

			{!deptLoading && !deptError && filtered.length > 0 && (
				<>
					<div className="overflow-x-auto rounded-lg border border-gray-200">
						<div className="max-h-[50vh] overflow-y-auto">
							<table className="w-full table-fixed text-left text-gray-700 text-xs md:text-sm">
								<thead className={`${maroonGrad} text-white sticky top-0`}>
									<tr>
										<th className="px-2 md:px-4 py-1 md:py-2 w-1/3">Cost Center Code</th>
										<th className="px-2 md:px-4 py-1 md:py-2">Cost Center Name</th>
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
											<td className="px-2 md:px-4 py-1 md:py-2 truncate">{dept.DeptId}</td>
											<td className="px-2 md:px-4 py-1 md:py-2 truncate">{dept.DeptName}</td>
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
							className="px-3 py-1 border rounded bg-white text-gray-600 text-xs md:text-sm hover:bg-gray-100 disabled:opacity-40"
						>
							Previous
						</button>
						<span className="text-xs md:text-sm text-gray-600">
							Page {page} of {totalPages}
						</span>
						<button
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
							disabled={page >= totalPages}
							className="px-3 py-1 border rounded bg-white text-gray-600 text-xs md:text-sm hover:bg-gray-100 disabled:opacity-40"
						>
							Next
						</button>
					</div>
				</>
			)}

			{/* ────── REPORT MODAL ────── */}
			{showReport && reportParams && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[200px]">
								<div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
								<p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
								<p className="text-sm text-gray-600">Fetching data from server</p>
							</div>
						)}
						{!reportLoading && reportData.length > 0 && (
							<div className="p-2 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
								<div className="flex justify-end gap-3 mb-6 md:mb-8 print:hidden">
									<button
										onClick={printPDF}
										className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50"
									>
										<Printer className="w-4 h-4" /> PDF
									</button>
									<button
										onClick={downloadCSV}
										className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50"
									>
										<Download className="w-4 h-4" /> CSV
									</button>
									<button
										onClick={closeReport}
										className="flex items-center gap-1 px-3 py-1.5 border border-red-400 text-red-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-red-50"
									>
										<X className="w-4 h-4" /> Close
									</button>
								</div>

								<h2 className={`text-lg md:text-xl font-bold text-center md:mb-2 ${maroon}`}>
									{title} - {reportParams.fromDate} To {reportParams.toDate}
								</h2>
								<div className="flex flex-wrap justify-between gap-2 text-sm mb-3 ml-5 mr-12">
									<div>
										<span className="font-bold">Material Code:</span> {reportParams.matCode}
									</div>
									<div>
										<span className="font-bold">Cost centre:</span> {costCtrDisplay}/{cctName}
									</div>
									<div className="font-semibold text-gray-600">Quantity</div>
								</div>

								<div className="ml-5 mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto print:overflow-visible">
									<div className="min-w-[1000px]">
										<table className="w-full text-xs border-collapse">
											<thead className={`${maroonGrad} text-white`}>
												<tr>
													<th className="px-4 py-2 border border-gray-300" style={{width: "5%"}}>No</th>
													<th className="px-4 py-2 border border-gray-300" style={{width: "12%"}}>Destination Cost Centre ID</th>
													<th className="px-4 py-2 border border-gray-300" style={{width: "22%"}}>Destination Cost Centre Name</th>
													<th className="px-4 py-2 border border-gray-300" style={{width: "16%"}}>Area</th>
													<th className="px-4 py-2 border border-gray-300" style={{width: "12%"}}>Material Code</th>
													<th className="px-4 py-2 border border-gray-300" style={{width: "22%"}}>Material Name</th>
													<th className="px-4 py-2 border border-gray-300 text-right" style={{width: "11%"}}>Quantity</th>
												</tr>
											</thead>
											<tbody>
												{sortedData.map((it, i) => (
													<tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
														<td className="px-4 py-2 border-l border-r border-gray-300 text-center">{i + 1}</td>
														<td className="px-4 py-2 border-r border-gray-300">{it.DesDeptId || ""}</td>
														<td className="px-4 py-2 border-r border-gray-300">{it.DesCctName || ""}</td>
														<td className="px-4 py-2 border-r border-gray-300">{it.Area || ""}</td>
														<td className="px-4 py-2 font-mono border-r border-gray-300">{it.MatCd || ""}</td>
														<td className="px-4 py-2 border-r border-gray-300">{it.MatNm || ""}</td>
														<td className="px-4 py-2 text-right font-mono border-r border-gray-300">{formatQty(it.CommitedCost)}</td>
													</tr>
												))}
											</tbody>
											{showTotal && (
												<tfoot>
													<tr className="bg-[#d3d3d3] font-bold">
														<td colSpan={6} className="px-4 py-2 text-right border border-gray-300">Total</td>
														<td className="px-4 py-2 text-right font-mono border border-gray-300">{formatQty(grandTotal)}</td>
													</tr>
												</tfoot>
											)}
										</table>
										<p className="text-xs text-gray-500 mt-2 text-right px-2">
											Total records: {reportData.length.toLocaleString()}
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

export default MaterialFlowProvincialStore;
