// UpdateIntrhmtInpodmtStatus.tsx
// ASD Error Fix - MITFIN: set STATUS to 1 in INTRHMT (by doc no) and INPODMT (by batch id = the
// same document no), and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix, SUCCESS_TOAST, countOf } from "../asdFixShared";
import AsdFixSuccess from "../AsdFixSuccess";

type IntrhmtInpodmtStatusResult = {
  AsdFixId: number;
  AsdNo: number;
  PreviousIntrhmtStatus: string;
  PreviousInpodmtStatus: string;
  DocumentNo: string;
  Status: number;
  IntrhmtRowsUpdated: number;
  InpodmtRowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdateIntrhmtInpodmtStatus: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<IntrhmtInpodmtStatusResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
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
      const result = await postAsdFix<IntrhmtInpodmtStatusResult>("intrhmtinpodmtstatus", {
        asdNo: asdNo.trim(),
        documentNo: documentNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(SUCCESS_TOAST);
      setDocumentNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The INTRHMT/INPODMT status could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setDocumentNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update INTRHMT/INPODMT Status</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="intrhmt-inpodmt-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="intrhmt-inpodmt-asd-no"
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
            <label htmlFor="intrhmt-inpodmt-doc-no" className={labelClass}>Document No</label>
            <input
              id="intrhmt-inpodmt-doc-no"
              type="text"
              maxLength={30}
              value={documentNo}
              onChange={(e) => setDocumentNo(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Sets the status to 1 for this document in INTRHMT and for its batch in INPODMT.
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
          message={`The status of document ${lastResult.DocumentNo} has been set to ${lastResult.Status}.`}
          changes={[
            { label: "INTRHMT Status", previous: lastResult.PreviousIntrhmtStatus, value: lastResult.Status },
            {
              label: "INPODMT Status",
              previous: lastResult.PreviousInpodmtStatus,
              value: lastResult.InpodmtRowsUpdated > 0 ? lastResult.Status : "No record",
            },
          ]}
          summary={[
            `${countOf(lastResult.IntrhmtRowsUpdated, "INTRHMT record")} and ${countOf(lastResult.InpodmtRowsUpdated, "INPODMT record")} updated successfully.`,
          ]}
          note={lastResult.InpodmtRowsUpdated === 0 ? "No INPODMT record was found for this document, so only INTRHMT was changed." : undefined}
        />
      )}
    </div>
  );
};

export default UpdateIntrhmtInpodmtStatus;
