import {useEffect, useState} from "react";
import {Navigate, Route} from "react-router-dom";
import Layout from "../Layout";
import General from "../pages/General";
import Analysis from "../pages/Analysis";
import PucslLiss from "../pages/PucslLiss";
import PUCSLTestingCategory from "../mainTopics/PUCSL/PUCSLTestingCategory";
import PUCSLSolarConnectionSummaryDifferent from "../mainTopics/PUCSL/PUCSLSolarConnectionSummaryDifferent";
import Inventory from "../pages/Inventory";
import Collections from "../pages/Collections";
import TrialBalance from "../pages/TrialBalance";
import BillingPayment from "../pages/BillingPayment";
import SolarInformation from "../pages/SolarInformation";
import IncomeExpenditure from "../pages/IncomeExpenditure";
import ConsumptionAnalysis from "../pages/ConsumptionAnalysis";
import WorkInProgress from "../pages/WorkInProgress";
import BulkReporting from "../components/mainTopics/billing&payments/customerDetails/reports/BulkReporting";
import OrdinaryReadingHistory from "../components/mainTopics/billing&payments/customerDetails/reports/OrdinaryReadingHistory";
import TransactionHistoryReport from "../components/mainTopics/billing&payments/customerDetails/reports/TransactionHistoryReport";
import JobCardDetails from "../pages/JobCardDetails";
import JobProgressReports from "../pages/JobProgressReports";
import LedgerCardDetails from "../pages/LedgerCardDetails";
import CashBookDetails from "../pages/CashBookDetails";
import PIVDetails from "../pages/PIVDetails";
import SolarJobsDetails from "../pages/SolarJobsDetails";
import PhysicalVerificationDetails from "../pages/PhysicalVerificationDetails";
import BillingFinanceReports from "../pages/BillingFinanceReports";
import TransmissionBilling from "../pages/TransmissionBilling";
import SolarReligiousPurpose from "../pages/SolarReligiousPurpose";
import AdminHome from "../pages/AdminHome";
import CcApplicationProgress from "../mainTopics/SolarJobs/CcApplicationProgress";
import SolarPendingJobsReport from "../mainTopics/SolarJobs/SolarPendingJobsReport";
import FIFODetails from "../pages/FIFODetails";
import ReportCatalog from "../pages/ReportCatalog";
import SMCManagementInfo from "../pages/SMCManagementInfo";
import FIFO from "../pages/FIFO";
import Construction from "../pages/Construction";
import ConstructionNew from "../pages/ConstructionNew";
import Common from "../pages/Common";
import SMC from "../pages/SMC";
import GeneralLedger from "../pages/GeneralLedger";
import Commercial from "../pages/Commercial";
import CheckListError from "../pages/CheckListError";
import ASDErrorFixMITFIN from "../pages/ASDErrorFixMITFIN";
import ASDErrorFixFIFO from "../pages/ASDErrorFixFIFO";
import ASDErrorFixSMC from "../pages/ASDErrorFixSMC";
import { useUser } from "../contexts/UserContext";
import { loadRoleBasedSidebarData } from "../data/SideBarData";

const PucslTestingRoute = () => {
	const { user } = useUser();
	const epfNo = user?.Userno?.trim() ?? "";
	const [hasAccess, setHasAccess] = useState<boolean | null>(null);

	useEffect(() => {
		let active = true;
		setHasAccess(null);
		if (!epfNo) {
			setHasAccess(false);
			return () => { active = false; };
		}

		void loadRoleBasedSidebarData(epfNo).then(({ data }) => {
			if (active) {
				setHasAccess(data.some((topic) => topic.path.toLowerCase() === "/report/pucsl-testing"));
			}
		}).catch(() => {
			if (active) setHasAccess(false);
		});

		return () => { active = false; };
	}, [epfNo]);

	if (hasAccess === null) {
		return <div>Checking report access...</div>;
	}
	if (!hasAccess) {
		return <Navigate to="/dashboard" replace />;
	}

	return (
		<Layout>
			<PUCSLTestingCategory />
		</Layout>
	);
};

const PucslDifferentSolarSummaryRoute = () => {
	const { user } = useUser();
	const epfNo = user?.Userno?.trim() ?? "";
	const [hasAccess, setHasAccess] = useState<boolean | null>(null);

	useEffect(() => {
		let active = true;
		setHasAccess(null);
		if (!epfNo) {
			setHasAccess(false);
			return () => { active = false; };
		}

		void loadRoleBasedSidebarData(epfNo).then(({ data }) => {
			if (active) setHasAccess(data.some((topic) => {
				const path = topic.path.toLowerCase();
				return path === "/report/pucsl-testing-different" || path === "/report/pucsl-testing";
			}));
		}).catch(() => {
			if (active) setHasAccess(false);
		});

		return () => { active = false; };
	}, [epfNo]);

	if (hasAccess === null) return <div>Checking report access...</div>;
	if (!hasAccess) return <Navigate to="/dashboard" replace />;

	return (
		<Layout>
			<PUCSLSolarConnectionSummaryDifferent />
		</Layout>
	);
};

