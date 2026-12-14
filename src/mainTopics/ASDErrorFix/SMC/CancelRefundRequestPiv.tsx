// CancelRefundRequestPiv.tsx
// ASD Error Fix SMC: cancel a PIV refund request. Sets PIV_DETAIL.STATUS from 'FR' back to 'P'
// and deletes the PIV's PIV_REFUND rows, and logs the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type CancelRefundRequestPivResult = {
  AsdFixId: number;
  AsdNo: number;
  PivNo: string;
  DetailRowsUpdated: number;
  RefundRowsDeleted: number;
  PfNo: string;
  UserId: string;
};

const rows = (n: number) => `${n} row${n === 1 ? "" : "s"}`;

const CancelRefundRequestPiv: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [pivNo, setPivNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<CancelRefundRequestPivResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!pivNo.trim()) return "Enter the PIV number.";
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
      const result = await postAsdFix<CancelRefundRequestPivResult>("cancelrefundrequestpiv", {
        asdNo: asdNo.trim(),
        pivNo: pivNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Refund request cancelled for PIV ${result.PivNo}: PIV_DETAIL ${rows(result.DetailRowsUpdated)} set to P, PIV_REFUND ${rows(result.RefundRowsDeleted)} deleted.`
      );
      setPivNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The refund request could not be cancelled.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setPivNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Cancel Refund Request PIV</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="cancel-refund-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="cancel-refund-asd-no"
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
            <label htmlFor="cancel-refund-piv-no" className={labelClass}>PIV No</label>
            <input
              id="cancel-refund-piv-no"
              type="text"
              maxLength={30}
              value={pivNo}
              onChange={(e) => setPivNo(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Sets the PIV back from status FR to P and deletes its refund request records.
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
            ASD No. {lastResult.AsdNo}: PIV {lastResult.PivNo} set back to status P ({rows(lastResult.DetailRowsUpdated)}) and
            {" "}{rows(lastResult.RefundRowsDeleted)} deleted from PIV_REFUND, by EPF {lastResult.PfNo}.
          </p>
          {lastResult.RefundRowsDeleted === 0 && (
            <p className="mt-1 text-amber-800">No PIV_REFUND row was found for this PIV, so only PIV_DETAIL changed.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default CancelRefundRequestPiv;
