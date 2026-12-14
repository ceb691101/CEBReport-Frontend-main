// StatusChange.tsx
// ASD Error Fix: change the STATUS of one document and log the change in ASD_FIX.
import React, { useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "react-toastify";
import { useUser } from "../../../contexts/UserContext";

const TABLES = ["CBPMTHTT", "CBPMTHMT", "GLVOCHMT", "GLVOCHTT", "INTRHMT"] as const;
const STATUSES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

type StatusChangeResult = {
  AsdFixId: number;
  AsdNo: number;
  TableName: string;
  DocumentNo: string;
  Status: number;
  RowsUpdated: number;
  PfNo: string;
  UserId: string;
};

const maroon = "text-[#7A0000]";
const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
const inputClass =
  "px-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm";
const labelClass = `block text-xs font-bold ${maroon} mb-1`;

const StatusChange: React.FC = () => {
  const { user } = useUser();
  const epfNo = (user?.Userno || "").trim();

  const [asdNo, setAsdNo] = useState("");
  const [tableName, setTableName] = useState("");
  const [documentNo, setDocumentNo] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<StatusChangeResult | null>(null);

  const validate = (): string | null => {
    if (!/^\d{1,6}$/.test(asdNo.trim()) || Number(asdNo) < 1) return "Enter an ASD No. (a whole number up to 6 digits).";
    if (!tableName) return "Select a table name.";
    if (!documentNo.trim()) return "Enter the document number.";
    if (status === "") return "Select the new status (0 to 9).";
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
      const res = await fetch("/misapi/api/asdfix/statuschange", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          asdNo: asdNo.trim(),
          tableName,
          documentNo: documentNo.trim(),
          status,
          epfNo,
        }),
      });

      let json: { data?: StatusChangeResult | null; errorMessage?: string | null; errorDetails?: string } | null = null;
      try {
        json = await res.json();
      } catch {
        // handled below
      }

      if (!res.ok || !json) {
        throw new Error(json?.errorMessage || `The server returned an error (${res.status}). Nothing was changed.`);
      }
      if (json.errorMessage || !json.data) {
        throw new Error(json.errorMessage || "The status could not be changed.");
      }

      setLastResult(json.data);
      toast.success(
        `Status updated: ${json.data.RowsUpdated} row(s) in ${json.data.TableName} set to ${json.data.Status}.`
      );
      setDocumentNo("");
      setStatus("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The status could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setAsdNo("");
    setTableName("");
    setDocumentNo("");
    setStatus("");
    setLastResult(null);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white rounded-xl shadow border border-gray-200 text-sm font-sans">
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>Status Change</h2>

      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label htmlFor="asd-no" className={labelClass}>
              ASD No. <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="asd-no"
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
            <label htmlFor="table-name" className={labelClass}>Table Name</label>
            <select
              id="table-name"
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
            <label htmlFor="document-no" className={labelClass}>Document No</label>
            <input
              id="document-no"
              type="text"
              maxLength={30}
              value={documentNo}
              onChange={(e) => setDocumentNo(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="change-status" className={labelClass}>Change Status</label>
            <select
              id="change-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={inputClass}
            >
              <option value="">Select status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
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
            ASD No. {lastResult.AsdNo}: document {lastResult.DocumentNo} in {lastResult.TableName} set to status{" "}
            {lastResult.Status} ({lastResult.RowsUpdated} row{lastResult.RowsUpdated === 1 ? "" : "s"}), by EPF{" "}
            {lastResult.PfNo}.
          </p>
        </div>
      )}
    </div>
  );
};

export default StatusChange;
