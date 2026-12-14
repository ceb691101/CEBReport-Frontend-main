// EstimateStatusChange.tsx
// ASD Error Fix - SMC: set the STATUS of one estimate in DASHBOARD and PCESTHTT,
// and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type EstimateStatusChangeResult = {
  AsdFixId: number;
  AsdNo: number;
  EstimateNo: string;
  Status: string;
  DashboardRowsUpdated: number;
  PcesthttRowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const rows = (n: number) => `${n} row${n === 1 ? "" : "s"}`;

const EstimateStatusChange: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [status, setStatus] = useState("");
  const [estimateNo, setEstimateNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<EstimateStatusChangeResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!status.trim()) return "Enter the status.";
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
      const result = await postAsdFix<EstimateStatusChangeResult>("estimatestatuschange", {
        asdNo: asdNo.trim(),
        status: status.trim(),
        estimateNo: estimateNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Estimate ${result.EstimateNo} set to status ${result.Status}: PCESTHTT ${rows(result.PcesthttRowsUpdated)}, DASHBOARD ${rows(result.DashboardRowsUpdated)}.`
      );
      setEstimateNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The estimate status could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setStatus("");
    setEstimateNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Estimate Status Change</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="estimate-status-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="estimate-status-asd-no"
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
            <label htmlFor="estimate-status-status" className={labelClass}>Status</label>
            <input
              id="estimate-status-status"
              type="text"
              maxLength={30}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="estimate-status-estimate-no" className={labelClass}>Estimate No</label>
            <input
              id="estimate-status-estimate-no"
              type="text"
              maxLength={30}
              value={estimateNo}
              onChange={(e) => setEstimateNo(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Sets the estimate's status in both DASHBOARD and PCESTHTT.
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
            ASD No. {lastResult.AsdNo}: estimate {lastResult.EstimateNo} set to status {lastResult.Status} in PCESTHTT
            ({rows(lastResult.PcesthttRowsUpdated)}) and DASHBOARD ({rows(lastResult.DashboardRowsUpdated)}), by EPF {lastResult.PfNo}.
          </p>
          {lastResult.DashboardRowsUpdated === 0 && (
            <p className="mt-1 text-amber-800">No DASHBOARD row was found for this estimate, so only PCESTHTT changed.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default EstimateStatusChange;
