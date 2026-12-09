// ChangeFifoWarehouseCode.tsx
// ASD Error Fix: set INISSDMT.WRH_CD for one document of a cost center, and log the
// change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../contexts/UserContext";
import {
  inputClass,
  isValidAsdNo,
  labelClass,
  maroon,
  maroonGrad,
  postAsdFix,
  useCostCenterWarehouses,
} from "./asdFixShared";
import CostCenterList, { CostCenterWarehouseFields } from "./CostCenterList";

type FifoWarehouseResult = {
  AsdFixId: number;
  AsdNo: number;
  CostCenter: string;
  Warehouse: string;
  DocumentNo: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const ChangeFifoWarehouseCode: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<FifoWarehouseResult | null>(null);
  const [listKey, setListKey] = useState(0);
  const cc = useCostCenterWarehouses(epfNo);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!cc.selectedDept) return "Select a cost center from the list.";
    if (!cc.selectedWarehouse) return "Select the new warehouse.";
    if (!documentNo.trim()) return "Enter the document number.";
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
      const result = await postAsdFix<FifoWarehouseResult>("fifowarehouse", {
        asdNo: asdNo.trim(),
        costCenter: cc.selectedDept.DeptId,
        warehouse: cc.selectedWarehouse,
        documentNo: documentNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Warehouse updated: ${result.RowsUpdated} row(s) of document ${result.DocumentNo} set to ${result.Warehouse}.`
      );
      setDocumentNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The warehouse could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setDocumentNo("");
    cc.setSelectedDept(null);
    setListKey((k) => k + 1); // resets the list's search and page
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Change FIFO Warehouse Code</h2>

      <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label htmlFor="fifo-wrh-asd-no" className={labelClass}>ASD No.</label>
            <input
              id="fifo-wrh-asd-no"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={asdNo}
              onChange={(e) => setAsdNo(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>
          <CostCenterWarehouseFields
            idPrefix="fifo-wrh"
            selectedDept={cc.selectedDept}
            warehouses={cc.warehouses}
            selectedWarehouse={cc.selectedWarehouse}
            onWarehouseChange={cc.setSelectedWarehouse}
            warehouseLoading={cc.warehouseLoading}
          />
          <div>
            <label htmlFor="fifo-wrh-doc-no" className={labelClass}>Document No</label>
            <input
              id="fifo-wrh-doc-no"
              type="text"
              maxLength={30}
              value={documentNo}
              onChange={(e) => setDocumentNo(e.target.value)}
              className={inputClass}
            />
          </div>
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
            ASD No. {lastResult.AsdNo}: document {lastResult.DocumentNo} in cost center {lastResult.CostCenter} moved
            to warehouse {lastResult.Warehouse} ({lastResult.RowsUpdated} row{lastResult.RowsUpdated === 1 ? "" : "s"}),
            by EPF {lastResult.PfNo}.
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

export default ChangeFifoWarehouseCode;
