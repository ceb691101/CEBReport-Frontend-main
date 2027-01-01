// ProgressJobsWithESReport.tsx
// Report: Construction New \ Progress Jobs With ES(Sup)
import React from "react";
import ProgressJobsReportBase, { ProgressJobItem, ProgressJobsReportConfig, formatNumber } from "./ProgressJobsReportBase";

const formatProgress = (val: number | string | null | undefined): string => {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  return isNaN(n) ? String(val) : `${n.toFixed(2)} %`;
};

const config: ProgressJobsReportConfig = {
  pageTitle: "Progress Jobs With ES (Sup)",
  reportTitlePrefix: "Progress of Jobs (ES)",
  endpoint: "/misapi/api/progressjobswithes",
  headers: ["No", "Estimate No", "Job No", "Code No", "Fund Id", "Scheme Name", "Estimate cost", "Contractor", "Progress", "Remarks"],
  printColWidths: [3, 10, 9, 8, 5, 27.5, 10, 10, 7, 10.5],
  rowCells: (it: ProgressJobItem, i: number) => [
    String(i + 1),
    it.FileNo ?? "",
    it.ProjectNo ?? "",
    it.FileRef ?? "",
    it.FundId ?? "",
    it.Decrp ?? "",
    formatNumber(it.StdCost),
    it.ConBy ?? "",
    formatProgress(it.CPercentage),
    it.Remarks ?? "",
  ],
  rightCols: [6],
  centerCols: [0, 4, 8],
  nowrapCols: [1, 2, 3, 6, 8],
  costCol: 6,
  percentInSubtitle: false,
  group: { label: "ES Name (Supervisor)", key: (it) => it.SupBy },
  csvFilePrefix: "Progress_Jobs_With_ES",
  loadingText: "Fetching progress jobs with ES data from server",
};

const ProgressJobsWithESReport: React.FC = () => <ProgressJobsReportBase config={config} />;

export default ProgressJobsWithESReport;
