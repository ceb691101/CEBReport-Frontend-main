// ProgressJobsContractorWiseReport.tsx
// Report: Construction New \ Progress Jobs Contractor Wise
import React from "react";
import ProgressJobsReportBase, { ProgressJobItem, ProgressJobsReportConfig, formatNumber } from "./ProgressJobsReportBase";

const formatProgress = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (isNaN(n)) return String(val);
  return `${Number.isInteger(n) ? n : n.toFixed(1)} %`;
};

const config: ProgressJobsReportConfig = {
  pageTitle: "Progress Jobs Contractor Wise",
  reportTitlePrefix: "Progress of Jobs (Contractor)",
  endpoint: "/misapi/api/progressjobscontractorwise",
  headers: ["No", "Estimate No", "Job No", "Code No", "Supervision", "Scheme Name", "Estimate cost", "Fund Id", "Progress", "Remarks"],
  printColWidths: [3, 10, 7.5, 7, 7, 27.5, 10, 6, 5.5, 16.5],
  rowCells: (it: ProgressJobItem, i: number) => [
    String(i + 1),
    it.FileNo ?? "",
    it.ProjectNo ?? "",
    it.FileRef ?? "",
    it.SupBy ?? "",
    it.Decrp ?? "",
    formatNumber(it.StdCost),
    it.FundId ?? "",
    formatProgress(it.CPercentage),
    it.Remarks ?? "",
  ],
  rightCols: [6],
  centerCols: [0, 7, 8],
  nowrapCols: [1, 2, 3, 6, 8],
  costCol: 6,
  percentInSubtitle: true,
  group: { label: "Contractor", key: (it) => it.ConBy },
  csvFilePrefix: "Progress_Jobs_Contractor_Wise",
  loadingText: "Fetching progress jobs contractor wise data from server",
};

const ProgressJobsContractorWiseReport: React.FC = () => <ProgressJobsReportBase config={config} />;

export default ProgressJobsContractorWiseReport;
