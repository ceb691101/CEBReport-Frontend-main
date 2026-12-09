// UpdateInwrhmtmStatus.tsx
// ASD Error Fix: change INWRHMTM.STATUS for one material / cost center / warehouse / grade,
// and log the change in ASD_FIX.
// Cost center and warehouse are picked like the inventory reports: choose a cost center
// from the user's list, then its warehouses load into the Warehouse list.
import React, { useEffect, useState } from "react";
import { RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";

const STATUSES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const PAGE_SIZE = 9;

interface CostCentre {
  DeptId: string;
  DeptName: string;
}

type InwrhmtmStatusResult = {
  AsdFixId: number;
  AsdNo: number;
  MaterialCode: string;
  CostCenter: string;
  Warehouse: string;
  GradeCode: string;
  CurrentStatus: number;
  ChangeStatus: number;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

type FormState = {
  asdNo: string;
  currentStatus: string;
  changeStatus: string;
  materialCode: string;
  gradeCode: string;
};

const EMPTY_FORM: FormState = {
  asdNo: "",
  currentStatus: "",
  changeStatus: "",
  materialCode: "",
  gradeCode: "",
};

type Row = Record<string, unknown>;

// Same response shapes the inventory reports accept.
const parseApiResponse = (response: unknown): Row[] => {
  if (Array.isArray(response)) return response as Row[];
  if (response && typeof response === "object") {
    const r = response as Record<string, unknown>;
    for (const key of ["data", "result", "departments", "Data", "warehouses"]) {
      if (Array.isArray(r[key])) return r[key] as Row[];
    }
  }
  return [];
};

const str = (value: unknown): string => (value == null ? "" : String(value).trim());

const maroon = "text-[#7A0000]";
const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
const inputClass =
  "px-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100 disabled:text-gray-500";
const labelClass = `block text-xs font-bold ${maroon} mb-1`;

const UpdateInwrhmtmStatus: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<InwrhmtmStatusResult | null>(null);

  /* ── Cost center list ── */
  const [departments, setDepartments] = useState<CostCentre[]>([]);
  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);
  const [deptLoading, setDeptLoading] = useState(true);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [selectedDept, setSelectedDept] = useState<CostCentre | null>(null);

  /* ── Warehouses of the selected cost center ── */
  const [warehouses, setWarehouses] = useState<string[]>([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [warehouseLoading, setWarehouseLoading] = useState(false);

  const setField = (field: keyof FormState) => (value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  /* ────── Load the user's cost centers ────── */
  useEffect(() => {
    let cancelled = false;
    const fetchDepartments = async () => {
      if (!epfNo) {
        setDeptError("No EPF number available. Please login again.");
        setDeptLoading(false);
        return;
      }
      setDeptLoading(true);
      setDeptError(null);
      try {
        const res = await fetch(`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`, {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = parseApiResponse(await res.json());
        if (cancelled) return;
        setDepartments(
          rows
            .map((item) => ({ DeptId: str(item.DeptId ?? item.deptId), DeptName: str(item.DeptName ?? item.deptName) }))
            .filter((d) => d.DeptId)
        );
      } catch (e) {
        if (cancelled) return;
        const message = e instanceof Error ? e.message : String(e);
        const msg = message.includes("Failed to fetch")
          ? "Failed to connect to the server. Please check if the server is running."
          : `Failed to load cost centers: ${message}`;
        setDeptError(msg);
        toast.error(msg);
      } finally {
        if (!cancelled) setDeptLoading(false);
      }
    };
    void fetchDepartments();
    return () => {
      cancelled = true;
    };
  }, [epfNo]);

  /* ────── Load warehouses when a cost center is selected ────── */
  useEffect(() => {
    let cancelled = false;
    setWarehouses([]);
    setSelectedWarehouse("");
    if (!selectedDept || !epfNo) return;

    const fetchWarehouses = async () => {
      setWarehouseLoading(true);
      try {
        const url = `/misapi/api/inventoryaverageconsumption/warehouses/${encodeURIComponent(
          epfNo
        )}?costCenterId=${encodeURIComponent(selectedDept.DeptId)}&t=${Date.now()}`;
        const res = await fetch(url, {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = parseApiResponse(await res.json());
        if (cancelled) return;
        const codes = Array.from(
          new Set(
            rows
              .filter((item) => {
                const cc = str(item.CostCenterId);
                return !cc || cc === selectedDept.DeptId;
              })
              .map((item) => str(item.WarehouseCode))
              .filter(Boolean)
          )
        );
        setWarehouses(codes);
        if (codes.length === 0) {
          toast.warn(`No warehouses found for cost center ${selectedDept.DeptId}.`);
        } else if (codes.length === 1) {
          setSelectedWarehouse(codes[0]);
        }
      } catch (e) {
        if (cancelled) return;
        const message = e instanceof Error ? e.message : String(e);
        toast.error(
          message.includes("Failed to fetch")
            ? "Failed to connect to the server while loading warehouses."
            : `Failed to load warehouses: ${message}`
        );
      } finally {
        if (!cancelled) setWarehouseLoading(false);
      }
    };
    void fetchWarehouses();
    return () => {
      cancelled = true;
    };
  }, [selectedDept, epfNo]);

  const filtered = departments.filter(
    (d) =>
      (!searchId || d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
      (!searchName || d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const validate = (): string | null => {
    if (!/^\d{1,6}$/.test(form.asdNo.trim()) || Number(form.asdNo) < 1)
      return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!form.materialCode.trim()) return "Enter the material code.";
    if (!selectedDept) return "Select a cost center from the list.";
    if (!selectedWarehouse) return "Select a warehouse.";
    if (!form.gradeCode.trim()) return "Enter the grade code.";
    if (form.currentStatus === "") return "Select the current status (0 to 9).";
    if (form.changeStatus === "") return "Select the new status (0 to 9).";
    if (form.currentStatus === form.changeStatus) return "Change Status is the same as Current Status.";
    if (!epfNo) return "Your EPF number is missing. Sign in again and retry.";
    return null;
  };

  const handleUpdate = async () => {
    const problem = validate();
    if (problem || !selectedDept) {
      toast.error(problem);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/misapi/api/asdfix/inwrhmtmstatus", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          asdNo: form.asdNo.trim(),
          changeStatus: form.changeStatus,
          currentStatus: form.currentStatus,
          materialCode: form.materialCode.trim(),
          costCenter: selectedDept.DeptId,
          warehouse: selectedWarehouse,
          gradeCode: form.gradeCode.trim(),
          epfNo,
        }),
      });

      let json: { data?: InwrhmtmStatusResult | null; errorMessage?: string | null } | null = null;
      try {
        json = await res.json();
      } catch {
        // handled below
      }

      if (!res.ok || !json) {
        throw new Error(json?.errorMessage || `The server returned an error (${res.status}). Nothing was changed.`);
      }
      if (json.errorMessage || !json.data) {
        throw new Error(json.errorMessage || "The status could not be changed.");
      }

      setLastResult(json.data);
      toast.success(
        `Status updated: ${json.data.RowsUpdated} row(s) in INWRHMTM changed from ${json.data.CurrentStatus} to ${json.data.ChangeStatus}.`
      );
      setForm((prev) => ({ ...prev, currentStatus: "", changeStatus: "" }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The status could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setForm(EMPTY_FORM);
    setSelectedDept(null);
    setSearchId("");
    setSearchName("");
    setPage(1);
    setLastResult(null);
  };

  const statusField = (id: string, label: string, field: keyof FormState) => (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <select id={id} value={form[field]} onChange={(e) => setField(field)(e.target.value)} className={inputClass}>
        <option value="">Select status</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update INWRHMTM Table Status</h2>

      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label htmlFor="inwrhmtm-asd-no" className={labelClass}>ASD No.</label>
            <input
              id="inwrhmtm-asd-no"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={form.asdNo}
              onChange={(e) => setField("asdNo")(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="inwrhmtm-mat-cd" className={labelClass}>Material Code</label>
            <input
              id="inwrhmtm-mat-cd"
              type="text"
              maxLength={30}
              value={form.materialCode}
              onChange={(e) => setField("materialCode")(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="inwrhmtm-dept-id" className={labelClass}>Cost Center</label>
            <input
              id="inwrhmtm-dept-id"
              type="text"
              readOnly
              value={selectedDept ? `${selectedDept.DeptId} - ${selectedDept.DeptName}` : ""}
              placeholder="Select from the list below"
              className={`${inputClass} bg-gray-100 cursor-default`}
            />
          </div>
          <div>
            <label htmlFor="inwrhmtm-wrh-cd" className={labelClass}>Warehouse</label>
            <select
              id="inwrhmtm-wrh-cd"
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(e.target.value)}
              disabled={!selectedDept || warehouseLoading}
              className={inputClass}
            >
              <option value="">
                {!selectedDept ? "Select a cost center first" : warehouseLoading ? "Loading…" : "Select Warehouse"}
              </option>
              {warehouses.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="inwrhmtm-grade-cd" className={labelClass}>Grade Code</label>
            <input
              id="inwrhmtm-grade-cd"
              type="text"
              maxLength={30}
              value={form.gradeCode}
              onChange={(e) => setField("gradeCode")(e.target.value.toUpperCase())}
              className={inputClass}
            />
          </div>
          {statusField("inwrhmtm-current-status", "Current Status", "currentStatus")}
          {statusField("inwrhmtm-change-status", "Change Status", "changeStatus")}
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={handleClear}
            disabled={saving}
            className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm disabled:opacity-50"
          >
            <X className="w-3 h-3" /> Clear
          </button>
          <button
            type="button"
            onClick={handleUpdate}
            disabled={saving || !selectedDept || !selectedWarehouse || warehouseLoading}
            className={`flex items-center justify-center gap-1 px-4 py-1.5 rounded-md text-sm font-medium text-white shadow disabled:opacity-50 disabled:cursor-not-allowed ${maroonGrad} hover:brightness-110`}
          >
            <RefreshCw className={`w-4 h-4 ${saving ? "animate-spin" : ""}`} />
            {saving ? "Updating…" : "Update"}
          </button>
        </div>
      </div>

      {lastResult && (
        <div className="mb-4 p-4 rounded-lg border border-green-300 bg-green-50 text-green-900">
          <p className="font-semibold mb-1">Last update saved (log ID {lastResult.AsdFixId})</p>
          <p>
            ASD No. {lastResult.AsdNo}: material {lastResult.MaterialCode}, cost center {lastResult.CostCenter},
            warehouse {lastResult.Warehouse}, grade {lastResult.GradeCode} changed from status{" "}
            {lastResult.CurrentStatus} to {lastResult.ChangeStatus} ({lastResult.RowsUpdated} row
            {lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF {lastResult.PfNo}.
          </p>
        </div>
      )}

      {/* ────── Cost Center List ────── */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchId}
            placeholder="Search by ID"
            aria-label="Search cost centers by ID"
            onChange={(e) => {
              setSearchId(e.target.value);
              setPage(1);
            }}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
          />
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchName}
            placeholder="Search by Name"
            aria-label="Search cost centers by name"
            onChange={(e) => {
              setSearchName(e.target.value);
              setPage(1);
            }}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
          />
        </div>
        {(searchId || searchName) && (
          <button
            type="button"
            onClick={() => {
              setSearchId("");
              setSearchName("");
              setPage(1);
            }}
            className="flex items-center gap-1 px-3 py-1.5 border rounded bg-gray-100 hover:bg-gray-200 text-xs"
          >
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

      {!deptLoading && !deptError && filtered.length === 0 && (
        <p className="text-sm text-gray-500 py-6 text-center">
          {departments.length === 0 ? "No cost centers are available for your account." : "No cost centers match your search."}
        </p>
      )}

      {!deptLoading && !deptError && filtered.length > 0 && (
        <>
          <p className="text-xs text-gray-500 mb-2">Select a cost center below to load its warehouse list.</p>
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
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-gray-600">
              Page {page} of {pageCount}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              disabled={page >= pageCount}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default UpdateInwrhmtmStatus;
