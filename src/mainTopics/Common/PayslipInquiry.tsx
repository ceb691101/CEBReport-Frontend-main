// PayslipInquiry.tsx - Pay Slips Inquiry Report
import { reportPrintTimestampHtml } from "../../utils/reportExport";
import React, {useState} from "react";
import {Printer, X, RotateCcw, Eye, Search} from "lucide-react";
import {toast} from "react-toastify";

interface PayslipItem {
	DocPf: string | null;
	DocDt: string | null;
	NonTaxabl: number | null;
	DocNo: string | null;
	EntBy: string | null;
	EntDt: string | null;
	ModiBy: string | null;
	ModiDt: string | null;
	ApprvUid1: string | null;
	ApprDt1: string | null;
	TranStatus: string | null;
	Payee: string | null;
	ChqDt: string | null;
	ChqNo: string | null;
	PymtDocNo: string | null;
	PpStatus: string | null;
	Remarks: string | null;
}

const FETCH_TIMEOUT_MS = 120000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const s = (v: any): string => (v === undefined || v === null ? "" : String(v).trim());
const esc = (v: string): string => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// 2026-01-07T00:00:00 -> 07-Jan-2026
const fmtDateLong = (v: string | null): string => {
	const m = s(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
	return m ? `${m[3]}-${MONTHS[Number(m[2]) - 1]}-${m[1]}` : s(v);
};
// 2026-01-07T00:00:00 -> 07/01/2026
const fmtDateSlash = (v: string | null): string => {
	const m = s(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
	return m ? `${m[3]}/${m[2]}/${m[1]}` : s(v);
};
const fmtAmount = (v: number | null): string =>
	v === null || v === undefined
		? ""
		: Number(v).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2});

// "510.00/PSO/26/0001" -> "510.00"
const payslipNo = (docNo: string | null): string => s(docNo).split("/")[0];

const leftFields = (r: PayslipItem): [string, string][] => [
	["Document Profile", s(r.DocPf)],
	["Transaction", fmtDateLong(r.DocDt)],
	["Payslips No.", payslipNo(r.DocNo)],
	["Amount", fmtAmount(r.NonTaxabl)],
	["PaySlip-Status", s(r.TranStatus)],
	["Chq Date", s(r.ChqDt)],
	["Cheque", s(r.ChqNo)],
	["PP No.", s(r.PymtDocNo)],
	["Cheque Status", s(r.PpStatus)],
];

const rightFields = (r: PayslipItem): [string, string][] => [
	["Entered by", s(r.EntBy)],
	["Entered Date", fmtDateSlash(r.EntDt)],
	["Modified by", s(r.ModiBy)],
	["Modified Date", s(r.ModiDt)],
	["Approved by", s(r.ApprvUid1)],
	["Approved Date", s(r.ApprDt1)],
];

