// UpdatePctrxRevisionNo.tsx
// ASD Error Fix: set REV_NO in PCTRXDTT or PCTRXDMT for one document line (doc_no + seq_no),
// and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";
import { inputClass, isValidAsdNo, labelClass, maroon, maroonGrad, postAsdFix } from "../asdFixShared";

const TABLES = ["PCTRXDTT", "PCTRXDMT"];

type PctrxRevNoResult = {
  AsdFixId: number;
  AsdNo: number;
  TableName: string;
  RevisionNo: string; // text: up to 20 digits
  DocumentNo: string;
  SequenceNo: number;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const UpdatePctrxRevisionNo: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [tableName, setTableName] = useState("");
  const [revisionNo, setRevisionNo] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [sequenceNo, setSequenceNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<PctrxRevNoResult | null>(null);

  const validate = (): string | null => {
    if (!isValidAsdNo(asdNo)) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!tableName) return "Select a table.";
    if (!/^\d{1,20}$/.test(revisionNo.trim())) return "Enter the Revision No (a whole number up to 20 digits).";
    if (!documentNo.trim()) return "Enter the document number.";
    if (!/^\d{1,4}$/.test(sequenceNo.trim())) return "Enter the Sequence No (a whole number up to 4 digits).";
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
      const result = await postAsdFix<PctrxRevNoResult>("pctrxrevno", {
        asdNo: asdNo.trim(),
        tableName,
        revisionNo: revisionNo.trim(),
        documentNo: documentNo.trim(),
        sequenceNo: sequenceNo.trim(),
        epfNo,
      });
      setLastResult(result);
      toast.success(
        `Revision No updated: ${result.TableName} document ${result.DocumentNo}, sequence ${result.SequenceNo} set to ${result.RevisionNo} (${result.RowsUpdated} row(s)).`
      );
      setRevisionNo("");
      setDocumentNo("");
      setSequenceNo("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Revision No could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setTableName("");
    setRevisionNo("");
    setDocumentNo("");
    setSequenceNo("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Update Table PCTRXDTT / PCTRXDMT Revision No.</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div>
            <label htmlFor="pctrx-asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="pctrx-asd-no"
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
            <label htmlFor="pctrx-table" className={labelClass}>Table</label>
            <select
              id="pctrx-table"
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              className={inputClass}
            >
              <option value="">Select table</option>
              {TABLES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pctrx-rev-no" className={labelClass}>Revision No</label>
            <input
              id="pctrx-rev-no"
              type="text"
              inputMode="numeric"
              maxLength={20}
              value={revisionNo}
              onChange={(e) => setRevisionNo(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="pctrx-doc-no" className={labelClass}>Document No</label>
            <input
              id="pctrx-doc-no"
              type="text"
              maxLength={30}
              value={documentNo}
              onChange={(e) => setDocumentNo(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="pctrx-seq-no" className={labelClass}>Sequence No.</label>
            <input
              id="pctrx-seq-no"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={sequenceNo}
              onChange={(e) => setSequenceNo(e.target.value.replace(/\D/g, ""))}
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
            ASD No. {lastResult.AsdNo}: document {lastResult.DocumentNo}, sequence {lastResult.SequenceNo} in{" "}
            {lastResult.TableName} set Revision No to {lastResult.RevisionNo} ({lastResult.RowsUpdated} row
            {lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default UpdatePctrxRevisionNo;
