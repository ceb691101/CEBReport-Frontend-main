import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useEffect, useMemo, useState } from "react";
import { Search, RotateCcw, Eye, Download, Printer, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";

interface Department {
	DeptId: string;
	DeptName: string;
}

interface RawMaintenanceRow {
	AssignmentYear: string;
	ProjectNo: string;
	CategoryCode: string;
	FundSource: string;
	WipYear: number | null;
	WipMonth: number | null;
	Status: string;
	ES: string;
	ResourceType: string;
	CommittedCost: number;
	CctName: string;
}

interface ConsolidatedMaintenanceRow {
	AssignmentYear: string;
	ProjectNo: string;
	CategoryCode: string;
	FundSource: string;
	WipYear: number | null;
	WipMonth: number | null;
	ES: string;
	LabCost: number;
	MatCost: number;
	OthCost: number;
	TotalCost: number;
}

const PAGE_SIZE = 9;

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

const toNullableInt = (val: unknown): number | null => {
	if (val === null || val === undefined || val === "") return null;
	const num = Number(val);
	return Number.isFinite(num) ? num : null;
};

const consolidateMaintenanceRows = (
	rows: RawMaintenanceRow[]
): ConsolidatedMaintenanceRow[] => {
	const map = new Map<string, ConsolidatedMaintenanceRow>();

	rows.forEach((item) => {
		const key = [
			item.AssignmentYear,
			item.ProjectNo,
			item.CategoryCode,
			item.FundSource,
			item.WipYear ?? "",
			item.WipMonth ?? "",
			item.ES,
		].join("|");

		if (!map.has(key)) {
			map.set(key, {
				AssignmentYear: item.AssignmentYear,
				ProjectNo: item.ProjectNo,
				CategoryCode: item.CategoryCode,
				FundSource: item.FundSource,
				WipYear: item.WipYear,
				WipMonth: item.WipMonth,
				ES: item.ES,
				LabCost: 0,
				MatCost: 0,
				OthCost: 0,
				TotalCost: 0,
			});
		}

		const target = map.get(key)!;
		const resType = item.ResourceType.trim().toUpperCase();
		const cost = item.CommittedCost || 0;

		if (resType === "LAB" || resType === "LABOUR") {
			target.LabCost += cost;
		} else if (resType === "MAT" || resType === "MATERIAL") {
			target.MatCost += cost;
		} else {
			target.OthCost += cost;
		}

		target.TotalCost = target.LabCost + target.MatCost + target.OthCost;
	});

	return Array.from(map.values()).sort((a, b) => {
		const yearCompare = (b.AssignmentYear || "").localeCompare(
			a.AssignmentYear || ""
		);
		if (yearCompare !== 0) return yearCompare;

		const aMonth = a.WipMonth ?? Number.MAX_SAFE_INTEGER;
		const bMonth = b.WipMonth ?? Number.MAX_SAFE_INTEGER;
		if (aMonth !== bMonth) return aMonth - bMonth;

		return (a.ProjectNo || "").localeCompare(b.ProjectNo || "");
	});
};

const WorkInProgressMaintenance: React.FC = () => {
	const { user } = useUser();
	const epfNo = user?.Userno || "";

	const [departments, setDepartments] = useState<Department[]>([]);
	const [searchId, setSearchId] = useState("");
	const [searchName, setSearchName] = useState("");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [page, setPage] = useState(1);

	const [selectedDepartment, setSelectedDepartment] =
		useState<Department | null>(null);
	const [showReportModal, setShowReportModal] = useState(false);
	const [rawRows, setRawRows] = useState<RawMaintenanceRow[]>([]);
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

	const consolidatedRows = useMemo(
		() => consolidateMaintenanceRows(rawRows),
		[rawRows]
	);

	const totals = useMemo(
		() =>
			consolidatedRows.reduce(
				(acc, row) => ({
					lab: acc.lab + row.LabCost,
					mat: acc.mat + row.MatCost,
					oth: acc.oth + row.OthCost,
					total: acc.total + row.TotalCost,
				}),
				{ lab: 0, mat: 0, oth: 0, total: 0 }
			),
		[consolidatedRows]
	);

	const resolvedCctName = useMemo(() => {
		const apiName = rawRows.find((r) => r.CctName)?.CctName?.trim();
		return apiName || selectedDepartment?.DeptName || "";
	}, [rawRows, selectedDepartment]);

	const fetchMaintenanceReport = async (department: Department) => {
		setReportLoading(true);
		setReportError(null);
		setRawRows([]);

		try {
			const response = await fetch(
				`/misapi/api/workinprogressmaintenance?costctr=${encodeURIComponent(
					department.DeptId
				)}`,
				{
					credentials: "include",
					headers: { Accept: "application/json" },
				}
			);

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

			const mapped: RawMaintenanceRow[] = extractArrayPayload(jsonData).map(
				(item) => ({
					AssignmentYear: String(
						item.AssignmentYear ?? item.assignmentYear ?? item.c6 ?? ""
					).trim(),
					ProjectNo: String(
						item.ProjectNo ?? item.projectNo ?? item.project_no ?? ""
					).trim(),
					CategoryCode: String(
						item.CategoryCode ?? item.categoryCode ?? item.cat_cd ?? ""
					).trim(),
					FundSource: String(
						item.FundSource ?? item.fundSource ?? item.fund_source ?? ""
					).trim(),
					WipYear: toNullableInt(item.WipYear ?? item.wipYear ?? item.wip_yr),
					WipMonth: toNullableInt(
						item.WipMonth ?? item.wipMonth ?? item.wip_mth
					),
					Status: String(item.Status ?? item.status ?? "").trim(),
					ES: String(item.ES ?? item.es ?? "").trim(),
					ResourceType: String(
						item.ResourceType ?? item.resourceType ?? item.c8 ?? ""
					).trim(),
					CommittedCost: Number(
						item.CommittedCost ?? item.committedCost ?? item.commited_cost ?? 0
					),
					CctName: String(
						item.CctName ?? item.cctName ?? item.CCT_NAME ?? ""
					).trim(),
				})
			);

			setRawRows(mapped);
			if (mapped.length > 0) {
				toast.success(`${mapped.length} records loaded.`);
			}
		} catch (e: unknown) {
			const msg =
				e instanceof Error
					? e.message
					: "Failed to load maintenance work in progress data.";
			setReportError(msg);
			toast.error(msg);
		} finally {
			setReportLoading(false);
		}
	};

	const handleDepartmentSelect = (department: Department) => {
		setSelectedDepartment(department);
		setShowReportModal(true);
		fetchMaintenanceReport(department);
	};

	const closeReportModal = () => {
		setShowReportModal(false);
		setSelectedDepartment(null);
		setRawRows([]);
		setReportError(null);
	};

	const downloadAsCSV = () => {
		if (!consolidatedRows.length || !selectedDepartment) return;

		const rows = [
			["Work In Progress As At Now - Maintenance"],
			[
				`Cost Center : ${selectedDepartment.DeptId} / ${resolvedCctName.toUpperCase()}`,
			],
			[`Generated : ${new Date().toLocaleDateString("en-GB")}`],
			[],
			[
				"Year",
				"Project No.",
				"Category Code",
				"Fund Source",
				"WIP Year",
				"WIP Month",
				"ES",
				"LAB",
				"MAT",
				"OTH",
				"Total",
			],
			...consolidatedRows.map((row) => [
				csvEscape(row.AssignmentYear),
				csvEscape(row.ProjectNo),
				csvEscape(row.CategoryCode),
				csvEscape(row.FundSource),
				csvEscape(row.WipYear ?? ""),
				csvEscape(row.WipMonth ?? ""),
				csvEscape(row.ES),
				row.LabCost.toFixed(2),
				row.MatCost.toFixed(2),
				row.OthCost.toFixed(2),
				row.TotalCost.toFixed(2),
			]),
			[
				"",
				"",
				"",
				"",
				"",
				"",
				"TOTAL",
				totals.lab.toFixed(2),
				totals.mat.toFixed(2),
				totals.oth.toFixed(2),
				totals.total.toFixed(2),
			],
		];

		const csvContent = rows.map((r) => r.join(",")).join("\n");
		const blob = createReportCsvBlob([csvContent], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `Work_In_Progress_Maintenance_${selectedDepartment.DeptId}_${resolvedCctName.replace(
			/[^a-zA-Z0-9]/g,
			"_"
		)}.csv`;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
	};

	const printPDF = () => {
		if (!consolidatedRows.length || !selectedDepartment) return;

		const printWindow = window.open("", "_blank");
		if (!printWindow) {
			toast.error("Popup blocked. Please allow popups.");
			return;
		}

		const tableRowsHTML = consolidatedRows
			.map(
				(row, i) => `
				<tr class="${i % 2 === 0 ? "bg-white" : "bg-gray-50"}">
					<td style="text-align:center;">${escapeHtml(row.AssignmentYear)}</td>
					<td class="font-mono" style="text-align:left;">${escapeHtml(row.ProjectNo)}</td>
					<td style="text-align:center;">${escapeHtml(row.CategoryCode)}</td>
					<td style="text-align:left;">${escapeHtml(row.FundSource)}</td>
					<td style="text-align:center;">${row.WipYear ?? "-"}</td>
					<td style="text-align:center;">${row.WipMonth ?? "-"}</td>
					<td style="text-align:left;">${escapeHtml(row.ES || "-")}</td>
					<td class="font-mono" style="text-align:right;">${formatAmount(row.LabCost)}</td>
					<td class="font-mono" style="text-align:right;">${formatAmount(row.MatCost)}</td>
					<td class="font-mono" style="text-align:right;">${formatAmount(row.OthCost)}</td>
					<td class="font-mono" style="text-align:right; font-weight:bold;">${formatAmount(
						row.TotalCost
					)}</td>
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
  <div class="title">Work In Progress As At Now - Maintenance (${new Date().toLocaleDateString(
		"en-GB"
	)})</div>
  <div class="info">
    <div><strong>Cost Center:</strong> ${escapeHtml(
			selectedDepartment.DeptId
		)} / ${escapeHtml(resolvedCctName)}</div>
    <div style="font-weight:600; color:#4B5563;">Currency : LKR</div>
  </div>
  <table style="width:100%; border-collapse:collapse; font-size:8.5px; border:1px solid #d1d5db;">
    <thead>
      <tr style="background:#7A0000; color:#ffffff;">
        <th style="padding:6px 8px;">Year</th>
        <th style="padding:6px 8px;">Project No.</th>
        <th style="padding:6px 8px;">Category Code</th>
        <th style="padding:6px 8px;">Fund Source</th>
        <th style="padding:6px 8px;">WIP Year</th>
        <th style="padding:6px 8px;">WIP Month</th>
        <th style="padding:6px 8px;">ES</th>
        <th style="padding:6px 8px; text-align:right;">LAB</th>
        <th style="padding:6px 8px; text-align:right;">MAT</th>
        <th style="padding:6px 8px; text-align:right;">OTH</th>
        <th style="padding:6px 8px; text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHTML}
      <tr style="background:#d3d3d3; font-weight:bold;">
        <td colspan="7" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">TOTAL</td>
        <td class="font-mono" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">${formatAmount(
					totals.lab
				)}</td>
        <td class="font-mono" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">${formatAmount(
					totals.mat
				)}</td>
        <td class="font-mono" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">${formatAmount(
					totals.oth
				)}</td>
        <td class="font-mono" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">${formatAmount(
					totals.total
				)}</td>
      </tr>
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
				Work In Progress As At Now - Maintenance
			</h2>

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
													onClick={() => handleDepartmentSelect(department)}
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
									Fetching maintenance work in progress details from server
								</p>
							</div>
						)}

						{!reportLoading && (
							<div className="p-4 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
								<div className="flex justify-end gap-3 mb-6 md:mb-8 print:hidden">
									{consolidatedRows.length > 0 && (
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
									Work In Progress As At Now - Maintenance (
									{new Date().toLocaleDateString("en-GB")})
								</h2>

								<div className="flex flex-col sm:flex-row justify-between text-sm mb-4 gap-2 px-2">
									<div>
										<span className="font-bold">Cost Center:</span>{" "}
										{selectedDepartment.DeptId} / {resolvedCctName}
									</div>
									<div className="flex gap-4 font-semibold text-gray-600">
										<div>Records: {consolidatedRows.length}</div>
										<div>Total Amount: LKR {formatAmount(totals.total)}</div>
									</div>
								</div>

								{reportError && (
									<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-4 text-sm">
										{reportError}
									</div>
								)}

								{!reportError && consolidatedRows.length === 0 ? (
									<div className="text-center py-10 text-gray-500 text-sm border border-gray-200 rounded-lg">
										No open maintenance work in progress records found for{" "}
										<span className="font-semibold">
											{selectedDepartment.DeptId} / {resolvedCctName}
										</span>
										.
									</div>
								) : (
									consolidatedRows.length > 0 && (
										<div className="mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto print:overflow-visible">
											<div className="min-w-[1000px]">
												<table className="w-full text-xs border-collapse">
													<thead>
														<tr className="bg-[#7A0000] text-white sticky top-0">
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Year
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Project No.
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Category Code
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Fund Source
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																WIP Year
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																WIP Month
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																ES
															</th>
															<th className="px-4 py-2 border border-gray-300 text-right font-bold">
																LAB
															</th>
															<th className="px-4 py-2 border border-gray-300 text-right font-bold">
																MAT
															</th>
															<th className="px-4 py-2 border border-gray-300 text-right font-bold">
																OTH
															</th>
															<th className="px-4 py-2 border border-gray-300 text-right font-bold">
																Total
															</th>
														</tr>
													</thead>
													<tbody>
														{consolidatedRows.map((row, idx) => (
															<tr
																key={`${row.ProjectNo}-${row.WipYear}-${row.WipMonth}-${idx}`}
																className={
																	idx % 2 === 0 ? "bg-white" : "bg-gray-50"
																}
															>
																<td className="px-4 py-2 text-center border-l border-r border-gray-300 font-mono">
																	{row.AssignmentYear || "-"}
																</td>
																<td className="px-4 py-2 border-r border-gray-300 font-mono">
																	{row.ProjectNo}
																</td>
																<td className="px-4 py-2 text-center border-r border-gray-300 font-mono">
																	{row.CategoryCode}
																</td>
																<td className="px-4 py-2 border-r border-gray-300 font-mono">
																	{row.FundSource}
																</td>
																<td className="px-4 py-2 text-center border-r border-gray-300 font-mono">
																	{row.WipYear ?? "-"}
																</td>
																<td className="px-4 py-2 text-center border-r border-gray-300 font-mono">
																	{row.WipMonth ?? "-"}
																</td>
																<td className="px-4 py-2 border-r border-gray-300">
																	{row.ES || "-"}
																</td>
																<td className="px-4 py-2 text-right border-r border-gray-300 font-mono">
																	{formatAmount(row.LabCost)}
																</td>
																<td className="px-4 py-2 text-right border-r border-gray-300 font-mono">
																	{formatAmount(row.MatCost)}
																</td>
																<td className="px-4 py-2 text-right border-r border-gray-300 font-mono">
																	{formatAmount(row.OthCost)}
																</td>
																<td className="px-4 py-2 text-right border-r border-gray-300 font-mono font-semibold">
																	{formatAmount(row.TotalCost)}
																</td>
															</tr>
														))}
													</tbody>
													<tfoot>
														<tr className="bg-[#d3d3d3] font-bold sticky bottom-0">
															<td
																colSpan={7}
																className="px-4 py-2 border border-gray-300 text-right"
															>
																TOTAL
															</td>
															<td className="px-4 py-2 border border-gray-300 text-right font-mono">
																{formatAmount(totals.lab)}
															</td>
															<td className="px-4 py-2 border border-gray-300 text-right font-mono">
																{formatAmount(totals.mat)}
															</td>
															<td className="px-4 py-2 border border-gray-300 text-right font-mono">
																{formatAmount(totals.oth)}
															</td>
															<td className="px-4 py-2 border border-gray-300 text-right font-mono">
																{formatAmount(totals.total)}
															</td>
														</tr>
													</tfoot>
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

export default WorkInProgressMaintenance;
