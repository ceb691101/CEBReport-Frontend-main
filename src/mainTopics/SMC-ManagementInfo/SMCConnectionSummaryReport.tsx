import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useMemo, useState } from "react";
import { Download, Loader2, Printer, X } from "lucide-react";
import { toast } from "react-toastify";

interface SMCConnectionSummaryRow {
	DeptRegion: string;
	DeptProvince: string;
	DeptArea: string;
	TariffCode: string;
	NoOfApplications: number;
	NoOfConnections: number;
}

const REPORT_NAME = "SMC Connection Summary";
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

const formatCount = (value: number): string =>
	value.toLocaleString("en-US", {
		maximumFractionDigits: 0,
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
		const candidate = obj.data ?? obj.result;
		if (Array.isArray(candidate)) {
			return candidate.filter(
				(item): item is Record<string, unknown> =>
					typeof item === "object" && item !== null
			);
		}
	}
	return [];
};

const consolidateRows = (
	rawRows: SMCConnectionSummaryRow[]
): SMCConnectionSummaryRow[] => {
	const map = new Map<string, SMCConnectionSummaryRow>();

	for (const row of rawRows) {
		const key = [
			row.DeptRegion,
			row.DeptProvince,
			row.DeptArea,
			row.TariffCode,
		].join("|");

		const existing = map.get(key);
		if (existing) {
			existing.NoOfApplications += row.NoOfApplications;
			existing.NoOfConnections += row.NoOfConnections;
		} else {
			map.set(key, { ...row });
		}
	}

	return Array.from(map.values()).sort(
		(a, b) =>
			a.DeptRegion.localeCompare(b.DeptRegion) ||
			a.DeptProvince.localeCompare(b.DeptProvince) ||
			a.DeptArea.localeCompare(b.DeptArea) ||
			a.TariffCode.localeCompare(b.TariffCode)
	);
};

