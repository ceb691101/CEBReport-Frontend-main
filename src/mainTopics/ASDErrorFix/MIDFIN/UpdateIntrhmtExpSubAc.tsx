// UpdateIntrhmtExpSubAc.tsx
// ASD Error Fix: set INTRHMT.EXP_CD and INTRHMT.SUB_AC for one document, and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type IntrhmtExpSubAcResult = {
  AsdFixId: number;
  AsdNo: number;
  ExpCode: string;
  SubAccount: string;
  DocumentNo: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdateIntrhmtExpSubAc: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [expCode, setExpCode] = useState("");
  const [subAccount, setSubAccount] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<IntrhmtExpSubAcResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!expCode.trim()) return "Enter the exp code.";
    if (!subAccount.trim()) return "Enter the sub account.";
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
      const result = await postAsdFix<IntrhmtExpSubAcResult>("intrhmtexpsubac", {
        asdNo: asdNo.trim(),
        expCode: expCode.trim(),
        subAccount: subAccount.trim(),
        documentNo: documentNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Document ${result.DocumentNo} updated: exp code ${result.ExpCode}, sub account ${result.SubAccount} (${result.RowsUpdated} row(s)).`
      );
      setExpCode("");
      setSubAccount("");
      setDocumentNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Exp code and sub account could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setExpCode("");
    setSubAccount("");
    setDocumentNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update INTRHMT Table Sub Account and Exp Code</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="intrhmt-exp-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="intrhmt-exp-asd-no"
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
            <label htmlFor="intrhmt-exp-code" className={labelClass}>Exp Code</label>
            <input
              id="intrhmt-exp-code"
              type="text"
              maxLength={30}
              value={expCode}
              onChange={(e) => setExpCode(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="intrhmt-sub-ac" className={labelClass}>Sub Account</label>
            <input
              id="intrhmt-sub-ac"
              type="text"
              maxLength={30}
              value={subAccount}
              onChange={(e) => setSubAccount(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="intrhmt-exp-doc-no" className={labelClass}>Document No</label>
            <input
              id="intrhmt-exp-doc-no"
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
            ASD No. {lastResult.AsdNo}: document {lastResult.DocumentNo} in INTRHMT set exp code to {lastResult.ExpCode}{" "}
            and sub account to {lastResult.SubAccount} ({lastResult.RowsUpdated} row
            {lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default UpdateIntrhmtExpSubAc;
