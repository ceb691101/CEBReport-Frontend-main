import { createReportCsvBlob, drawReportPdfTimestamp } from "../../../../utils/reportExport";
import { useState, type ComponentProps } from "react";
import { FaFileCsv, FaFilePdf } from "react-icons/fa";
import { Link } from "react-router-dom";
import {
  customerReportFormats,
  type CustomerInformationReport,
  type CustomerReportFormat,
} from "../../../../services/customerInformation";
import ReportTable from "../../../shared/ReportTable";

type Columns = ComponentProps<typeof ReportTable>["columns"];
type DisplayRow = Record<string, string>;

const periodColumns: Columns = [
  { label: "Bill Cycle", accessor: "billCycle" },
  { label: "Bill Month", accessor: "billMonth" },
];

const activityColumns: Columns = [
  ...periodColumns,
  { label: "Transaction Date", accessor: "date" },
  { label: "Description", accessor: "description" },
];

const balanceColumns: Columns = [
  ...activityColumns,
  { label: "Balance (Rs.)", accessor: "balance", align: "right" },
];

const creditDebitColumns: Columns = [
  { label: "Credit (Rs.)", accessor: "credit", align: "right", className: "text-teal-800" },
  { label: "Debit (Rs.)", accessor: "debit", align: "right", className: "text-blue-800" },
];

const format2TransactionColumns: Columns = [
  { label: "Meter 1 Reading", accessor: "meter1", align: "right" },
  { label: "Meter 2 Reading", accessor: "meter2", align: "right" },
  { label: "Meter 3 Reading", accessor: "meter3", align: "right" },
  { label: "Transaction Amount (Rs.)", accessor: "transactionAmount", align: "right" },
];

const readingColumns: Columns = [
  ...periodColumns,
  { label: "Reading Date", accessor: "date" },
  { label: "Meter 1", accessor: "meter1" },
  { label: "Meter 2", accessor: "meter2" },
  { label: "Meter 3", accessor: "meter3" },
  { label: "Days", accessor: "days", align: "right" },
  { label: "Units (kWh)", accessor: "units", align: "right" },
  { label: "Charge (Rs.)", accessor: "charge", align: "right" },
];

const bulkChargeColumns: Columns = [
  { label: "Monthly Charge (Rs.)", accessor: "monthlyCharge", align: "right" },
  { label: "Payment (Rs.)", accessor: "payment", align: "right" },
  ...creditDebitColumns,
  { label: "Amount Due (Rs.)", accessor: "dueAmount", align: "right" },
  { label: "Balance (Rs.)", accessor: "balance", align: "right" },
];

const bulkUnitColumns: Columns = [
  { label: "Units (kWh)", accessor: "units", align: "right" },
  { label: "Rate", accessor: "rate", align: "right" },
  { label: "Amount (Rs.)", accessor: "amount", align: "right" },
];

const bulkReportColumns: Partial<Record<CustomerReportFormat, Columns>> = {
  "breakup-1": [...periodColumns, { label: "Description", accessor: "description" }, ...bulkChargeColumns],
  "breakup-2": [...activityColumns, ...creditDebitColumns, { label: "Balance (Rs.)", accessor: "balance", align: "right" }],
  "breakup-3": [...activityColumns, ...bulkUnitColumns, ...bulkChargeColumns],
  "breakup-4": [...activityColumns, ...bulkChargeColumns],
  "transaction-details-including-readings": [
    ...activityColumns,
    { label: "Current Reading", accessor: "reading", align: "right" },
    ...bulkUnitColumns,
    { label: "Fixed Charge (Rs.)", accessor: "fixedCharge", align: "right" },
    ...bulkChargeColumns,
  ],
};

const formatTitle = ({ customerType, reportFormat }: CustomerInformationReport) =>
  customerReportFormats[customerType].find((option) => option.value === reportFormat)?.label;

const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const display = (value: string | number | null | undefined) => String(value ?? "").trim() || "-";

function displayAmount(value: string | number | null | undefined, direction?: string | null) {
  const text = display(value);
  if (text === "-") return text;

  const number = Number(text.replace(/,/g, ""));
  const amount = Number.isFinite(number) ? money.format(number) : text;
  return direction?.trim() ? `${amount} ${direction.trim()}` : amount;
}

type TableData = {
  title: string;
  columns: Columns;
  rows: DisplayRow[];
};