const SMCConnectionSummaryReport: React.FC = () => {
	const todayStr = `${currentYear}-${currentMonth}-${currentDay}`;
	const firstOfMonthStr = `${currentYear}-${currentMonth}-01`;

	const [fromDate, setFromDate] = useState(firstOfMonthStr);
	const [toDate, setToDate] = useState(todayStr);
	const [rows, setRows] = useState<SMCConnectionSummaryRow[]>([]);
	const [showReportModal, setShowReportModal] = useState(false);
	const [reportLoading, setReportLoading] = useState(false);
	const [reportError, setReportError] = useState<string | null>(null);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	const totals = useMemo(
		() =>
			rows.reduce(
				(acc, row) => ({
					applications: acc.applications + row.NoOfApplications,
					connections: acc.connections + row.NoOfConnections,
				}),
				{ applications: 0, connections: 0 }
			),
		[rows]
	);

	const fetchSMCConnectionSummary = async () => {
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

		setShowReportModal(true);
		setReportLoading(true);
		setReportError(null);
		setRows([]);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		try {
			const url = `/misapi/api/smcconnectionsummary?fromDate=${encodeURIComponent(
				fromDate
			)}&toDate=${encodeURIComponent(toDate)}`;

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

			const mapped: SMCConnectionSummaryRow[] = extractArrayPayload(jsonData).map(
				(item) => ({
					DeptRegion: String(
						item.DeptRegion ?? item.deptRegion ?? item.DEPT_REGION ?? ""
					).trim(),
					DeptProvince: String(
						item.DeptProvince ?? item.deptProvince ?? item.DEPT_PROVINCE ?? ""
					).trim(),
					DeptArea: String(
						item.DeptArea ?? item.deptArea ?? item.DEPT_AREA ?? ""
					).trim(),
					TariffCode: String(
						item.TariffCode ?? item.tariffCode ?? item.tariff_code ?? ""
					).trim(),
					NoOfApplications: Number(
						item.NoOfApplications ??
							item.noOfApplications ??
							item.No_of_applications ??
							0
					),
					NoOfConnections: Number(
						item.NoOfConnections ??
							item.noOfConnections ??
							item.No_of_connections ??
							0
					),
				})
			);

			const consolidated = consolidateRows(mapped);
			setRows(consolidated);

			if (consolidated.length > 0) {
				toast.success(`${consolidated.length} records loaded.`);
			}
		} catch (e: unknown) {
			clearTimeout(timeout);
			const msg =
				e instanceof Error && e.name === "AbortError"
					? "Request timed out."
					: e instanceof Error
					? e.message
					: "Failed to load SMC connection summary.";
			setReportError(msg);
			toast.error(msg);
		} finally {
			setReportLoading(false);
		}
	};

	const closeReportModal = () => {
		setShowReportModal(false);
		setRows([]);
		setReportError(null);
	};

	const downloadAsCSV = () => {
		if (!rows.length) return;

		const csvRows = [
			[`${REPORT_NAME} From ${formatDate(fromDate)} To ${formatDate(toDate)}`],
			[`Generated : ${new Date().toLocaleDateString("en-GB")}`],
			[],
			[
				"Region",
				"Province",
				"Area",
				"Tariff Code",
				"No. of Applications",
				"No. of Connections",
			],
			...rows.map((row) => [
				csvEscape(row.DeptRegion),
				csvEscape(row.DeptProvince),
				csvEscape(row.DeptArea),
				csvEscape(row.TariffCode),
				String(row.NoOfApplications),
				String(row.NoOfConnections),
			]),
			[
				"",
				"",
				"",
				"TOTAL",
				String(totals.applications),
				String(totals.connections),
			],
		];

		const csvContent = csvRows.map((r) => r.join(",")).join("\n");
		const blob = createReportCsvBlob([csvContent], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `SMC_Connection_Summary_${fromDate}_${toDate}.csv`;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
	};

	const printPDF = () => {
		if (!rows.length) return;

		const printWindow = window.open("", "_blank");
		if (!printWindow) {
			toast.error("Popup blocked. Please allow popups.");
			return;
		}

		const tableRowsHTML = rows
			.map(
				(row, i) => `
				<tr class="${i % 2 === 0 ? "bg-white" : "bg-gray-50"}">
					<td style="text-align:left;">${escapeHtml(row.DeptRegion || "-")}</td>
					<td style="text-align:left;">${escapeHtml(row.DeptProvince || "-")}</td>
					<td style="text-align:left;">${escapeHtml(row.DeptArea || "-")}</td>
					<td class="font-mono" style="text-align:center;">${escapeHtml(row.TariffCode || "-")}</td>
					<td class="font-mono" style="text-align:right;">${formatCount(row.NoOfApplications)}</td>
					<td class="font-mono" style="text-align:right;">${formatCount(row.NoOfConnections)}</td>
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
    <div><strong>Period:</strong> ${escapeHtml(formatDate(fromDate))} - ${escapeHtml(
			formatDate(toDate)
		)}</div>
    <div style="font-weight:600; color:#4B5563;">Records: ${rows.length}</div>
  </div>
  <table style="width:100%; border-collapse:collapse; font-size:8.5px; border:1px solid #d1d5db;">
    <thead>
      <tr style="background:#7A0000; color:#ffffff;">
        <th style="padding:6px 8px;">Region</th>
        <th style="padding:6px 8px;">Province</th>
        <th style="padding:6px 8px;">Area</th>
        <th style="padding:6px 8px;">Tariff Code</th>
        <th style="padding:6px 8px; text-align:right;">No. of Applications</th>
        <th style="padding:6px 8px; text-align:right;">No. of Connections</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHTML}
      <tr style="background:#d3d3d3; font-weight:bold;">
        <td colspan="4" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">TOTAL</td>
        <td class="font-mono" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">${formatCount(
					totals.applications
				)}</td>
        <td class="font-mono" style="padding:6px 8px; border:1px solid #d1d5db; text-align:right; font-size:9px;">${formatCount(
					totals.connections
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
			<h2 className={`text-xl font-bold mb-4 ${maroon}`}>{REPORT_NAME}</h2>

			<div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
					<div className="flex flex-col gap-1">
						<label className={`text-xs font-bold ${maroon}`}>
							From Date
						</label>
						<input
							type="date"
							value={fromDate}
							onChange={(e) => setFromDate(e.target.value)}
							min={minDate}
							max={maxDate}
							className="px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
						/>
					</div>

					<div className="flex flex-col gap-1">
						<label className={`text-xs font-bold ${maroon}`}>
							To Date
						</label>
						<input
							type="date"
							value={toDate}
							onChange={(e) => setToDate(e.target.value)}
							min={minDate}
							max={maxDate}
							className="px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
						/>
					</div>
				</div>

				<div className="mt-4 flex justify-end">
					<button
						onClick={fetchSMCConnectionSummary}
						disabled={reportLoading}
						className={`flex items-center gap-2 px-5 py-2 rounded-md text-white text-sm font-medium shadow-sm hover:opacity-90 transition disabled:opacity-50 ${maroonGrad}`}
					>
						{reportLoading && <Loader2 className="w-4 h-4 animate-spin" />}
						Generate Report
					</button>
				</div>
			</div>

			{showReportModal && (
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
									Fetching SMC connection summary from server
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
										<span className="font-bold">Period:</span>{" "}
										{formatDate(fromDate)} - {formatDate(toDate)}
									</div>
									<div className="flex gap-4 font-semibold text-gray-600">
										<div>Records: {rows.length}</div>
										<div>
											Applications: {formatCount(totals.applications)}
										</div>
										<div>Connections: {formatCount(totals.connections)}</div>
									</div>
								</div>

								{reportError && (
									<div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-4 text-sm">
										{reportError}
									</div>
								)}

								{!reportError && rows.length === 0 ? (
									<div className="text-center py-10 text-gray-500 text-sm border border-gray-200 rounded-lg">
										No SMC connection summary records found between{" "}
										{formatDate(fromDate)} and {formatDate(toDate)}.
									</div>
								) : (
									rows.length > 0 && (
										<div className="mt-1 mb-5 border border-gray-200 rounded-lg overflow-x-auto print:overflow-visible">
											<div className="min-w-[900px]">
												<table className="w-full text-xs border-collapse">
													<thead>
														<tr className="bg-[#7A0000] text-white sticky top-0">
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Region
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Province
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Area
															</th>
															<th className="px-4 py-2 border border-gray-300 text-center font-bold">
																Tariff Code
															</th>
															<th className="px-4 py-2 border border-gray-300 text-right font-bold">
																No. of Applications
															</th>
															<th className="px-4 py-2 border border-gray-300 text-right font-bold">
																No. of Connections
															</th>
														</tr>
													</thead>
													<tbody>
														{rows.map((row, idx) => (
															<tr
																key={`${row.DeptRegion}-${row.DeptProvince}-${row.DeptArea}-${row.TariffCode}-${idx}`}
																className={
																	idx % 2 === 0 ? "bg-white" : "bg-gray-50"
																}
															>
																<td className="px-4 py-2 border-l border-r border-gray-300">
																	{row.DeptRegion || "-"}
																</td>
																<td className="px-4 py-2 border-r border-gray-300">
																	{row.DeptProvince || "-"}
																</td>
																<td className="px-4 py-2 border-r border-gray-300">
																	{row.DeptArea || "-"}
																</td>
																<td className="px-4 py-2 text-center border-r border-gray-300 font-mono">
																	{row.TariffCode || "-"}
																</td>
																<td className="px-4 py-2 text-right border-r border-gray-300 font-mono">
																	{formatCount(row.NoOfApplications)}
																</td>
																<td className="px-4 py-2 text-right border-r border-gray-300 font-mono">
																	{formatCount(row.NoOfConnections)}
																</td>
															</tr>
														))}
													</tbody>
													<tfoot>
														<tr className="bg-[#d3d3d3] font-bold sticky bottom-0">
															<td
																colSpan={4}
																className="px-4 py-2 border border-gray-300 text-right"
															>
																TOTAL
															</td>
															<td className="px-4 py-2 border border-gray-300 text-right font-mono">
																{formatCount(totals.applications)}
															</td>
															<td className="px-4 py-2 border border-gray-300 text-right font-mono">
																{formatCount(totals.connections)}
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

export default SMCConnectionSummaryReport;
