// ProgressJobsFundWiseAllReport.tsx
// Report: Construction New \ Progress Jobs Fund Wise(All)
// Same data as "Progress Jobs Fund Wise" (reuses /api/progressjobsfundwise), shown as one flat list
// ordered by fund, with Fund / ES (Sup) / Contractor columns and a single grand total.
import React from "react";
import ProgressJobsReportBase, { ProgressJobItem, ProgressJobsReportConfig, formatNumber } from "./ProgressJobsReportBase";

const formatProgress = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  if (isNaN(n)) return String(val);
  return `${Number.isInteger(n) ? n : n.toFixed(1)} %`;
};

const config: ProgressJobsReportConfig = {
  pageTitle: "Progress Jobs Fund Wise (All)",
  reportTitlePrefix: "Progress of Jobs (FUND)",
  endpoint: "/misapi/api/progressjobsfundwise",
  headers: ["No", "Estimate No", "Job No", "Code No", "Fund", "Scheme Name", "Estimate", "ES (Sup)", "Contractor", "Progress", "Remarks"],
  printColWidths: [3, 10, 10, 5, 4.5, 23, 9.5, 7.5, 8, 5, 14.5],
  rowCells: (it: ProgressJobItem, i: number) => [
    String(i + 1),
    it.FileNo ?? "",
    it.ProjectNo ?? "",
    it.FileRef ?? "",
    it.FundId ?? "",
    it.Decrp ?? "",
    formatNumber(it.StdCost),
    it.SupBy ?? "",
    it.ConBy ?? "",
    formatProgress(it.CPercentage),
    it.Remarks ?? "",
  ],
  rightCols: [6],
  centerCols: [0, 4, 9],
  nowrapCols: [1, 2, 6, 9],
  costCol: 6,
  percentInSubtitle: true,
  csvFilePrefix: "Progress_Jobs_Fund_Wise_All",
  loadingText: "Fetching progress jobs fund wise data from server",
};

const ProgressJobsFundWiseAllReport: React.FC = () => <ProgressJobsReportBase config={config} />;

export default ProgressJobsFundWiseAllReport;
