// CorrectChequeNoPiv.tsx
// ASD Error Fix SMC: correct the cheque number on a PIV's cheque payment (PIV_PAYMENT,
// payment mode 'Q'), and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

type CorrectChequeNoPivResult = {
  AsdFixId: number;
  AsdNo: number;
  PivNo: string;
  OldChequeNo: string;
  CorrectChequeNo: string;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const CorrectChequeNoPiv: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [pivNo, setPivNo] = useState("");
  const [oldChequeNo, setOldChequeNo] = useState("");
  const [correctChequeNo, setCorrectChequeNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<CorrectChequeNoPivResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!pivNo.trim()) return "Enter the PIV number.";
    if (!oldChequeNo.trim()) return "Enter the old cheque number.";
    if (!correctChequeNo.trim()) return "Enter the correct cheque number.";
    if (oldChequeNo.trim() === correctChequeNo.trim()) return "Correct Cheque No is the same as Old Cheque No.";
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
      const result = await postAsdFix<CorrectChequeNoPivResult>("correctchequenopiv", {
        asdNo: asdNo.trim(),
        pivNo: pivNo.trim(),
        oldChequeNo: oldChequeNo.trim(),
        correctChequeNo: correctChequeNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Cheque no. corrected on PIV ${result.PivNo}: ${result.OldChequeNo} → ${result.CorrectChequeNo} (${result.RowsUpdated} row(s)).`
      );
      setPivNo("");
      setOldChequeNo("");
      setCorrectChequeNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The cheque number could not be corrected.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setPivNo("");
    setOldChequeNo("");
    setCorrectChequeNo("");
    setLastResult(null);
  };

  const textField = (id: string, label: string, value: string, onChange: (v: string) => void) => (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        type="text"
        maxLength={30}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Correct Cheque No. in PIV</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="piv-chq-no-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="piv-chq-no-asd-no"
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
          {textField("piv-chq-no-piv-no", "PIV No", pivNo, setPivNo)}
          {textField("piv-chq-no-old", "Old Cheque No.", oldChequeNo, setOldChequeNo)}
          {textField("piv-chq-no-correct", "Correct Cheque No.", correctChequeNo, setCorrectChequeNo)}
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
            ASD No. {lastResult.AsdNo}: PIV {lastResult.PivNo} cheque no. changed from {lastResult.OldChequeNo} to{" "}
            {lastResult.CorrectChequeNo} ({lastResult.RowsUpdated} row{lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF{" "}
            {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default CorrectChequeNoPiv;
