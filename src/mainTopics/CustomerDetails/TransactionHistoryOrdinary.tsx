import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useState, useEffect, useRef } from 'react';
import { MdPermIdentity, MdDateRange } from "react-icons/md";
import { FaFileDownload, FaPrint } from "react-icons/fa";
import { postJSON } from "../../helpers/LoginHelper";
import { useReportScope } from "../../hooks/useReportScope";
import { useUser } from "../../contexts/UserContext";

type BillCycleOption = {
  code: string;
  label: string;
};

type HistoryTransaction = {
  trnsac_date?: string | null;
  transac_desc?: string | null;
  pmnt_date?: string | null;
  trnsac_amt?: number | null;
  crdt_code?: string | null;
  cf_amt?: number | null;
  bf_amt?: number | null;
};

const FIRST_BILL_CYCLE = 101;
const cycleDateFormat = new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
const amountFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const transactionHeaders = ["Bill Month", "Transaction Date", "Description", "Payment Date", "Credit (Rs.)", "Debit (Rs.)", "Balance"];

const csvRow = (values: (string | null | undefined)[]) =>
  values.map((value) => `"${(value ?? "").replace(/"/g, '""')}"`).join(",");

const TransactionHistoryOrdinary: React.FC = () => {
  const { level, locked } = useReportScope();
  useUser();
  const lockedRegionCode = locked["Region"]?.code;
  const lockedProvinceCode = locked["Province"]?.code;
  const lockedAreaCode = locked["Area"]?.code;

  const [accountNumber, setAccountNumber] = useState('');
  const [fromBillCycle, setFromBillCycle] = useState('');
  const [months, setMonths] = useState<BillCycleOption[]>([]);
  const [monthsLoading, setMonthsLoading] = useState(true);
  const [monthsError, setMonthsError] = useState(false);
  const [monthsAttempt, setMonthsAttempt] = useState(0);
  const [allOrdinaryAreas, setAllOrdinaryAreas] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  const printRef = useRef<HTMLDivElement>(null);

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  useEffect(() => {
    const request = new AbortController();
    const loadMonths = async () => {
      try {
        const response = await fetch("/misapi/api/ordinary/areas/billcycle/min", { signal: request.signal });
        if (!response.ok) throw new Error("Could not load bill cycles.");
        const result = await response.json();
        const latestCycle = Number(result?.data?.MaxBillCycle);
        if (result?.errorMessage || !Number.isSafeInteger(latestCycle) || latestCycle < FIRST_BILL_CYCLE) {
          throw new Error("Could not load the latest bill cycle.");
        }
        if (request.signal.aborted) return;

        // Cycle 101 is January 1997. Keep older cycles available for finalized accounts.
        setMonths(Array.from({ length: latestCycle - FIRST_BILL_CYCLE + 1 }, (_, index) => {
          const cycle = latestCycle - index;
          const date = new Date(Date.UTC(1997, cycle - FIRST_BILL_CYCLE, 1));
          return { code: String(cycle), label: `${cycle} - ${cycleDateFormat.format(date)}` };
        }));
      } catch {
        if (!request.signal.aborted) setMonthsError(true);
      } finally {
        if (!request.signal.aborted) setMonthsLoading(false);
      }
    };

    void loadMonths();
    return () => request.abort();
  }, [monthsAttempt]);

  // Fetch ordinary areas on mount to enforce geographical scoping check (level < 80)
  useEffect(() => {
    if (level >= 80) return;

    const fetchAllAreas = async () => {
      try {
        const response = await fetch("/misapi/api/ordinary/areas");
        if (!response.ok) throw new Error("Failed to fetch ordinary areas");
        const result = await response.json();
        if (result?.data && Array.isArray(result.data)) {
          setAllOrdinaryAreas(result.data);
        }
      } catch (err) {
        console.error("Error fetching areas for scope verification:", err);
      }
    };

    fetchAllAreas();
  }, [level]);

  const handleViewDetails = async () => {
    if (!accountNumber) {
      setError("Please enter an Account Number.");
      return;
    }

    setLoading(true);
    setError(null);
    setData(null);

    try {
      const payload = {
        account_no: accountNumber,
        from_cycle: fromBillCycle
      };

      const result = await postJSON("/MRMSAPI/API/Customer/GetOrdinaryCustomertranhst_asc", payload);
      
      if (result && result.error) {
        throw new Error(result.error);
      }
      if (result && result.common_exception && result.common_exception.Message) {
        throw new Error("API Database Error: " + result.common_exception.Message);
      }

      // Check level-based access control (LBAC) for users below HQ (Level < 80)
      if (level < 80 && result?.customer_master_detail) {
        const returnedAreaCode = String(result.customer_master_detail.area_code || "").trim().toLowerCase();
        
        // Find the area details from ordinary areas list
        const matchedArea = allOrdinaryAreas.find(
          (a: any) => String(a.AreaCode || a.areaCode || "").trim().toLowerCase() === returnedAreaCode
        );

        if (!matchedArea) {
          // Fail secure if area code is not matched
          throw new Error("This account is outside your access scope.");
        }

        const areaCode = String(matchedArea.AreaCode || matchedArea.areaCode || "").trim().toLowerCase();
        const provCode = String(matchedArea.ProvCode || matchedArea.provCode || "").trim().toLowerCase();
        const regionCode = String(matchedArea.Region || matchedArea.region || "").trim().toLowerCase();

        let isAuthorized = false;
        if (level < 60 && lockedAreaCode) {
          isAuthorized = areaCode === lockedAreaCode.trim().toLowerCase();
        } else if (level === 60 && lockedProvinceCode) {
          isAuthorized = provCode === lockedProvinceCode.trim().toLowerCase();
        } else if (level === 70 && lockedRegionCode) {
          isAuthorized = regionCode === lockedRegionCode.trim().toLowerCase();
        } else {
          isAuthorized = true;
        }

        if (!isAuthorized) {
          throw new Error("This account is outside your access scope.");
        }
      }

      setData(result);
    } catch (err: any) {
      setError(err.message || "An error occurred while fetching the transaction history.");
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setData(null);
    setError(null);
  };

  const printPDF = () => {
    const content = printRef.current;
    if (!content) return;

    const printWindow = window.open("", "_blank", "width=1200,height=800");
    if (!printWindow) return;

    const generatedDate = new Date().toLocaleDateString();
    const generatedTime = new Date().toLocaleTimeString();

    printWindow.document.write(`
      <html>
        <head>
          <title>Transaction History - Ordinary</title>
          <style>
            body { font-family: Arial, sans-serif; font-size: 12px; margin: 10mm; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #d1d5db; padding: 6px 8px; font-size: 11px; }
            th { background-color: #f0f0f0 !important; color: black !important; text-align: left; font-weight: bold; }
            tr.bg-\\[\\#7A0000\\] { background-color: #f0f0f0 !important; color: black !important; }
            .grid { display: grid; }
            .grid-cols-\\[150px_1fr\\] { grid-template-columns: 150px 1fr; }
            .gap-y-3 { row-gap: 8px; }
            .text-xl { font-size: 16px; }
            .font-bold { font-weight: bold; }
            .mb-6 { margin-bottom: 16px; }
            .mb-8 { margin-bottom: 24px; }
            .text-\\[\\#7A0000\\] { color: #7A0000; }
            .flex { display: flex; }
            .justify-end { justify-content: flex-end; }
            .ml-4 { margin-left: 16px; }
            .text-right { text-align: right; }
            .font-semibold { font-weight: 600; }
            .credit-amount { color: #115e59; }
            .debit-amount { color: #1e40af; }
            tfoot td, tfoot th { background-color: #e5e7eb !important; }
            .bg-white { background-color: white; }
            .bg-gray-50 { background-color: #f9fafb; }
            
            @page {
              margin-bottom: 18mm;
              @bottom-left {
                content: "Generated on: ${generatedDate} at ${generatedTime} | Reporting@2026";
                font-size: 9px;
                color: #666;
                font-family: Arial;
              }
              @bottom-right {
   
              content: "Page " counter(page) " of " counter(pages);
                font-size: 9px;
                color: #666;
                font-family: Arial;
              }
            }
          </style>
        </head>
        <body>
          ${content.innerHTML}
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    printReportWindow(printWindow);
  };

  // If data exists, render the report
  if (data) {
    const customer = data.customer_master_detail || {};
    const trxList: HistoryTransaction[] = data.trxList || [];

    const tableData = trxList.map((t) => {
      let billMonthStr = "";
      if (t.trnsac_date) {
        const parts = t.trnsac_date.split("-");
        if (parts.length >= 2) {
          billMonthStr = parts[1].charAt(0).toUpperCase() + parts[1].slice(1).toLowerCase() + " " + parts[0];
        }
      }

      const direction = t.crdt_code?.trim().toUpperCase();
      const amount = t.trnsac_amt ?? null;
      const balance = t.cf_amt != null ? Math.abs(t.cf_amt).toFixed(2) + (t.cf_amt < 0 ? " C" : " D") : "";

      return {
        billMonth: billMonthStr,
        transactionDate: t.trnsac_date,
        description: t.transac_desc,
        paymentDate: t.pmnt_date,
        credit: direction === "C" ? amount : null,
        debit: direction === "D" ? amount : null,
        balance,
      };
    });
    const totals = tableData.reduce((sum, row) => ({
      credit: sum.credit + (row.credit ?? 0),
      debit: sum.debit + (row.debit ?? 0),
    }), { credit: 0, debit: 0 });

    const downloadAsCSV = () => {
      const rows = [
        "Transaction History - Ordinary Report",
        csvRow(["Account Number", customer.acct_number]),
        "",
        csvRow(transactionHeaders),
        ...tableData.map((row) => csvRow([
          row.billMonth, row.transactionDate, row.description, row.paymentDate,
          row.credit?.toFixed(2), row.debit?.toFixed(2), row.balance,
        ])),
      ];
      if (tableData.length > 0) {
        rows.push(csvRow(["", "", "", "Total", totals.credit.toFixed(2), totals.debit.toFixed(2), ""]));
      }

      const url = window.URL.createObjectURL(createReportCsvBlob([rows.join("\n")], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `TransactionHistory_${customer.acct_number || 'export'}.csv`;
      link.click();
      window.URL.revokeObjectURL(url);
    };

    // Determine B/F Balance from the first transaction
    let bfBalanceStr = "0.00";
    if (trxList.length > 0) {
      const bfAmt = trxList[0].bf_amt ?? 0;
      const isCr = bfAmt < 0;
      bfBalanceStr = Math.abs(bfAmt).toFixed(2) + (isCr ? " C" : " D");
    }

    return (
      <div className="max-w-6xl mx-auto p-4 bg-white rounded-lg shadow border border-gray-100 font-sans text-sm">
        <div className="flex justify-between items-center mb-6">
          <div></div>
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
              onClick={handleBack}
              className="px-4 py-1.5 bg-[#7A0000] hover:bg-[#A52A2A] text-xs rounded-md text-white flex items-center shadow-sm transition"
            >
              Back to Form
            </button>
          </div>
        </div>

        <div ref={printRef} className="p-4 bg-white">
          <h2 className={`text-xl font-bold mb-6 ${maroon}`}>Transaction History - Ordinary</h2>
          
          <div className="grid grid-cols-[150px_1fr] gap-y-3 mb-8 text-sm text-gray-900 font-medium">
            <div>Account No</div>
            <div>{customer.acct_number}</div>
            
            <div>Name</div>
            <div>{customer.cust_fname} {customer.cust_lname}</div>
            
            <div>Address</div>
            <div>{customer.address_1} {customer.address_2} {customer.address_3}</div>
            
            <div>Tariff</div>
            <div>{customer.tariff_code}</div>
            
            <div>Area</div>
            <div>{customer.area_code} - {customer.area_name}</div>
          </div>

          <div className="flex justify-end font-bold text-sm text-gray-900 mb-2">
            B/F Balance: <span className="ml-4">{bfBalanceStr}</span>
          </div>

          <div className="overflow-x-auto max-h-[500px] overflow-y-auto mt-4 print:max-h-none print:overflow-visible">
            <table className="w-full text-xs border-collapse border border-gray-200">
              <thead className="sticky top-0 z-10 bg-[#7A0000] print:table-row-group">
                <tr className="bg-[#7A0000] text-white">
                  {transactionHeaders.map((header, index) => (
                    <th key={header} scope="col" className={`p-2 whitespace-nowrap font-semibold ${index >= 4 ? "text-right" : "text-left"}`}>
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableData.length > 0 ? (
                  tableData.map((record, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="p-2 border-b border-gray-100">{record.billMonth}</td>
                      <td className="p-2 border-b border-gray-100">{record.transactionDate}</td>
                      <td className="p-2 border-b border-gray-100">{record.description}</td>
                      <td className="p-2 border-b border-gray-100">{record.paymentDate}</td>
                      <td className="credit-amount p-2 text-right whitespace-nowrap tabular-nums font-semibold border border-gray-200" style={{ color: "#115e59" }}>
                        {record.credit == null ? "-" : amountFormat.format(record.credit)}
                      </td>
                      <td className="debit-amount p-2 text-right whitespace-nowrap tabular-nums font-semibold border border-gray-200" style={{ color: "#1e40af" }}>
                        {record.debit == null ? "-" : amountFormat.format(record.debit)}
                      </td>
                      <td className="p-2 text-right font-semibold border-b border-gray-100">{record.balance}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={transactionHeaders.length} className="p-4 text-center text-gray-500">
                      No data found.
                    </td>
                  </tr>
                )}
              </tbody>
              {tableData.length > 0 && (
                <tfoot className="bg-gray-200 font-semibold">
                  <tr>
                    <th scope="row" colSpan={4} className="p-2 text-right">Total</th>
                    <td className="credit-amount p-2 text-right whitespace-nowrap tabular-nums border border-gray-300" style={{ color: "#115e59" }}>{amountFormat.format(totals.credit)}</td>
                    <td className="debit-amount p-2 text-right whitespace-nowrap tabular-nums border border-gray-300" style={{ color: "#1e40af" }}>{amountFormat.format(totals.debit)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Render form
  return (
    <div className="max-w-7xl mx-auto p-4 text-sm font-sans">
      <div className="border border-gray-200 rounded-xl p-4 bg-white shadow w-full">
        <h3 className={`text-xl font-bold mb-4 ${maroon}`}>Transaction History (Including Finalized Accounts)</h3>
        
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="flex flex-col">
            <label className={`${maroon} text-xs font-medium flex items-center gap-1.5 mb-1`}>
              <MdPermIdentity className={maroon} size={16} />
              Account Number
            </label>
            <input 
              type="text" 
              className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-[#7A0000] focus:border-transparent"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Enter account number"
            />
          </div>
          
          <div className="flex flex-col">
            <label htmlFor="ordinary-history-bill-cycle" className={`${maroon} text-xs font-medium flex items-center gap-1.5 mb-1`}>
              <MdDateRange className={maroon} size={16} />
              From Bill Cycle
            </label>
            <select 
              id="ordinary-history-bill-cycle"
              className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-[#7A0000] focus:border-transparent text-gray-700"
              value={fromBillCycle}
              onChange={(e) => setFromBillCycle(e.target.value)}
              disabled={monthsLoading || monthsError}
            >
              <option value="">{monthsLoading ? "Loading bill cycles…" : "Select bill cycle"}</option>
              {months.map((month) => (
                <option key={month.code} value={month.code}>
                  {month.label}
                </option>
              ))}
            </select>
            {monthsError && (
              <div role="alert" className="mt-1 text-xs text-red-700">
                Could not load bill cycles. {" "}
                <button type="button" className="underline" onClick={() => {
                  setMonthsError(false);
                  setMonthsLoading(true);
                  setMonthsAttempt((attempt) => attempt + 1);
                }}>
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="w-full mt-6 flex justify-end">
          <button 
            className={`px-6 py-2 rounded-md font-medium text-xs transition-opacity duration-300 shadow text-white flex items-center justify-center min-w-[120px] ${
              loading || monthsLoading || monthsError ? "bg-gray-400 cursor-not-allowed" : `${maroonGrad} hover:opacity-90`
            }`}
            onClick={handleViewDetails}
            disabled={loading || monthsLoading || monthsError}
          >
            {loading ? "Loading..." : "View Details"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TransactionHistoryOrdinary;
