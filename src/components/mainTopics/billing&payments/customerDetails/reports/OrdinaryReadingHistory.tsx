import { createReportCsvBlob, printReportWindow } from "../../../../../utils/reportExport";
import { useEffect, useState, useRef } from "react";
import { postJSON } from "../../../../../helpers/LoginHelper";
import { useSelector } from "react-redux";
import { RootState } from "../../../../../redux/Store";
import { Ordinary_Reading_History_API } from "../../../../../services/BackendServices";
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
import { useNavigate } from "react-router-dom";
import ReportTable from "../../../../shared/ReportTable";
import type {
  ReadTransaction,
  CustomerTransactionHistory,
} from "../../../../../interfaces/chartTypes";

const ReadingHistoryReport = () => {
  const [data, setData] = useState<
    | (Omit<CustomerTransactionHistory, "transactions"> & {
        transactions: ReadTransaction[];
      })
    | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const { acctNo, FbillCycle, TbillCycle } = useSelector(
    (state: RootState) => state.billing
  );
  const navigate = useNavigate();

  useEffect(() => {
    if (!acctNo || FbillCycle === undefined || TbillCycle === undefined) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        const payload = {
          acctNo: acctNo,
          FbillCycle: FbillCycle,
          TbillCycle: TbillCycle,
        };

        const result = await postJSON(Ordinary_Reading_History_API, payload);
        console.log("API result:", result);

        const customer = result.customerMasDetail;
        let transactions = (result.customerReadDetail || []).map((t: any) => ({
          billCycle: t.billCycle || "",
          year: t.year || "",
          readDate: t.readDate || "",
          readMet1: t.readMet1 || "",
          readMet2: t.readMet2 || "",
          readMet3: t.readMet3 || "",
          days: t.days || "",
          units: t.units || "",
          kwh: t.kwh || "",
        }));
        console.log("Transactions:", transactions);

        setData({
          accountNumber: customer.acctNumber || "",
          name: customer.name || "",
          address: customer.address || "",
          tariff: customer.tariff || "",
          area: customer.areaName || "",
          wlkOdr: customer.wlkOdr || "",
          met1: customer.met1 || "",
          met2: customer.met2 || "",
          met3: customer.met3 || "",
          province: customer.province || "",
          netType: customer.netType || "",
          date: new Date().toLocaleString(),
          balance: "",
          transactions,
        });
      } catch (error: any) {
        setError(error.message || "Failed to fetch report data");
        setData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [acctNo, FbillCycle, TbillCycle]);

  // Download as Excel (CSV)
  const downloadAsCSV = () => {
    if (!data) return;
    
    // Create CSV content with proper topic section
    const csvContent = [
      // Topic section
      `"Ordinary Reading History Report"`,
      `"Account Number: ${data.accountNumber}"`,
      `"Customer Name: ${data.name || 'N/A'}"`,
      `"Generated: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}"`,
      
      "", // Empty line
      // Data section
      `"Bill Cycle","Bill Month","Reading Date","Meter 1","Meter 2","Meter 3","Consumption","Days","Charge"`,
      ...data.transactions.map((t) => [
        `"${t.billCycle}"`,
        `"${t.year}"`,
        `"${t.readDate}"`,
        `"${t.readMet1}"`,
        `"${t.readMet2}"`,
        `"${t.readMet3}"`,
        `"${t.units}"`,
        `"${t.days}"`,
        `"${t.kwh}"`,
      ].join(",")),
      
      
    ].join("\n");
    
    const blob = createReportCsvBlob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ReadingHistory_${data.accountNumber}_${new Date().toISOString().slice(0, 10)}.csv`;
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
      style={{ minWidth: 320, maxWidth: "80vw" }}
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-4 border-b border-gray-100 pb-2">
        <div className="flex items-center gap-2 mb-2 md:mb-0">
          <FaListOl className="w-5 h-5 text-gray-400" />
          <h2 className="text-lg md:text-xl font-semibold text-gray-800 tracking-tight">
            Reading History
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
          <FaListOl className="text-gray-400 w-4 h-4" /> Reading Records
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
          { label: "Bill Month", accessor: "year" },
          { label: "Reading Date", accessor: "readDate" },
          { label: "Meter 1", accessor: "readMet1" },
          { label: "Meter 2", accessor: "readMet2" },
          { label: "Meter 3", accessor: "readMet3" },
          { label: "Consumption", accessor: "units", align: "right" },
          { label: "Days", accessor: "days", align: "right" },
          { label: "Charge", accessor: "kwh", align: "right" },
        ]}
        data={data.transactions}
        rowKey={(_, idx) => idx}
      />
    </div>
  );
};

export default ReadingHistoryReport;
