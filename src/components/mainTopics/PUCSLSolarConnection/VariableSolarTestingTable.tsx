import React from "react";
import { VariableSolarTestingModel } from "./pucslTestingTypes.ts";
import { formatJournalUnits, formatNumber, journalTotalColumns, sumJournalColumns } from "./pucslUtils.ts";

export type VariableCapacityGroupKey = "0To20" | "20To100" | "100To500" | "Above500" | "Aggregator";

interface CapacityGroup {
    key: VariableCapacityGroupKey;
    label: string;
    customers: (item: VariableSolarTestingModel) => number;
    kwh: (item: VariableSolarTestingModel) => number;
    paid: (item: VariableSolarTestingModel) => number;
}

const VARIABLE_CAPACITY_GROUPS: CapacityGroup[] = [
    {
        key: "0To20",
        label: "0 < x ≤ 20 (Capacity x in kW)",
        customers: (item) => item.NoOfCustomers0To20,
        kwh: (item) => item.KwhUnits0To20,
        paid: (item) => item.PaidAmount0To20,
    },
    {
        key: "20To100",
        label: "20 < x ≤ 100 (Capacity x in kW)",
        customers: (item) => item.NoOfCustomers20To100,
        kwh: (item) => item.KwhUnits20To100,
        paid: (item) => item.PaidAmount20To100,
    },
    {
        key: "100To500",
        label: "100 < x ≤ 500 (Capacity x in kW)",
        customers: (item) => item.NoOfCustomers100To500,
        kwh: (item) => item.KwhUnits100To500,
        paid: (item) => item.PaidAmount100To500,
    },
    {
        key: "Above500",
        label: "x > 500 (Capacity x in kW)",
        customers: (item) => item.NoOfCustomersAbove500,
        kwh: (item) => item.KwhUnitsAbove500,
        paid: (item) => item.PaidAmountAbove500,
    },
    {
        key: "Aggregator",
        label: "Aggregator Scheme",
        customers: (item) => item.NoOfCustomersAggregator,
        kwh: (item) => item.KwhUnitsAggregator,
        paid: (item) => item.PaidAmountAggregator,
    },
];

interface Props {
    data: VariableSolarTestingModel[];
    showNetType?: boolean;
    /** Show the Journal Amount / Journal Units columns. Defaults to true (Report 244). */
    showJournal?: boolean;
    /** Capacity groups to display, in display order. Defaults to all groups (Report 244). */
    visibleGroups?: VariableCapacityGroupKey[];
}

const VariableSolarTable: React.FC<Props> = ({ data, showNetType = false, showJournal = true, visibleGroups }) => {
    if (!data.length) {
        return <div className="text-center py-8 text-gray-500">No data available</div>;
    }

    const th = "border border-gray-300 px-2 py-1 text-center";
    const td = "border border-gray-300 px-2 py-1 text-right";

    const groups = visibleGroups
        ? VARIABLE_CAPACITY_GROUPS.filter((group) => visibleGroups.includes(group.key))
        : VARIABLE_CAPACITY_GROUPS;

    // Column totals
    const sum = (pick: (item: VariableSolarTestingModel) => number) =>
        data.reduce((total, item) => total + (pick(item) || 0), 0);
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
                    {groups.map((group) => (
                        <th key={group.label} className={th} colSpan={3}>{group.label}</th>
                    ))}
                    {showJournal && journalTotalColumns.map((label) => (
                        <th key={label} scope="col" className={th} rowSpan={2}>{label}</th>
                    ))}
                </tr>
                {/* Row 2 — sub-headers per group */}
                <tr>
                    {groups.map((group) => (
                        <React.Fragment key={group.label}>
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
                        {groups.map((group) => (
                            <React.Fragment key={group.key}>
                                <td className={td}>{group.customers(item).toLocaleString("en-US")}</td>
                                <td className={td}>{formatNumber(group.kwh(item))}</td>
                                <td className={td}>{formatNumber(group.paid(item))}</td>
                            </React.Fragment>
                        ))}
                        {showJournal && (
                            <>
                                <td className={td}>{formatNumber(item.JournalAmount)}</td>
                                <td className={td}>{formatJournalUnits(item.JournalUnits)}</td>
                            </>
                        )}
                    </tr>
                ))}
            </tbody>
            <tfoot className="bg-gray-200 font-bold sticky bottom-0">
                <tr>
                    <td className="border border-gray-300 px-2 py-1 text-center font-bold" colSpan={showNetType ? 4 : 3}>Total</td>
                    {groups.map((group) => (
                        <React.Fragment key={group.key}>
                            <td className={td}>{sum(group.customers).toLocaleString("en-US")}</td>
                            <td className={td}>{formatNumber(sum(group.kwh))}</td>
                            {/* Only the Aggregator paid-amount total is highlighted, as in the original report. */}
                            <td className={group.key === "Aggregator" ? `${td} text-red-900` : td}>{formatNumber(sum(group.paid))}</td>
                        </React.Fragment>
                    ))}
                    {showJournal && (
                        <>
                            <td className={td}>{formatNumber(journalTotals.amount)}</td>
                            <td className={td}>{formatJournalUnits(journalTotals.units)}</td>
                        </>
                    )}
                </tr>
            </tfoot>
        </table>
    );
};

export default VariableSolarTable;
