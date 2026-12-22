import { Download, Printer, X, RotateCcw, Eye, Search } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";

type Branch = { DeptId: string; DeptName: string };
type Options = { funds: string[]; supervisors: string[]; districts: string[] };
type Job = {
  FundId: string;
  FileNo: string;
  ProjectNo: string;
  Decrp: string;
  CPercentage: number;
  District: string;
  CompDate: string | null;
  SupBy: string;
  CctName: string;
};
type Group = { es: string; rows: string[][] };
type Report = { branch: string; district: string; groups: Group[] };
const PAGE_SIZE = 9;

const title = "Jobs Pending Handover to Area Engineer";
const endpoint = "/misapi/api/jobspendinghandover?";
const columns = ["No", "Fund Id", "File No", "Job No", "Scheme Name", "Progress", "District", "Date of Completed"];
const ALL = "";
const emptyOptions: Options = { funds: [], supervisors: [], districts: [] };

async function request(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { credentials: "include", headers: { Accept: "application/json" }, signal });
  if (!response.ok) throw new Error("Report request failed");
  const json = await response.json();
  if (json.errorMessage) throw new Error(json.errorMessage);
  return json.data ?? json;
}

function makeReport(jobs: Job[], branch: Branch, district: string): Report {
  const groups = new Map<string, Group>();
  for (const job of jobs) {
    const es = job.SupBy;
    if (!groups.has(es)) groups.set(es, { es, rows: [] });
    const rows = groups.get(es)!.rows;
    rows.push([String(rows.length + 1), job.FundId, job.FileNo, job.ProjectNo || "",
      job.Decrp, Number(job.CPercentage).toFixed(2), job.District, job.CompDate || ""]);
  }
  return {
    branch: branch.DeptId + " - " + (jobs[0].CctName || branch.DeptName),
    district: district || "All District",
    groups: Array.from(groups.values()),
  };
}

