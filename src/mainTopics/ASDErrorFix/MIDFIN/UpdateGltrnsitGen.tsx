// UpdateGltrnsitGen.tsx
// ASD Error Fix: set GLTRNSIT.GEN (CHAR(1)) for one document, and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type GltrnsitGenResult = {
  AsdFixId: number;
  AsdNo: number;
  Gen: string;
  DocumentNo: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdateGltrnsitGen: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [gen, setGen] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<GltrnsitGenResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (gen.trim().length !== 1) return "Enter Gen (one character).";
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
      const result = await postAsdFix<GltrnsitGenResult>("gltrnsitgen", {
        asdNo: asdNo.trim(),
        gen: gen.trim(),
        documentNo: documentNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(`Gen updated: document ${result.DocumentNo} set to ${result.Gen} (${result.RowsUpdated} row(s)).`);
      setGen("");
      setDocumentNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gen could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setGen("");
    setDocumentNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update GLTRNSIT Table Gen</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="gltrnsit-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="gltrnsit-asd-no"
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
            <label htmlFor="gltrnsit-gen" className={labelClass}>Gen</label>
            <input
              id="gltrnsit-gen"
              type="text"
              maxLength={1}
              value={gen}
              onChange={(e) => setGen(e.target.value.trim())}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="gltrnsit-doc-no" className={labelClass}>Document No</label>
            <input
              id="gltrnsit-doc-no"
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
            ASD No. {lastResult.AsdNo}: document {lastResult.DocumentNo} in GLTRNSIT set Gen to {lastResult.Gen} (
            {lastResult.RowsUpdated} row{lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default UpdateGltrnsitGen;
