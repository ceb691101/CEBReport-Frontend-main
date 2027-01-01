import type { ComponentType } from "react";

//Report Catalog
import ReportCatalog from "../pages/ReportCatalog";

// PIV reports
import ProvincePIV from "../mainTopics/PIV/ProvincePIV";
import ProvincePIVProvincial from "../mainTopics/PIV/ProvincePIVProvincial";
import ProvincePIVAll from "../mainTopics/PIV/ProvincePIVAll";
import ProvincePivOtherCC from "../mainTopics/PIV/ProvincePivOtherCC";
import OtherCCtoProvince from "../mainTopics/PIV/OtherCCtoProvince";
import BranchWisePivBoth from "../mainTopics/PIV/BranchWisePivBoth";
import PivByBanks from "../mainTopics/PIV/PivByBanks";
import PIVCollectionsByPeoplesBank from "../mainTopics/PIV/PIVCollectionsByPeoplesBank";
import PivBySLT from "../mainTopics/PIV/PIVCollectionsBySLT";
import PIVDetailsReport from "../mainTopics/PIV/PIVDetailsReport";
import ProvinceWisePIVStampDuty from "../mainTopics/PIV/ProvinceWisePIVStampDuty";
import RegionalPIVStampDutyReport from "../mainTopics/PIV/RegionalPIVStampDutyReport";
import PivChequeDepositReport from "../mainTopics/PIV/PivChequeDepositReport";
import PivSearchReport from "../mainTopics/PIV/PivSearchReport";
import TypewisePIV from "../mainTopics/PIV/TypewisePIV";
import ConsolidatedOutputVAT from "../mainTopics/PIV/ConsolidatedOutputVAT";
import StampDutyDetailedReport from "../mainTopics/PIV/StampDutyDetailedReport";
import ProvincialConsolidatedOutputVAT from "../mainTopics/PIV/ProvincialConsolidatedOutputVAT";
import RegionWiseVatReport from "../mainTopics/PIV/RegionWiseVatReport";
import ProvinceSetOffReport from "../mainTopics/PIV/ProvinceSetOffReport";
import ProvinceManualSetOffReport from "../mainTopics/PIV/ProvinceManualSetOffReport";
import PosPaidPivTabulationSummaryAfmhq from "../mainTopics/PIV/PosPaidPivTabulationSummaryAfmhq";
import AccountCodesWisePivReport from "../mainTopics/PIV/AccountCodesWisePivReport";
import AccCodeWisePivNotAfmhqReport from "../mainTopics/PIV/AccCodeWisePivNotAfmhqReport";
import RefundedPivReport from "../mainTopics/PIV/RefundedPivReport";
import RegionPivFromOtherCC from "../mainTopics/PIV/RegionPivFromOtherCC";
import BankPivTabulation from "../mainTopics/PIV/BankPivTabulation";
import BankPaidPIVDetails from "../mainTopics/PIV/BankPaidPIVDetails";
import CostCenterwisePivDetails from "../mainTopics/PIV/CostCenterwisePivDetails";

// Analysis reports
import DebtorsAnalysis from "../mainTopics/Analysis/DebtorsAnalysis";
import AgeAnalysis from "../mainTopics/Analysis/AgeAnalysis";
import SolarAgeAnalysis from "../mainTopics/Analysis/SolarAgeAnalysis";
import GovernmentCustomerAgeAnalysis from "../mainTopics/Analysis/GovernmentCustomerAgeAnalysis";

// Customer Details
import CustomerDetails from "../mainTopics/billing&payment/CustomerDetails";
import PaymentInquiry from "../mainTopics/CustomerDetails/PaymentInquiry";
import TransactionHistoryOrdinary from "../mainTopics/CustomerDetails/TransactionHistoryOrdinary";
import StandingOrder from "../mainTopics/CustomerDetails/StandingOrder";
import BillSmsInquiry from "../mainTopics/CustomerDetails/BillSmsInquiry";
import WriteOffRecords from "../mainTopics/CustomerDetails/WriteOffRecords";

// Collections reports
import DishonouredCheques from "../mainTopics/Collections/DishonouredCheques";
import HeadOfficeCollectionTotal from "../mainTopics/Collections/CollectionTot";
import ReceivablePosition from "../mainTopics/Collections/ReceivablePosition";
import HeadOfficePOSCollection from "../mainTopics/Collections/HeadOfficePOSCollection";
import SalesAndCollection from "../mainTopics/Collections/SalesAndCollection";
import CustomersHighestOutstanding from "../mainTopics/Collections/CustomersHighestOutstanding";
import SuspensePaymentDetails from "../mainTopics/Collections/SuspensePaymentDetails";

// CashBook reports
import CashBookDetailsReport from "../mainTopics/CashBook/CashBookDetailsReport";
import DocumentInquiry from "../mainTopics/CashBook/DocumentInquiry";
import CashSheetReport from "../mainTopics/CashBook/CashSheetReport";
import CashSheetDateRangePayeeReport from "../mainTopics/CashBook/CashSheetDateRangePayeeReport.tsx";
import ChequeDetailsExp from "../mainTopics/CashBook/ChequeDetailsExp";
import ChequeDetailsExpRegionReport from "../mainTopics/CashBook/ChequeDetailsExpRegionReport";
import PriceVarianceReport from "../mainTopics/CashBook/PriceVarianceReport";
import ChequeDetailWPReport from "../mainTopics/CashBook/ChequeDetailsWP";
import PriceVarianceWHReport from "../mainTopics/CashBook/PriceVarianceWHReport";
import ChequeSummaryReport from "../mainTopics/CashBook/ChequeSummaryReport";
import RegionPeriodStatusReport from "../mainTopics/CashBook/Regionperiodstatusreport";
import ProvinceWisePeriodStatus from "../mainTopics/CashBook/ProvincePeriodStatusReport";
import CurrentAcctBalCC from "../mainTopics/CashBook/CurrentAcctBalCC";
import CCSupplierMaster from "../mainTopics/CashBook/CCSupplierMaster";
import AreaWiseCashBookInquiryReport from "../mainTopics/CashBook/AreaWiseCashBookInquiryReport.tsx";
import CashbookInquiryDrCrReport from "../mainTopics/CashBook/CashBookInquiryDrCrReport.tsx";
import ChequeCancellationDivisionReport from "../mainTopics/CashBook/ChequeCancellationDivisionReport.tsx";
import ChequeDetailsInquiryReport from "../mainTopics/CashBook/ChequeDetailsInquiryReport.tsx";
import InquiryCashBookUnpostedCancelReport from "../mainTopics/CashBook/InquiryCashBookUnpostedCancelReport.tsx";
import ProvinceWiseCashBookInquiryReport from "../mainTopics/CashBook/ProvinceCashBookInquiryReport.tsx";
import CashBookCCReport from "../mainTopics/CashBook/CashBookCCReport.tsx";
import CostCenterBankSlip from "../mainTopics/CashBook/CostCenterBankSlip.tsx";
import UpcomingPaymentsReport from "../mainTopics/CashBook/UpcomingPaymentsReport.tsx";
import UpcomingPayments20MReport from "../mainTopics/CashBook/UpcomingPayments20MReport.tsx";

// General reports
import ActiveCustomersSalesByTariff from "../mainTopics/general/ActiveCustomersSalesByTariff";
import BillCalculation from "../mainTopics/general/BillCalculation";
import TariffStructure from "../mainTopics/general/TariffStructure";
import TotalCustomerBase from "../mainTopics/general/TotalCustomerBase";
import RegisteredConsumersForSMSAlerts from "../mainTopics/general/RegisteredConsumersForSMSAlerts";
import Securitydepositcontractdemandbulk from "../mainTopics/general/Securitydepositcontractdemandbulk";
import ListOfGovernmentAccounts from "../mainTopics/general/ListOfGovernmentAccounts";
import Arreasposition from "../mainTopics/general/Arreasposition";
import ListingofCustomers from "../mainTopics/general/ListingofCustomers";
import LargestCus from "../mainTopics/general/LargestCus";
import Largest100CustomerDetails from "../mainTopics/general/Largest100CustomerDetails";
import TariffBlockWiseConsumption from "../mainTopics/general/TariffBlockWiseConsumption";
import FinalizedAccounts from "../mainTopics/general/FinalizedAccounts";
import MeteringReadingCompletionStatusReport from "../mainTopics/general/MeteringReadingCompletionStatusReport";
import SecurityDepositInterestPayments from "../mainTopics/general/SecurityDepositInterestPayments";

