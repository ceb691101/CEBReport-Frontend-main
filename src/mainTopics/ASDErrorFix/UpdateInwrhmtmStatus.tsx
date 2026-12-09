// UpdateInwrhmtmStatus.tsx
// ASD Error Fix: change INWRHMTM.STATUS for one material / cost center / warehouse / grade,
// and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import {
  STATUSES,
  inputClass,
  isValidAsdNo,
  labelClass,
  maroon,
  maroonGrad,
  postAsdFix,
  useCostCenterWarehouses,
} from "./asdFixShared";
import CostCenterList, { CostCenterWarehouseFields } from "./CostCenterList";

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

const UpdateInwrhmtmStatus: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<InwrhmtmStatusResult | null>(null);
  const [listKey, setListKey] = useState(0);
  const cc = useCostCenterWarehouses(epfNo);

  const setField = (field: keyof FormState) => (value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const validate = (): string | null => {
    if (!isValidAsdNo(form.asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!form.materialCode.trim()) return "Enter the material code.";
    if (!cc.selectedDept) return "Select a cost center from the list.";
    if (!cc.selectedWarehouse) return "Select a warehouse.";
    if (!form.gradeCode.trim()) return "Enter the grade code.";
    if (form.currentStatus === "") return "Select the current status (0 to 9).";
    if (form.changeStatus === "") return "Select the new status (0 to 9).";
    if (form.currentStatus === form.changeStatus) return "Change Status is the same as Current Status.";
    if (!epfNo) return "Your EPF number is missing. Sign in again and retry.";
    return null;
  };

  const handleUpdate = async () => {
    const problem = validate();
    if (problem || !cc.selectedDept) {
      toast.error(problem);
      return;
    }

    setSaving(true);
    try {
      const result = await postAsdFix<InwrhmtmStatusResult>("inwrhmtmstatus", {
        asdNo: form.asdNo.trim(),
        changeStatus: form.changeStatus,
        currentStatus: form.currentStatus,
        materialCode: form.materialCode.trim(),
        costCenter: cc.selectedDept.DeptId,
        warehouse: cc.selectedWarehouse,
        gradeCode: form.gradeCode.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Status updated: ${result.RowsUpdated} row(s) in INWRHMTM changed from ${result.CurrentStatus} to ${result.ChangeStatus}.`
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
    cc.setSelectedDept(null);
    setListKey((k) => k + 1); // resets the list's search and page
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
          <CostCenterWarehouseFields
            idPrefix="inwrhmtm"
            selectedDept={cc.selectedDept}
            warehouses={cc.warehouses}
            selectedWarehouse={cc.selectedWarehouse}
            onWarehouseChange={cc.setSelectedWarehouse}
            warehouseLoading={cc.warehouseLoading}
          />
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
            disabled={saving || !cc.selectedDept || !cc.selectedWarehouse || cc.warehouseLoading}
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

      <CostCenterList
        key={listKey}
        departments={cc.departments}
        loading={cc.deptLoading}
        error={cc.deptError}
        selected={cc.selectedDept}
        onSelect={cc.setSelectedDept}
      />
    </div>
  );
};

export default UpdateInwrhmtmStatus;