const PayslipInquiry: React.FC = () => {
	const [paySlip, setPaySlip] = useState("");
	const [resolvedDocNo, setResolvedDocNo] = useState("");
	const [reportData, setReportData] = useState<PayslipItem[]>([]);
	const [reportLoading, setReportLoading] = useState(false);
	const [showReport, setShowReport] = useState(false);

	const maroon = "text-[#7A0000]";
	const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

	const fetchReport = async () => {
		const docNo = paySlip.trim();
		if (!docNo) {
			toast.error("Please enter the Pay Slip Document No.");
			return;
		}

		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

		setReportLoading(true);
		setReportData([]);
		setShowReport(true);
		setResolvedDocNo(docNo);

		try {
			const res = await fetch(`/misapi/api/payslipinquiry/report?paySlip=${encodeURIComponent(docNo)}`, {
				credentials: "include",
				signal: controller.signal,
			});
			clearTimeout(timeoutId);
			if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

			const json = await res.json();
			if (!json.success) throw new Error(json.message || "Failed to load data");

			const items: PayslipItem[] = (json.data || []).map((i: any) => ({
				DocPf: i.docPf ?? i.DocPf ?? null,
				DocDt: i.docDt ?? i.DocDt ?? null,
				NonTaxabl: i.nonTaxabl ?? i.NonTaxabl ?? null,
				DocNo: i.docNo ?? i.DocNo ?? null,
				EntBy: i.entBy ?? i.EntBy ?? null,
				EntDt: i.entDt ?? i.EntDt ?? null,
				ModiBy: i.modiBy ?? i.ModiBy ?? null,
				ModiDt: i.modiDt ?? i.ModiDt ?? null,
				ApprvUid1: i.apprvUid1 ?? i.ApprvUid1 ?? null,
				ApprDt1: i.apprDt1 ?? i.ApprDt1 ?? null,
				TranStatus: i.tranStatus ?? i.TranStatus ?? null,
				Payee: i.payee ?? i.Payee ?? null,
				ChqDt: i.chqDt ?? i.ChqDt ?? null,
				ChqNo: i.chqNo ?? i.ChqNo ?? null,
				PymtDocNo: i.pymtDocNo ?? i.PymtDocNo ?? null,
				PpStatus: i.ppStatus ?? i.PpStatus ?? null,
				Remarks: i.remarks ?? i.Remarks ?? null,
			}));

			if (items.length === 0) {
				toast.warn("No records found for the entered document number.");
				setShowReport(false);
				return;
			}
			setReportData(items);
			toast.success("Pay slip details loaded successfully.");
		} catch (e: any) {
			clearTimeout(timeoutId);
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
			setReportLoading(false);
		}
	};

	const closeReport = () => {
		setShowReport(false);
		setReportData([]);
		setReportLoading(false);
	};

	const clearAll = () => {
		setPaySlip("");
		closeReport();
	};

	const reportTitle = `Pay Slips Inquiry Report - Document No : ${resolvedDocNo}`;

	/* ────── PDF (print window, inline styles only) ────── */
	const printPDF = () => {
		if (!reportData.length) return;

		const tbl = "border-collapse:collapse;width:100%;font-size:11px;";
		const lbl = "border:1px solid #9ca3af;padding:6px 8px;width:42%;";
		const val = "border:1px solid #9ca3af;padding:6px 8px;";

		const blocks = reportData
			.map((r) => {
				const left = leftFields(r)
					.map(([l, v]) => `<tr><td style="${lbl}">${l}</td><td style="${val}">${esc(v)}</td></tr>`)
					.join("");
				const right = rightFields(r)
					.map(([l, v]) => `<tr><td style="${lbl}">${l}</td><td style="${val}">${esc(v)}</td></tr>`)
					.join("");
				return `<div style="display:flex;gap:28px;margin-bottom:24px;">
  <div style="width:34%;"><table style="${tbl}">${left}</table></div>
  <div style="width:66%;"><table style="${tbl}">${right}
    <tr><td style="${lbl}">Payee</td><td style="${val}">${esc(s(r.Payee))}</td></tr>
    <tr><td style="${lbl}">Remarks</td><td style="${val}">${esc(s(r.Remarks))}</td></tr>
  </table></div>
</div>`;
			})
			.join("");

		const win = window.open("", "_blank");
		if (!win) {
			toast.error("Popup blocked. Please allow popups.");
			return;
		}
		win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>&nbsp;</title>
<style>
  @page { size: landscape; margin: 10mm; }
  body { font-family: Arial, sans-serif; margin: 0; padding: 8px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h2 { text-align: center; color: #7A0000; font-size: 15px; margin: 0 0 18px 0; }
</style></head><body>${reportPrintTimestampHtml()}
<h2>${esc(reportTitle)}</h2>
${blocks}
<script>window.onload = function () { window.print(); };</script>
</body></html>`);
		win.document.close();
	};

	const FieldRow = ({label, value}: {label: string; value: string}) => (
		<tr>
			<td className="px-3 py-2 border border-gray-300 w-2/5 text-gray-700">{label}</td>
			<td className="px-3 py-2 border border-gray-300 break-words">{value}</td>
		</tr>
	);

	return (
		<div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
			<div className="flex justify-between items-center mb-4">
				<h2 className={`text-xl font-bold ${maroon}`}>Pay Slips Inquiry Report</h2>
			</div>

			<div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
				<div className="flex flex-wrap items-end gap-3">
					<div className="flex items-center gap-2">
						<label className={`text-xs font-bold ${maroon} whitespace-nowrap`}>Pay Slip Document No:</label>
						<div className="relative">
							<Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
							<input
								type="text"
								value={paySlip}
								placeholder="e.g. 510.00/PSO/26/0001"
								onChange={(e) => setPaySlip(e.target.value)}
								onKeyDown={(e) => e.key === "Enter" && fetchReport()}
								className="pl-10 pr-3 py-1.5 w-72 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
								autoComplete="off"
							/>
						</div>
					</div>
					<button
						onClick={fetchReport}
						disabled={!paySlip.trim() || reportLoading}
						className={`flex items-center gap-1 px-4 py-1.5 rounded-md text-white text-xs font-medium ${maroonGrad} disabled:opacity-50 hover:brightness-110 shadow`}
					>
						<Eye className="w-3 h-3" /> View Report
					</button>
					<button
						onClick={clearAll}
						className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm"
					>
						<RotateCcw className="w-3 h-3" /> Clear
					</button>
				</div>
			</div>

			{/* ────── REPORT MODAL ────── */}
			{showReport && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
					<div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
						{reportLoading && (
							<div className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center gap-4 py-16">
								<div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
								<p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
								<p className="text-sm text-gray-600">Fetching pay slip details from server</p>
							</div>
						)}
						{reportLoading && <div className="h-48" />}

						{!reportLoading && reportData.length > 0 && (
							<div className="p-2 md:p-2 max-h-[80vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
								<div className="flex justify-end gap-3 mb-6 md:mb-8 print:hidden">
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

								<h2 className={`text-lg md:text-xl font-bold text-center mb-6 ${maroon}`}>
									<span className="border-b-2 border-[#7A0000] pb-0.5">{reportTitle}</span>
								</h2>

								{reportData.map((r, idx) => (
									<div key={idx} className="flex flex-col lg:flex-row gap-6 mx-5 mb-8">
										<div className="lg:w-[34%]">
											<table className="w-full text-xs border-collapse">
												<tbody>
													{leftFields(r).map(([l, v]) => (
														<FieldRow key={l} label={l} value={v} />
													))}
												</tbody>
											</table>
										</div>
										<div className="lg:w-[66%]">
											<table className="w-full text-xs border-collapse">
												<tbody>
													{rightFields(r).map(([l, v]) => (
														<FieldRow key={l} label={l} value={v} />
													))}
													<FieldRow label="Payee" value={s(r.Payee)} />
													<FieldRow label="Remarks" value={s(r.Remarks)} />
												</tbody>
											</table>
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
};

export default PayslipInquiry;
