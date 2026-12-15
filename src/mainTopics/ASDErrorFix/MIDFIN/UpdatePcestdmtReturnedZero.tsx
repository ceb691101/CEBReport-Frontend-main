// UpdatePcestdmtReturnedZero.tsx
// ASD Error Fix - MIDFIN: set PCESTDMT.RETURNED_QTY and RETURNED_COST to 0 for one material
// (RES_CD) of one estimate, and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix, SUCCESS_TOAST, countOf } from "../asdFixShared";
import AsdFixSuccess from "../AsdFixSuccess";

type PcestdmtReturnedZeroResult = {
  AsdFixId: number;
  AsdNo: number;
  PreviousReturnedQty: string;
  PreviousReturnedCost: string;
  MaterialCode: string;
  EstimateNo: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdatePcestdmtReturnedZero: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [materialCode, setMaterialCode] = useState("");
  const [estimateNo, setEstimateNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<PcestdmtReturnedZeroResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!materialCode.trim()) return "Enter the material code.";
    if (!estimateNo.trim()) return "Enter the estimate number.";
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
      const result = await postAsdFix<PcestdmtReturnedZeroResult>("pcestdmtreturnedzero", {
        asdNo: asdNo.trim(),
        materialCode: materialCode.trim(),
        estimateNo: estimateNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(SUCCESS_TOAST);
      setMaterialCode("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PCESTDMT could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setMaterialCode("");
    setEstimateNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update PCESTDMT Table (Set Returned Qty = 0 &amp; Returned Cost = 0)</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pcestdmt-returned-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="pcestdmt-returned-asd-no"
              required
              aria-required="true"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={asdNo}
              onChange={(e) => setAsdNo(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="pcestdmt-returned-mat-cd" className={labelClass}>Material Code</label>
            <input
              id="pcestdmt-returned-mat-cd"
              type="text"
              maxLength={30}
              value={materialCode}
              onChange={(e) => setMaterialCode(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="pcestdmt-returned-estimate-no" className={labelClass}>Estimate No</label>
            <input
              id="pcestdmt-returned-estimate-no"
              type="text"
              maxLength={30}
              value={estimateNo}
              onChange={(e) => setEstimateNo(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Sets the returned quantity and returned cost of this material on the estimate to 0 in PCESTDMT.
        </p>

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
        <AsdFixSuccess
          message={`The returned quantity and cost of material ${lastResult.MaterialCode} on estimate ${lastResult.EstimateNo} have been set to 0.`}
          changes={[
            { label: "Returned Qty", previous: lastResult.PreviousReturnedQty, value: "0" },
            { label: "Returned Cost", previous: lastResult.PreviousReturnedCost, value: "0" },
          ]}
          summary={[`${countOf(lastResult.RowsUpdated, "estimate detail record")} updated successfully.`]}
        />
      )}
    </div>
  );
};

export default UpdatePcestdmtReturnedZero;
