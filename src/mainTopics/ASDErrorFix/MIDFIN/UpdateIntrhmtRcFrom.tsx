// UpdateIntrhmtRcFrom.tsx
// ASD Error Fix: set INTRHMT.RC_FROM for one document, and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type IntrhmtRcFromResult = {
  AsdFixId: number;
  AsdNo: number;
  RcFrom: number;
  DocumentNo: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdateIntrhmtRcFrom: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [rcFrom, setRcFrom] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<IntrhmtRcFromResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!/^\d{1,15}$/.test(rcFrom.trim())) return "Enter RC From as a whole number.";
    if (!documentNo.trim()) return "Enter the document number.";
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
      const result = await postAsdFix<IntrhmtRcFromResult>("intrhmtrcfrom", {
        asdNo: asdNo.trim(),
        rcFrom: rcFrom.trim(),
        documentNo: documentNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(`RC From updated: document ${result.DocumentNo} set to ${result.RcFrom}.`);
      setRcFrom("");
      setDocumentNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "RC From could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setRcFrom("");
    setDocumentNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update INTRHMT RC From</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="intrhmt-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="intrhmt-asd-no"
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
            <label htmlFor="intrhmt-rc-from" className={labelClass}>RC From</label>
            <input
              id="intrhmt-rc-from"
              type="text"
              inputMode="numeric"
              maxLength={15}
              value={rcFrom}
              onChange={(e) => setRcFrom(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="intrhmt-doc-no" className={labelClass}>Document No</label>
            <input
              id="intrhmt-doc-no"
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
            ASD No. {lastResult.AsdNo}: document {lastResult.DocumentNo} in INTRHMT set RC From to {lastResult.RcFrom} (
            {lastResult.RowsUpdated} row{lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default UpdateIntrhmtRcFrom;
