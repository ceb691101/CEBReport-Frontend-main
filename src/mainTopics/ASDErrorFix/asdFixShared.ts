// Shared pieces for the ASD Error Fix screens.
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

export const STATUSES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export const maroon = "text-[#7A0000]";
export const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";
export const inputClass =
  "px-3 py-1.5 w-full rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000] transition text-sm disabled:bg-gray-100 disabled:text-gray-500";
export const labelClass = `block text-xs font-bold ${maroon} mb-1`;

export interface CostCentre {
  DeptId: string;
  DeptName: string;
}

type Row = Record<string, unknown>;

// Same response shapes the inventory reports accept.
const parseApiResponse = (response: unknown): Row[] => {
  if (Array.isArray(response)) return response as Row[];
  if (response && typeof response === "object") {
    const r = response as Record<string, unknown>;
    for (const key of ["data", "result", "departments", "Data", "warehouses"]) {
      if (Array.isArray(r[key])) return r[key] as Row[];
    }
  }
  return [];
};

const str = (value: unknown): string => (value == null ? "" : String(value).trim());

/** True for a whole number from 1 to 999999 (ASD_FIX.ASD_NO is NUMBER(6)). */
export const isValidAsdNo = (value: string): boolean => /^\d{1,6}$/.test(value.trim()) && Number(value) >= 1;

/**
 * The user's cost centers, and the warehouses of the selected one, loaded the same
 * way the inventory reports do (incomeexpenditure/departments and
 * inventoryaverageconsumption/warehouses).
 */
export const useCostCenterWarehouses = (epfNo: string) => {
  const [departments, setDepartments] = useState<CostCentre[]>([]);
  const [deptLoading, setDeptLoading] = useState(true);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [selectedDept, setSelectedDept] = useState<CostCentre | null>(null);

  const [warehouses, setWarehouses] = useState<string[]>([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [warehouseLoading, setWarehouseLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const fetchDepartments = async () => {
      if (!epfNo) {
        setDeptError("No EPF number available. Please login again.");
        setDeptLoading(false);
        return;
      }
      setDeptLoading(true);
      setDeptError(null);
      try {
        const res = await fetch(`/misapi/api/incomeexpenditure/departments/${encodeURIComponent(epfNo)}`, {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = parseApiResponse(await res.json());
        if (cancelled) return;
        setDepartments(
          rows
            .map((item) => ({ DeptId: str(item.DeptId ?? item.deptId), DeptName: str(item.DeptName ?? item.deptName) }))
            .filter((d) => d.DeptId)
        );
      } catch (e) {
        if (cancelled) return;
        const message = e instanceof Error ? e.message : String(e);
        const msg = message.includes("Failed to fetch")
          ? "Failed to connect to the server. Please check if the server is running."
          : `Failed to load cost centers: ${message}`;
        setDeptError(msg);
        toast.error(msg);
      } finally {
        if (!cancelled) setDeptLoading(false);
      }
    };
    void fetchDepartments();
    return () => {
      cancelled = true;
    };
  }, [epfNo]);

  useEffect(() => {
    let cancelled = false;
    setWarehouses([]);
    setSelectedWarehouse("");
    if (!selectedDept || !epfNo) return;

    const fetchWarehouses = async () => {
      setWarehouseLoading(true);
      try {
        const url = `/misapi/api/inventoryaverageconsumption/warehouses/${encodeURIComponent(
          epfNo
        )}?costCenterId=${encodeURIComponent(selectedDept.DeptId)}&t=${Date.now()}`;
        const res = await fetch(url, {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = parseApiResponse(await res.json());
        if (cancelled) return;
        const codes = Array.from(
          new Set(
            rows
              .filter((item) => {
                const cc = str(item.CostCenterId);
                return !cc || cc === selectedDept.DeptId;
              })
              .map((item) => str(item.WarehouseCode))
              .filter(Boolean)
          )
        );
        setWarehouses(codes);
        if (codes.length === 0) {
          toast.warn(`No warehouses found for cost center ${selectedDept.DeptId}.`);
        } else if (codes.length === 1) {
          setSelectedWarehouse(codes[0]);
        }
      } catch (e) {
        if (cancelled) return;
        const message = e instanceof Error ? e.message : String(e);
        toast.error(
          message.includes("Failed to fetch")
            ? "Failed to connect to the server while loading warehouses."
            : `Failed to load warehouses: ${message}`
        );
      } finally {
        if (!cancelled) setWarehouseLoading(false);
      }
    };
    void fetchWarehouses();
    return () => {
      cancelled = true;
    };
  }, [selectedDept, epfNo]);

  return {
    departments,
    deptLoading,
    deptError,
    selectedDept,
    setSelectedDept,
    warehouses,
    selectedWarehouse,
    setSelectedWarehouse,
    warehouseLoading,
  };
};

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
