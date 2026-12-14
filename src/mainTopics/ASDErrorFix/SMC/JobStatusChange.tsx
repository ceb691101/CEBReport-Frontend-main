// JobStatusChange.tsx
// ASD Error Fix - SMC: set a job's STATUS to 57 in PCESTHMT (by project no) and DASHBOARD
// (by job no), and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type JobStatusChangeResult = {
  AsdFixId: number;
  AsdNo: number;
  ProjectNo: string;
  Status: number;
  PcesthmtRowsUpdated: number;
  DashboardRowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const rows = (n: number) => `${n} row${n === 1 ? "" : "s"}`;

const JobStatusChange: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [projectNo, setProjectNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<JobStatusChangeResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!projectNo.trim()) return "Enter the project number.";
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
      const result = await postAsdFix<JobStatusChangeResult>("jobstatuschange", {
        asdNo: asdNo.trim(),
        projectNo: projectNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Job ${result.ProjectNo} set to status ${result.Status}: PCESTHMT ${rows(result.PcesthmtRowsUpdated)}, DASHBOARD ${rows(result.DashboardRowsUpdated)}.`
      );
      setProjectNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The job status could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setProjectNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Job Status Change</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="job-status-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="job-status-asd-no"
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
            <label htmlFor="job-status-project-no" className={labelClass}>Project No</label>
            <input
              id="job-status-project-no"
              type="text"
              maxLength={30}
              value={projectNo}
              onChange={(e) => setProjectNo(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Sets the job's status to 57 in both PCESTHMT and DASHBOARD.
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
            ASD No. {lastResult.AsdNo}: job {lastResult.ProjectNo} set to status {lastResult.Status} in PCESTHMT
            ({rows(lastResult.PcesthmtRowsUpdated)}) and DASHBOARD ({rows(lastResult.DashboardRowsUpdated)}), by EPF {lastResult.PfNo}.
          </p>
          {lastResult.DashboardRowsUpdated === 0 && (
            <p className="mt-1 text-amber-800">No DASHBOARD row was found for this job, so only PCESTHMT changed.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default JobStatusChange;
