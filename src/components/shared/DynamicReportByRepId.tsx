type DynamicReportByRepIdProps = {
  repIdNo: string;
  reportName: string;
};

/**
 * Shown for catalog reports that have no registered frontend component.
 *
 * It used to probe /misapi/api/report/{id}, /reports/{id}, /reportdata/{id} and
 * /report/get?repIdNo={id}. The MIS API has never exposed any of those routes (every report has
 * its own controller), so each probe returned HTTP 404 and no data could ever load. Making the
 * requests only produced console errors, so this page now states the real situation instead.
 */
const DynamicReportByRepId = ({ repIdNo, reportName }: DynamicReportByRepIdProps) => {
  return (
    <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
      <div className="font-medium mb-1">Report not available yet</div>
      <div>Report: {reportName}</div>
      <div>RepIdNo: {repIdNo || "N/A"}</div>
      <div className="mt-2">
        This report is in the catalog, but its screen and API have not been implemented yet.
      </div>
    </div>
  );
};

export default DynamicReportByRepId;
