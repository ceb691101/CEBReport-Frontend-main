// Searchable, paged cost center table used by the ASD Error Fix screens
// (same look as the inventory reports' cost center list).
import React, { useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { inputClass, labelClass, maroonGrad, type CostCentre } from "./asdFixShared";

const PAGE_SIZE = 9;

type FieldsProps = {
  idPrefix: string;
  selectedDept: CostCentre | null;
  warehouses: string[];
  selectedWarehouse: string;
  onWarehouseChange: (code: string) => void;
  warehouseLoading: boolean;
  warehouseLabel?: string;
};

/** The read-only Cost Center box and the Warehouse list for the selected cost center. */
export const CostCenterWarehouseFields: React.FC<FieldsProps> = ({
  idPrefix,
  selectedDept,
  warehouses,
  selectedWarehouse,
  onWarehouseChange,
  warehouseLoading,
  warehouseLabel = "Warehouse",
}) => (
  <>
    <div>
      <label htmlFor={`${idPrefix}-dept-id`} className={labelClass}>Cost Center</label>
      <input
        id={`${idPrefix}-dept-id`}
        type="text"
        readOnly
        value={selectedDept ? `${selectedDept.DeptId} - ${selectedDept.DeptName}` : ""}
        placeholder="Select from the list below"
        className={`${inputClass} bg-gray-100 cursor-default`}
      />
    </div>
    <div>
      <label htmlFor={`${idPrefix}-wrh-cd`} className={labelClass}>{warehouseLabel}</label>
      <select
        id={`${idPrefix}-wrh-cd`}
        value={selectedWarehouse}
        onChange={(e) => onWarehouseChange(e.target.value)}
        disabled={!selectedDept || warehouseLoading}
        className={inputClass}
      >
        <option value="">
          {!selectedDept ? "Select a cost center first" : warehouseLoading ? "Loading…" : "Select Warehouse"}
        </option>
        {warehouses.map((code) => (
          <option key={code} value={code}>{code}</option>
        ))}
      </select>
    </div>
  </>
);

type Props = {
  departments: CostCentre[];
  loading: boolean;
  error: string | null;
  selected: CostCentre | null;
  onSelect: (dept: CostCentre) => void;
};

const CostCenterList: React.FC<Props> = ({ departments, loading, error, selected, onSelect }) => {
  const [searchId, setSearchId] = useState("");
  const [searchName, setSearchName] = useState("");
  const [page, setPage] = useState(1);

  const filtered = departments.filter(
    (d) =>
      (!searchId || d.DeptId.toLowerCase().includes(searchId.toLowerCase())) &&
      (!searchName || d.DeptName.toLowerCase().includes(searchName.toLowerCase()))
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchId}
            placeholder="Search by ID"
            aria-label="Search cost centers by ID"
            onChange={(e) => {
              setSearchId(e.target.value);
              setPage(1);
            }}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
          />
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={searchName}
            placeholder="Search by Name"
            aria-label="Search cost centers by name"
            onChange={(e) => {
              setSearchName(e.target.value);
              setPage(1);
            }}
            className="pl-10 pr-3 py-1.5 w-40 rounded border border-gray-300 focus:ring-2 focus:ring-[#7A0000] text-sm"
          />
        </div>
        {(searchId || searchName) && (
          <button
            type="button"
            onClick={() => {
              setSearchId("");
              setSearchName("");
              setPage(1);
            }}
            className="flex items-center gap-1 px-3 py-1.5 border rounded bg-gray-100 hover:bg-gray-200 text-xs"
          >
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-[#7A0000]"></div>
          <p className="mt-3 text-gray-600 text-sm">Loading cost centers...</p>
        </div>
      )}

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <p className="text-sm text-gray-500 py-6 text-center">
          {departments.length === 0 ? "No cost centers are available for your account." : "No cost centers match your search."}
        </p>
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          <p className="text-xs text-gray-500 mb-2">Select a cost center below to load its warehouse list.</p>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <div className="max-h-[50vh] overflow-y-auto">
              <table className="w-full table-fixed text-left text-xs md:text-sm">
                <thead className={`${maroonGrad} text-white sticky top-0`}>
                  <tr>
                    <th className="px-4 py-2 w-1/2">Cost Center Code</th>
                    <th className="px-4 py-2 w-1/2">Cost Center Name</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((dept, i) => (
                    <tr
                      key={dept.DeptId}
                      onClick={() => onSelect(dept)}
                      className={`cursor-pointer ${
                        selected?.DeptId === dept.DeptId
                          ? "bg-[#7A0000] text-white"
                          : i % 2
                          ? "bg-white hover:bg-gray-100"
                          : "bg-gray-50 hover:bg-gray-100"
                      }`}
                    >
                      <td className="px-4 py-2 truncate">{dept.DeptId}</td>
                      <td className="px-4 py-2 truncate">{dept.DeptName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end items-center gap-3 mt-3">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-gray-600">
              Page {page} of {pageCount}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              disabled={page >= pageCount}
              className="px-3 py-1 border rounded bg-white text-gray-600 text-xs hover:bg-gray-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}
    </>
  );
};

export default CostCenterList;