function TableExportButtons({ title, columns, rows }: TableData) {
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const fileName = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const headers = columns.map((column) => column.label);
  const exportRows = () => rows.map((row) => columns.map((column) => row[column.accessor]));

  const downloadCsv = () => {
    const csv = [headers, ...exportRows()]
      .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(createReportCsvBlob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = async () => {
    setExportingPdf(true);
    setPdfError(false);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"), import("jspdf-autotable"),
      ]);
      const pdf = new jsPDF({ orientation: "landscape" });
      drawReportPdfTimestamp(pdf);
      pdf.setProperties({ title });
      pdf.setTextColor(122, 0, 0);
      pdf.text(title, 14, 14);
      autoTable(pdf, {
        startY: 21,
        head: [headers],
        body: exportRows(),
        headStyles: { fillColor: [122, 0, 0] },
        styles: { fontSize: 9 },
        columnStyles: Object.fromEntries(columns.map((column, index) => [index, { halign: column.align ?? "left" }])),
      });
      pdf.save(`${fileName}.pdf`);
    } catch {
      setPdfError(true);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={downloadCsv} aria-label={`Download ${title} CSV`}
        className="flex items-center gap-1.5 rounded-md border border-blue-500 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">
        <FaFileCsv aria-hidden="true" /> CSV
      </button>
      <button type="button" onClick={downloadPdf} disabled={exportingPdf} aria-label={`Download ${title} PDF`}
        className="flex items-center gap-1.5 rounded-md border border-green-600 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-50 disabled:opacity-50">
        <FaFilePdf aria-hidden="true" /> {exportingPdf ? "Generating PDF…" : "PDF"}
      </button>
      {pdfError && <p role="alert" className="text-xs text-red-700">Unable to generate PDF. Please try again.</p>}
    </div>
  );
}

function TableSection({ title, columns, rows, allowExport, reportPath, opensReadingHistory }: TableData & {
  allowExport?: boolean;
  reportPath?: string;
  opensReadingHistory?: boolean;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#7A0000]">{title}</h3>
        {allowExport && rows.length > 0 && <TableExportButtons title={title} columns={columns} rows={rows} />}
        {reportPath && rows.length > 0 && (
          <Link
            to={reportPath}
            state={opensReadingHistory ? { openChart: "readingHistory" } : undefined}
            aria-label={`View ${title} report`}
            className="rounded-md bg-[#7A0000] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#9B2525] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A0000]"
          >
            View Report
          </Link>
        )}
      </div>
      <div className="max-h-80 overflow-y-auto">
        <ReportTable columns={columns} data={rows} emptyMessage="No records for the selected months." />
      </div>
    </section>
  );
}

