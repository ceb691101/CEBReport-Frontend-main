import React from "react";
import { VariableSolarTestingModel } from "./pucslTestingTypes.ts";
import { formatJournalUnits, formatNumber, journalTotalColumns, sumJournalColumns } from "./pucslUtils.ts";

interface Props {
    data: VariableSolarTestingModel[];
    showNetType?: boolean;
}

const CAPACITY_GROUPS = [
    "0 < x \u2264 20 (Capacity x in kW)",
    "20 < x \u2264 100 (Capacity x in kW)",
    "100 < x \u2264 500 (Capacity x in kW)",
    "x > 500 (Capacity x in kW)",
    "Aggregator Scheme",
];

const VariableSolarTable: React.FC<Props> = ({ data, showNetType = false }) => {
    if (!data.length) {
        return <div className="text-center py-8 text-gray-500">No data available</div>;
    }

    const th = "border border-gray-300 px-2 py-1 text-center";
    const td = "border border-gray-300 px-2 py-1 text-right";

    // Column totals
    const totalCust0To20 = data.reduce((sum, item) => sum + (item.NoOfCustomers0To20 || 0), 0);
    const totalKwh0To20 = data.reduce((sum, item) => sum + (item.KwhUnits0To20 || 0), 0);
    const totalPaid0To20 = data.reduce((sum, item) => sum + (item.PaidAmount0To20 || 0), 0);

    const totalCust20To100 = data.reduce((sum, item) => sum + (item.NoOfCustomers20To100 || 0), 0);
    const totalKwh20To100 = data.reduce((sum, item) => sum + (item.KwhUnits20To100 || 0), 0);
    const totalPaid20To100 = data.reduce((sum, item) => sum + (item.PaidAmount20To100 || 0), 0);

    const totalCust100To500 = data.reduce((sum, item) => sum + (item.NoOfCustomers100To500 || 0), 0);
    const totalKwh100To500 = data.reduce((sum, item) => sum + (item.KwhUnits100To500 || 0), 0);
    const totalPaid100To500 = data.reduce((sum, item) => sum + (item.PaidAmount100To500 || 0), 0);

    const totalCustAbove500 = data.reduce((sum, item) => sum + (item.NoOfCustomersAbove500 || 0), 0);
    const totalKwhAbove500 = data.reduce((sum, item) => sum + (item.KwhUnitsAbove500 || 0), 0);
    const totalPaidAbove500 = data.reduce((sum, item) => sum + (item.PaidAmountAbove500 || 0), 0);

    const totalCustAggregator = data.reduce((sum, item) => sum + (item.NoOfCustomersAggregator || 0), 0);
    const totalKwhAggregator = data.reduce((sum, item) => sum + (item.KwhUnitsAggregator || 0), 0);
    const totalPaidAggregator = data.reduce((sum, item) => sum + (item.PaidAmountAggregator || 0), 0);
    const journalTotals = sumJournalColumns(data);

    return (
        <table className="w-full border-collapse text-xs">
            <thead className="bg-gray-200 sticky top-0">
                {/* Row 1 — capacity range group headers */}
                <tr>
                    {showNetType && <th className={th} rowSpan={2}>Net Type</th>}
                    <th className={th} rowSpan={2}>Tariff Category</th>
                    <th className={th} rowSpan={2}>Year</th>
                    <th className={th} rowSpan={2}>Month</th>
                    {CAPACITY_GROUPS.map((label) => (
                        <th key={label} className={th} colSpan={3}>{label}</th>
                    ))}
                    {journalTotalColumns.map((label) => (
                        <th key={label} scope="col" className={th} rowSpan={2}>{label}</th>
                    ))}
                </tr>
                {/* Row 2 — sub-headers per group */}
                <tr>
                    {CAPACITY_GROUPS.map((label) => (
                        <React.Fragment key={label}>
                            <th className={th}>No of Consumers</th>
                            <th className={th}>kWh Units Purchased</th>
                            <th className={th}>Paid Amount LKR</th>
                        </React.Fragment>
                    ))}
                </tr>
            </thead>
            <tbody>
                {data.map((item, index) => (
                    <tr key={index} className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        {showNetType && (
                            <td className="border border-gray-300 px-2 py-1 font-medium whitespace-nowrap">
                                {item.NetType || "-"}
                            </td>
                        )}
                        <td className="border border-gray-300 px-2 py-1 font-medium">{item.Category}</td>
                        <td className={`${td} whitespace-nowrap`}>{item.Year}</td>
                        <td className={`${td} whitespace-nowrap`}>{item.Month}</td>
                        {/* 0–20 kW */}
                        <td className={td}>{item.NoOfCustomers0To20.toLocaleString("en-US")}</td>
                        <td className={td}>{formatNumber(item.KwhUnits0To20)}</td>
                        <td className={td}>{formatNumber(item.PaidAmount0To20)}</td>
                        {/* 20–100 kW */}
                        <td className={td}>{item.NoOfCustomers20To100.toLocaleString("en-US")}</td>
                        <td className={td}>{formatNumber(item.KwhUnits20To100)}</td>
                        <td className={td}>{formatNumber(item.PaidAmount20To100)}</td>
                        {/* 100–500 kW */}
                        <td className={td}>{item.NoOfCustomers100To500.toLocaleString("en-US")}</td>
                        <td className={td}>{formatNumber(item.KwhUnits100To500)}</td>
                        <td className={td}>{formatNumber(item.PaidAmount100To500)}</td>
                        {/* >500 kW */}
                        <td className={td}>{item.NoOfCustomersAbove500.toLocaleString("en-US")}</td>
                        <td className={td}>{formatNumber(item.KwhUnitsAbove500)}</td>
                        <td className={td}>{formatNumber(item.PaidAmountAbove500)}</td>
                        {/* Aggregator */}
                        <td className={td}>{item.NoOfCustomersAggregator.toLocaleString("en-US")}</td>
                        <td className={td}>{formatNumber(item.KwhUnitsAggregator)}</td>
                        <td className={td}>{formatNumber(item.PaidAmountAggregator)}</td>
                        <td className={td}>{formatNumber(item.JournalAmount)}</td>
                        <td className={td}>{formatJournalUnits(item.JournalUnits)}</td>
                    </tr>
                ))}
            </tbody>
            <tfoot className="bg-gray-200 font-bold sticky bottom-0">
                <tr>
                    <td className="border border-gray-300 px-2 py-1 text-center font-bold" colSpan={showNetType ? 4 : 3}>Total</td>
                    {/* 0–20 kW */}
                    <td className={td}>{totalCust0To20.toLocaleString("en-US")}</td>
                    <td className={td}>{formatNumber(totalKwh0To20)}</td>
                    <td className={td}>{formatNumber(totalPaid0To20)}</td>
                    {/* 20–100 kW */}
                    <td className={td}>{totalCust20To100.toLocaleString("en-US")}</td>
                    <td className={td}>{formatNumber(totalKwh20To100)}</td>
                    <td className={td}>{formatNumber(totalPaid20To100)}</td>
                    {/* 100–500 kW */}
                    <td className={td}>{totalCust100To500.toLocaleString("en-US")}</td>
                    <td className={td}>{formatNumber(totalKwh100To500)}</td>
                    <td className={td}>{formatNumber(totalPaid100To500)}</td>
                    {/* >500 kW */}
                    <td className={td}>{totalCustAbove500.toLocaleString("en-US")}</td>
                    <td className={td}>{formatNumber(totalKwhAbove500)}</td>
                    <td className={td}>{formatNumber(totalPaidAbove500)}</td>
                    {/* Aggregator */}
                    <td className={td}>{totalCustAggregator.toLocaleString("en-US")}</td>
                    <td className={td}>{formatNumber(totalKwhAggregator)}</td>
                    <td className={`${td} text-red-900`}>{formatNumber(totalPaidAggregator)}</td>
                    <td className={td}>{formatNumber(journalTotals.amount)}</td>
                    <td className={td}>{formatJournalUnits(journalTotals.units)}</td>
                </tr>
            </tfoot>
        </table>
    );
};

export default VariableSolarTable;
