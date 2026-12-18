import { createReportCsvBlob, printReportWindow } from "../../utils/reportExport";
import React, { useState, useRef } from "react";
import { FaFileDownload, FaPrint } from "react-icons/fa";

export interface DelayInterestMessageItem {
  FName: string;
  LName: string;
  Address1: string;
  Address2: string;
  Address3: string;
  BillCycle: string;
  CrntRdDate: string;
  LstRdDate: string;
  MnthBill: number;
  SurchgDate: string;
  PrnOutstand: number;
  LasPymntDate: string;
  LasPymntAmt: number;
  LastBill: number;
  BillSettle: number;
  CrAfter30: number;
  CrAfterLastBill: number;
  SurchgAmt: number;
  SurchgBal: number;
  IntRate: number;
  Msg: string;
}

export interface DisconnectionNoticeItem {
  FName: string;
  LName: string;
  Address1: string;
  Address2: string;
  Address3: string;
  BillCycle: string;
  MnthBill: number;
  LastBill: number;
  IntRate: number;
  DtCrsum: number;
  CrAftBil: number;
  PrnOutstand: number;
  NoticeBal: number;
  CrntBalance: number;
  Msg: string;
  ProcessDate: string;
  OrderTime: string;
  AreaName: string;
  TeleNo: string;
  DailyPackNo: string;
  ReaderCode: string;
}

export interface PaymentReminderItem {
  FName: string;
  LName: string;
  Address1: string;
  Address2: string;
  Address3: string;
  BillCycle: string;
  SmsDate: string;
  CrntRdDt: string;
  CrntBalance: number;
  SmsBill: number;
  DrSum: number;
  CrSum: number;
  MonthBill: number;
  SmsMsg: string;
}

export interface BillSmsInquiryData {
  AcctNumber: string;
  AreaCode: string;
  AreaName: string;
  ProvinceName: string;
  ProvinceServer: string;
  CustomerName: string;
  Address: string;
  DailyPackNo?: string;
  ReaderCode?: string;
  DelayInterestMessages: DelayInterestMessageItem[];
  DisconnectionNotices: DisconnectionNoticeItem[];
  PaymentReminders: PaymentReminderItem[];
  ErrorMessage?: string;
}

const fmt = (num?: number, decimals = 2) => {
  if (num === undefined || num === null || isNaN(num)) return "0.00";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

const formatDateDMY = (dateStr?: string) => {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    }
  } catch {}
  return dateStr;
};

const formatBillMonth = (d: DelayInterestMessageItem) => {
  if (d.LstRdDate) {
    const dt = new Date(d.LstRdDate);
    if (!isNaN(dt.getTime())) {
      const m = dt.toLocaleString("en-US", { month: "short" });
      const y = String(dt.getFullYear()).slice(-2);
      return `${m} ${y}`;
    }
  }
  if (d.Msg) {
    const match = d.Msg.match(/month of\s+([A-Za-z]+)\s+(\d{4})/i);
    if (match) {
      const m = match[1].slice(0, 3);
      const y = match[2].slice(-2);
      return `${m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()} ${y}`;
    }
  }
  return d.BillCycle || "-";
};

const formatNoticeMonth = (n: DisconnectionNoticeItem) => {
  if (n.Msg) {
    const match = n.Msg.match(/month of\s+([A-Za-z]+)\s+(\d{4})/i);
    if (match) {
      const m = match[1].slice(0, 3);
      const y = match[2].slice(-2);
      return `${m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()} ${y}`;
    }
  }
  if (n.ProcessDate) {
    try {
      const dt = new Date(n.ProcessDate);
      if (!isNaN(dt.getTime())) {
        dt.setMonth(dt.getMonth() - 1);
        const m = dt.toLocaleString("en-US", { month: "short" });
        const y = String(dt.getFullYear()).slice(-2);
        return `${m} ${y}`;
      }
    } catch {}
  }
  return n.BillCycle || "-";
};

const formatRate = (rate?: number) => {
  if (rate === undefined || rate === null || isNaN(rate)) return "0.000";
  return rate.toFixed(3);
};

