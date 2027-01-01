import React, { useState, useCallback } from "react";
import { Printer, FileSpreadsheet, FileText, X } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import ReusableCompanyList from "../../components/utils/ReusableCompanyList";
import { printReportWindow } from "../../utils/reportExport";

interface AreaWiseSmcProgressItem {
    DeptId: string | null;
    ApplicationNo: string | null;
    Name: string | null;
    SubmitDate: string | null;
    AppointmentDate: string | null;
    EtimateDt: string | null;
    ApprovedDate: string | null;
    Piv2ConfirmedDate: string | null;
    AllocatedDate: string | null;
    FinishedDate: string | null;
    ProjectNo: string | null;
    PrjAssDt: string | null;
    EngizedDate: string | null;
    CompName: string | null;
}

const FETCH_TIMEOUT_MS = 240000;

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

const AreaWiseSmcProgressTable: React.FC<{
    data: AreaWiseSmcProgressItem[];
    fromDate: string;
    toDate: string;
    compId: string;
    compName: string;
    onClose: () => void;
}> = ({ data, fromDate, toDate, compId, compName, onClose }) => {
    const maroon = "text-[#7A0000]";

    const fromLabel = formatDate(fromDate);
    const toLabel = formatDate(toDate);
    const resolvedCompName = data[0]?.CompName?.trim() || compName || compId;
    const areaSubtitle = `Area : ${compId} / ${resolvedCompName}`;
    const titleText = `SMC Job Progress- From ${fromLabel} To ${toLabel}`;

    const exportPDF = () => {
        const rowsHTML = data
            .map(
                (it, i) => `
        <tr class="${i % 2 ? "bg-white" : "bg-gray-50"}">
          <td style="text-align:center;">${escapeHtml(it.DeptId)}</td>
          <td style="text-align:left;">${escapeHtml(it.ApplicationNo)}</td>
          <td style="text-align:left;">${escapeHtml(it.Name)}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.SubmitDate))}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.AppointmentDate))}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.EtimateDt))}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.ApprovedDate))}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.Piv2ConfirmedDate))}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.AllocatedDate))}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.FinishedDate))}</td>
          <td style="text-align:left;">${escapeHtml(it.ProjectNo)}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.PrjAssDt))}</td>
          <td style="text-align:center;">${escapeHtml(formatDate(it.EngizedDate))}</td>
        </tr>`
            )
            .join("");

        const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    @media print {
      @page { size: landscape; margin: 8mm 5mm 10mm 5mm; }
      body { margin:0; font-family:Arial,Helvetica,sans-serif; }
      .title { margin: 6px 8px 4px; text-align:center; font-weight:bold; font-size:13px; text-decoration:underline; }
      .subtitle { margin: 2px 8px 10px; text-align:center; font-weight:bold; font-size:11px; }
      table { border-collapse:collapse; width:100%; font-size:7.5px; }
      th, td { border:1px solid #333; padding:3px 4px; word-wrap:break-word; }
      th { background:#f3f4f6; color:#111827; text-align:center; font-weight:bold; }
      tr.bg-gray-50 { background:#fafafa; }
    }
  </style>
</head>
<body>
  <div class="title">${escapeHtml(titleText)}</div>
  <div class="subtitle">${escapeHtml(areaSubtitle)}</div>
  <table>
    <thead>
      <tr>
        <th>CSC No</th>
        <th>Application No</th>
        <th>Application Name</th>
        <th>App Submitted</th>
        <th>Inspection date</th>
        <th>Estimated Date</th>
        <th>Estimate Approved</th>
        <th>PIV Confirmed</th>
        <th>Contr. Allocated</th>
        <th>Finished Date</th>
        <th>Project No</th>
        <th>Prj_Ass. Date</th>
        <th>Energized Date</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHTML}
    </tbody>
  </table>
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
            "CSC No",
            "Application No",
            "Application Name",
            "App Submitted",
            "Inspection date",
            "Estimated Date",
            "Estimate Approved",
            "PIV Confirmed",
            "Contr. Allocated",
            "Finished Date",
            "Project No",
            "Prj_Ass. Date",
            "Energized Date",
        ];

        const sheetRows: (string | number)[][] = [
            [titleText],
            [areaSubtitle],
            [],
            headers,
            ...data.map((it) => [
                it.DeptId || "",
                it.ApplicationNo || "",
                it.Name || "",
                formatDate(it.SubmitDate),
                formatDate(it.AppointmentDate),
                formatDate(it.EtimateDt),
                formatDate(it.ApprovedDate),
                formatDate(it.Piv2ConfirmedDate),
                formatDate(it.AllocatedDate),
                formatDate(it.FinishedDate),
                it.ProjectNo || "",
                formatDate(it.PrjAssDt),
                formatDate(it.EngizedDate),
            ]),
        ];

        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        ws["!merges"] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } },
        ];
        ws["!cols"] = [
            { wch: 10 },
            { wch: 22 },
            { wch: 28 },
            { wch: 14 },
            { wch: 14 },
            { wch: 14 },
            { wch: 16 },
            { wch: 14 },
            { wch: 15 },
            { wch: 14 },
            { wch: 20 },
            { wch: 14 },
            { wch: 14 },
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "SMC Job Progress");
        XLSX.writeFile(
            wb,
            `Area_Wise_SMC_Progress_${compId}_${fromLabel.replace(/\//g, "-")}_${toLabel.replace(/\//g, "-")}.xlsx`
        );
    };

    const exportCsv = () => {
        const headers = [
            "CSC No",
            "Application No",
            "Application Name",
            "App Submitted",
            "Inspection date",
            "Estimated Date",
            "Estimate Approved",
            "PIV Confirmed",
            "Contr. Allocated",
            "Finished Date",
            "Project No",
            "Prj_Ass. Date",
            "Energized Date",
        ];

        const lines = [
            [escapeCsv(titleText)].join(","),
            [escapeCsv(areaSubtitle)].join(","),
            "",
            headers.map(escapeCsv).join(","),
            ...data.map((it) =>
                [
                    it.DeptId || "",
                    it.ApplicationNo || "",
                    it.Name || "",
                    formatDate(it.SubmitDate),
                    formatDate(it.AppointmentDate),
                    formatDate(it.EtimateDt),
                    formatDate(it.ApprovedDate),
                    formatDate(it.Piv2ConfirmedDate),
                    formatDate(it.AllocatedDate),
                    formatDate(it.FinishedDate),
                    it.ProjectNo || "",
                    formatDate(it.PrjAssDt),
                    formatDate(it.EngizedDate),
                ]
                    .map(escapeCsv)
                    .join(",")
            ),
        ];

        const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Area_Wise_SMC_Progress_${compId}_${fromLabel.replace(/\//g, "-")}_${toLabel.replace(/\//g, "-")}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-2 md:p-4 max-h-[80vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-gray-200 bg-gray-50 shrink-0">
                <div>
                    <h3 className={`text-base font-bold underline ${maroon}`}>{titleText}</h3>
                    <p className="text-xs font-semibold text-gray-700 mt-0.5">{areaSubtitle}</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={exportPDF}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7A0000] text-white text-xs font-semibold rounded hover:bg-[#5c0000] transition cursor-pointer"
                    >
                        <Printer className="w-3.5 h-3.5" />
                        ExportPdf
                    </button>
                    <button
                        onClick={exportExcel}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-700 text-white text-xs font-semibold rounded hover:bg-green-800 transition cursor-pointer"
                    >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        ExportExcel
                    </button>
                    <button
                        onClick={exportCsv}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded hover:bg-blue-800 transition cursor-pointer"
                    >
                        <FileText className="w-3.5 h-3.5" />
                        ExportCsv
                    </button>
                    <button
                        onClick={onClose}
                        className="p-1.5 text-gray-500 hover:text-gray-800 rounded hover:bg-gray-200 transition cursor-pointer"
                        title="Close"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Table Body */}
            <div className="overflow-x-auto border border-gray-200 rounded-lg mt-3">
                <table className="w-full min-w-max border-collapse text-xs">
                    <thead className="sticky top-0 z-10">
                        <tr className="bg-[#7A0000] text-white">
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">CSC No</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Application No</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Application Name</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">App Submitted</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Inspection date</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Estimated Date</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Estimate Approved</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">PIV Confirmed</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Contr. Allocated</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Finished Date</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Project No</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Prj_Ass. Date</th>
                            <th className="border border-gray-300 px-2 py-2 text-center whitespace-nowrap">Energized Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((it, idx) => (
                            <tr
                                key={`${it.ApplicationNo || ""}-${idx}`}
                                className={idx % 2 === 0 ? "bg-white hover:bg-gray-50" : "bg-gray-50 hover:bg-gray-100"}
                            >
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{it.DeptId || ""}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-left whitespace-nowrap">{it.ApplicationNo || ""}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-left">{it.Name || ""}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.SubmitDate)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.AppointmentDate)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.EtimateDt)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.ApprovedDate)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.Piv2ConfirmedDate)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.AllocatedDate)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.FinishedDate)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-left whitespace-nowrap">{it.ProjectNo || ""}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.PrjAssDt)}</td>
                                <td className="border border-gray-300 px-2 py-1.5 text-center whitespace-nowrap">{formatDate(it.EngizedDate)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const AreaWiseSmcProgressReport: React.FC = () => {
    const { user } = useUser();
    const epfNo = user?.Userno || "";
    const maroon = "text-[#7A0000]";

    const today = new Date().toISOString().split("T")[0];
    const [fromDate, setFromDate] = useState<string>(today.slice(0, 8) + "01");
    const [toDate, setToDate] = useState<string>(today);

    const [selectedCompany, setSelectedCompany] = useState<{ id: string; name: string } | null>(null);
    const [reportData, setReportData] = useState<AreaWiseSmcProgressItem[]>([]);
    const [reportLoading, setReportLoading] = useState<boolean>(false);
    const [showReport, setShowReport] = useState<boolean>(false);

    const handleViewReport = async (company: { id: string; name: string }) => {
        if (!fromDate || !toDate) {
            toast.error("Please select both Date From and Date To.");
            return;
        }
        if (fromDate > toDate) {
            toast.error("Date From cannot be after Date To.");
            return;
        }

        setSelectedCompany(company);
        setShowReport(true);
        setReportLoading(true);
        setReportData([]);

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
            const formattedFrom = fromDate.replace(/-/g, "/");
            const formattedTo = toDate.replace(/-/g, "/");
            const url = `/misapi/api/areawisesmcprogress?compId=${encodeURIComponent(
                company.id
            )}&fromDate=${encodeURIComponent(formattedFrom)}&toDate=${encodeURIComponent(formattedTo)}`;

            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const json = await res.json();
            if (json.errorMessage) {
                throw new Error(json.errorMessage);
            }

            const items: AreaWiseSmcProgressItem[] = Array.isArray(json.data) ? json.data : [];
            if (items.length === 0) {
                toast.info("No records found for the selected Area and date range.");
                setShowReport(false);
                setSelectedCompany(null);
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
            setSelectedCompany(null);
        } finally {
            clearTimeout(timer);
            setReportLoading(false);
        }
    };

    const closeReport = () => {
        setShowReport(false);
        setReportData([]);
        setSelectedCompany(null);
        setReportLoading(false);
    };

    return (
        <div
            className="max-w-[95%] mx-auto p-6 bg-white rounded-lg shadow-md text-sm md:text-base relative ml-16 mt-8"
            style={{ marginLeft: "2rem" }}
        >
            <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Area wise SMC Progress Report</h2>

            {/* Date Range Filters */}
            <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end max-w-xl">
                    <div className="flex flex-col gap-1">
                        <label className={`text-xs font-bold ${maroon}`}>Date From :</label>
                        <input
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className={`text-xs font-bold ${maroon}`}>Date To :</label>
                        <input
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="px-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm"
                        />
                    </div>
                </div>
            </div>

            {/* Unit (Area) List */}
            <div className="mt-6">
                <ReusableCompanyList
                    fetchItems={useCallback(async () => {
                        if (!epfNo) {
                            toast.error("No EPF number available.");
                            return [];
                        }
                        try {
                            const res = await fetch(`/misapi/api/incomeexpenditure/Usercompanies/${epfNo}/50`);
                            if (!res.ok) throw new Error(`HTTP ${res.status}`);
                            const txt = await res.text();
                            const parsed = JSON.parse(txt);
                            const raw = Array.isArray(parsed) ? parsed : parsed.data || [];
                            return raw.map((c: any) => ({
                                id: c.CompId,
                                name: c.CompName,
                            }));
                        } catch (e: any) {
                            toast.error(e.message || "Failed to load areas");
                            return [];
                        }
                    }, [epfNo])}
                    onViewItem={(company: { id: string; name: string }) => handleViewReport(company)}
                    idColumnTitle="Unit (Area)"
                    nameColumnTitle="Area Name"
                    loadingMessage="Loading areas..."
                    emptyMessage="No areas available for selection."
                />
            </div>

            {/* ────── REPORT MODAL ────── */}
            {showReport && selectedCompany && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
                    <div className="relative bg-white w-[95vw] sm:w-[90vw] md:w-[85vw] lg:w-[80vw] xl:w-[75vw] max-w-7xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 lg:mt-40 lg:ml-64 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
                        {reportLoading && (
                            <div className="bg-white/95 z-50 flex flex-col items-center justify-center gap-4 min-h-[300px]">
                                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
                                <p className="text-sm text-gray-600">Fetching area wise SMC progress from server</p>
                            </div>
                        )}
                        {!reportLoading && reportData.length > 0 && (
                            <AreaWiseSmcProgressTable
                                data={reportData}
                                fromDate={fromDate}
                                toDate={toDate}
                                compId={selectedCompany.id}
                                compName={selectedCompany.name}
                                onClose={closeReport}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AreaWiseSmcProgressReport;
