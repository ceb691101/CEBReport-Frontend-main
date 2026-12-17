// AsdFixSuccess.tsx
// The green "Update completed successfully!" box shown after an ASD fix is saved.
import React from "react";

export type AsdFixChange = {
  /** What changed, in words a user understands, e.g. "Cheque No". */
  label: string;
  /** The value before the fix, when it is known. */
  previous?: React.ReactNode;
  /** The value after the fix. */
  value: React.ReactNode;
};

type Props = {
  /** One plain sentence saying what was done, e.g. "The cheque number on PIV 123 has been corrected." */
  message: string;
  changes: AsdFixChange[];
  /** Short lines saying how many records were changed. */
  summary: string[];
  /** Optional warning shown under the summary, e.g. when a related table had nothing to change. */
  note?: string;
  className?: string;
};

const cell = "px-3 py-1.5";

const AsdFixSuccess: React.FC<Props> = ({ message, changes, summary, note, className = "mt-4" }) => {
  const showPrevious = changes.some((c) => c.previous !== undefined);

  return (
    <div className={`${className} p-4 rounded-lg border border-green-300 bg-green-50 text-green-900`} role="status">
      <p className="font-semibold text-base mb-1">Update completed successfully!</p>
      <p className="mb-3">{message}</p>

      <p className="font-semibold mb-1">Changes made</p>
      <div className="overflow-x-auto rounded-md border border-green-300 bg-white mb-3">
        <table className="w-full text-left text-sm">
          <thead className="bg-green-100">
            <tr>
              <th className={`${cell} font-semibold`}>Description</th>
              {showPrevious && <th className={`${cell} font-semibold`}>Previous value</th>}
              <th className={`${cell} font-semibold`}>New value</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((c) => (
              <tr key={c.label} className="border-t border-green-200">
                <td className={cell}>{c.label}</td>
                {showPrevious && <td className={cell}>{c.previous ?? "—"}</td>}
                <td className={cell}>{c.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {summary.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {note && <p className="mt-1 text-amber-800">{note}</p>}
    </div>
  );
};

export default AsdFixSuccess;
