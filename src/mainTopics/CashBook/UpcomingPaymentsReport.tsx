import React, { useState } from "react";
import { Printer, FileSpreadsheet, FileText, X, Eye, RotateCcw } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { printReportWindow } from "../../utils/reportExport";

interface UpcomingPaymentItem {
    DocNo: string | null;
    Payee: string | null;
    CurCd: string | null;
    NonTaxabl: number | null;
    InvAmt: number | null;
    DueDt: string | null;
    TranStatus: string | null;
    DeptId: string | null;
    Instance: string | null;
    LastUpdateTime: string | null;
    CctName: string | null;
}

const FETCH_TIMEOUT_MS = 120000;

const formatDueDate = (dateStr: string | null | undefined): string => {
    if (!dateStr?.trim()) return "";
    const dt = dateStr.trim();
    const datePart = dt.includes("T") ? dt.split("T")[0] : dt;
    const match = datePart.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
    if (match) {
        return `${match[3]}/${match[2]}/${match[1]}`;
    }
    return dt;
};

const formatLastUpdateTime = (dateStr: string | null | undefined): string => {
    if (!dateStr?.trim()) return "";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr.trim();
    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];
    const year = d.getFullYear();
    const month = months[d.getMonth()];
    const day = String(d.getDate()).padStart(2, "0");
    let hours = d.getHours();
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const mins = String(d.getMinutes()).padStart(2, "0");
    return `${year}.${month}.${day} AD ${String(hours).padStart(2, "0")}:${mins} ${ampm}`;
};

