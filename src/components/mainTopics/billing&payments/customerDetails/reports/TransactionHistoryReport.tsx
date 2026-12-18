import { createReportCsvBlob, printReportWindow } from "../../../../../utils/reportExport";
import { getCustomerInformationReport } from "../../../../../services/customerInformation";
import type { CustomerTransactionHistory } from "../../../../../data/DataTypes";
import { useSelector } from "react-redux";
import { RootState } from "../../../../../redux/Store";
import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaFileDownload,
  FaPrint,
  FaUserCircle,
  FaMapMarkerAlt,
  FaHome,
  FaBolt,
  FaListOl,
  FaCalendarAlt,
  FaBalanceScale,
} from "react-icons/fa";
import ReportTable from "../../../../shared/ReportTable";

const TransactionHistoryReport = () => {
  const [data, setData] = useState<CustomerTransactionHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const { acctNo, FbillCycle, TbillCycle } = useSelector(
    (state: RootState) => state.billing
  );

  useEffect(() => {
    if (!acctNo || !FbillCycle || !TbillCycle) {
      setLoading(false);
      return;
    }
    const request = new AbortController();

    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        const result = await getCustomerInformationReport({ acctNo, FbillCycle, TbillCycle }, request.signal);
        if (request.signal.aborted) return;
        const customer = result.ordinaryCustomer;
        const transactions = result.ordinaryTransactions
          .filter((t) => Number(t.billCycle) >= FbillCycle && Number(t.billCycle) <= TbillCycle)
          .map((t) => ({
            billCycle: t.billCycle,
            yrMnth: t.yrMnth || "",
            Days: t.days || "",
            Units: t.units || "",
            transactionDate: t.transDate || "",
            description: t.transType || "",
            transactionAmount:
              t.transAmt !== undefined && t.transAmt !== null
                ? t.transAmt.toFixed(2) + (t.transDrCr ? " " + t.transDrCr : "")
                : "",
            balance:
              t.balance !== undefined && t.balance !== null
                ? t.balance.toFixed(2) + (t.balDrCr ? " " + t.balDrCr : "")
                : "",
          }));

        setData({
          accountNumber: customer?.acctNumber || acctNo,
          name: customer?.name || "",
          address: customer?.address || "",
          tariff: customer?.tariff || "",
          area: customer?.areaName || "",
          wlkOdr: customer?.wlkOdr || "",
          met1: customer?.met1 || "",
          met2: customer?.met2 || "",
          met3: customer?.met3 || "",
          province: customer?.province || "",
          netType: customer?.netType || "",
          date: new Date().toLocaleString(), // <-- real-time date here
          balance:
            transactions.length > 0
              ? transactions[transactions.length - 1].balance
              : "",
          transactions,
        });
      } catch (error) {
        if (!request.signal.aborted) {
          setError(error instanceof Error ? error.message : "Failed to fetch report data");
          setData(null);
        }
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    };

    fetchData();
    return () => request.abort();
  }, [acctNo, FbillCycle, TbillCycle]);

  // Download as Excel (CSV)
  const downloadAsCSV = () => {
    if (!data) return;
    
    // Create CSV content with proper topic section
    const csvContent = [
      // Topic section
      `"Transaction History Report"`,
      `"Account Number: ${data.accountNumber}"`,
      `"Customer Name: ${data.name || 'N/A'}"`,
      `"Generated: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}"`,
      
      "", // Empty line
      // Data section
      `"Bill Month","Year & Month","Days","Units","Transaction Date","Description","Transaction Amount","Balance"`,
      ...data.transactions.map((t) => [
        `"${t.billCycle}"`,
        `"${t.yrMnth}"`,
        `"${t.Days}"`,
        `"${t.Units}"`,
        `"${t.transactionDate}"`,
        `"${t.description}"`,
        `"${t.transactionAmount}"`,
        `"${t.balance}"`,
      ].join(",")),
      
      
    ].join("\n");
    
    const blob = createReportCsvBlob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `TransactionHistory_${data.accountNumber}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Print as PDF
  const printPDF = () => {
    if (!printRef.current) return;
    const printContents = printRef.current.innerHTML;
    const originalContents = document.body.innerHTML;
    document.body.innerHTML = printContents;
    printReportWindow(window);
    document.body.innerHTML = originalContents;
    window.location.reload();
  };

  if (loading)
    return (
      <div className="flex justify-center items-center py-8 text-blue-600">
        Loading...
      </div>
    );
  if (error)
    return (
      <div className="text-red-600 bg-red-50 border border-red-200 p-4 rounded">
        Error: {error}
      </div>
    );
  if (!data)
    return (
      <div className="text-gray-600 bg-gray-50 border border-gray-200 p-4 rounded">
        No data found or invalid data received from the API.
      </div>
    );

  return (
    <div
      className="max-w-6xl mx-auto p-4 bg-white rounded-lg shadow border border-gray-100"
      ref={printRef}
    >
      {/* Back Button */}
      {/* Header */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-4 border-b border-gray-100 pb-2">
        <div className="flex items-center gap-2 mb-2 md:mb-0">
          <FaListOl className="w-5 h-5 text-gray-400" />
          <h2 className="text-lg md:text-xl font-semibold text-gray-800 tracking-tight">
            Transaction History
          </h2>
          <span className="ml-2 text-xs text-gray-500 font-normal">
            Account:{" "}
            <span className="text-gray-700 font-semibold">
              {data.accountNumber}
            </span>
          </span>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 mt-2">
        <div className="bg-gray-50 rounded p-3 shadow-sm flex flex-col gap-1.5 text-xs">
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaUserCircle className="text-gray-300 w-4 h-4" />
            Name: <span className="font-normal text-gray-800">{data.name}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaBalanceScale className="text-gray-300 w-4 h-4" />
            Tariff:{" "}
            <span className="font-normal text-gray-800">{data.tariff}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaListOl className="text-gray-300 w-4 h-4" />
            Walk Order:{" "}
            <span className="font-normal text-gray-800">{data.wlkOdr}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaHome className="text-gray-300 w-4 h-4" />
            Address:{" "}
            <span className="font-normal text-gray-800">{data.address}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaCalendarAlt className="text-gray-300 w-4 h-4" />
            Date: <span className="font-normal text-gray-800">{data.date}</span>
          </div>
        </div>
        <div className="bg-gray-50 rounded p-3 shadow-sm flex flex-col gap-1.5 text-xs">
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaMapMarkerAlt className="text-gray-300 w-4 h-4" />
            Province:{" "}
            <span className="font-normal text-gray-800">{data.province}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaBolt className="text-gray-300 w-4 h-4" />
            Area: <span className="font-normal text-gray-800">{data.area}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <span className="text-gray-300 font-bold w-4 h-4">M1</span>
            Meter 1:{" "}
            <span className="font-normal text-gray-800">{data.met1}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <span className="text-gray-300 font-bold w-4 h-4">M2</span>
            Meter 2:{" "}
            <span className="font-normal text-gray-800">{data.met2}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <span className="text-gray-300 font-bold w-4 h-4">M3</span>
            Meter 3:{" "}
            <span className="font-normal text-gray-800">{data.met3}</span>
          </div>
          <div className="flex items-center gap-1 text-gray-700 font-medium">
            <FaBolt className="text-gray-300 w-4 h-4" />
            Net Type:{" "}
            <span className="font-normal text-gray-800">{data.netType}</span>
          </div>
        </div>
      </div>

      {/* Buttons section above table */}
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-base font-semibold text-gray-700 flex items-center gap-1">
          <FaListOl className="text-gray-400 w-4 h-4" /> Transactions
        </h3>
        <div className="flex gap-2">
          <button
            onClick={downloadAsCSV}
            className="flex items-center gap-1 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-200 transition"
          >
            <FaFileDownload className="w-3 h-3" /> CSV
          </button>
          <button
            onClick={printPDF}
            className="flex items-center gap-1 px-3 py-1.5 border border-green-400 text-green-700 bg-white rounded-md text-xs font-medium shadow-sm hover:bg-green-50 hover:text-green-800 focus:outline-none focus:ring-2 focus:ring-green-200 transition"
          >
            <FaPrint className="w-3 h-3" /> PDF
          </button>
          <button
            onClick={() => navigate("/report/billing-payment")}
            className="px-3 py-1.5 text-xs bg-[#7A0000] text-white rounded-md font-medium shadow-sm hover:bg-[#A52A2A] transition"
          >
            Back to Home
          </button>
        </div>
      </div>
      
      <ReportTable
        columns={[
          { label: "Bill Cycle", accessor: "billCycle" },
          { label: "Year & Month", accessor: "yrMnth" },
          { label: "Days", accessor: "Days" },
          { label: "Units", accessor: "Units" },
          { label: "Transaction Date", accessor: "transactionDate" },
          { label: "Description", accessor: "description" },
          {
            label: "Transaction Amount",
            accessor: "transactionAmount",
            align: "right",
          },
          { label: "Balance", accessor: "balance", align: "right" },
        ]}
        data={data.transactions}
        rowKey={(_, idx) => idx}
      />
    </div>
  );
};

export default TransactionHistoryReport;