const BillSmsInquiry: React.FC = () => {
  const [accountNumber, setAccountNumber] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"reminders" | "notices" | "delay">("delay");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BillSmsInquiryData | null>(null);

  const printRef = useRef<HTMLDivElement>(null);

  const maroon = "text-[#7A0000]";
  const maroonGrad = "bg-gradient-to-r from-[#7A0000] to-[#A52A2A]";

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanAcct = accountNumber.trim();
    if (!cleanAcct) {
      setError("Please enter an Account Number.");
      return;
    }

    setLoading(true);
    setError(null);
    setData(null);

    try {
      const response = await fetch(
        `/misapi/api/customerdetails/bill-sms-inquiry`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ AcctNumber: cleanAcct }),
        }
      );

      if (response.ok) {
        const json = await response.json();
        const resData: BillSmsInquiryData = json.data || json;

        if (resData.ErrorMessage) {
          if (resData.ErrorMessage.includes("not found in headquarters database") || resData.ErrorMessage.includes("Invalid Account Number")) {
            setError(`Invalid Account Number. Customer account '${cleanAcct}' not found.`);
          } else {
            setError(resData.ErrorMessage);
          }
        } else {
          setData(resData);
        }
      } else {
        const errJson = await response.json().catch(() => null);
        setError(errJson?.Message || errJson?.errorMessage || `Request failed (HTTP ${response.status})`);
      }
    } catch (err: any) {
      setError(err.message || "Failed to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const getCategoryTitle = () => {
    if (selectedCategory === "delay") return "Delay Interest Messages";
    if (selectedCategory === "notices") return "Disconnection Notices";
    return "Payment Reminders";
  };

  const readerCode = data?.ReaderCode || data?.DisconnectionNotices?.[0]?.ReaderCode || "-";
  const dailyPackNo = data?.DailyPackNo || data?.DisconnectionNotices?.[0]?.DailyPackNo || "-";

  const handleDownloadCSV = () => {
    if (!data) return;

    let headers: string[] = [];
    let rows: any[][] = [];
    let fileSuffix = selectedCategory;

    if (selectedCategory === "reminders") {
      headers = [
        "Bill Cycle",
        "SMS Date",
        "Read Date",
        "Current Balance",
        "SMS Bill (Outstanding)",
        "DR Sum",
        "CR Sum",
        "Month Bill",
        "SMS Message Sent",
      ];
      rows = (data.PaymentReminders || []).map((r) => [
        r.BillCycle,
        formatDateDMY(r.SmsDate),
        formatDateDMY(r.CrntRdDt),
        r.CrntBalance,
        r.SmsBill,
        r.DrSum,
        r.CrSum,
        r.MonthBill,
        r.SmsMsg,
      ]);
    } else if (selectedCategory === "notices") {
      headers = [
        "Bill Month",
        "Order Time",
        "Outstanding of Last Bill",
        "Monthly Bill",
        "Total Outstanding",
        "Cr After Bill",
        "Unconfirmed Credit",
        "Dis. Notice Balance",
        "Int. Rate",
        "Current Balance",
        "Process Date",
        "SMS Message Sent",
      ];
      rows = (data.DisconnectionNotices || []).map((n) => [
        formatNoticeMonth(n),
        n.OrderTime,
        n.LastBill,
        n.MnthBill,
        n.PrnOutstand,
        n.CrAftBil,
        n.DtCrsum,
        n.NoticeBal,
        formatRate(n.IntRate),
        n.CrntBalance,
        formatDateDMY(n.ProcessDate),
        n.Msg,
      ]);
    } else {
      headers = [
        "Bill Month",
        "Last Reading Date",
        "Current Reading Date",
        "Outstanding as per last bill",
        "Payments received within 30 days",
        "Surcharge Balance",
        "Int. Rate",
        "Surcharge Amount",
        "Surcharge Date",
        "Last Payment Amount",
        "Last Payment Date",
        "Cr After 30 days",
        "Cr After Bill",
        "SMS Message Sent",
      ];
      rows = (data.DelayInterestMessages || []).map((d) => [
        formatBillMonth(d),
        formatDateDMY(d.LstRdDate),
        formatDateDMY(d.CrntRdDate),
        d.LastBill,
        d.BillSettle,
        d.SurchgBal,
        formatRate(d.IntRate),
        d.SurchgAmt,
        formatDateDMY(d.SurchgDate),
        d.LasPymntAmt,
        formatDateDMY(d.LasPymntDate),
        d.CrAfter30,
        d.CrAfterLastBill,
        d.Msg,
      ]);
    }

    const meta = [
      [`${getCategoryTitle()}`],
      [`Account Number : ${data.AcctNumber}`],
      [`${data.CustomerName || ""}`],
      [`${data.Address || ""}`],
      [`Area: ${data.AreaName || data.AreaCode || ""} | Province: ${data.ProvinceName || ""}`],
      ...(selectedCategory === "notices"
        ? [[`Reader Code: ${readerCode} | Daily Pack: ${dailyPackNo}`]]
        : []),
      [],
    ];

    const csvContent = [...meta, headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = createReportCsvBlob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `BillSMS_${data.AcctNumber}_${fileSuffix}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (!printRef.current) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${getCategoryTitle()} - ${data?.AcctNumber}</title>
          <style>
            body { font-family: Arial, sans-serif; font-size: 11px; padding: 20px; color: #333; }
            h2, h3, p { color: #7A0000; margin: 2px 0; }
            .header-sec { margin-bottom: 16px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ccc; padding: 4px 6px; font-size: 10px; }
            th { background-color: #f7f7f7; text-align: center; font-weight: bold; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
          </style>
        </head>
        <body>
          <div class="header-sec">
            <h2>${getCategoryTitle()}</h2>
            <p>Account Number : ${data?.AcctNumber}</p>
            <p>${data?.CustomerName || ""}</p>
            <p>${data?.Address || ""}</p>
            <p style="color: #555; font-size: 10px;">Area: ${data?.AreaName || data?.AreaCode || ""} | Province: ${data?.ProvinceName || ""}</p>
            ${selectedCategory === "notices" ? `<p style="color: #555; font-size: 10px;">Reader Code: ${readerCode} | Daily Pack: ${dailyPackNo}</p>` : ""}
          </div>
          ${printRef.current.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printReportWindow(printWindow);
      printWindow.close();
    }, 300);
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow-md min-h-screen">
      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <h2 className={`text-xl font-bold mb-4 ${maroon}`}>
        Bill SMS Inquiry – Messages & Notices
      </h2>

      {/* ── Search & Filter Form ─────────────────────────────────────────────── */}
      <form onSubmit={handleSearch} className="mb-6 max-w-2xl bg-gray-50 border border-gray-200 rounded-lg p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Account Number: <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Enter 10-digit Account Number (e.g. 2701234567)"
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Select Category: <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as "reminders" | "notices" | "delay")}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#7A0000]"
            >
              <option value="delay">Delay Interest Messages</option>
              <option value="notices">Disconnection Notices</option>
              <option value="reminders">Payment Reminders</option>
            </select>
          </div>
        </div>

        <div className="mt-4">
          <button
            type="submit"
            disabled={loading}
            className={`px-6 py-2 text-white text-sm font-medium rounded-md shadow ${maroonGrad} hover:opacity-90 transition disabled:opacity-50`}
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </div>
      </form>

      {/* ── Error Banner ─────────────────────────────────────────────────────── */}
      {error && (
        <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">
          {error}
        </div>
      )}

      {/* ── Results Container ────────────────────────────────────────────────── */}
      {data && (
        <div className="space-y-6">
          {/* Customer Meta Header - Shows Area & Province (NO server name or IP) */}
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b pb-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-[#7A0000]">
                {getCategoryTitle()}
              </h3>
              <p className="text-sm font-bold text-[#7A0000]">
                Account Number : {data.AcctNumber}
              </p>
              <p className="text-sm font-bold text-[#7A0000]">
                {data.CustomerName}
              </p>
              <p className="text-xs font-bold text-[#7A0000]">
                {data.Address}
              </p>
              <p className="text-xs text-gray-600 pt-1">
                Area: <strong className="text-gray-800">{data.AreaName || data.AreaCode}</strong> | Province: <strong className="text-gray-800">{data.ProvinceName || "-"}</strong>
              </p>
              {selectedCategory === "notices" && (
                <p className="text-xs text-gray-600">
                  Reader Code: <strong className="text-gray-800">{readerCode}</strong> | Daily Pack: <strong className="text-gray-800">{dailyPackNo}</strong>
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleDownloadCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-blue-400 text-blue-700 bg-white hover:bg-blue-50 text-xs font-medium rounded-md transition shadow-sm"
              >
                <FaFileDownload /> CSV
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-green-400 text-green-700 bg-white hover:bg-green-50 text-xs font-medium rounded-md transition shadow-sm"
              >
                <FaPrint /> Print / PDF
              </button>
            </div>
          </div>

          {/* ── Table Container ────────────────────────────────────────────────── */}
          <div ref={printRef} className="overflow-x-auto border border-gray-300 rounded-sm">
            {/* 1. Delay Interest Messages (SMS Message in sub-row below each record) */}
            {selectedCategory === "delay" && (
              <table className="w-full text-[11px] text-left border-collapse">
                <thead className="bg-gray-50 text-gray-800 font-bold border-b">
                  <tr>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Bill<br />Month</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Last Reading<br />Date</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Current<br />Reading<br />Date</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Outstanding<br />as per last<br />bill</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Payments<br />received<br />within 30<br />days</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Surcharge<br />Balance</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Int. Rate</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Surcharge<br />Amount</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Surcharge<br />Date</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Last Payment<br />Amount</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Last Payment<br />Date</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Cr After 30<br />days</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Cr After<br />Bill</th>
                  </tr>
                </thead>
                <tbody>
                  {(!data.DelayInterestMessages || data.DelayInterestMessages.length === 0) ? (
                    <tr>
                      <td colSpan={13} className="p-4 text-center text-gray-500">
                        No delay interest messages found for this account.
                      </td>
                    </tr>
                  ) : (
                    data.DelayInterestMessages.map((d, i) => (
                      <React.Fragment key={i}>
                        <tr className="hover:bg-gray-50/80 border-b">
                          <td className="border border-gray-300 p-2 text-center font-medium whitespace-nowrap">
                            {formatBillMonth(d)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatDateDMY(d.LstRdDate)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatDateDMY(d.CrntRdDate)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(d.LastBill)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(d.BillSettle)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(d.SurchgBal)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatRate(d.IntRate)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(d.SurchgAmt)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatDateDMY(d.SurchgDate)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(d.LasPymntAmt)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatDateDMY(d.LasPymntDate)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(d.CrAfter30)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(d.CrAfterLastBill)}
                          </td>
                        </tr>
                        <tr className="border-b bg-white">
                          <td colSpan={13} className="border border-gray-300 px-3 py-1.5 font-mono text-[11px] text-gray-800">
                            {d.Msg || "-"}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* 2. Disconnection Notices (SMS Message in sub-row below each record) */}
            {selectedCategory === "notices" && (
              <table className="w-full text-[11px] text-left border-collapse">
                <thead className="bg-gray-50 text-gray-800 font-bold border-b">
                  <tr>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Bill Month</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Order Time</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Outstanding of<br />Last Bill</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Monthly Bill</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Total Outstanding</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Cr After Bill</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Unconfirmed<br />Credit</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Dis. Notice<br />Balance</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Int. Rate</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Current Balance</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Process Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(!data.DisconnectionNotices || data.DisconnectionNotices.length === 0) ? (
                    <tr>
                      <td colSpan={11} className="p-4 text-center text-gray-500">
                        No disconnection notices found for this account.
                      </td>
                    </tr>
                  ) : (
                    data.DisconnectionNotices.map((n, i) => (
                      <React.Fragment key={i}>
                        <tr className="hover:bg-gray-50/80 border-b">
                          <td className="border border-gray-300 p-2 text-center font-medium whitespace-nowrap">
                            {formatNoticeMonth(n)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap font-medium text-blue-900">
                            {n.OrderTime || "-"}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(n.LastBill)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(n.MnthBill)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(n.PrnOutstand)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(n.CrAftBil)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right whitespace-nowrap">
                            {fmt(n.DtCrsum)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right text-red-700 font-bold whitespace-nowrap">
                            {fmt(n.NoticeBal)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatRate(n.IntRate)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right font-medium whitespace-nowrap">
                            {fmt(n.CrntBalance)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatDateDMY(n.ProcessDate)}
                          </td>
                        </tr>
                        <tr className="border-b bg-white">
                          <td colSpan={11} className="border border-gray-300 px-3 py-1.5 font-mono text-[11px] text-gray-800">
                            {n.Msg || "-"}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* 3. Payment Reminders (SMS Message in sub-row below each record) */}
            {selectedCategory === "reminders" && (
              <table className="w-full text-[11px] text-left border-collapse">
                <thead className="bg-gray-50 text-gray-800 font-bold border-b">
                  <tr>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Bill Cycle</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">SMS Date</th>
                    <th className="border border-gray-300 p-2 text-center whitespace-nowrap">Read Date</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Current Balance</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">SMS Bill (Outstd)</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">DR Sum</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">CR Sum</th>
                    <th className="border border-gray-300 p-2 text-right whitespace-nowrap">Month Bill</th>
                  </tr>
                </thead>
                <tbody>
                  {(!data.PaymentReminders || data.PaymentReminders.length === 0) ? (
                    <tr>
                      <td colSpan={8} className="p-4 text-center text-gray-500">
                        No payment reminders found for this account.
                      </td>
                    </tr>
                  ) : (
                    data.PaymentReminders.map((r, i) => (
                      <React.Fragment key={i}>
                        <tr className="hover:bg-gray-50/80 border-b">
                          <td className="border border-gray-300 p-2 text-center font-mono">{r.BillCycle}</td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap font-medium text-blue-900">
                            {formatDateDMY(r.SmsDate)}
                          </td>
                          <td className="border border-gray-300 p-2 text-center whitespace-nowrap">
                            {formatDateDMY(r.CrntRdDt)}
                          </td>
                          <td className="border border-gray-300 p-2 text-right font-medium">{fmt(r.CrntBalance)}</td>
                          <td className="border border-gray-300 p-2 text-right text-red-700 font-medium">{fmt(r.SmsBill)}</td>
                          <td className="border border-gray-300 p-2 text-right">{fmt(r.DrSum)}</td>
                          <td className="border border-gray-300 p-2 text-right">{fmt(r.CrSum)}</td>
                          <td className="border border-gray-300 p-2 text-right">{fmt(r.MonthBill)}</td>
                        </tr>
                        <tr className="border-b bg-white">
                          <td colSpan={8} className="border border-gray-300 px-3 py-1.5 font-mono text-[11px] text-gray-800">
                            {r.SmsMsg || "-"}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default BillSmsInquiry;
