// CancelReturnChequePiv.tsx
// ASD Error Fix SMC: cancel a return cheque on a PIV. Sets PIV_DETAIL.STATUS to 'Q' and clears
// PIV_PAYMENT.STATUS for the PIV, and logs the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type CancelReturnChequePivResult = {
  AsdFixId: number;
  AsdNo: number;
  PivNo: string;
  DetailRowsUpdated: number;
  PaymentRowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const rows = (n: number) => `${n} row${n === 1 ? "" : "s"}`;

const CancelReturnChequePiv: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [pivNo, setPivNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<CancelReturnChequePivResult | null>(null);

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
      const result = await postAsdFix<CancelReturnChequePivResult>("cancelreturnchequepiv", {
        asdNo: asdNo.trim(),
        pivNo: pivNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Return cheque cancelled for PIV ${result.PivNo}: PIV_DETAIL ${rows(result.DetailRowsUpdated)}, PIV_PAYMENT ${rows(result.PaymentRowsUpdated)}.`
      );
      setPivNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The return cheque could not be cancelled.");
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
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Cancel Return Cheque in PIV</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="piv-cheque-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="piv-cheque-asd-no"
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
            <label htmlFor="piv-cheque-piv-no" className={labelClass}>PIV No</label>
            <input
              id="piv-cheque-piv-no"
              type="text"
              maxLength={30}
              value={pivNo}
              onChange={(e) => setPivNo(e.target.value)}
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
          <p className="font-semibold mb-1">Last update saved (log ID {lastResult.AsdFixId})</p>
          <p>
            ASD No. {lastResult.AsdNo}: PIV {lastResult.PivNo}, PIV_DETAIL status set to Q (
            {rows(lastResult.DetailRowsUpdated)}) and PIV_PAYMENT status cleared ({rows(lastResult.PaymentRowsUpdated)}),
            by EPF {lastResult.PfNo}.
          </p>
          {lastResult.PaymentRowsUpdated === 0 && (
            <p className="mt-1 text-amber-800">No PIV_PAYMENT row was found for this PIV, so only PIV_DETAIL changed.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default CancelReturnChequePiv;