function OrdinaryTables({ report }: { report: CustomerInformationReport }) {
  const readingRows = report.ordinaryReadings.map((row) => ({
    billCycle: display(row.billCycle),
    billMonth: display(row.year),
    date: display(row.readDate),
    meter1: display(row.readMet1),
    meter2: display(row.readMet2),
    meter3: display(row.readMet3),
    days: display(row.days),
    units: display(row.units),
    charge: displayAmount(row.kwh),
  }));
  const balanceRows = report.ordinaryTransactions.map((row) => {
    const direction = row.transDrCr?.trim().toUpperCase();
    const isCredit = direction === "C" || direction === "CR";
    const isDebit = direction === "D" || direction === "DR";
    const amount = displayAmount(row.transAmt);
    const amountDirection = isCredit ? "Cr" : isDebit ? "Dr" : "";
    return {
      billCycle: display(row.billCycle),
      billMonth: display(row.yrMnth),
      date: display(row.transDate),
      description: display(row.transType),
      days: display(row.days),
      units: display(row.units),
      meter1: display(row.metRead1),
      meter2: display(row.metRead2),
      meter3: display(row.metRead3),
      credit: isCredit ? amount : "-",
      debit: isDebit ? amount : "-",
      transactionAmount: amount !== "-" && amountDirection ? `${amount} ${amountDirection}` : "-",
      balance: displayAmount(row.balance, row.balDrCr),
    };
  });
  const transactionRows = balanceRows.filter((row) => row.description !== "B/F");
  const transactionPath = "/report/billing-payment/transaction-history";
  const readingTable = (
    <TableSection title="Reading History" reportPath="/report/billing-payment/reading-history" opensReadingHistory rows={readingRows} columns={readingColumns} />
  );

  if (report.reportFormat === "reading-history") return readingTable;
  if (report.reportFormat) {
    const customer = report.ordinaryCustomer;
    const isFormat2 = report.reportFormat === "transaction-details-format-2";
    return (
      <>
        {customer && (
          <section aria-label="Customer Details" className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-[#7A0000]">Customer Details</h3>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Account Number", customer.acctNumber],
                ["Customer Name", customer.name],
                ["Tariff", customer.tariff],
                ["Address", customer.address],
                ["Area", customer.areaName],
                ["Province", customer.province],
                ...(isFormat2 ? [
                  ["Walk Order", customer.wlkOdr],
                  ["Meter 1 Number", customer.met1],
                  ["Meter 2 Number", customer.met2],
                  ["Meter 3 Number", customer.met3],
                  ["Net Type", customer.netType],
                ] : []),
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs font-medium text-gray-600">{label}</dt>
                  <dd className="mt-0.5 wrap-break-word text-sm text-gray-900">{display(value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <TableSection title={formatTitle(report) ?? "Transaction Details"} allowExport rows={balanceRows} columns={[
          ...activityColumns,
          { label: "Days", accessor: "days", align: "right" },
          { label: "Units (kWh)", accessor: "units", align: "right" },
          ...(isFormat2 ? format2TransactionColumns : creditDebitColumns),
          { label: "Balance (Rs.)", accessor: "balance", align: "right" },
        ]} />
      </>
    );
  }

  return (
    <>
      {readingTable}
      <TableSection title="Transactions" reportPath={transactionPath} rows={transactionRows} columns={[...activityColumns, ...creditDebitColumns]} />
      <TableSection title="Payment Trends" reportPath={transactionPath} columns={balanceColumns} rows={balanceRows} />
    </>
  );
}

function BulkTables({ report }: { report: CustomerInformationReport }) {
  let billCycle = "-";
  let billMonth = "-";
  // The billing service includes the cycle on the first line of each monthly group.
  const rows = report.bulkTransactions.map((row) => {
    const cycle = display(row.billCycle);
    if (cycle !== "-") {
      billCycle = cycle;
      billMonth = display(row.year);
    }
    return {
      billCycle,
      billMonth,
      date: display(row.transDate),
      description: display(row.transType),
      reading: display(row.reading),
      units: display(row.units),
      rate: displayAmount(row.rate),
      amount: displayAmount(row.amount),
      monthlyCharge: displayAmount(row.monthlyChg),
      fixedCharge: displayAmount(row.fixedChg),
      payment: displayAmount(row.payments ?? row.totPayment),
      credit: displayAmount(row.credits),
      debit: displayAmount(row.debits),
      dueAmount: displayAmount(row.dueAmount, row.dueAmtDrCr),
      balance: displayAmount(row.balance, row.balanceDrCr),
    };
  });

  const columns = report.reportFormat ? bulkReportColumns[report.reportFormat] : undefined;
  if (columns) {
    return <TableSection title={formatTitle(report) ?? "Transactions"} rows={rows} columns={columns}
      reportPath={report.reportFormat === "transaction-details-including-readings" ? "/report/billing-payment/bulk-report" : undefined} />;
  }

  return (
    <>
      <TableSection title="Reading History" rows={rows.filter((row) => row.reading !== "-" || row.units !== "-")} columns={[
        ...periodColumns,
        { label: "Reading Date", accessor: "date" },
        { label: "Description", accessor: "description" },
        { label: "Current Reading", accessor: "reading", align: "right" },
        { label: "Units (kWh)", accessor: "units", align: "right" },
      ]} />
      <TableSection title="Transactions" reportPath="/report/billing-payment/bulk-report" rows={rows.filter((row) => row.description !== "B/F")} columns={[
        ...activityColumns,
        { label: "Amount (Rs.)", accessor: "amount", align: "right" },
        { label: "Monthly Charge (Rs.)", accessor: "monthlyCharge", align: "right" },
        { label: "Payment (Rs.)", accessor: "payment", align: "right" },
        ...creditDebitColumns,
      ]} />
      <TableSection title="Payment Trends" columns={balanceColumns} rows={rows} />
    </>
  );
}

export default function CustomerInformationTables({ report }: { report: CustomerInformationReport }) {
  return (
    <div className="mt-4 space-y-4">
      {report.customerType === "Bulk" ? <BulkTables report={report} /> : <OrdinaryTables report={report} />}
    </div>
  );
}
