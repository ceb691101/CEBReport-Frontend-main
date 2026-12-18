// DeleteJobNo.tsx
// ASD Error Fix - SMC: delete an estimate's job (PCESTHMT in status 22 and its PCESTDMT rows),
// clear APPLICATION_REFERENCE.PROJECTNO, set PCESTHTT back to status 33 with no project no,
// and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix, SUCCESS_TOAST, countOf } from "../asdFixShared";
import AsdFixSuccess from "../AsdFixSuccess";

type DeleteJobNoResult = {
  AsdFixId: number;
  AsdNo: number;
  DeletedJobNo: string;
  PreviousApplicationReferenceProjectNo: string;
  PreviousPcesthttStatus: string;
  PreviousPcesthttProjectNo: string;
  EstimateNo: string;
  PcesthmtRowsDeleted: number;
  PcestdmtRowsDeleted: number;
  ApplicationReferenceRowsUpdated: number;
  PcesthttRowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const DeleteJobNo: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [estimateNo, setEstimateNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<DeleteJobNoResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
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
      const result = await postAsdFix<DeleteJobNoResult>("deletejobno", {
        asdNo: asdNo.trim(),
        estimateNo: estimateNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(SUCCESS_TOAST);
      setEstimateNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The job no. could not be deleted.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setEstimateNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Delete Job No</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="delete-job-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="delete-job-asd-no"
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
            <label htmlFor="delete-job-estimate-no" className={labelClass}>Estimate No</label>
            <input
              id="delete-job-estimate-no"
              type="text"
              maxLength={30}
              value={estimateNo}
              onChange={(e) => setEstimateNo(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Deletes the estimate's job (PCESTHMT in status 22 and its PCESTDMT rows), clears the project no.
          in APPLICATION_REFERENCE, and sets PCESTHTT back to status 33 with no project no.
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
          message={`The job no. of estimate ${lastResult.EstimateNo} has been deleted, and the estimate is back at status 33.`}
          changes={[
            { label: "Job No (status 22)", previous: lastResult.DeletedJobNo, value: "Deleted" },
            { label: "Job details", previous: countOf(lastResult.PcestdmtRowsDeleted, "record"), value: "Deleted" },
            { label: "Project No in application reference", previous: lastResult.PreviousApplicationReferenceProjectNo, value: "Cleared" },
            { label: "Estimate Status", previous: lastResult.PreviousPcesthttStatus, value: "33" },
            { label: "Project No in estimate", previous: lastResult.PreviousPcesthttProjectNo, value: "Cleared" },
          ]}
          summary={[
            `${countOf(lastResult.PcesthmtRowsDeleted, "job record")} and ${countOf(lastResult.PcestdmtRowsDeleted, "job detail record")} deleted.`,
            `${countOf(lastResult.ApplicationReferenceRowsUpdated, "application reference record")} and ${countOf(lastResult.PcesthttRowsUpdated, "estimate record")} updated successfully.`,
          ]}
        />
      )}
    </div>
  );
};

export default DeleteJobNo;
