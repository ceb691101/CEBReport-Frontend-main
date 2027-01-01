import { useEffect, useState, type FormEvent } from "react";
import { MdDateRange, MdPermIdentity } from "react-icons/md";
import {
  CustomerInformationRequestError,
  getCustomerBillingMonths,
  isCustomerAccountNumber,
  customerReportFormats,
  type CustomerBillingMonth,
  type CustomerInformationRequest,
  type CustomerReportFormat,
  type CustomerType,
} from "../../../../services/customerInformation";

type Props = {
  onSubmit: (details: CustomerInformationRequest) => void;
  generating?: boolean;
  onAccountChange?: () => void;
};

const BillingForm = ({ onSubmit, generating = false, onAccountChange }: Props) => {
  const [acctNo, setAcctNo] = useState("");
  const [customerType, setCustomerType] = useState<CustomerType | null>(null);
  const [reportFormat, setReportFormat] = useState<CustomerReportFormat | "">("");
  const [fromMonth, setFromMonth] = useState("");
  const [toMonth, setToMonth] = useState("");
  const [months, setMonths] = useState<CustomerBillingMonth[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retryMonths?: boolean } | null>(null);
  const [monthsAttempt, setMonthsAttempt] = useState(0);

  useEffect(() => {
    const account = acctNo.trim();
    if (!isCustomerAccountNumber(account)) return;

    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await getCustomerBillingMonths(account, request.signal);
        if (request.signal.aborted) return;
        setCustomerType(result.customerType);
        setMonths(result.months);
        if (!result.months.length) setError({ message: "No billing months found for this account." });
      } catch (err) {
        if (!request.signal.aborted) {
          setError({
            message: err instanceof Error ? err.message : "Could not load billing months.",
            retryMonths: err instanceof CustomerInformationRequestError && err.retryable,
          });
        }
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }, 500);
    return () => {
      window.clearTimeout(timer);
      request.abort();
    };
  }, [acctNo, monthsAttempt]);

  const changeAccount = (value: string) => {
    setAcctNo(value);
    setCustomerType(null);
    setReportFormat("");
    setMonths([]);
    setFromMonth("");
    setToMonth("");
    setLoading(false);
    setError(null);
    onAccountChange?.();
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (generating || loading || !customerType || !reportFormat || !fromMonth || !toMonth) return;
    if (Number(fromMonth) > Number(toMonth)) {
      setError({ message: "From month must be on or before To month." });
      return;
    }
    setError(null);
    onSubmit({ acctNo: acctNo.trim(), FbillCycle: Number(fromMonth), TbillCycle: Number(toMonth), reportFormat });
  };

  return (
    <>
      <form
        onSubmit={handleFormSubmit}
        className="grid w-full items-end gap-4 rounded-lg border border-gray-100 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
      >
        <div className="flex min-w-0 flex-col">
          <label htmlFor="customer-info-account" className="text-xs text-gray-600 flex items-center gap-1.5 mb-1">
            <MdPermIdentity className="text-[#800000] text-sm" />
            Account Number
          </label>
          <input
            id="customer-info-account"
            type="text"
            inputMode="numeric"
            value={acctNo}
            onChange={(e) => changeAccount(e.target.value.trim())}
            pattern="[0-9]{10}"
            title="Enter a 10-digit account number"
            disabled={generating}
            className="rounded-md bg-gray-50 h-8 px-3 text-xs border border-gray-200 focus:border-[#800000] focus:ring-1 focus:ring-[#800000]/20 outline-none transition-colors"
            required
            placeholder="Enter account number"
          />
        </div>

        <div className="flex min-w-0 flex-col">
          <label htmlFor="customer-info-format" className="mb-1 text-xs text-gray-600">Report Format</label>
          <select
            id="customer-info-format"
            value={reportFormat}
            onChange={(e) => setReportFormat(e.target.value as CustomerReportFormat | "")}
            className="h-8 rounded-md border border-gray-200 bg-gray-50 px-3 text-xs text-gray-700 focus:border-[#800000] focus:outline-none focus:ring-1 focus:ring-[#800000]/20"
            required
            disabled={loading || generating || !customerType}
          >
            <option value="">{loading ? "Validating account…" : "Select report format"}</option>
            {customerType && customerReportFormats[customerType].map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        {[
          { id: "customer-info-from", label: "From month", value: fromMonth, setValue: setFromMonth },
          { id: "customer-info-to", label: "To month", value: toMonth, setValue: setToMonth },
        ].map(({ id, label, value, setValue }) => (
          <div className="flex min-w-0 flex-col" key={id}>
            <label htmlFor={id} className="text-xs text-gray-600 flex items-center gap-1.5 mb-1">
              <MdDateRange className="text-[#800000] text-sm" />
              {label}
            </label>
            <select
              id={id}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              className="rounded-md bg-gray-50 h-8 px-3 text-xs border border-gray-200 focus:border-[#800000] focus:ring-1 focus:ring-[#800000]/20 outline-none transition-colors text-gray-700"
              required
              disabled={loading || generating || months.length === 0}
            >
              <option value="">{loading ? "Loading months…" : "Select month"}</option>
              {months.map((month) => (
                <option key={month.billCycle} value={month.billCycle}>{month.label}</option>
              ))}
            </select>
          </div>
        ))}

        <button
          type="submit"
          disabled={generating || loading || !customerType || !reportFormat || !fromMonth || !toMonth}
          className="h-8 whitespace-nowrap rounded-md bg-[#800000] px-4 text-xs font-medium text-white transition-colors hover:bg-[#800000]/90 focus:outline-none focus:ring-2 focus:ring-[#800000]/20 disabled:opacity-60 sm:justify-self-start"
        >
          {generating ? "Generating…" : "Generate Report"}
        </button>
      </form>
      {error && (
        <div role="alert" className="mt-2 text-xs text-red-700">
          <p>{error.message}</p>
          {error.retryMonths && (
            <button type="button" className="mt-1 font-medium underline" onClick={() => {
              setError(null);
              setLoading(true);
              setMonthsAttempt((attempt) => attempt + 1);
            }}>
              Retry loading billing months
            </button>
          )}
        </div>
      )}
    </>
  );
};

export default BillingForm;
