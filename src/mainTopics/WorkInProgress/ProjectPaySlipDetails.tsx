import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useEffect, useMemo, useState } from "react";
import { Search, RotateCcw, Eye, Download, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";

interface Department {
	DeptId: string;
	DeptName: string;
}

interface ProjectPaySlipDetailRow {
	DocNo: string;
	DocDt: string | null;
	ProjectNo: string;
	ResCd: string;
	TrxAmt: number | null;
	Payee: string;
	CctName: string;
}

const REPORT_NAME = "Project Pay Slip Details";
const PAGE_SIZE = 9;
const FETCH_TIMEOUT_MS = 240000;

const today = new Date();
const currentYear = today.getFullYear();
const currentMonth = String(today.getMonth() + 1).padStart(2, "0");
const currentDay = String(today.getDate()).padStart(2, "0");
const maxDate = `${currentYear}-${currentMonth}-${currentDay}`;
const minDate = `${currentYear - 20}-${currentMonth}-${currentDay}`;

const formatDate = (dateStr: string | null | undefined): string => {
	if (!dateStr?.trim()) return "";
	const dt = dateStr.trim();

	if (dt.includes("T")) {
		return dt.split("T")[0].replace(/-/g, "/");
	}

	if (/^\d{8}$/.test(dt)) {
		return `${dt.slice(0, 4)}/${dt.slice(4, 6)}/${dt.slice(6)}`;
	}

	if (/^\d{4}-\d{2}-\d{2}$/.test(dt)) {
		return dt.replace(/-/g, "/");
	}

	return dt;
};

const formatAmount = (amount: number): string =>
	amount.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});