// Income & Expenditure reports
import CostCenterIncomeExpenditure from "../mainTopics/IncomeExpenditure/CostCenterIncomeExpenditure";
import ProvinceExpenditure from "../mainTopics/IncomeExpenditure/ProvinceExpenditure";
import RegionExpenditure from "../mainTopics/IncomeExpenditure/RegionExpenditure";
import IncomeExpenditureRegionDetailed from "../mainTopics/IncomeExpenditure/IncomeExpenditureRegionDetailed";

// Inventory reports
import MaterialMaster from "../mainTopics/inventory/MaterialMaster";
import CostCenterQuantityHnad from "../mainTopics/inventory/CostCenterQuantityHnad";
import AverageConsumptions from "../mainTopics/inventory/AverageConsumptions";
import AverageConsumptionSelected from "../mainTopics/inventory/AverageConsumptionSelected";
import QtyOnHandAllRegion from "../mainTopics/inventory/QtyOnHandAllRegions";
import ProvincialQtyHand from "../mainTopics/inventory/provincialQtyHand";
import ProvinceWiseQuantityOnHand from "../mainTopics/inventory/ProvinceWiseQuantityOnHand";
import MaterialMasterAI from "../mainTopics/inventory/MateriallMasterAI";
import CCWiseIssue from "../mainTopics/inventory/Ccwiseissue";
import CCIssue from "../mainTopics/inventory/CCIssue";
import IssueReceiptWPReport from "../mainTopics/inventory/IssueReceiptWPreport";
import IssuesRaisedForJobsReport from "../mainTopics/inventory/Issuesraisedforjobsreport";
import GrnRaisedForPurchasingReport from "../mainTopics/inventory/Grnraisedforpurchasingreport";
import CcGrnNotGenReport from "../mainTopics/inventory/Ccgrnnotgenreport";
import BranchGrnNotGenReport from "../mainTopics/inventory/BranchGrnNotGenReport";
import MaterialFlowProvincialStore from "../mainTopics/inventory/MaterialFlowProvincialStore";
import MaterialFlowReport from "../mainTopics/inventory/MaterialFlowReport.tsx";
import MaterialFlowProvStoresReport from "../mainTopics/inventory/MaterialFlowProvStoresReport";
import IssueJobsMaintEdlReport from "../mainTopics/inventory/IssueJobsMaintEdlReport";
import MaterialPriceByYear from "../mainTopics/inventory/MaterialPriceByYear";
import QuantityOnHandLessThanReorderLevel from "../mainTopics/inventory/QuantityOnHandLessThanReorderLevel";
import IssueSummaryProvinceReport from "../mainTopics/inventory/IssueSummaryProvinceReport";
import QtyOnHandReorderReport from "../mainTopics/inventory/QtyOnHandReorderReport.tsx";
import QuantityOnHandGradeCodewise from "../mainTopics/inventory/QuantityOnHandGradeCodewise";

// JobCard reports
import JobCardInfo from "../mainTopics/JobCards/JobCardInfo";
import JobCardMaterials from "../mainTopics/JobCards/JobCardMaterials";
import JobSearchOrdinary from "../mainTopics/JobCards/JobSearchOrdinary";
import JobDetailsReport from "../mainTopics/JobCards/JobDetailsReport.tsx";

// Ledger Card reports
import LedgerCardReport from "../mainTopics/LedgerCard/LedgerCardReport";
import LCWithoutSubAcc from "../mainTopics/LedgerCard/LCWithoutSubAcc";
import LedgerCardSubAccountTotal from "../mainTopics/LedgerCard/LedgerCardSubAccountTotal";
import DivisionalLedgerCard from "../mainTopics/LedgerCard/DivisionalLedgerCard";
import CostCenterTransferVouchers from "../mainTopics/LedgerCard/CostCenterTransferVouchers";
import Report71_8 from "../mainTopics/LedgerCard/Report71_8";

// Physical Verification reports
import PHVEntryForm from "../mainTopics/PhysicalVerification/PHVEntryForm";
import PHVValidation from "../mainTopics/PhysicalVerification/PHVValidation";
import PHVValidationWarehousewise from "../mainTopics/PhysicalVerification/PHVValidationWarehousewise";
import AnnualVerificationSheetSignature from "../mainTopics/PhysicalVerification/AnnualVerificationSheetSignature";
import AnnualVerificationWHwiseSignature from "../mainTopics/PhysicalVerification/AnnualVerificationWHwiseSignature";
import PHVSlowNonMovingWHwise from "../mainTopics/PhysicalVerification/PHVSlowNonMovingWHwise";
import PHVShortageSurplusWHwise from "../mainTopics/PhysicalVerification/PHVShortageSurplusWHwise";
import PHVObsoleteIdle from "../mainTopics/PhysicalVerification/PHVObsoleteIdle";
import PHVDamage from "../mainTopics/PhysicalVerification/PHVDamage";
import PHVNonMovingWHwiseBOS from "../mainTopics/PhysicalVerification/PHVNonMovingWHwiseBOS";
import PHVObsoleteIdleBOS from "../mainTopics/PhysicalVerification/PHVObsoleteIdleBOS";
import PHVDamageBOS from "../mainTopics/PhysicalVerification/PHVDamageBOS";
import LastDocNo from "../mainTopics/PhysicalVerification/LastDocNo";

// Phisical Verification FIFO reports
import PHVObsoleteIdleFIFO from "../mainTopics/PHVFIFO/PHVObsoleteIdleFIFO.tsx";
import PHVDamageFIFO from "../mainTopics/PHVFIFO/PHVDamageFIFO.tsx";
import PHVSlowMovingWHReport from "../mainTopics/PHVFIFO/PHVSlowMovingWHReport.tsx";
import PHVNonMovingWHReport from "../mainTopics/PHVFIFO/PHVNonMovingWHReport.tsx";
import PHVDamageBOSReport from "../mainTopics/PHVFIFO/PHVDamageBOSReport.tsx";
import PHVObsoleteBOSReport from "../mainTopics/PHVFIFO/PHVObsoleteBOSReport.tsx";
import PHVNonMovingBOSReport from "../mainTopics/PHVFIFO/PHVNonMovingBOSReport.tsx";

// PUCSL/LISS reports
import PUCSLSolarConnection from "../mainTopics/PUCSL/PUCSLSolarConnection";
import PUCSLSolarCustomers from "../mainTopics/PUCSL/PUCSLSolarCustomers";
import PUCSLTesting from "../mainTopics/PUCSL/PUCSLTesting";
import PUCSLSolarConnectionSummaryDifferent from "../mainTopics/PUCSL/PUCSLSolarConnectionSummaryDifferent";
import SolarDataForUNT from "../mainTopics/PUCSL/SolarDataForUNT";
import SolarJournalsRetail from "../mainTopics/PUCSL/SolarJournalsRetail";
import SolarJournalsRetailFormat2 from "../mainTopics/PUCSL/SolarJournalsRetailFormat2";

// Solar Information reports
import SolarPVBilling from "../mainTopics/SolarInformation/SolarPVBilling";
import SolarPVCapacityInformation from "../mainTopics/SolarInformation/SolarPVCapacityInformation";
import SolarProgressClarificationOrdinary from "../mainTopics/SolarInformation/SolarProgressClarificationOrdinary";
import SolarProgressClarificationBulk from "../mainTopics/SolarInformation/SolarProgressClarificationBulk";
import SolarPaymentRetail from "../mainTopics/SolarInformation/SolarPaymentRetail";
import SolarPaymentBulk from "../mainTopics/SolarInformation/SolarPaymentBulk";
import SolarConnectionDetailsRetail from "../mainTopics/SolarInformation/SolarConnectionDetailsRetail";
import SolarConnectionDetailsBulk from "../mainTopics/SolarInformation/SolarConnectionDetailsBulk";
import SolarCustomerInformation from "../mainTopics/SolarInformation/SolarCustomerInformation";
import RoofTopSolarInputData from "../mainTopics/SolarInformation/RoofTopSolarInputData";
import SolarRooftopPaymentsandExportunits from "../mainTopics/SolarInformation/SolarRooftopPaymentsandExportunits";
import SolarPaymentLissReconciliation from "../mainTopics/SolarInformation/SolarPaymentLissReconciliation";
import SolarJournalsBulk from "../mainTopics/PUCSL/SolarJournalsBulk";

