import React from "react";
import { formatNumber } from "./pucslUtils.ts";

export type SolarConnectionSummaryRow = Record<string, unknown>;

const isNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);

// Whole numbers (counts, years, codes) are shown as returned; amounts and units
// with decimals use the same two-decimal format as the PUCSL Testing tables.
const displayValue = (value: unknown) => {
    if (value === null || value === undefined) return "";
    if (isNumber(value)) return Number.isInteger(value) ? String(value) : formatNumber(value);
    return typeof value === "object" ? JSON.stringify(value) : String(value);
};

const SolarConnectionSummaryDifferentTable: React.FC<{ data: SolarConnectionSummaryRow[] }> = ({ data }) => {
    if (!data.length) {
        return <div className="text-center py-8 text-gray-500">No data available</div>;
    }

    const th = "border border-gray-300 px-2 py-1 text-center";
    const td = "border border-gray-300 px-2 py-1";

    const columns = Array.from(new Set(data.flatMap((row) => Object.keys(row))));
    return (
        <table className="w-full border-collapse text-xs">
            <thead className="bg-gray-200 sticky top-0">
                <tr>
                    {columns.map((column) => (
                        <th key={column} scope="col" className={th}>{column}</th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {data.map((row, index) => (
                    <tr key={index} className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        {columns.map((column, columnIndex) => {
                            const value = row[column];
                            const align = isNumber(value) ? "text-right whitespace-nowrap" : "whitespace-nowrap";
                            const weight = columnIndex === 0 ? " font-medium" : "";
                            return (
                                <td key={column} className={`${td} ${align}${weight}`}>{displayValue(value)}</td>
                            );
                        })}
                    </tr>
                ))}
            </tbody>
        </table>
    );
};

export default SolarConnectionSummaryDifferentTable;