const formatFooterDate = (): string => {
    const d = new Date();
    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];
    return `${d.getFullYear()}-${months[d.getMonth()]}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatAmount = (amount: number | null | undefined): string => {
    if (amount == null || isNaN(Number(amount))) return "0.00";
    return Number(amount).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
};

const escapeHtml = (val: string | null | undefined): string =>
    (val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

const escapeCsv = (val: string | null | undefined): string => {
    const s = val ?? "";
    if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
};

const UpcomingPaymentsTable: React.FC<{
    data: UpcomingPaymentItem[];
    curDate: string;
    onClose: () => void;
}> = ({ data, curDate, onClose }) => {
    const maroon = "text-[#7A0000]";
    const titleText = `Upcoming Payments Inquiry Report - Due Date Equal or Greater than  ${curDate}`;
    const instanceName = data[0]?.Instance || "";
    const lastUpdate = formatLastUpdateTime(data[0]?.LastUpdateTime);

    const exportPDF = () => {
        const rowsHTML = data
            .map(
                (it, i) => `
        <tr class="${i % 2 ? "bg-white" : "bg-gray-50"}">
          <td style="text-align:left;">${escapeHtml(it.DocNo)}</td>
          <td style="text-align:left;">${escapeHtml(it.Payee)}</td>
          <td style="text-align:center;">${escapeHtml(it.CurCd)}</td>
          <td style="text-align:right;">${escapeHtml(formatAmount(it.NonTaxabl))}</td>
          <td style="text-align:right;">${escapeHtml(formatAmount(it.InvAmt))}</td>
          <td style="text-align:center;">${escapeHtml(formatDueDate(it.DueDt))}</td>
          <td style="text-align:center;">${escapeHtml(it.DeptId)}</td>
          <td style="text-align:left;">${escapeHtml(it.CctName)}</td>
          <td style="text-align:left;">${escapeHtml(it.TranStatus)}</td>
        </tr>`
            )
            .join("");

        const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    @media print {
      @page { size: landscape; margin: 10mm 8mm 12mm 8mm; }
      body { margin:0; font-family:Arial,Helvetica,sans-serif; }
      .title { margin: 4px 8px 10px; text-align:center; font-weight:bold; font-size:13px; text-decoration:underline; }
      table { border-collapse:collapse; width:100%; font-size:8px; }
      th, td { border:1px solid #333; padding:3px 5px; word-wrap:break-word; }
      th { background:#f3f4f6; color:#111827; text-align:center; font-weight:bold; }
      tr.bg-gray-50 { background:#fafafa; }
      .meta-row { display:flex; justify-content:space-between; margin-top:14px; font-size:9px; padding:0 4px; }
      .footer-row { display:flex; justify-content:space-between; margin-top:24px; font-size:9px; padding:0 4px; }
    }
  </style>
</head>
<body>
  <div class="title">${escapeHtml(titleText)}</div>
  <table>
    <thead>
      <tr>
        <th>Document No</th>
        <th>Payee</th>
        <th>Currency Code</th>
        <th>Amount (LKR)</th>
        <th>Currency Amount</th>
        <th>Due Date</th>
        <th>Dept Id</th>
        <th>Dept Name</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHTML}
    </tbody>
  </table>
  <div class="meta-row">
    <div><strong>Instance :</strong> ${escapeHtml(instanceName)}</div>
    <div><strong>Data Last update Time :</strong> ${escapeHtml(lastUpdate)}</div>
  </div>
  <div class="footer-row">
    <div>Date : ${escapeHtml(formatFooterDate())}</div>
    <div></div>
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
        win.onload = () => printReportWindow(win);
        win.onafterprint = () => win.close();
    };

    const exportExcel = () => {
        const headers = [
            "Document No",
            "Payee",
            "Currency Code",
            "Amount (LKR)",
            "Currency Amount",
            "Due Date",
            "Dept Id",
            "Dept Name",
            "Status",
        ];

        const sheetRows: (string | number)[][] = [
            [titleText],
            [],
            headers,
            ...data.map((it) => [
                it.DocNo || "",
                it.Payee || "",
                it.CurCd || "",
                it.NonTaxabl != null ? Number(it.NonTaxabl) : 0,
                it.InvAmt != null ? Number(it.InvAmt) : 0,
                formatDueDate(it.DueDt),
                it.DeptId || "",
                it.CctName || "",
                it.TranStatus || "",
            ]),
            [],
            ["Instance", instanceName, "", "Data Last update Time", lastUpdate],
        ];

        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }];
        ws["!cols"] = [
            { wch: 18 },
            { wch: 36 },
            { wch: 14 },
            { wch: 16 },
            { wch: 16 },
            { wch: 14 },
            { wch: 10 },
            { wch: 32 },
            { wch: 24 },
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Upcoming Payments");
        XLSX.writeFile(wb, `Upcoming_Payments_${curDate}.xlsx`);
    };

    const exportCsv = () => {
        const headers = [
            "Document No",
            "Payee",
            "Currency Code",
            "Amount (LKR)",
            "Currency Amount",
            "Due Date",
            "Dept Id",
            "Dept Name",
            "Status",
        ];

        const lines = [
            [escapeCsv(titleText)].join(","),
            "",
            headers.map(escapeCsv).join(","),
            ...data.map((it) =>
                [
                    it.DocNo || "",
                    it.Payee || "",
                    it.CurCd || "",
                    it.NonTaxabl != null ? Number(it.NonTaxabl).toFixed(2) : "0.00",
                    it.InvAmt != null ? Number(it.InvAmt).toFixed(2) : "0.00",
                    formatDueDate(it.DueDt),
                    it.DeptId || "",
                    it.CctName || "",
                    it.TranStatus || "",
                ]
                    .map(escapeCsv)
                    .join(",")
            ),
            "",
            [escapeCsv("Instance"), escapeCsv(instanceName), "", escapeCsv("Data Last update Time"), escapeCsv(lastUpdate)].join(","),
        ];

        const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Upcoming_Payments_${curDate}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-2 md:p-4 max-h-[80vh] overflow-y-auto">
            {/* Action Buttons */}
            <div className="flex flex-wrap justify-end gap-2 mb-4 shrink-0">
                <button
                    onClick={exportCsv}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50 transition cursor-pointer"
                >
                    <FileText className="w-3.5 h-3.5" />
                    CSV
                </button>
                <button
                    onClick={exportExcel}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-emerald-400 text-emerald-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-emerald-50 transition cursor-pointer"
                >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Excel
                </button>
                <button
                    onClick={exportPDF}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50 transition cursor-pointer"
                >
                    <Printer className="w-3.5 h-3.5" />
                    PDF
                </button>
                <button
                    onClick={onClose}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-[#7A0000] hover:bg-[#A52A2A] text-white rounded-md text-xs font-medium shadow-sm transition cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                    Close
                </button>
            </div>

            {/* Centered Title & Metadata */}
            <div className="shrink-0 mb-3">
                <h2 className={`text-lg md:text-xl font-bold text-center ${maroon}`}>
                    {titleText}
                </h2>
                <div className="flex flex-wrap justify-between items-center text-xs md:text-sm text-gray-700 mt-2 px-1 gap-2">
                    <div>
                        <span className="font-bold">Instance :</span> {instanceName}
                        <span className="mx-3 text-gray-300">|</span>
                        <span className="font-bold">Data Last update Time :</span> {lastUpdate}
                    </div>
                    <div className="font-semibold text-gray-600">
                        Records : {data.length}
                    </div>
                </div>
            </div>

            {/* Table Body */}
            <div className="overflow-x-auto border border-gray-200 rounded-lg">
                <table className="w-full min-w-max border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-gradient-to-r from-[#7A0000] to-[#A52A2A] text-white">
                        <tr>
                            <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Document No</th>
                            <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Payee</th>
                            <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Currency Code</th>
                            <th className="border border-gray-300 px-3 py-2 text-right whitespace-nowrap">Amount (LKR)</th>
                            <th className="border border-gray-300 px-3 py-2 text-right whitespace-nowrap">Currency Amount</th>
                            <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Due Date</th>
                            <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Dept Id</th>
                            <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Dept Name</th>
                            <th className="border border-gray-300 px-3 py-2 text-center whitespace-nowrap">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((it, idx) => (
                            <tr
                                key={`${it.DocNo || ""}-${idx}`}
                                className={idx % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                            >
                                <td className="border border-gray-200 px-3 py-2 text-left font-mono whitespace-nowrap">{it.DocNo || ""}</td>
                                <td className="border border-gray-200 px-3 py-2 text-left">{it.Payee || ""}</td>
                                <td className="border border-gray-200 px-3 py-2 text-center whitespace-nowrap">{it.CurCd || ""}</td>
                                <td className="border border-gray-200 px-3 py-2 text-right font-mono whitespace-nowrap">{formatAmount(it.NonTaxabl)}</td>
                                <td className="border border-gray-200 px-3 py-2 text-right font-mono whitespace-nowrap">{formatAmount(it.InvAmt)}</td>
                                <td className="border border-gray-200 px-3 py-2 text-center whitespace-nowrap">{formatDueDate(it.DueDt)}</td>
                                <td className="border border-gray-200 px-3 py-2 text-center whitespace-nowrap">{it.DeptId || ""}</td>
                                <td className="border border-gray-200 px-3 py-2 text-left">{it.CctName || ""}</td>
                                <td className="border border-gray-200 px-3 py-2 text-left whitespace-nowrap">{it.TranStatus || ""}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const UpcomingPaymentsReport: React.FC = () => {
    const maroon = "text-[#7A0000]";
    const today = new Date().toISOString().split("T")[0];

    const [curDate, setCurDate] = useState<string>(today);
    const [reportData, setReportData] = useState<UpcomingPaymentItem[]>([]);
    const [reportLoading, setReportLoading] = useState<boolean>(false);
    const [showReport, setShowReport] = useState<boolean>(false);

    const handleView = async () => {
        if (!curDate) {
            toast.error("Please select a Date.");
            return;
        }

        setShowReport(true);
        setReportLoading(true);
        setReportData([]);

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
            const formattedDate = curDate.replace(/-/g, "/");
            const url = `/misapi/api/upcomingpayments?curDate=${encodeURIComponent(formattedDate)}`;
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const json = await res.json();
            if (json.errorMessage) {
                throw new Error(json.errorMessage);
            }

            const items: UpcomingPaymentItem[] = Array.isArray(json.data) ? json.data : [];
            if (items.length === 0) {
                toast.info("No upcoming payments found for the selected date.");
                setShowReport(false);
                return;
            }

            setReportData(items);
            toast.success(`${items.length} records loaded.`);
        } catch (e: any) {
            toast.error(
                e.name === "AbortError"
                    ? "Request timed out."
                    : e.message?.includes("Failed to fetch")
                        ? "Server unreachable."
                        : e.message || "Failed to load report."
            );
            setReportData([]);
            setShowReport(false);
        } finally {
            clearTimeout(timer);
            setReportLoading(false);
        }
    };

    const handleReset = () => {
        setCurDate(today);
        setReportData([]);
        setShowReport(false);
    };

    return (
        <div
            className="max-w-[95%] mx-auto p-6 bg-white rounded-lg shadow-md text-sm md:text-base relative ml-16 mt-8"
            style={{ marginLeft: "2rem" }}
        >
            <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Upcoming Payments</h2>

            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 max-w-xl">
                <div className="flex flex-wrap items-end gap-4">
                    <div className="flex flex-col gap-1 flex-1 min-w-[180px]">
                        <label className={`text-xs font-bold ${maroon}`}>Date :</label>
                        <input
                            type="date"
                            value={curDate}
                            onChange={(e) => setCurDate(e.target.value)}
                            className="px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
                        />
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleView}
                            className="flex items-center gap-1.5 px-4 py-2 bg-[#7A0000] text-white text-xs font-semibold rounded hover:bg-[#5c0000] transition cursor-pointer"
                        >
                            <Eye className="w-3.5 h-3.5" />
                            View
                        </button>
                        <button
                            onClick={handleReset}
                            className="flex items-center gap-1.5 px-4 py-2 bg-gray-200 text-gray-700 text-xs font-semibold rounded hover:bg-gray-300 transition cursor-pointer"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            {/* ────── REPORT MODAL ────── */}
            {showReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
                    <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
                        {reportLoading && (
                            <div className="bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                                <p className="text-sm text-gray-600">Fetching upcoming payments from server</p>
                            </div>
                        )}
                        {!reportLoading && reportData.length > 0 && (
                            <UpcomingPaymentsTable
                                data={reportData}
                                curDate={curDate}
                                onClose={() => setShowReport(false)}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default UpcomingPaymentsReport;