const ReportRoutes = () => (
	<>
		<Route
			path="/report/report-catalog"
			element={
				<Layout>
					<ReportCatalog />
				</Layout>
			}
		/>
		<Route
			path="/report/catalog"
			element={
				<Layout>
					<ReportCatalog />
				</Layout>
			}
		/>
		<Route
			path="/report/general"
			element={
				<Layout>
					<General />
				</Layout>
			}
		/>
		<Route
			path="/report/billing-payment"
			element={
				<Layout>
					<BillingPayment />
				</Layout>
			}
		/>
		<Route
			path="/report/analysis"
			element={
				<Layout>
					<Analysis />
				</Layout>
			}
		/>
		<Route
			path="/report/collections"
			element={
				<Layout>
					<Collections />
				</Layout>
			}
		/>
		<Route
			path="/report/consumption-analysis"
			element={
				<Layout>
					<ConsumptionAnalysis />
				</Layout>
			}
		/>
		<Route
			path="/report/solar-information"
			element={
				<Layout>
					<SolarInformation />
				</Layout>
			}
		/>
		<Route
			path="/report/pucsl-liss"
			element={
				<Layout>
					<PucslLiss />
				</Layout>
			}
		/>
		<Route
			path="/report/pucsl-testing"
			element={<PucslTestingRoute />}
		/>
		<Route
			path="/report/pucsl-testing-different"
			element={<PucslDifferentSolarSummaryRoute />}
		/>
		<Route
			path="/report/inventory"
			element={
				<Layout>
					<Inventory />
				</Layout>
			}
		/>
		<Route
			path="/report/billing-payment/transaction-history"
			element={
				<Layout>
					<TransactionHistoryReport />
				</Layout>
			}
		/>
		<Route
			path="/report/billing-payment/reading-history"
			element={
				<Layout>
					<OrdinaryReadingHistory />
				</Layout>
			}
		/>
		<Route
			path="/report/billing-payment/bulk-report"
			element={
				<Layout>
					<BulkReporting />
				</Layout>
			}
		/>
		<Route
			path="/report/trialBalance"
			element={
				<Layout>
					<TrialBalance />
				</Layout>
			}
		/>
		<Route
			path="/report/IncomeExpenditure"
			element={
				<Layout>
					<IncomeExpenditure />
				</Layout>
			}
		/>
		<Route
			path="/report/work-in-progress-wip"
			element={
				<Layout>
					<WorkInProgress />
				</Layout>
			}
		/>

		{/* this is the route for the Job card */}
		<Route
			path="/report/jobs"
			element={
				<Layout>
					<JobCardDetails />
				</Layout>
			}
		/>

		<Route
			path="/report/job-progress-reports"
			element={
				<Layout>
					<JobProgressReports />
				</Layout>
			}
		/>

		<Route
			path="/report/ledger-card"
			element={
				<Layout>
					<LedgerCardDetails />
				</Layout>
			}
		/>

		<Route
			path="/report/CashBook"
			element={
				<Layout>
					<CashBookDetails />
				</Layout>
			}
		/>

		<Route
			path="/report/PIV"
			element={
				<Layout>
					<PIVDetails />
				</Layout>
			}
		/>
		<Route
			path="/report/SolarInformationJobs"
			element={
				<Layout>
					<SolarJobsDetails />
				</Layout>
			}
		/>
			<Route
				path="/report/SolarJobs/CcApplicationProgress"
				element={
					<Layout>
						<CcApplicationProgress />
					</Layout>
				}
			/>
			<Route
				path="/report/SolarJobs/SolarPendingJobsReport"
				element={
					<Layout>
						<SolarPendingJobsReport />
					</Layout>
				}
			/>

		<Route
			path="/report/PhysicalVerification"
			element={
				<Layout>
					<PhysicalVerificationDetails />
				</Layout>
			}
		/>
		<Route
			path="/report/PhysicalVerification/FIFO"
			element={
				<Layout>
					<FIFODetails />
				</Layout>
			}
		/>

		
		<Route
			path="/report/billing-finance-reports"
			element={
				<Layout>
					<BillingFinanceReports />
				</Layout>
			}
		/>
		<Route
			path="/report/transmission-billing"
			element={
				<Layout>
					<TransmissionBilling />
				</Layout>
			}
		/>
		<Route
			path="/report/SRP"
			element={
				<Layout>
					<SolarReligiousPurpose />
				</Layout>
			}
		/>

		<Route
			path="/report/smc-management-information"
			element={
				<Layout>
					<SMCManagementInfo />
				</Layout>
			}
		/>

		<Route
			path="/report/service-main-card"
			element={
				<Layout>
					<SMC/>
				</Layout>
			}
		/>

		<Route
			path="/report/fifo"
			element={
				<Layout>
					<FIFO />
				</Layout>
			}
		/>

		<Route
			path="/report/construction"
			element={
				<Layout>
					<Construction />
				</Layout>
			}
		/>

		<Route
			path="/report/construction-new"
			element={
				<Layout>
					<ConstructionNew />
				</Layout>
			}
		/>

		<Route
			path="/report/common"
			element={
				<Layout>
					<Common />
				</Layout>
			}
		/>

		<Route
			path="/report/general-ledger"
			element={
				<Layout>
					<GeneralLedger />
				</Layout>
			}
		/>

		<Route
			path="/report/commercial"
			element={
				<Layout>
					<Commercial />
				</Layout>
			}
		/>

		<Route
			path="/report/asd-error-fix-mitfin"
			element={
				<Layout>
					<ASDErrorFixMITFIN />
				</Layout>
			}
		/>

		<Route
			path="/report/asd-error-fix-fifo"
			element={
				<Layout>
					<ASDErrorFixFIFO />
				</Layout>
			}
		/>

		<Route
			path="/report/asd-error-fix-smc"
			element={
				<Layout>
					<ASDErrorFixSMC />
				</Layout>
			}
		/>

		<Route
			path="/report/check-list-error"
			element={
				<Layout>
					<CheckListError />
				</Layout>
			}
		/>

		{/* Admin Routes */}
		<Route
			path="/adminhome"
			element={
				<Layout>
					<AdminHome />
				</Layout>
			}
		/>
	</>
);

export default ReportRoutes;
