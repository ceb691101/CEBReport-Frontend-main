// UpdateCategoryCode.tsx
// ASD Error Fix - SMC: set PCESTHTT.CAT_CD for one estimate, and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type UpdateCategoryCodeResult = {
  AsdFixId: number;
  AsdNo: number;
  EstimateNo: string;
  CategoryCode: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdateCategoryCode: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [categoryCode, setCategoryCode] = useState("");
  const [estimateNo, setEstimateNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<UpdateCategoryCodeResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!categoryCode.trim()) return "Enter the category code.";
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
      const result = await postAsdFix<UpdateCategoryCodeResult>("updatecategorycode", {
        asdNo: asdNo.trim(),
        categoryCode: categoryCode.trim(),
        estimateNo: estimateNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(`Estimate ${result.EstimateNo} set to category code ${result.CategoryCode}.`);
      setEstimateNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The category code could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setCategoryCode("");
    setEstimateNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update Category Code</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="category-code-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="category-code-asd-no"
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
            <label htmlFor="category-code-cat-cd" className={labelClass}>Category Code</label>
            <input
              id="category-code-cat-cd"
              type="text"
              maxLength={30}
              value={categoryCode}
              onChange={(e) => setCategoryCode(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="category-code-estimate-no" className={labelClass}>Estimate No</label>
            <input
              id="category-code-estimate-no"
              type="text"
              maxLength={30}
              value={estimateNo}
              onChange={(e) => setEstimateNo(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Sets the estimate's category code in PCESTHTT.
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
        <div className="mt-4 p-4 rounded-lg border border-green-300 bg-green-50 text-green-900">
          <p className="font-semibold mb-1">Last update saved (log ID {lastResult.AsdFixId})</p>
          <p>
            ASD No. {lastResult.AsdNo}: estimate {lastResult.EstimateNo} set to category code {lastResult.CategoryCode}
            {" "}({lastResult.RowsUpdated} row{lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default UpdateCategoryCode;
