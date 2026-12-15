// UpdateQtyOnHandInwrhmtm.tsx
// ASD Error Fix: set INWRHMTM.QTY_ON_HAND = 1 and QTY_ALOCATD = 0 for one
// material / CSC No. (DEPT_ID) / grade / warehouse, and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";

type UpdateQtyOnHandResult = {
  AsdFixId: number;
  AsdNo: number;
  MaterialCode: string;
  DeptId: string;
  GradeCode: string;
  WarehouseCode: string;
  PreviousQtyOnHand: number | null;
  PreviousQtyAllocated: number | null;
  QtyOnHand: number;
  QtyAllocated: number;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

// A value that was NULL in the database is shown as "Not set"; 0 is shown as "0".
const formatQty = (value: number | null | undefined): string =>
  value === null || value === undefined ? "Not set" : String(value);

const maroon = "text-[#7A0000]";
const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
const inputClass =
  "px-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";
const labelClass = `block text-xs font-bold ${maroon} mb-1`;

const UpdateQtyOnHandInwrhmtm: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [materialCode, setMaterialCode] = useState("");
  const [deptId, setDeptId] = useState("");
  const [gradeCode, setGradeCode] = useState("");
  const [warehouseCode, setWarehouseCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<UpdateQtyOnHandResult | null>(null);

  const validate = (): string | null => {
    if (!/^\d{1,6}$/.test(asdNo.trim()) || Number(asdNo) < 1) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!materialCode.trim()) return "Enter the material code.";
    if (!deptId.trim()) return "Enter the CSC No.";
    if (!gradeCode.trim()) return "Enter the grade code.";
    if (!warehouseCode.trim()) return "Enter the warehouse code.";
    if (!epfNo) return "Your EPF number is missing. Sign in again and retry.";
    return null;
  };

  const handleUpdate = async () => {
    const problem = validate();
    if (problem) {
      toast.error(problem);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/misapi/api/asdfix/inwrhmtmqtyonhand", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          asdNo: asdNo.trim(),
          materialCode: materialCode.trim(),
          deptId: deptId.trim(),
          gradeCode: gradeCode.trim(),
          warehouseCode: warehouseCode.trim(),
          epfNo,
        }),
      });

      let json: { data?: UpdateQtyOnHandResult | null; errorMessage?: string | null; errorDetails?: string } | null = null;
      try {
        json = await res.json();
      } catch {
        // handled below
      }

      if (!res.ok || !json) {
        throw new Error(json?.errorMessage || `The server returned an error (${res.status}). Nothing was changed.`);
      }
      if (json.errorMessage || !json.data) {
        throw new Error(json.errorMessage || "The quantity on hand could not be updated.");
      }

      setLastResult(json.data);
      toast.success("Update completed successfully!");
      setMaterialCode("");
      setDeptId("");
      setGradeCode("");
      setWarehouseCode("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The quantity on hand could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setMaterialCode("");
    setDeptId("");
    setGradeCode("");
    setWarehouseCode("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update Quantity on Hand in INWRHMTM</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <label htmlFor="qoh-asd-no" className={labelClass}>ASD No. <span className="text-red-600">*</span></label>
            <input
              id="qoh-asd-no"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={asdNo}
              onChange={(e) => setAsdNo(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="qoh-mat-cd" className={labelClass}>Material Code</label>
            <input
              id="qoh-mat-cd"
              type="text"
              maxLength={30}
              value={materialCode}
              onChange={(e) => setMaterialCode(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="qoh-dept-id" className={labelClass}>CSC No.</label>
            <input
              id="qoh-dept-id"
              type="text"
              maxLength={30}
              value={deptId}
              onChange={(e) => setDeptId(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="qoh-grade-cd" className={labelClass}>Grade Code</label>
            <input
              id="qoh-grade-cd"
              type="text"
              maxLength={30}
              value={gradeCode}
              onChange={(e) => setGradeCode(e.target.value.toUpperCase())}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="qoh-wrh-cd" className={labelClass}>Warehouse Code</label>
            <input
              id="qoh-wrh-cd"
              type="text"
              maxLength={30}
              value={warehouseCode}
              onChange={(e) => setWarehouseCode(e.target.value)}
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
            disabled={saving}
            className={`flex items-center justify-center gap-1 px-4 py-1.5 rounded-md text-sm font-medium text-white shadow disabled:opacity-50 disabled:cursor-not-allowed ${maroonGrad} hover:brightness-110`}
          >
            <RefreshCw className={`w-4 h-4 ${saving ? "animate-spin" : ""}`} />
            {saving ? "Updating…" : "Update"}
          </button>
        </div>
      </div>

      {lastResult && (
        <div className="mt-4 p-4 rounded-lg border border-green-300 bg-green-50 text-green-900">
          <p className="font-semibold text-base mb-1">Update completed successfully!</p>
          <p className="mb-3">The quantity details have been updated successfully.</p>

          <p className="font-semibold mb-1">Changes made</p>
          <div className="overflow-x-auto rounded-md border border-green-300 bg-white mb-3">
            <table className="w-full text-left text-sm">
              <thead className="bg-green-100">
                <tr>
                  <th className="px-3 py-1.5 font-semibold">Description</th>
                  <th className="px-3 py-1.5 font-semibold">Previous value</th>
                  <th className="px-3 py-1.5 font-semibold">New value</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-green-200">
                  <td className="px-3 py-1.5">Quantity on Hand</td>
                  <td className="px-3 py-1.5">{formatQty(lastResult.PreviousQtyOnHand)}</td>
                  <td className="px-3 py-1.5">{formatQty(lastResult.QtyOnHand)}</td>
                </tr>
                <tr className="border-t border-green-200">
                  <td className="px-3 py-1.5">Allocated Quantity</td>
                  <td className="px-3 py-1.5">{formatQty(lastResult.PreviousQtyAllocated)}</td>
                  <td className="px-3 py-1.5">{formatQty(lastResult.QtyAllocated)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p>{lastResult.RowsUpdated} inventory record(s) updated successfully.</p>
        </div>
      )}
    </div>
  );
};

export default UpdateQtyOnHandInwrhmtm;
