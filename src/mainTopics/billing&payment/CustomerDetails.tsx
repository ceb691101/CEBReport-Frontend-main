import { useState } from "react";
import { useDispatch } from "react-redux";
import BillingForm from "../../components/mainTopics/billing&payments/customerDetails/Billing_Form";
import CustomerInformationTables from "../../components/mainTopics/billing&payments/customerDetails/CustomerInformationTables";

import {
  getCustomerInformationReport,
  type CustomerInformationReport,
  type CustomerInformationRequest,
} from "../../services/customerInformation";
import { setBillingData } from "../../redux/slices/BillingSlice";

const CustomerDetails = () => {
  const [report, setReport] = useState<CustomerInformationReport | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const dispatch = useDispatch();

  const handleFormSubmit = async (details: CustomerInformationRequest) => {
    setGenerating(true);
    setError("");
    setReport(null);
    try {
      const result = await getCustomerInformationReport(details);
      setReport(result);
      dispatch(setBillingData(details));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the customer report.");
    } finally {
      setGenerating(false);
    }
  };

  const hasRows = report && (
    report.ordinaryReadings.length > 0 || report.ordinaryTransactions.length > 0 || report.bulkTransactions.length > 0
  );
  return (
    <div className="p-2 sm:p-2 md:p-1 w-full max-w-[2000px] mx-auto">
      <div className="w-full flex flex-col gap-2 sm:gap-4 text-sm">
        <BillingForm onSubmit={handleFormSubmit} generating={generating} onAccountChange={() => {
          setReport(null);
          setError("");
        }} />
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {report && !hasRows && <p role="status" className="mt-4 text-sm">No records found for the selected months.</p>}
      {hasRows && <CustomerInformationTables report={report} />}
    </div>
  );
};

export default CustomerDetails;