async function exportPdf(report: Report) {
  const { jsPDF } = await import("jspdf");
  const { autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  report.groups.forEach(({ es, rows }, i) => {
    if (i) doc.addPage();
    autoTable(doc, {
      startY: 36,
      margin: { top: 36, left: 7, right: 7, bottom: 10 },
      theme: "grid",
      styles: { font: "helvetica", fontSize: 7, cellPadding: 0.8, textColor: 0, lineColor: 145 },
      headStyles: { fillColor: 255, textColor: 0, lineColor: 0, lineWidth: 0.2 },
      columnStyles: Object.fromEntries([7, 17, 32, 30, 42, 15, 25, 28].map((cellWidth, j) => [j, { cellWidth }])),
      head: [columns, [{ content: "ES :     " + es, colSpan: 8, styles: { fontSize: 10 } }]],
      body: rows,
      rowPageBreak: "avoid",
      willDrawPage: () => {
        doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(0);
        doc.text(title, 105, 15, { align: "center" });
        const half = doc.getTextWidth(title) / 2;
        doc.line(105 - half, 16.5, 105 + half, 16.5);
        doc.setFont("helvetica", "normal").setFontSize(11);
        doc.text("Branch : " + report.branch, 7, 25);
        doc.text("District : " + report.district, 7, 33);
      },
    });
  });
  doc.save(title + ".pdf");
}

async function exportSheet(report: Report, csv: boolean) {
  const XLSX = await import("xlsx");
  const values = [[title], ["Branch", report.branch], ["District", report.district], columns];
  for (const group of report.groups) {
    values.push(["ES", group.es]);
    for (const row of group.rows) values.push(row);
  }
  const sheet = XLSX.utils.aoa_to_sheet(csv ? values.map(row =>
    row.map(cell => /^\s*[=+@-]/.test(cell) ? "'" + cell : cell)) : values);
  sheet["!cols"] = [12, 16, 25, 25, 55, 12, 22, 22].map(wch => ({ wch }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Pending handover");
  XLSX.writeFile(book, title + (csv ? ".csv" : ".xlsx"));
}

const parseList = (response: any): any[] => {
  if (Array.isArray(response)) return response;
  for (const k of ["data", "result", "departments", "Data"]) {
    if (response?.[k] && Array.isArray(response[k])) return response[k];
  }
  return [];
};

export default function JobsPendingHandoverReport() {
  const { user } = useUser();
  const epfNo = user?.Userno;
  const roleId = user?.RoleId;
  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
  const inputCls =
    "pl-3 pr-3 py-1.5 rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100";

  const [departments, setDepartments] = useState<Branch[]>([]);

  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);
  const [deptLoading, setDeptLoading] = useState(true);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [selectedDept, setSelectedDept] = useState<Branch | null>(null);

  const [fundIds, setFundIds] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [fundId, setFundId] = useState("");
  const [district, setDistrict] = useState("");
  const [es, setEs] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [report, setReport] = useState<Report>();

  useEffect(() => {
    setSelectedDept(null);
    setDepartments([]);
    setReport(undefined);
    if (!epfNo) {
      setDeptLoading(false);
      setDeptError("No EPF number available.");
      return;
    }
    const controller = new AbortController();
    setDeptLoading(true);
    setDeptError(null);
    request("/misapi/api/incomeexpenditure/departments/" + encodeURIComponent(epfNo), controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setDepartments(parseList(data).map(d => ({
          DeptId: String(d.DeptId ?? d.deptId ?? "").trim(),
          DeptName: String(d.DeptName ?? d.deptName ?? "").trim(),
        })));
      })
      .catch(() => { if (!controller.signal.aborted) setDeptError("Unable to load cost centers."); })
      .finally(() => { if (!controller.signal.aborted) setDeptLoading(false); });
    return () => controller.abort();
  }, [epfNo]);

  useEffect(() => {
    const controller = new AbortController();
    const base = "/misapi/api/constructioncompleted/lookups/";
    function load(path: string, save: (values: string[]) => void) {
      request(base + path, controller.signal)
        .then(data => {
          if (!controller.signal.aborted) save(parseList(data).map(v => String(v).trim()).filter(Boolean));
        })
        .catch(() => { if (!controller.signal.aborted) save([]); });
    }
    load("fundids", setFundIds);
    setDistricts([]);
    if (roleId) load("districts/" + encodeURIComponent(roleId), setDistricts);
    return () => controller.abort();
  }, [roleId]);

  useEffect(() => {
    setOptions(emptyOptions);
    setEs("");
    if (!selectedDept) {
      setLookupLoading(false);
      return;
    }
    const controller = new AbortController();
    setLookupLoading(true);
    request(endpoint + new URLSearchParams({ costctr: selectedDept.DeptId, options: "true" }), controller.signal)
      .then(data => { if (!controller.signal.aborted) setOptions(data); })
      .catch(() => { if (!controller.signal.aborted) toast.error("Unable to load ES options."); })
      .finally(() => { if (!controller.signal.aborted) setLookupLoading(false); });
    return () => controller.abort();
  }, [selectedDept]);

  function clearAll() {
    setSelectedDept(null);
    setFundId("");
    setDistrict("");
    setEs("");
    setSearchId("");
    setSearchName("");
    setPage(1);
    setReport(undefined);
  }

  async function fetchReport() {
    if (!selectedDept) return;
    setReportLoading(true);
    try {
      const params = new URLSearchParams({ costctr: selectedDept.DeptId });
      if (fundId) params.set("fundId", fundId);
      if (district) params.set("district", district);
      if (es) params.set("es", es);
      const jobs: Job[] = await request(endpoint + params);
      if (!Array.isArray(jobs)) throw new Error("Unexpected report data");
      if (!jobs.length) return void toast.info("No jobs pending handover match these filters.");
      setReport(makeReport(jobs, selectedDept, district));
    } catch {
      toast.error("Unable to prepare the report. Please try again.");
    } finally {
      setReportLoading(false);
    }
  }

  function download(format: "PDF" | "Excel" | "CSV") {
    if (!report) return;
    const task = format === "PDF" ? exportPdf(report) : exportSheet(report, format === "CSV");
    task.catch(() => toast.error("Unable to export " + format));
  }

  const filtered = departments.filter(d =>
    d.DeptId.toLowerCase().includes(searchId.toLowerCase()) &&
    d.DeptName.toLowerCase().includes(searchName.toLowerCase())
  );
  useEffect(() => setPage(1), [searchId, searchName, departments]);
  const esList = options.supervisors;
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

      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>{title}</h2>
      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="flex flex-col md:flex-row flex-wrap gap-4 md:items-end">
          <Select label="Fund ID" value={fundId} onChange={setFundId} options={fundIds.length ? fundIds : options.funds} allLabel="All Funds" width="md:w-36" />
          <Select label="District" value={district} onChange={setDistrict} options={districts.length ? districts : options.districts} allLabel="All District" />
          <Select label="ES" value={es} onChange={setEs} options={esList} allLabel={selectedDept ? "All ES" : "Select cost center first"} disabled={!selectedDept || lookupLoading} width="md:w-56" />
          <button
            onClick={fetchReport}
            disabled={!selectedDept || lookupLoading || reportLoading}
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
          <p className="text-xs text-gray-500 mb-2">Click a cost center to select it (this loads the ES list), then click View.</p>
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
                      tabIndex={0}
                      aria-selected={selectedDept?.DeptId === dept.DeptId}
                      onKeyDown={e => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedDept(dept);
                        }
                      }}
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


      {!deptLoading && !deptError && !filtered.length && <p>No matching cost centers.</p>}
      {(reportLoading || report) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 print:static print:inset-auto print:p-0 print:bg-white">
          <div className="relative bg-white w-[95vw] max-w-[95vw] lg:ml-64 rounded-2xl shadow-2xl border border-gray-200 overflow-hidden mt-20 md:mt-32 mx-auto print:relative print:w-full print:max-w-none print:rounded-none print:shadow-none print:border-none print:overflow-visible">
            {reportLoading && (
              <div className="relative bg-white/95 z-50 flex flex-col items-center justify-center gap-4 py-16">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#7A0000]"></div>
                <p className="text-xl font-bold text-[#7A0000]">Loading Report...</p>
              </div>
            )}
            {!reportLoading && report && (
              <div className="p-3 max-h-[75vh] overflow-y-auto print:p-0 print:max-h-none print:overflow-visible">
                <div className="flex justify-end flex-wrap gap-3 mb-4 print:hidden">
                  <button onClick={() => download("CSV")} className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50"><Download className="w-4 h-4" /> CSV</button>
                  <button onClick={() => download("Excel")} className="flex items-center gap-1 px-3 py-1.5 border border-emerald-400 text-emerald-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-emerald-50"><Download className="w-4 h-4" /> Excel</button>
                  <button onClick={() => download("PDF")} className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50"><Printer className="w-4 h-4" /> PDF</button>
                  <button onClick={() => setReport(undefined)} className="flex items-center gap-1 px-3 py-1.5 border border-red-400 text-red-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-red-50"><X className="w-4 h-4" /> Close</button>
                </div>

                <h2 className="text-base font-bold mb-3 inline-block border-b-2 border-black whitespace-pre">{title}</h2>

                <div className="text-sm mb-1"><strong>Branch</strong> : {report.branch}</div>
                <div className="text-sm mb-3">District : {report.district}</div>
                <div className="overflow-x-auto border border-gray-200">
                  <table className="w-full text-[11px] border-collapse min-w-[950px]">
                    <thead className="bg-gray-100">
                      <tr>{columns.map(col => <th className={th} key={col}>{col}</th>)}</tr>
                    </thead>
                    <tbody>
                      {report.groups.map(group => (
                        <Fragment key={group.es}>
                          <tr><th colSpan={8} className="bg-gray-100 border px-2 py-1 text-left text-sm">ES : {group.es}</th></tr>
                          {group.rows.map((row, i) => (
                            <tr key={i}>{row.map((value, j) => <td key={j} className="border border-gray-300 px-2 py-1 align-top">{value}</td>)}</tr>
                          ))}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
