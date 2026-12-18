import React from "react";
import { FixedSolarTestingModel } from "./pucslTestingTypes.ts";
import { formatJournalUnits, formatNumber, journalTotalColumns, sumJournalColumns } from "./pucslUtils.ts";

interface Props {
    data: FixedSolarTestingModel[];
    showNetType?: boolean;
    /** Show the Journal Amount / Journal Units columns. Defaults to true (Report 244). */
    showJournal?: boolean;
}

const FixedSolarTable: React.FC<Props> = ({ data, showNetType = false, showJournal = true }) => {
    if (!data.length) {
        return <div className="text-center py-8 text-gray-500">No data available</div>;
    }

    const th = "border border-gray-300 px-2 py-1 text-center";
    const td = "border border-gray-300 px-2 py-1";

    const totalNoOfCustomers = data.reduce((sum, item) => sum + (item.NoOfCustomers || 0), 0);
    const totalKwhAt1550 = data.reduce((sum, item) => sum + (item.KwhAt1550 || 0), 0);
    const totalKwhAt22 = data.reduce((sum, item) => sum + (item.KwhAt22 || 0), 0);
    const totalKwhAt3450 = data.reduce((sum, item) => sum + (item.KwhAt3450 || 0), 0);
    const totalKwhAt37 = data.reduce((sum, item) => sum + (item.KwhAt37 || 0), 0);
    const totalKwhAt2318 = data.reduce((sum, item) => sum + (item.KwhAt2318 || 0), 0);
    const totalKwhAt2706 = data.reduce((sum, item) => sum + (item.KwhAt2706 || 0), 0);
    const totalKwhOthers = data.reduce((sum, item) => sum + (item.KwhOthers || 0), 0);
    const totalPaidAmount = data.reduce((sum, item) => sum + (item.PaidAmount || 0), 0);
    const journalTotals = sumJournalColumns(data);

    return (
        <table className="w-full border-collapse text-xs">
            <thead className="bg-gray-200 sticky top-0">
                <tr>
                    {showNetType && <th className={th}>Net Type</th>}
                    <th className={th}>Tariff Category</th>
                    <th className={th}>Year</th>
                    <th className={th}>Month</th>
                    <th className={th}>No of Customers</th>
                    <th className={th}>kWh Purchased at 15.50</th>
                    <th className={th}>kWh Purchased at 22.00</th>
                    <th className={th}>kWh Purchased at 34.50</th>
                    <th className={th}>kWh Purchased at 37.00</th>
                    <th className={th}>kWh Purchased at 23.18</th>
                    <th className={th}>kWh Purchased at 27.06</th>
                    <th className={th}>kWh Others</th>
                    <th className={th}>Paid Amount (Rs.)</th>
                    {showJournal && journalTotalColumns.map((label) => <th key={label} scope="col" className={th}>{label}</th>)}
                </tr>
            </thead>
            <tbody>
                {data.map((item, index) => (
                    <tr key={index} className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        {showNetType && <td className={`${td} font-medium whitespace-nowrap`}>{item.NetType || "-"}</td>}
                        <td className={`${td} font-medium`}>{item.Category}</td>
                        <td className={`${td} text-right whitespace-nowrap`}>{item.Year}</td>
                        <td className={`${td} text-right whitespace-nowrap`}>{item.Month}</td>
                        <td className={`${td} text-right`}>{item.NoOfCustomers.toLocaleString("en-US")}</td>
                        <td className={`${td} text-right`}>{formatNumber(item.KwhAt1550)}</td>
                        <td className={`${td} text-right`}>{formatNumber(item.KwhAt22)}</td>
                        <td className={`${td} text-right`}>{formatNumber(item.KwhAt3450)}</td>
                        <td className={`${td} text-right`}>{formatNumber(item.KwhAt37)}</td>
                        <td className={`${td} text-right`}>{formatNumber(item.KwhAt2318)}</td>
                        <td className={`${td} text-right`}>{formatNumber(item.KwhAt2706)}</td>
                        <td className={`${td} text-right`}>{formatNumber(item.KwhOthers)}</td>
                        <td className={`${td} text-right font-medium`}>{formatNumber(item.PaidAmount)}</td>
                        {showJournal && (
                            <>
                                <td className={`${td} text-right`}>{formatNumber(item.JournalAmount)}</td>
                                <td className={`${td} text-right`}>{formatJournalUnits(item.JournalUnits)}</td>
                            </>
                        )}
                    </tr>
                ))}
            </tbody>
            <tfoot className="bg-gray-200 font-bold sticky bottom-0">
                <tr>
                    <td className={`${td} text-center`} colSpan={showNetType ? 4 : 3}>Total</td>
                    <td className={`${td} text-right`}>{totalNoOfCustomers.toLocaleString("en-US")}</td>
                    <td className={`${td} text-right`}>{formatNumber(totalKwhAt1550)}</td>
                    <td className={`${td} text-right`}>{formatNumber(totalKwhAt22)}</td>
                    <td className={`${td} text-right`}>{formatNumber(totalKwhAt3450)}</td>
                    <td className={`${td} text-right`}>{formatNumber(totalKwhAt37)}</td>
                    <td className={`${td} text-right`}>{formatNumber(totalKwhAt2318)}</td>
                    <td className={`${td} text-right`}>{formatNumber(totalKwhAt2706)}</td>
                    <td className={`${td} text-right`}>{formatNumber(totalKwhOthers)}</td>
                    <td className={`${td} text-right text-red-900 font-bold`}>{formatNumber(totalPaidAmount)}</td>
                    {showJournal && (
                        <>
                            <td className={`${td} text-right`}>{formatNumber(journalTotals.amount)}</td>
                            <td className={`${td} text-right`}>{formatJournalUnits(journalTotals.units)}</td>
                        </>
                    )}
                </tr>
            </tfoot>
        </table>
    );
};

export default FixedSolarTable;