// Solar Jobs reports
import SolarBillingReport from "../mainTopics/SolarJobs/SolarBillingReport";
import SolarPendingJobsReport from "../mainTopics/SolarJobs/SolarPendingJobsReport";
import CcApplicationProgress from "../mainTopics/SolarJobs/CcApplicationProgress";
import CCSolarPendingReport from "../mainTopics/SolarJobs/CCSolarPendingReport.tsx";
import SolarOrdinaryCustomersGenerationCapacity from "../mainTopics/SolarJobs/SolarOrdinaryCustomersGenerationCapacity";

// Solar Religious Purpose reports
import AreaWiseSRPApplicationPIV from "../mainTopics/SRP/AreaWiseSRPApplicationPIV";
import AreaWiseSRPApplicationPIVPaidReport from "../mainTopics/SRP/AreaWiseSRPApplicationPIVPaidReport";
import DivisionWiseSRPApplicationPIVPaidReport from "../mainTopics/SRP/DivisionWiseSRPApplicationPIVPaidReport";
import AreaWiseSRPEstimationPIVPaidReport from "../mainTopics/SRP/AreaWiseSRPEstimationPIVPaidReport";
import DivisionWiseSRPEstimationPIVPaidReport from "../mainTopics/SRP/DivisionWiseSRPEstimationPIVPaidReport";
import AreaWiseSRPApplicationPIVStatus from "../mainTopics/SRP/AreaWiseSRPApplicationPIVStatus";
import AreaWiseSRPEstimationPIV from "../mainTopics/SRP/AreaWiseSRPEstimationPIV";

// Trial Balance reports
import CostCenterTrial from "../mainTopics/TrialBalance/CostCenterTrial";
import ProvintionalWiseTrial from "../mainTopics/TrialBalance/ProvintionalWiseTrial";
import ReagionTrial from "../mainTopics/TrialBalance/ReagionTrial";
import AreaTrialBalance from "../mainTopics/TrialBalance/AreaTrialBalance";

// Work In Progress reports
import AgeAnalysisCostCenter from "../mainTopics/WorkInProgress/AgeAnalysisCostCenter";
import CompletedCostCenterWise from "../mainTopics/WorkInProgress/CompletedCostCenterWise";
import MaintenanceWorkInProgress from "../mainTopics/WorkInProgress/MaintenanceWorkInProgress";
import WorkInProgressMonthlyArea from "../mainTopics/WorkInProgress/WorkInProgressMonthlyArea";
import WorkInProgressMaintenance from "../mainTopics/WorkInProgress/WorkInProgressMaintenance";
import AreaWorkInProgress from "../mainTopics/WorkInProgress/AreaWorkInProgress";
import ProjectPaySlipDetails from "../mainTopics/WorkInProgress/ProjectPaySlipDetails";
import WorkInProgressMonthlyDetail from "../mainTopics/WorkInProgress/WorkInProgressMonthlyDetail";
import WipBothCloseOngoingReport from "../mainTopics/WorkInProgress/WipBothCloseOngoingReport";
import SoftCloseProvinceReport from "../mainTopics/WorkInProgress/SoftCloseProvinceReport";
import SoftCloseJobsProvinceWiseReport from "../mainTopics/WorkInProgress/SoftCloseJobsProvinceWiseReport";
import WipSoftHardCloseCatCodeReport from "../mainTopics/WorkInProgress/WipSoftHardCloseCatCodeReport";
import CCTobeSoftClosedReport from "../mainTopics/WorkInProgress/CCTobeSoftClosedReport";

// Dashboard pages
import DefaultDashboardPage from "../mainTopics/Dashboard/DefaultDashboardPage";
import FinancialDashboardPage from "../mainTopics/Dashboard/FinancialDashboardPage";
import DgmDashboardPage from "../mainTopics/Dashboard/DgmDashboardPage";
import OperationsDashboardPage from "../mainTopics/Dashboard/OperationsDashboardPage";
import AnalyticsDashboardPage from "../mainTopics/Dashboard/AnalyticsDashboardPage";
import SolarDashboardPage from "../mainTopics/Dashboard/SolarDashboardPage";
import CollectionsDashboardPage from "../mainTopics/Dashboard/CollectionsDashboardPage";
import ExecutiveDashboardPage from "../mainTopics/Dashboard/ExecutiveDashboardPage";
import InventoryDashboardPage from "../mainTopics/Dashboard/InventoryDashboardPage";
import AreaEngineerDashboardPage from "../mainTopics/Dashboard/AreaEngineerDashboardPage";
import IntegratedDashboardPage from "../mainTopics/Dashboard/IntegratedDashboardPage";

//SMC
import JobRegisterCCReport from "../mainTopics/SMC/JobRegisterCCReport.tsx";
import JobRegCCNCReport from "../mainTopics/SMC/JobRegCCNCReport.tsx";
import SMCAllApplicationReport from "../mainTopics/SMC/SMCAllApplicationReport.tsx";
import CompletedJobsCCReport from "../mainTopics/SMC/CompletedJobsCCReport.tsx";
import PendingEstimationCCReport from "../mainTopics/SMC/PendingEstimationCCReport.tsx";
import FundSummaryReport from "../mainTopics/SMC/FundSummaryReport.tsx";
import RegionSMCAllPIVReport from "../mainTopics/SMC/RegionSMCAllPIVReport.tsx";
import SMCMatDetailsReport from "../mainTopics/SMC/SMCMatDetailsReport.tsx";
import EnergizedNotAccountCCReport from "../mainTopics/SMC/EnergizedNotAccountCCReport.tsx";
import EnergizeAgeAnalysisReport from "../mainTopics/SMC/EnergizeAgeAnalysisReport.tsx";
import JobAllocatedEstimatesDetailsReport from "../mainTopics/SMC/JobAllocatedEstimatesDetailsReport.tsx";
import JobEstimateDetailsCCReport from "../mainTopics/SMC/JobEstimateDetailsCCReport.tsx";
import JobStatusDocInquiryReport from "../mainTopics/SMC/JobStatusDocInquiryReport.tsx";
import JobSummaryAllReport from "../mainTopics/SMC/JobSummaryAllReport.tsx";
import JobSummaryPeriodReport from "../mainTopics/SMC/JobSummaryPeriodReport.tsx";
import CCJobSummaryReport from "../mainTopics/SMC/CCJobSummaryReport.tsx";
import SawMillsMetalCrushersWeldingPlantsDetails from "../mainTopics/SMC/SawMillsMetalCrushersWeldingPlantsDetails.tsx";

//SMC - Management Information
import SmcJobProgressReport from "../mainTopics/SMC-ManagementInfo/SMCJobProgressReport.tsx";
import CCT1T2T3Report from "../mainTopics/SMC-ManagementInfo/CCT1T2T3Report.tsx";
import PivIIPaidNotEnergizedReport from "../mainTopics/SMC-ManagementInfo/PIVIIPaidNotEnergizedReport.tsx";
import JobFinBillNotGeneratedReport from "../mainTopics/SMC-ManagementInfo/JobFinBillNotGeneratedReport.tsx";
import AreaT1T2T3Report from "../mainTopics/SMC-ManagementInfo/AreaT1T2T3Report.tsx";
import ProvinceT1T2T3Report from "../mainTopics/SMC-ManagementInfo/ProvinceT1T2T3Report.tsx";
import ProvincewiseSMCJobMaterialDetails from "../mainTopics/SMC-ManagementInfo/ProvincewiseSMCJobMaterialDetails.tsx";
import SMCLineDetailsByProvince from "../mainTopics/SMC-ManagementInfo/SMCLineDetailsByProvince.tsx";
import RegionConnectionSummary from "../mainTopics/SMC-ManagementInfo/RegionConnectionSummary.tsx";
import SmcLineDetailsRegionReport from "../mainTopics/SMC-ManagementInfo/SmcLineDetailsRegionReport.tsx";
import CostPaidJobProgress from "../mainTopics/SMC-ManagementInfo/CostPaidJobProgress.tsx";
import SMCConnectionSummaryReport from "../mainTopics/SMC-ManagementInfo/SMCConnectionSummaryReport.tsx";
import SMCEstimateJobStatusReport from "../mainTopics/SMC-ManagementInfo/SMCEstimateJobStatusReport.tsx";
import ProvinceWisePendingEstimationReport from "../mainTopics/SMC-ManagementInfo/ProvinceWisePendingEstimationReport.tsx";
import AreaWiseSmcProgressReport from "../mainTopics/SMC-ManagementInfo/AreaWiseSmcProgressReport.tsx";
import DivisionWisePendingEstimation from "../mainTopics/SMC-ManagementInfo/DivisionWisePendingEstimation.tsx";

