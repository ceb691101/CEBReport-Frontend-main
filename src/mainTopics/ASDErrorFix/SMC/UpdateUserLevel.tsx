// UpdateUserLevel.tsx
// ASD Error Fix - SMC: set SAUSERM.USER_LEVEL for one user, and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type UpdateUserLevelResult = {
  AsdFixId: number;
  AsdNo: number;
  AccountUserId: string;
  Level: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdateUserLevel: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [userId, setUserId] = useState("");
  const [level, setLevel] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<UpdateUserLevelResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!userId.trim()) return "Enter the user ID.";
    if (!level.trim()) return "Enter the level.";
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
      const result = await postAsdFix<UpdateUserLevelResult>("updateuserlevel", {
        asdNo: asdNo.trim(),
        userId: userId.trim(),
        level: level.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(`User ${result.AccountUserId} set to level ${result.Level}.`);
      setUserId("");
      setLevel("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The user level could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setUserId("");
    setLevel("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update User Level</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="user-level-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="user-level-asd-no"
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
            <label htmlFor="user-level-user-id" className={labelClass}>User ID</label>
            <input
              id="user-level-user-id"
              type="text"
              maxLength={30}
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="user-level-level" className={labelClass}>Level</label>
            <input
              id="user-level-level"
              type="text"
              maxLength={30}
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Sets the user's level in SAUSERM.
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
            ASD No. {lastResult.AsdNo}: user {lastResult.AccountUserId} set to level {lastResult.Level}
            {" "}({lastResult.RowsUpdated} row{lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default UpdateUserLevel;