const csvEscape = (val: string | number | null | undefined): string => {
	if (val == null) return "";
	const str = String(val);
	return /[,\n"]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const escapeHtml = (val: string | number | null | undefined): string => {
	if (val == null) return "";
	return String(val)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
};

const extractArrayPayload = (parsed: unknown): Record<string, unknown>[] => {
	if (Array.isArray(parsed)) {
		return parsed.filter(
			(item): item is Record<string, unknown> =>
				typeof item === "object" && item !== null
		);
	}
	if (parsed && typeof parsed === "object") {
		const obj = parsed as Record<string, unknown>;
		const candidate = obj.data ?? obj.result ?? obj.departments;
		if (Array.isArray(candidate)) {
			return candidate.filter(
				(item): item is Record<string, unknown> =>
					typeof item === "object" && item !== null
			);
		}
	}
	return [];
};

const toNullableNumber = (val: unknown): number | null => {
	if (val === null || val === undefined || val === "") return null;
	const num = Number(val);
	return Number.isFinite(num) ? num : null;
};

const ProjectPaySlipDetails: React.FC = () => {
	const { user } = useUser();
	const epfNo = user?.Userno || "";

	const [departments, setDepartments] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [page, setPage] = useState(1);

	const [selectedDepartment, setSelectedDepartment] =
		useState<Department | null>(null);
	const [showReportModal, setShowReportModal] = useState(false);
	const [rows, setRows] = useState<ProjectPaySlipDetailRow[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [reportError, setReportError] = useState<string | null>(null);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	useEffect(() => {
		const fetchDepartments = async () => {
			if (!epfNo) {
				setError("No EPF number available. Please login again.");
				setLoading(false);
				return;
			}

			setLoading(true);
			setError(null);
			try {
				const res = await fetch(
					`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`
				);
				if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

				const contentType = res.headers.get("content-type");
				if (!contentType || !contentType.includes("application/json")) {
					const text = await res.text();
					throw new Error(
						`Expected JSON but got ${contentType}. Response: ${text.substring(0, 100)}`
					);
				}

				const parsed: unknown = await res.json();
				const list = extractArrayPayload(parsed).map((item) => ({
					DeptId: String(item.DeptId ?? item.deptId ?? "").trim(),
					DeptName: String(item.DeptName ?? item.deptName ?? "").trim(),
				}));

				setDepartments(list);
			} catch (e: unknown) {
				const msg =
					e instanceof Error ? e.message : "Failed to load cost centers.";
				setError(msg);
				toast.error(msg);
			} finally {
				setLoading(false);
			}
		};

		fetchDepartments();
	}, [epfNo]);

	const filteredDepartments = useMemo(() => {
		const idQuery = searchId.trim().toLowerCase();
		const nameQuery = searchName.trim().toLowerCase();
		return departments.filter(
			(d) =>
				(!idQuery || d.DeptId.toLowerCase().includes(idQuery)) &&
				(!nameQuery || d.DeptName.toLowerCase().includes(nameQuery))
		);
	}, [departments, searchId, searchName]);

	useEffect(() => {
		setPage(1);
	}, [searchId, searchName]);

	const totalPages = Math.max(1, Math.ceil(filteredDepartments.length / PAGE_SIZE));
	const paginatedDepartments = filteredDepartments.slice(
		(page - 1) * PAGE_SIZE,
		page * PAGE_SIZE
	);

	const resolvedCctName = useMemo(() => {
		const apiName = rows.find((r) => r.CctName)?.CctName?.trim();
		return apiName || selectedDepartment?.DeptName || "";
	}, [rows, selectedDepartment]);

	const fetchProjectPaySlipDetails = async (department: Department) => {
		if (!fromDate) {
			toast.error("Please select From Date.");
			return;
		}
		if (!toDate) {
			toast.error("Please select To Date.");
			return;
		}
		if (new Date(toDate) < new Date(fromDate)) {
			toast.error("To Date cannot be before From Date.");
			return;
		}

		setSelectedDepartment(department);
		setShowReportModal(true);
		setReportLoading(true);
		setReportError(null);
		setRows([]);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		try {
			const url = `/misapi/api/projectpayslipdetails?costctr=${encodeURIComponent(
				department.DeptId
			)}&fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(
				toDate
			)}`;

			const response = await fetch(url, {
				credentials: "include",
				headers: { Accept: "application/json" },
				signal: controller.signal,
			});
			clearTimeout(timeout);

			const contentType = response.headers.get("content-type") || "";
			if (!contentType.includes("application/json")) {
				const text = await response.text();
				throw new Error(
					`Expected JSON but got ${contentType || "unknown"}. Response: ${text.substring(
						0,
						100
					)}`
				);
			}

			const jsonData: unknown = await response.json();
			const envelopeError =
				jsonData &&
				typeof jsonData === "object" &&
				"errorMessage" in jsonData &&
				typeof (jsonData as { errorMessage?: unknown }).errorMessage === "string"
					? (jsonData as { errorMessage: string }).errorMessage
					: null;

			if (!response.ok || envelopeError) {
				throw new Error(
					envelopeError || `HTTP error! status: ${response.status}`
				);
			}

			const mapped: ProjectPaySlipDetailRow[] = extractArrayPayload(jsonData).map(
				(item) => ({
					DocNo: String(item.DocNo ?? item.docNo ?? item.doc_no ?? "").trim(),
					DocDt:
						(item.DocDt ?? item.docDt ?? item.Doc_dt ?? item.doc_dt ?? null) as
							| string
							| null,
					ProjectNo: String(
						item.ProjectNo ?? item.projectNo ?? item.project_no ?? ""
					).trim(),
					ResCd: String(item.ResCd ?? item.resCd ?? item.res_cd ?? "").trim(),
					TrxAmt: toNullableNumber(
						item.TrxAmt ?? item.trxAmt ?? item.trx_amt
					),
					Payee: String(item.Payee ?? item.payee ?? "").trim(),
					CctName: String(
						item.CctName ?? item.cctName ?? item.CCT_NAME ?? ""
					).trim(),
				})
			);

			setRows(mapped);
			if (mapped.length > 0) {
				toast.success(`${mapped.length} records loaded.`);
			}
		} catch (e: unknown) {
			clearTimeout(timeout);
			const msg =
				e instanceof Error && e.name === "AbortError"
					? "Request timed out."
					: e instanceof Error
					? e.message
					: "Failed to load project pay slip details.";
			setReportError(msg);
			toast.error(msg);
		} finally {
			setReportLoading(false);
		}
	};

	const closeReportModal = () => {
		setShowReportModal(false);
		setSelectedDepartment(null);
		setRows([]);
		setReportError(null);
	};

	const downloadAsCSV = () => {
		if (!rows.length || !selectedDepartment) return;

		const csvRows = [
			[`${REPORT_NAME} From ${formatDate(fromDate)} To ${formatDate(toDate)}`],
			[
				`Cost Center : ${selectedDepartment.DeptId} / ${resolvedCctName.toUpperCase()}`,
			],
			[`Generated : ${new Date().toLocaleDateString("en-GB")}`],
			[],
			[
				"Document No",
				"Project No",
				"Res Code",
				"Doc. Date",
				"Amount",
				"Payee",
			],
			...rows.map((row) => [
				csvEscape(row.DocNo),
				csvEscape(row.ProjectNo),
				csvEscape(row.ResCd),
				csvEscape(formatDate(row.DocDt)),
				row.TrxAmt !== null ? row.TrxAmt.toFixed(2) : "",
				csvEscape(row.Payee),
			]),
		];

		const csvContent = csvRows.map((r) => r.join(",")).join("\n");
		const blob = createReportCsvBlob([csvContent], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `Project_Pay_Slip_Details_${selectedDepartment.DeptId}_${fromDate}_${toDate}.csv`;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
	};

	const printPDF = () => {
		if (!rows.length || !selectedDepartment) return;

		const printWindow = window.open("", "_blank");
		if (!printWindow) {
			toast.error("Popup blocked. Please allow popups.");
			return;
		}

		const tableRowsHTML = rows
			.map(
				(row, i) => `
				<tr class="${i % 2 === 0 ? "bg-white" : "bg-gray-50"}">
					<td class="font-mono" style="text-align:left;">${escapeHtml(row.DocNo || "-")}</td>
					<td class="font-mono" style="text-align:left;">${escapeHtml(row.ProjectNo || "-")}</td>
					<td class="font-mono" style="text-align:center;">${escapeHtml(row.ResCd || "-")}</td>
					<td class="font-mono" style="text-align:center;">${escapeHtml(formatDate(row.DocDt) || "-")}</td>
					<td class="font-mono" style="text-align:right;">${
						row.TrxAmt !== null ? formatAmount(row.TrxAmt) : "-"
					}</td>
					<td style="text-align:left;">${escapeHtml(row.Payee || "-")}</td>
				</tr>`
			)
			.join("");

		const printedOn = new Date().toLocaleString("en-US", {
			timeZone: "Asia/Colombo",
		});

		printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <style>
    @media print {
      @page { margin: 8mm 5mm 10mm 5mm; }
      body { margin:0; font-family:Arial,Helvetica,sans-serif; }
      .title { margin: 10px 8px 20px; text-align:center; font-weight:bold; color:#7A0000; font-size:13px; }
      .info { margin:6px 8px; font-size:9px; display:flex; justify-content:space-between; }
      table { border-collapse:collapse; width:100%; font-size:8.5px; }
      th, td { border:1px solid #d1d5db; padding:6px 8px; word-wrap:break-word; }
      th { background:#7A0000; color:#ffffff; text-align:center; font-weight:bold; }
      tr.bg-gray-50 { background:#f5f5f5; }
      .font-mono { font-family:monospace; }
      @page {
        @bottom-left { content:"Printed on: ${printedOn}"; font-size:7px; color:gray; }
        @bottom-right { content:"Page " counter(page) " of " counter(pages); font-size:7px; color:gray; }
      }
    }
  </style>
</head>
<body>
  <div class="title">${REPORT_NAME} From ${escapeHtml(formatDate(fromDate))} To ${escapeHtml(
			formatDate(toDate)
		)}</div>
  <div class="info">
    <div><strong>Cost Center:</strong> ${escapeHtml(
			selectedDepartment.DeptId
		)} / ${escapeHtml(resolvedCctName)}</div>
    <div style="font-weight:600; color:#4B5563;">Currency : LKR</div>
  </div>
  <table style="width:100%; border-collapse:collapse; font-size:8.5px; border:1px solid #d1d5db;">
    <thead>
      <tr style="background:#7A0000; color:#ffffff;">
        <th style="padding:6px 8px;">Document No</th>
        <th style="padding:6px 8px;">Project No</th>
        <th style="padding:6px 8px;">Res Code</th>
        <th style="padding:6px 8px;">Doc. Date</th>
        <th style="padding:6px 8px; text-align:right;">Amount</th>
        <th style="padding:6px 8px;">Payee</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHTML}
    </tbody>
  </table>
  <div style="margin-top:20px; display:flex; justify-content:space-between; padding:0 15px; font-size:9px;">
    <div>Prepared By: ____________________</div>
    <div>Checked By: ____________________</div>
  </div>
</body>
</html>`);

		printWindow.document.close();
		printWindow.onload = () => printReportWindow(printWindow);
		printWindow.onafterprint = () => printWindow.close();
	};

	return (
		<div
			className="max-w-[95%] mx-auto p-6 bg-white rounded-lg shadow-md text-sm md:text-base relative ml-16 mt-8"
			style={{ marginLeft: "2rem" }}
		>
			<h2 className={`text-xl font-bold mb-4 ${maroon}`}>
				{REPORT_NAME}
			</h2>

			<div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
				<div className="w-full md:flex-1 min-w-[160px]">
					<label className="block text-xs font-bold text-[#7A0000] mb-1">
						From Date
					</label>
					<input
						type="date"
						value={fromDate}
						onChange={(e) => setFromDate(e.target.value)}
						min={minDate}
						max={maxDate}
						className="w-full px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] focus:border-transparent transition text-sm"
					/>
				</div>

				<div className="w-full md:flex-1 min-w-[160px]">
					<label className="block text-xs font-bold text-[#7A0000] mb-1">
						To Date
					</label>
					<input
						type="date"
						value={toDate}
						onChange={(e) => setToDate(e.target.value)}
						min={minDate}
						max={maxDate}
						className="w-full px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] focus:border-transparent transition text-sm"
					/>
				</div>
			</div>

			<div className="flex flex-wrap gap-2 mb-4">
				<div className="relative">
					<Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
					<input
						type="text"
						value={searchId}
						placeholder="Search by ID"
						onChange={(e) => setSearchId(e.target.value)}
						className="pl-10 pr-3 py-1.5 w-40 rounded-md border border-gray-300 focus:ring-2 focus:ring-[#7A0000] focus:border-transparent text-xs"
						autoComplete="off"
					/>
				</div>
				<div className="relative">
					<Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
					<input
						type="text"
						value={searchName}
						placeholder="Search by Name"
						onChange={(e) => setSearchName(e.target.value)}
						className="pl-10 pr-3 py-1.5 w-48 rounded-md border border-gray-300 focus:ring-2 focus:ring-[#7A0000] focus:border-transparent text-xs"
						autoComplete="off"
					/>
				</div>
				{(searchId || searchName) && (
					<button
						onClick={() => {
							setSearchId("");
							setSearchName("");
						}}
						className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-md bg-gray-100 hover:bg-gray-200 text-xs transition"
					>
						<RotateCcw className="w-3 h-3" /> Clear
					</button>
				)}
			</div>

			{loading && (
				<div className="flex flex-col items-center justify-center py-12">
					<svg
						className="animate-spin h-10 w-10 text-[#7A0000]"
						xmlns="http://www.w3.org/2000/svg"
						fill="none"
						viewBox="0 0 24 24"
					>
						<circle
							className="opacity-25"
							cx="12"
							cy="12"
							r="10"
							stroke="currentColor"
							strokeWidth="4"
						/>
						<path
							className="opacity-75"
							fill="currentColor"
							d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
						/>
					</svg>
					<p className="mt-3 text-gray-600 text-sm">Loading cost centers...</p>
				</div>
			)}

			{error && (
				<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-4 text-sm">
					{error}
				</div>
			)}

			{!loading && !error && filteredDepartments.length === 0 && (
				<div className="text-gray-600 bg-gray-100 p-4 rounded text-sm">
					No cost centers found.
				</div>
			)}

			{!loading && !error && filteredDepartments.length > 0 && (
				<>
					<div className="overflow-x-auto rounded-lg border border-gray-300">
						<div className="max-h-[50vh] overflow-y-auto">
							<table className="w-full table-fixed text-left text-xs md:text-sm border-collapse">
								<thead>
									<tr className="bg-[#7A0000] text-white sticky top-0">
										<th className="border border-gray-300 px-4 py-2 w-1/4 text-center font-bold">
											Cost Center Code
										</th>
										<th className="border border-gray-300 px-4 py-2 w-1/2 text-center font-bold">
											Cost Center Name
										</th>
										<th className="border border-gray-300 px-4 py-2 w-1/4 text-center font-bold">
											Action
										</th>
									</tr>
								</thead>
								<tbody>
									{paginatedDepartments.map((department, i) => (
										<tr
											key={`${department.DeptId}-${i}`}
											className={i % 2 ? "bg-white" : "bg-gray-50"}
										>
											<td className="border border-gray-300 px-4 py-2 truncate font-mono">
												{department.DeptId}
											</td>
											<td className="border border-gray-300 px-4 py-2 truncate">
												{department.DeptName}
											</td>
											<td className="border border-gray-300 px-4 py-2 text-center">
												<button
													onClick={() => fetchProjectPaySlipDetails(department)}
													className={`px-3 py-1 rounded-md text-xs font-medium hover:opacity-90 transition shadow-sm flex items-center gap-1 mx-auto ${
														selectedDepartment?.DeptId === department.DeptId
															? "bg-green-600 text-white"
															: `${maroonGrad} text-white`
													}`}
												>
													<Eye className="w-3 h-3" />
													{selectedDepartment?.DeptId === department.DeptId
														? "Viewing"
														: "View"}
												</button>
											</td>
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
							className="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40 transition"
						>
							Previous
						</button>
						<span className="text-xs text-gray-600">
							Page {page} of {totalPages}
						</span>
						<button
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
							disabled={page >= totalPages}
							className="px-3 py-1 border border-gray-300 rounded-md bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40 transition"
						>
							Next
						</button>
					</div>
				</>
			)}

			{showReportModal && selectedDepartment && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="min-h-[300px] flex flex-col items-center justify-center gap-4 p-8">
								<svg
									className="animate-spin h-14 w-14 text-[#7A0000]"
									xmlns="http://www.w3.org/2000/svg"
									fill="none"
									viewBox="0 0 24 24"
								>
									<circle
										className="opacity-25"
										cx="12"
										cy="12"
										r="10"
										stroke="currentColor"
										strokeWidth="4"
									/>
									<path
										className="opacity-75"
										fill="currentColor"
										d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
									/>
								</svg>
								<p className="text-xl font-bold text-[#7A0000]">
									Loading Report...
								</p>
								<p className="text-sm text-gray-600">
									Fetching project pay slip details from server
								</p>
							</div>
						)}

						{!reportLoading && (
							<div className="p-4 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
								<div className="flex justify-end gap-3 mb-6 md:mb-8 print:hidden">
									{rows.length > 0 && (
										<>
											<button
												onClick={downloadAsCSV}
												className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-200 transition"
											>
												<Download className="w-3 h-3" /> CSV
											</button>
											<button
												onClick={printPDF}
												className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50 hover:text-green-800 focus:outline-none focus:ring-2 focus:ring-green-200 transition"
											>
												<Printer className="w-3 h-3" /> PDF
											</button>
										</>
									)}
									<button
										onClick={closeReportModal}
										className="px-4 py-1.5 bg-[#7A0000] hover:bg-[#A52A2A] text-xs rounded-md text-white flex items-center gap-1 transition"
									>
										<X className="w-3 h-3" /> Close
									</button>
								</div>

								<h2
									className={`text-lg md:text-xl font-bold text-center md:mb-6 ${maroon}`}
								>
									{REPORT_NAME} From {formatDate(fromDate)} To{" "}
									{formatDate(toDate)}
								</h2>

								<div className="flex flex-col sm:flex-row justify-between text-sm mb-4 gap-2 px-2">
									<div>
										<span className="font-bold">Cost Center:</span>{" "}
										{selectedDepartment.DeptId} / {resolvedCctName}
									</div>
									<div className="flex gap-4 font-semibold text-gray-600">
										<div>Records: {rows.length}</div>
									</div>
								</div>

								{reportError && (
									<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-4 text-sm">
										{reportError}
									</div>
								)}

								{!reportError && rows.length === 0 ? (
									<div className="text-center py-10 text-gray-500 text-sm border border-gray-200 rounded-lg">
										No project pay slip details found for{" "}
										<span className="font-semibold">
											{selectedDepartment.DeptId} / {resolvedCctName}
										</span>{" "}
										between {formatDate(fromDate)} and {formatDate(toDate)}.
									</div>
								) : (
									rows.length > 0 && (
										<div className="mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto print:overflow-visible">
											<div className="min-w-[900px]">
												<table className="w-full text-xs border-collapse">
													<thead>
														<tr className="bg-[#7A0000] text-white sticky top-0">
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Document No
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Project No
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Res Code
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Doc. Date
															</th>
															<th className="px-4 py-2 border border-gray-300 text-right font-bold">
																Amount
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Payee
															</th>
														</tr>
													</thead>
													<tbody>
														{rows.map((row, idx) => (
															<tr
																key={`${row.DocNo}-${row.ProjectNo}-${row.ResCd}-${idx}`}
																className={
																	idx % 2 === 0 ? "bg-white" : "bg-gray-50"
																}
															>
																<td className="px-4 py-2 border-l border-r border-gray-300 font-mono">
																	{row.DocNo || "-"}
																</td>
																<td className="px-4 py-2 border-r border-gray-300 font-mono">
																	{row.ProjectNo || "-"}
																</td>
																<td className="px-4 py-2 text-center border-r border-gray-300 font-mono">
																	{row.ResCd || "-"}
																</td>
																<td className="px-4 py-2 text-center border-r border-gray-300 font-mono">
																	{formatDate(row.DocDt) || "-"}
																</td>
																<td className="px-4 py-2 text-right border-r border-gray-300 font-mono">
																	{row.TrxAmt !== null
																		? formatAmount(row.TrxAmt)
																		: "-"}
																</td>
																<td className="px-4 py-2 border-r border-gray-300 break-words max-w-[260px]">
																	{row.Payee || "-"}
																</td>
															</tr>
														))}
													</tbody>
												</table>
											</div>
										</div>
									)
								)}
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
};

export default ProjectPaySlipDetails;