//FIFO reports
import IssueReceiptSummaryReport from "../mainTopics/fifo/IssueReceiptSummaryReport";
import QuantityMatFIFOReport from "../mainTopics/fifo/QuantityMatFIFOReport";
import QuantityInactiveFIFO from "../mainTopics/fifo/QuantityInactiveFIFO";

// Construction
import BulkConnectionDetailsReport from "../mainTopics/Construction/BulkConnectionDetailsReport";
import ConstructionAllReport from "../mainTopics/Construction/ConstructionAllReport";
import ConstructionCompletedReport from "../mainTopics/Construction/ConstructionCompletedReport";
import ConstructionCompletedDetailReport from "../mainTopics/Construction/ConstructionCompletedDetailReport";
import ConstructionCompletedPeriodicalReport from "../mainTopics/Construction/ConstructionCompletedPeriodicalReport";
import InProgressJobsContractorsJobWiseReport from "../mainTopics/ConstructionNew/InProgressJobs(Contractors_CEB Sites)_JobWise";
import ProgressJobsContractorWiseReport from "../mainTopics/Construction/ProgressJobsContractorWiseReport";
import ProgressJobsFundWiseAllReport from "../mainTopics/Construction/ProgressJobsFundWiseAllReport";
import ProgressJobsWithESReport from "../mainTopics/Construction/ProgressJobsWithESReport";
import SummaryInProgressFundWiseReport from "../mainTopics/Construction/SummaryInProgressFundWiseReport";
import ProgressJobsFundWiseReport from "../mainTopics/ConstructionNew/ProgressJobsFundWiseReport.tsx";
import JobsPendingHandoverReport from "../mainTopics/ConstructionNew/JobsPendingHandoverReport.tsx";
import JobProgressWithinPeriodReport from "../mainTopics/ConstructionNew/JobProgressWithinPeriodReport.tsx";
import InProgressJobsEsReport from "../mainTopics/ConstructionNew/InProgressJobsEsReport.tsx";
import InProgressJobsDetailReport from "../mainTopics/ConstructionNew/InProgressJobsDetailReport.tsx";
import REJobDetailsReport from "../mainTopics/ConstructionNew/REJobDetailsReport.tsx";
import ProgressJobsAllReport from "../mainTopics/ConstructionNew/ProgressJobsAllReport.tsx";

//Common Reports
import InventoryDocInquiryReport from "../mainTopics/Common/InventoryDocInquiryReport.tsx";
import BranchPendingDocInquiryReport from "../mainTopics/Common/BranchPendingDocInquiryReport.tsx";
import MaterialRequisitionWithIssueDetailsReport from "../mainTopics/Common/MaterialRequisitionWithIssueDetailsReport .tsx";
import CCDocInquiryPendingReport from "../mainTopics/Common/CCDocInquiryPendingReport.tsx";
import PayslipInquiry from "../mainTopics/Common/PayslipInquiry.tsx";
import DocInquiryUnpost from "../mainTopics/Common/DocInquiryUnpost.tsx";
import InquiryCashBookReport from "../mainTopics/Common/InquiryCashBookReport.tsx";
import InquiryChequeRunReport from "../mainTopics/Common/InquiryCheckRunReport.tsx";
import InquiryGeneralLedgerReport from "../mainTopics/Common/InquiryGeneralLedgerReport.tsx";
import InquiryInventoryReport from "../mainTopics/Common/InquiryInventoryReport.tsx";
import InquiryMaterialRequisitionReport from "../mainTopics/Common/InquiryMaterialRequisitionReport.tsx";
import MaterialReqJobwiseReport from "../mainTopics/Common/MaterialReqJobwiseReport.tsx";
import MaterialReqJobwiseNoMatReport from "../mainTopics/Common/MaterialReqJobwiseNoMatReport.tsx";
import TransactionsPerCostCenterReport from "../mainTopics/Common/TransactionsPerCostCenterReport.tsx";
import ProvinceMaterialReqSummaryReport from "../mainTopics/Common/ProvinceMaterialReqSummaryReport.tsx";
import ProvinceMaterialReqDetailReport from "../mainTopics/Common/ProvinceMaterialReqDetailReport.tsx";
import TenderDocInquiryReport from "../mainTopics/Common/TenderDocInquiryReport.tsx";
import SystemAdminInquiryReport from "../mainTopics/Common/SystemAdminInquiryReport.tsx";

//General Ledger Reports
import CostCenterWiseGLDocumentReport from "../mainTopics/GeneralLedger/CostcenterwiseGlDocumentReport.tsx";
import DocInquiryGlReport from "../mainTopics/GeneralLedger/DocInquiryGLReport.tsx";
import GlInquiryByDocReport from "../mainTopics/GeneralLedger/GlInquiryByDocReport.tsx";

//Commercial Reports
import CommercialEstimateDetails from "../mainTopics/Commercial/CommercialEstimateDetails.tsx";
import SPSStatusReport from "../mainTopics/Commercial/SPSStatusReport.tsx";

//Job Progress Reports
import CCDocumnetInquirySPSCon from "../mainTopics/JobReportProgress/CCDocumnetInquirySPSCon.tsx";

//ASD Error Fix - MITFIN
import StatusChange from "../mainTopics/ASDErrorFix/MITFIN/StatusChange.tsx";
import UpdateInwrhmtmStatus from "../mainTopics/ASDErrorFix/MITFIN/UpdateInwrhmtmStatus.tsx";
import UpdateIntrhmtRcFrom from "../mainTopics/ASDErrorFix/MITFIN/UpdateIntrhmtRcFrom.tsx";
import UpdateGltrnsitGen from "../mainTopics/ASDErrorFix/MITFIN/UpdateGltrnsitGen.tsx";
import UpdateIntrhmtExpSubAc from "../mainTopics/ASDErrorFix/MITFIN/UpdateIntrhmtExpSubAc.tsx";
import UpdatePctrxRevisionNo from "../mainTopics/ASDErrorFix/MITFIN/UpdatePctrxRevisionNo.tsx";
import UpdatePcestdmtReturnedZero from "../mainTopics/ASDErrorFix/MITFIN/UpdatePcestdmtReturnedZero.tsx";
import UpdateIntrhmtInpodmtStatus from "../mainTopics/ASDErrorFix/MITFIN/UpdateIntrhmtInpodmtStatus.tsx";

//ASD Error Fix - FIFO
import UpdateQtyOnHandInwrhmtm from "../mainTopics/ASDErrorFix/FIFO/UpdateQtyOnHandInwrhmtm.tsx";
import ChangeFifoWarehouseCode from "../mainTopics/ASDErrorFix/FIFO/ChangeFifoWarehouseCode.tsx";

//ASD Error Fix - SMC
import CancelReturnChequePiv from "../mainTopics/ASDErrorFix/SMC/CancelReturnChequePiv.tsx";
import CorrectChequeNoPiv from "../mainTopics/ASDErrorFix/SMC/CorrectChequeNoPiv.tsx";
import CancelPiv from "../mainTopics/ASDErrorFix/SMC/CancelPiv.tsx";
import CancelDeletedPiv from "../mainTopics/ASDErrorFix/SMC/CancelDeletedPiv.tsx";
import CancelRefundRequestPiv from "../mainTopics/ASDErrorFix/SMC/CancelRefundRequestPiv.tsx";
import EstimateStatusChange from "../mainTopics/ASDErrorFix/SMC/EstimateStatusChange.tsx";
import JobStatusChange from "../mainTopics/ASDErrorFix/SMC/JobStatusChange.tsx";
import UpdateUserLevel from "../mainTopics/ASDErrorFix/SMC/UpdateUserLevel.tsx";
import DeleteJobNo from "../mainTopics/ASDErrorFix/SMC/DeleteJobNo.tsx";
import UpdateCategoryCode from "../mainTopics/ASDErrorFix/SMC/UpdateCategoryCode.tsx";

