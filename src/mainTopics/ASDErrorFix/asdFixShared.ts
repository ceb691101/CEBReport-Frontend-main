// Shared pieces for the ASD Error Fix screens.

export const STATUSES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export const maroon = "text-[#7A0000]";
export const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
export const inputClass =
  "px-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100 disabled:text-gray-500";
export const labelClass = `block text-xs font-bold ${maroon} mb-1`;

/** "1 record" / "3 records": a count with its noun, for the success messages. */
export const countOf = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Message shown in the toast after any ASD fix is saved. */
export const SUCCESS_TOAST = "Update completed successfully!";

/** True for a whole number from 1 to 999999 (ASD_FIX.ASD_NO is NUMBER(6)). */
export const isValidAsdNo = (value: string): boolean => /^\d{1,6}$/.test(value.trim()) && Number(value) >= 1;

type AsdFixResponse<T> = { data?: T | null; errorMessage?: string | null };

/** POSTs an ASD fix and returns its result, or throws an Error with a message for the user. */
export const postAsdFix = async <T>(path: string, body: object): Promise<T> => {
  const res = await fetch(`/misapi/api/asdfix/${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });

  let json: AsdFixResponse<T> | null = null;
  try {
    json = await res.json();
  } catch {
    // handled below
  }

  if (!res.ok || !json) {
    throw new Error(json?.errorMessage || `The server returned an error (${res.status}). Nothing was changed.`);
  }
  if (json.errorMessage || !json.data) {
    throw new Error(json.errorMessage || "The change could not be saved.");
  }
  return json.data;
};
