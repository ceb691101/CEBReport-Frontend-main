import type { BulkCustomerTransDetails, customerTransDetail, ReadDetails } from "../data/DataTypes";

export type CustomerType = "Ordinary" | "Bulk";

export const customerReportFormats = {
  Ordinary: [
    { value: "transaction-details", label: "Transaction Details" },
    { value: "transaction-details-format-2", label: "Transaction Details Format II" },
    { value: "reading-history", label: "Reading History" },
  ],
  Bulk: [
    { value: "breakup-1", label: "Breakup I" },
    { value: "breakup-2", label: "Breakup II" },
    { value: "breakup-3", label: "Breakup III" },
    { value: "breakup-4", label: "Breakup IV" },
    { value: "transaction-details-including-readings", label: "Transaction Details (inc. Readings)" },
  ],
} as const;

export type CustomerReportFormat = (typeof customerReportFormats)[CustomerType][number]["value"];

export type CustomerInformationRequest = {
  acctNo: string;
  FbillCycle: number;
  TbillCycle: number;
  reportFormat?: CustomerReportFormat;
};

export type CustomerBillingMonth = {
  billCycle: number;
  label: string;
};

export type CustomerInformationReport = {
  customerType: CustomerType;
  reportFormat?: CustomerReportFormat | null;
  ordinaryReadings: ReadDetails[];
  ordinaryTransactions: customerTransDetail[];
  bulkTransactions: (BulkCustomerTransDetails & { totPayment?: number | null; fixedChg?: number | null })[];
  ordinaryCustomer?: {
    acctNumber?: string;
    name?: string;
    address?: string;
    tariff?: string;
    areaName?: string;
    province?: string;
    wlkOdr?: string;
    met1?: string;
    met2?: string;
    met3?: string;
    netType?: string;
  } | null;
};

export const isCustomerAccountNumber = (account: string) => /^[0-9]{10}$/.test(account);

async function requestCustomerInformation<T>(
  route: "months" | "report",
  request: { acctNo: string },
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/misapi/api/customerdetails/customer-information/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(request),
    signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.errorMessage || !result?.data) {
    throw new Error(result?.errorMessage || result?.Message || "The billing service is unavailable. Please try again.");
  }
  return result.data;
}

export const getCustomerBillingMonths = (acctNo: string, signal: AbortSignal) =>
  requestCustomerInformation<{ customerType: CustomerType; months: CustomerBillingMonth[] }>("months", { acctNo }, signal);

export const getCustomerInformationReport = (request: CustomerInformationRequest, signal?: AbortSignal) =>
  requestCustomerInformation<CustomerInformationReport>("report", request, signal);