//Check List (Error) reports
import ErrorIncbpmtettSubAcc from "../mainTopics/CheckList/ErrorIncbpmtett_sub_acc.tsx";

//Ledger Card reports
import CurrentAccountReconciliationExternal from "../mainTopics/LedgerCard/CurrentAccountReconciliationExternal.tsx";
import CurrAcctReconInt from "../mainTopics/LedgerCard/CurrAcctReconInt.tsx";
import CurrAcctReconExtPeriod from "../mainTopics/LedgerCard/CurrAcctReconExtPeriod.tsx";
import CurrAcctReconOwnOther from "../mainTopics/LedgerCard/CurrAcctReconOwnOther.tsx";
import DivisionInterDeptLedgerCodeReport from "../mainTopics/LedgerCard/DivisionInterDeptLedgerCodeReport.tsx";

export type ReportComponentRegistry = Record<string, ComponentType>;

/**
 * Central registry mapping normalized report names to React components.
 * Add an entry for each report that should render a specific component.
 * The key should match the normalized (lowercase, punctuation-stripped) report name.
 */
export const reportComponentRegistry: ReportComponentRegistry = {
	// PIV reports
	"1 branch province wise piv collections paid to bank": ProvincePIV,
	"branch province wise piv collections paid to bank": ProvincePIV,
	"2 branch province wise piv collections by provincial pos relevant to the province": ProvincePIVProvincial,
	"branch province wise piv collections by provincial pos relevant to the province": ProvincePIVProvincial,
	"3 branch province wise piv collections paid to provincial pos": ProvincePIVAll,
	"branch province wise piv collections paid to provincial pos": ProvincePIVAll,
	"4 piv collections by provincial pos relevant to other cost centers": ProvincePivOtherCC,
	"piv collections by provincial pos relevant to other cost centers": ProvincePivOtherCC,
	"5 piv collections by other cost centers relevant to the province": OtherCCtoProvince,
	"piv collections by other cost centers relevant to the province": OtherCCtoProvince,
	"6 branch wise piv tabulation both bank and pos": BranchWisePivBoth,
	"branch wise piv tabulation both bank and pos": BranchWisePivBoth,
	"7 piv collections by banks": PivByBanks,
	"piv collections by banks": PivByBanks,
	"7 1 piv collections by peoples banks": PIVCollectionsByPeoplesBank,
	"piv collections by peoples banks": PIVCollectionsByPeoplesBank,
	"7 2 piv collections by ipg slt": PivBySLT,
	"piv collections by ipg slt": PivBySLT,
	"8 piv details report piv amount not tallied with paid amount": PIVDetailsReport,
	"piv details report piv amount not tallied with paid amount": PIVDetailsReport,
	"9 province wise piv stamp duty": ProvinceWisePIVStampDuty,
	"province wise piv stamp duty": ProvinceWisePIVStampDuty,
	"10 regional piv stamp duty": RegionalPIVStampDutyReport,
	"regional piv stamp duty": RegionalPIVStampDutyReport,
	"11 piv details for cheque deposits": PivChequeDepositReport,
	"piv details for cheque deposits": PivChequeDepositReport,
	"12 piv search": PivSearchReport,
	"piv search": PivSearchReport,
	"13 piv type wise piv details": TypewisePIV,
	"piv type wise piv details": TypewisePIV,
	"14 consolidated output vat schedule": ConsolidatedOutputVAT,
	"consolidated output vat schedule": ConsolidatedOutputVAT,
	"15 piv stamp duty detail report": StampDutyDetailedReport,
	"piv stamp duty detail report": StampDutyDetailedReport,
	"16 province wise vat report": ProvincialConsolidatedOutputVAT,
	"province wise vat report": ProvincialConsolidatedOutputVAT,
	"17 region wise vat report": RegionWiseVatReport,
	"region wise vat report": RegionWiseVatReport,
	"18 province wise system set off piv details": ProvinceSetOffReport,
	"province wise system set off piv details": ProvinceSetOffReport,
	"18 1 province wise manual set off piv details": ProvinceManualSetOffReport,
	"province wise manual set off piv details": ProvinceManualSetOffReport,
	"19 pos paid piv tabulation summary report afmhq": PosPaidPivTabulationSummaryAfmhq,
	"pos paid piv tabulation summary report afmhq": PosPaidPivTabulationSummaryAfmhq,
	"20 piv details issued and paid cost centers afmhq only": AccountCodesWisePivReport,
	"piv details issued and paid cost centers afmhq only": AccountCodesWisePivReport,
	"21 piv details paid cost center 913 00 and issued other company": AccCodeWisePivNotAfmhqReport,
	"piv details paid cost center 913 00 and issued other company": AccCodeWisePivNotAfmhqReport,
	"22 refunded piv details": RefundedPivReport,
	"refunded piv details": RefundedPivReport,
	"23 region wise piv collections by provincial pos relevant to other cost centers": RegionPivFromOtherCC,
	"region wise piv collections by provincial pos relevant to other cost centers": RegionPivFromOtherCC,
	"24 bank piv tabulation": BankPivTabulation,
	"bank piv tabulation": BankPivTabulation,
	"25 bank paid piv details": BankPaidPIVDetails,
	"bank paid piv details": BankPaidPIVDetails,
	"26 cost center wise piv details status report": CostCenterwisePivDetails,
	"cost center wise piv details status report": CostCenterwisePivDetails,

	// Analysis reports
	"total debtors analysis": DebtorsAnalysis,
	"debtors age analysis individual customers": AgeAnalysis,
	"age analysis of solar power consumers": SolarAgeAnalysis,
	"age analysis for government customers": GovernmentCustomerAgeAnalysis,
	"age analysis for government customers(bulk customers)": GovernmentCustomerAgeAnalysis,

	// Customer Details
	"customer information": CustomerDetails,
	"transaction history ordinary": TransactionHistoryOrdinary,
	"current account reconciliation (external)": CurrentAccountReconciliationExternal,
	"current account reconsiliation (external)": CurrentAccountReconciliationExternal,
	"current account reconciliation (internal)": CurrAcctReconInt,
	"current account reconciliation (external) - period": CurrAcctReconExtPeriod,
	"current account reconsiliation(external)- period": CurrAcctReconExtPeriod,
	"payment inquiries": PaymentInquiry,
	"standing order": StandingOrder,
	"automatic bill settlement inquiry": StandingOrder,
	"automatic bill settlement": StandingOrder,
	"bill sms inquiry": BillSmsInquiry,
	"bill sms inquiry – messages & notices": BillSmsInquiry,
	"bill sms inquiry - messages & notices": BillSmsInquiry,
	"messages & notices": BillSmsInquiry,
	"write off records": WriteOffRecords,

	// Collections reports
	"sales and collection": SalesAndCollection,
	"head office collection total": HeadOfficeCollectionTotal,
	"head office pos collection": HeadOfficePOSCollection,
	"suspense payment details": SuspensePaymentDetails,
	"receivable position": ReceivablePosition,
	"dishonoured cheques": DishonouredCheques,
	"customers with highest outstanding balance": CustomersHighestOutstanding,

	// Consumption Analysis reports
	"tariff block wise consumption report": TariffBlockWiseConsumption,
	"tariff and block wise consumption analysis": TariffBlockWiseConsumption,
	"transformer wise consumption analysis": TariffBlockWiseConsumption,
	"business category wise consumption analysis": TariffBlockWiseConsumption,

	// CashBook reports
	"selected payee within date range": CashBookDetailsReport,
	"cost center wise document inquiry cash book with cheque details": DocumentInquiry,
	"cash sheet report": CashSheetReport,
	"cash sheet within date range for selected payee": CashSheetDateRangePayeeReport,
	"cheque details with exp code region": ChequeDetailsExpRegionReport,
	"cheque details with expcode": ChequeDetailsExp,
	"price variance": PriceVarianceReport,
	"cheque details within period": ChequeDetailWPReport,
	"price variance wh wise": PriceVarianceWHReport,
	"cheque summary": ChequeSummaryReport,
	"region wise period status": RegionPeriodStatusReport,
	"province wise period status": ProvinceWisePeriodStatus,
	"cost center wise current account balance": CurrentAcctBalCC,
	"area wise cash book inquiry": AreaWiseCashBookInquiryReport,
	"cash book inquiry debit credit": CashbookInquiryDrCrReport,
	"Cheque cancellation division": ChequeCancellationDivisionReport,
	"cheque details inquiry cheque no range": ChequeDetailsInquiryReport,
	"inquiry cash book unpost and cancellation": InquiryCashBookUnpostedCancelReport,
	"province wise cash book details inquiry": ProvinceWiseCashBookInquiryReport,
	"cost center wise selected payee within date range": CashBookCCReport,
	"cost center wise bank slip": CostCenterBankSlip,
	"cost center wise supplier master": CCSupplierMaster,
	"upcoming payments": UpcomingPaymentsReport,
	"up coming payments grater than 20 millions (charts)": UpcomingPayments20MReport,

	// General reports
	"metering reading completion status report": MeteringReadingCompletionStatusReport,
	"meter reading completion status report": MeteringReadingCompletionStatusReport,
	"tariff block wise consumption": TariffBlockWiseConsumption,
	"active customers and sales by tariff": ActiveCustomersSalesByTariff,
	"bill calculation": BillCalculation,
	"tariff structure": TariffStructure,
	"total customer base": TotalCustomerBase,
	"listing of customers": ListingofCustomers,
	"list of government accounts": ListOfGovernmentAccounts,
	"largest 50 customers details ordinary": LargestCus,
	"largest 100 customer details": Largest100CustomerDetails,
	"arrears position meter reader wise": Arreasposition,
	"registered consumers for sms alerts": RegisteredConsumersForSMSAlerts,
	"finalized accounts": FinalizedAccounts,
	"security deposit contract demand bulk": Securitydepositcontractdemandbulk,
	"security deposit interest payments": SecurityDepositInterestPayments,
	"security deposit interest payments - bulk": SecurityDepositInterestPayments,
	"security deposit interest payments - ordinary": SecurityDepositInterestPayments,
	"security deposit interest payments bulk": SecurityDepositInterestPayments,
	"security deposit interest payments ordinary": SecurityDepositInterestPayments,
	"security deposit interest payment": SecurityDepositInterestPayments,

	// Income & Expenditure reports
	"cost center wise income expenditure": CostCenterIncomeExpenditure,
	"province wise income expenditure": ProvinceExpenditure,
	"region wise income expenditure": RegionExpenditure,
	"region wise income expenditure detailed": IncomeExpenditureRegionDetailed,

	// Inventory reports
	"material details": MaterialMaster,
	"cost center wise quantity on hand": CostCenterQuantityHnad,
	"average consumptions all material codes": AverageConsumptions,
	"average consumptions selected maerial codes": AverageConsumptionSelected,
	"material master(both active and inactive)": MaterialMasterAI,
	"c/c wise issue": CCWiseIssue,
	"cc issue": CCIssue,
	"issue receipt within period": IssueReceiptWPReport,
	"issues raised by edl for jobs": IssuesRaisedForJobsReport,
	"grn raised by edl for purchasing": GrnRaisedForPurchasingReport,
	"c/c grn value tv not generated by own cost center": CcGrnNotGenReport,
	"branch wise grn not generated issues": BranchGrnNotGenReport,
	"material flow provincial store to all cscs": MaterialFlowProvincialStore,
	"material price for given year": MaterialPriceByYear,
	"quantity on hand less than reorder level": QuantityOnHandLessThanReorderLevel,
	"province wise quantity on hand": ProvinceWiseQuantityOnHand,
	"provincial quantity on hand cross tab": ProvincialQtyHand,
	"quantity on hand all region material active online": QtyOnHandAllRegion,
	"flow report": MaterialFlowReport,
	"material flow province stores to selected cost center": MaterialFlowProvStoresReport,
	"issue and issue cancellation jobs maintenance for edl within period": IssueJobsMaintEdlReport,
	"issue summary province usage": IssueSummaryProvinceReport,
	"quantity on hand reorder level": QtyOnHandReorderReport,
	"quantity on hand (all active/inactive) materials (grade code wise)": QuantityOnHandGradeCodewise,
	"quantity on hand (all active/inactive) materials grade code wise": QuantityOnHandGradeCodewise,
	"quantity on hand (all active/inactive) materials (grade codewise)": QuantityOnHandGradeCodewise,
	"quantity on hand (all active/inactive) materials grade codewise": QuantityOnHandGradeCodewise,
	"quantity on hand all active/inactive materials (grade code wise)": QuantityOnHandGradeCodewise,
	"quantity on hand all active/inactive materials grade code wise": QuantityOnHandGradeCodewise,
	"quantity on hand all active inactive materials grade code wise": QuantityOnHandGradeCodewise,
	"quantity on hand all active inactive materials grade codewise": QuantityOnHandGradeCodewise,
	"quantity on hand - grade codewise": QuantityOnHandGradeCodewise,
	"quantity on hand grade codewise": QuantityOnHandGradeCodewise,
	"quantity on hand - grade code wise": QuantityOnHandGradeCodewise,
	"quantity on hand grade code wise": QuantityOnHandGradeCodewise,
	"quantity on hand grade-codewise": QuantityOnHandGradeCodewise,
	"quantity on hand - grade-codewise": QuantityOnHandGradeCodewise,
	"215": QuantityOnHandGradeCodewise,

	// JobCard reports
	"job card details": JobCardInfo,
	"job card material details": JobCardMaterials,
	"job search ordinary": JobSearchOrdinary,
	"job details": JobDetailsReport,

	// Ledger Card reports
	"ledger card with subaccounts": LedgerCardReport,
	"ledger card without subaccounts": LCWithoutSubAcc,
	"ledger card subaccounts total": LedgerCardSubAccountTotal,
	"sub accounts transactions for account code within selected company": DivisionalLedgerCard,
	"cost center transfer vouchers": CostCenterTransferVouchers,
	"71/8 report": Report71_8,
	"current account reconciliation external": CurrentAccountReconciliationExternal,
	"current account reconciliation internal": CurrAcctReconInt,
	"current account reconciliation external period": CurrAcctReconExtPeriod,
	"current account reconciliation own other": CurrAcctReconOwnOther,
	"current account reconsiliation own other": CurrAcctReconOwnOther,
	"current account reconsiliation(own /other)": CurrAcctReconOwnOther,
	"current account reconciliation(own /other)": CurrAcctReconOwnOther,
	"current account reconciliation (own / other)": CurrAcctReconOwnOther,
	"division wise inter department ledger codes": DivisionInterDeptLedgerCodeReport,
	"current account reconsiliation (own / other)": CurrAcctReconOwnOther,
	"current account balances both internal external": CurrAcctReconOwnOther,
	"current account balances both internal & external": CurrAcctReconOwnOther,
	"current account balances both internal and external": CurrAcctReconOwnOther,
	"current account reconciliation (own /other)": CurrAcctReconOwnOther,
	"current account reconsiliation (own /other)": CurrAcctReconOwnOther,
	"gl 005": CurrAcctReconOwnOther,
	"gl/005": CurrAcctReconOwnOther,
	"gl005": CurrAcctReconOwnOther,

	// Physical Verification reports
	"1 phv entry form": PHVEntryForm,
	"2 1 phv validation": PHVValidation,
	"2 2 phv validation warehousewise": PHVValidationWarehousewise,
	"3 1 annual verification sheet signature av 1 a": AnnualVerificationSheetSignature,
	"3 2 annual verification sheet whwise signature av 1 a": AnnualVerificationWHwiseSignature,
	"4 physical verification non moving slow moving wh wise av 6": PHVSlowNonMovingWHwise,
	"5 physical verification shortage surplus wh wise av 1 b": PHVShortageSurplusWHwise,
	"6 1 physical verification obsolete idle grade code av 7a": PHVObsoleteIdle,
	"6 2 physical verification damage av 7b": PHVDamage,
	"7 physical verification non moving wh wise bos av 6 bos": PHVNonMovingWHwiseBOS,
	"8 physical verification obsolete idle bos av 7a bos": PHVObsoleteIdleBOS,
	"9 physical verification damage bos av 7b bos": PHVDamageBOS,
	"last document no selected year": LastDocNo,

	// Physical Verification FIFO reports
	"1 physical verification obsolete idle - av/7a (fifo)": PHVObsoleteIdleFIFO,
	"2 physical verification damage - av/7b (fifo)": PHVDamageFIFO,
	"3 physical verification slow moving wh wise - av/6 (fifo)": PHVSlowMovingWHReport,
	"4 physical verification non moving wh wise - av/6b (fifo)": PHVNonMovingWHReport,
	"5 physical verification damage bos - av/7b/bos": PHVDamageBOSReport,
	"6 physical verification obsolete idle bos - av/7a/bos": PHVObsoleteBOSReport,
	"7 physical verification non-moving wh wise (fifo) - av/6/bos": PHVNonMovingBOSReport,

	// PUCSL/LISS reports
	"pucsl testing": PUCSLTesting,
	"pucsltesting": PUCSLTesting,
	"pucsl solar connection report test": PUCSLTesting,
	"pucsl reports solar connections new": PUCSLSolarConnection,
	"pucsl solar customers": PUCSLSolarCustomers,
	"solar connection summary (different)": PUCSLSolarConnectionSummaryDifferent,
	"solar data for unt calculation": SolarDataForUNT,
	"solar journals - retail": SolarJournalsRetail,
	"solar journals - retail (format 2)": SolarJournalsRetailFormat2,

	// Solar Information reports
	"solar pv billing information": SolarPVBilling,
	"solar pv capacity information": SolarPVCapacityInformation,
	"solar progress clarification ordinary": SolarProgressClarificationOrdinary,
	"solar progress clarification bulk": SolarProgressClarificationBulk,
	"solar payment information retail": SolarPaymentRetail,
	"solar payment information bulk": SolarPaymentBulk,
	"solar connection details incl reading and usage retail": SolarConnectionDetailsRetail,
	"solar connection details incl reading and usage bulk": SolarConnectionDetailsBulk,
	"solar customer information": SolarCustomerInformation,
	"rooftop solar input data portal for t and d loss calculation": RoofTopSolarInputData,
	"solar rooftop payments and export units": SolarRooftopPaymentsandExportunits,
	"solar payment and liss reconciliation report": SolarPaymentLissReconciliation,
	"solar payment & liss reconciliation report": SolarPaymentLissReconciliation,
	"solar payment and liss reconciliation": SolarPaymentLissReconciliation,
	"solar payment & liss reconciliation": SolarPaymentLissReconciliation,
	"solar journals - bulk": SolarJournalsBulk,
	"solar journals bulk": SolarJournalsBulk,
	"solar journals - bulk report": SolarJournalsBulk,
	"solar journals bulk report": SolarJournalsBulk,

	// Solar Jobs reports
	"area wise solar sent to billing details": SolarBillingReport,
	"solar retail rooftop pending jobs after piv2 paid": SolarPendingJobsReport,
	"c/c solar application progress": CcApplicationProgress,
	"cost center wise solar retail rooftop pending jobs after piv2 paid": CCSolarPendingReport,
	"solar ordinary customers generation capacity": SolarOrdinaryCustomersGenerationCapacity,

	// Solar Religious Purpose reports
	"area wise srp application piv pivi to be paid report": AreaWiseSRPApplicationPIV,
	"area wise srp application piv pivi paid report": AreaWiseSRPApplicationPIVPaidReport,
	"division wise srp application piv pivi to be paid report": DivisionWiseSRPApplicationPIVPaidReport,
	"area wise srp estimation piv pivii paid report": AreaWiseSRPEstimationPIVPaidReport,
	"division wise srp estimation piv pivii paid report": DivisionWiseSRPEstimationPIVPaidReport,
	"area wise srp application all pivs pivi": AreaWiseSRPApplicationPIVStatus,
	"area wise srp estimation piv pivii to be paid report": AreaWiseSRPEstimationPIV,

	// Trial Balance reports
	"cost center trial balance": CostCenterTrial,
	"provincial trial balance": ProvintionalWiseTrial,
	"region trial balance": ReagionTrial,
	"area wise trial balance": AreaTrialBalance,

	// Catalog reports
	"all reports": ReportCatalog,
	"all-reports": ReportCatalog,
	"report catalog": ReportCatalog,
	"reportcatalog": ReportCatalog,
	"catalog": ReportCatalog,

	// Work In Progress reports
	"cost center wise work in progress with age analysis": AgeAnalysisCostCenter,
	"cost center wise work in progress completed projects": CompletedCostCenterWise,
	"work in progress (maintenance) - monthly detail": MaintenanceWorkInProgress,
	"work in progress - monthly detail area": WorkInProgressMonthlyArea,
	"work in progress as at now maintenance": WorkInProgressMaintenance,
	"work in progress as at now area": AreaWorkInProgress,
	"project pay slip details": ProjectPaySlipDetails,
	"work in progress monthly detail": WorkInProgressMonthlyDetail,
	"wip-both close & ongoing": WipBothCloseOngoingReport,
	"soft close as at now (province wise)": SoftCloseProvinceReport,
	"soft close jobs province wise": SoftCloseJobsProvinceWiseReport,
	"c/c soft close hard close summary (cat code)": WipSoftHardCloseCatCodeReport,
	"c/c wise to be soft closed": CCTobeSoftClosedReport,

	// Dashboard pages
	"main dashboard": DefaultDashboardPage,
	"default dashboard": DefaultDashboardPage,
	"financial dashboard": FinancialDashboardPage,
	"dgm dashboard": DgmDashboardPage,
	"operations dashboard": OperationsDashboardPage,
	"analytics dashboard": AnalyticsDashboardPage,
	"solar dashboard": SolarDashboardPage,
	"collections dashboard": CollectionsDashboardPage,
	"collections payments dashboard": CollectionsDashboardPage,
	"collections & payments dashboard": CollectionsDashboardPage,
	"executive dashboard": ExecutiveDashboardPage,
	"inventory dashboard": InventoryDashboardPage,
	"area general manager dashboard": AreaEngineerDashboardPage,
	"integrated dashboard": IntegratedDashboardPage,

	// SMC
	"cost center wise job register": JobRegisterCCReport,
	"cost center wise new connection job register": JobRegCCNCReport,
	"area wise smc all details": SMCAllApplicationReport,
	"cost center wise completed jobs": CompletedJobsCCReport,
	"cost center wise pending estimation": PendingEstimationCCReport,
	"edl fund summary of new connection": FundSummaryReport,
	"divisional smc all application data without ea piv paid date": RegionSMCAllPIVReport,
	"division wise smc job material details": SMCMatDetailsReport,
	"cost center wise energized not account opened": EnergizedNotAccountCCReport,
	"cost center wise energized age analysis": EnergizeAgeAnalysisReport,
	"job allocated material quantities vs quantity on hand report": JobAllocatedEstimatesDetailsReport,
	"job estimate details within date range": JobEstimateDetailsCCReport,
	"job status document inquiry application sub type wise": JobStatusDocInquiryReport,
	"job summary new connection edl": JobSummaryAllReport,
	"job summary within period": JobSummaryPeriodReport,
	"cost center wise job summary": CCJobSummaryReport,
	"saw mills/metal crushers/welding plants details": SawMillsMetalCrushersWeldingPlantsDetails,

	//SMC - Management Information
	"smc job progress": SmcJobProgressReport,
	"cost center wise t1 t2 t3 report": CCT1T2T3Report,
	"piv ii paid not energized": PivIIPaidNotEnergizedReport,
	"cost center wise job finished not paid contractor payment": JobFinBillNotGeneratedReport,
	"area wise t1 t2 t3 report": AreaT1T2T3Report,
	"province wise t1 t2 t3 report": ProvinceT1T2T3Report,
	"province wise smc job material details report": ProvincewiseSMCJobMaterialDetails,
	"province wise smc job material details": ProvincewiseSMCJobMaterialDetails,
	"provincewise smc job material details report": ProvincewiseSMCJobMaterialDetails,
	"provincewise smc job material details": ProvincewiseSMCJobMaterialDetails,
	"province-wise smc job material details report": ProvincewiseSMCJobMaterialDetails,
	"province-wise smc job material details": ProvincewiseSMCJobMaterialDetails,
	"smc line details by province": SMCLineDetailsByProvince,
	"region wise smc connection summary": RegionConnectionSummary,
	"smc line details region wise": SmcLineDetailsRegionReport,
	"c/c cost paid job progress": CostPaidJobProgress,
	"cost paid job progress": CostPaidJobProgress,
	"smc connection summary": SMCConnectionSummaryReport,
	"smc estimate job status inquiry": SMCEstimateJobStatusReport,
	"province wise pending estimation": ProvinceWisePendingEstimationReport,
	"area wise smc progress report": AreaWiseSmcProgressReport,
	"division wise pending estimation": DivisionWisePendingEstimation,
	"divisionwisependingestimation": DivisionWisePendingEstimation,

	//FIFO reports
	"issue and receipt summary": IssueReceiptSummaryReport,
	"quantity on hand material wise fifo": QuantityMatFIFOReport,
	"quantity on hand inactive fifo": QuantityInactiveFIFO,

	// Construction Reports
	"bulk connection details": BulkConnectionDetailsReport,
	"construction all data": ConstructionAllReport,
	"construction completed": ConstructionCompletedReport,
	"construction completed detail report": ConstructionCompletedDetailReport,
	"construction completed periodical": ConstructionCompletedPeriodicalReport,
	"inprogressjobs(contractor/ceb sites)-jobwise": InProgressJobsContractorsJobWiseReport,
	"progress jobs fund wise": ProgressJobsFundWiseReport,
	"progress jobs contractor wise": ProgressJobsContractorWiseReport,
	"progress jobs fund wise(all)": ProgressJobsFundWiseAllReport,
	"progress jobs with es(sup)": ProgressJobsWithESReport,
	"summary of in progress construction jobs (fund wise)": SummaryInProgressFundWiseReport,
	"jobs pending handover to area engineer": JobsPendingHandoverReport,
	"job progress with in the period": JobProgressWithinPeriodReport,
	"inprogressjobs(es)-jobwise": InProgressJobsEsReport,
	"inprogressjobs(detail report)-jobwise": InProgressJobsDetailReport,
	"re job details": REJobDetailsReport,
	"progress jobs(all /excel sheet only)": ProgressJobsAllReport,

	//Common Reports
	"inventory document inquiry": InventoryDocInquiryReport,
	"branch province pending document inquiry": BranchPendingDocInquiryReport,
	"material requisition with issue details": MaterialRequisitionWithIssueDetailsReport,
	"cost center document inquiry pending": CCDocInquiryPendingReport,
	"payslip inquiry": PayslipInquiry,
	"cost center wise document inquiry not post": DocInquiryUnpost,
	"inquiry cash book pending cancellation": InquiryCashBookReport,
	"inquiry cheque run": InquiryChequeRunReport,
	"inquiry general ledger": InquiryGeneralLedgerReport,
	"inquiry inventory": InquiryInventoryReport,
	"inquiry material requisition": InquiryMaterialRequisitionReport,
	"material requisition jobwise without materials": MaterialReqJobwiseNoMatReport,
	"material requisition jobwise": MaterialReqJobwiseReport,
	"no of transactions per cost center": TransactionsPerCostCenterReport,
	"province wise material requisition summary inquiry": ProvinceMaterialReqSummaryReport,
	"province material requisition summary inquiry": ProvinceMaterialReqSummaryReport,
	"province wise material requisition details inquiry": ProvinceMaterialReqDetailReport,
	"tender document inquiry": TenderDocInquiryReport,
	"system admin inquiry": SystemAdminInquiryReport,
	"systemadmininquiry": SystemAdminInquiryReport,

	//General Ledger Reports
	"cost center wise gl document inquiry": CostCenterWiseGLDocumentReport,
	"document inquiry gl all transaction": DocInquiryGlReport,
	"general ledger inquiry by document no": GlInquiryByDocReport,

	//Commercial Reports
	"commercial estimate details": CommercialEstimateDetails,
	"status report - sps": SPSStatusReport,

	//Job Progress Reports
	"cc documnetinquirysps con": CCDocumnetInquirySPSCon,

	//Check List (Error)
	"error in cbpmtettsubacc": ErrorIncbpmtettSubAcc,

	//ASD Error Fix - MITFIN
	"status change": StatusChange,
	"update inwrhmtm table status": UpdateInwrhmtmStatus,
	"update intrhmt rc-from": UpdateIntrhmtRcFrom,
	"update gltrnsit table gen": UpdateGltrnsitGen,
	"update intrhmt table sub account and exp code": UpdateIntrhmtExpSubAc,
	"update table pctrxdtt / pctrxdmt revision no": UpdatePctrxRevisionNo,
	"update pcestdmt table (set requested qty  0  requested cost  0)": UpdatePcestdmtReturnedZero,
	"update intrhmt/inpodmt status": UpdateIntrhmtInpodmtStatus,

	//ASD Error Fix - FIFO
	"update quantity on hand in inwrhmtm": UpdateQtyOnHandInwrhmtm,
	"change fifo warehouse code": ChangeFifoWarehouseCode,

	//ASD Error Fix - SMC
	"cancel return cheque in piv": CancelReturnChequePiv,
	"correct cheque no in piv": CorrectChequeNoPiv,
	"cancel piv": CancelPiv,
	"cancel deleted piv": CancelDeletedPiv,
	"cancel refund request piv": CancelRefundRequestPiv,
	"estimate status change": EstimateStatusChange,
	"job status change": JobStatusChange,
	"update user level": UpdateUserLevel,
	"delete job no": DeleteJobNo,
	"update category code": UpdateCategoryCode,
};

/**
 * Get a report component by its normalized name.
 * If no component is registered, returns null.
 */
export const getReportComponent = (normalizedReportName: string): ComponentType | null => {
	return reportComponentRegistry[normalizedReportName] || null;
};

const normalizeForLooseLookup = (value: string): string =>
	value.replace(/[^a-z0-9]+/g, "").toLowerCase();

// Screens that change data must only open for their exact report name,
// never through the partial matching below.
const EXACT_MATCH_ONLY = new Set<string>([
	"pucsl testing",
	"pucsltesting",
	"pucsl solar connection report test",
	"status change",
	"update inwrhmtm table status",
	"change fifo warehouse code",
	"update intrhmt rc-from",
	"update gltrnsit table gen",
	"update quantity on hand in inwrhmtm",
	"update intrhmt table sub account and exp code",
	"update table pctrxdtt / pctrxdmt revision no",
	"update pcestdmt table (set requested qty  0  requested cost  0)",
	"update intrhmzt/inpodmt status",
	"update intrhmt/inpodmt status",
	"cancel return cheque in piv",
	"correct cheque no in piv",
	"cancel piv",
	"cancel deleted piv",
	"cancel refund request piv",
	"estimate status change",
	"job status change",
	"update user level",
	"delete job no",
	"update category code",
]);

export const getReportComponentLoose = (normalizedReportName: string): ComponentType | null => {
	const query = normalizeForLooseLookup(normalizedReportName);
	if (!query) {
		return null;
	}

	// Prefer an exact loose match, then the most specific (longest) partial match,
	// so generic keys like "material details" don't shadow "job card material details".
	let bestMatch: ComponentType | null = null;
	let bestLength = -1;

	for (const [key, component] of Object.entries(reportComponentRegistry)) {
		if (EXACT_MATCH_ONLY.has(key)) continue;
		const normalizedKey = normalizeForLooseLookup(key);
		if (!normalizedKey) continue;
		if (normalizedKey === query) {
			return component;
		}
		if (
			(normalizedKey.includes(query) || query.includes(normalizedKey)) &&
			normalizedKey.length > bestLength
		) {
			bestMatch = component;
			bestLength = normalizedKey.length;
		}
	}

	return bestMatch;
};
