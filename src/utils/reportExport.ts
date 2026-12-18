import type { jsPDF } from "jspdf";

const exportDateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export const reportExportTimestamp = (now = new Date()): string =>
  `Generated on: ${exportDateTime.format(now).replace(", ", " ")}`;

const csvTimestampRow = () => `"${reportExportTimestamp()}"\r\n`;

export function createReportCsvBlob(parts: BlobPart[], options?: BlobPropertyBag): Blob {
  const [first, ...remaining] = parts;
  const timestamp = csvTimestampRow();
  if (typeof first === "string" && first.startsWith("\uFEFF")) {
    return new Blob(["\uFEFF", timestamp, first.slice(1), ...remaining], options);
  }
  return new Blob([timestamp, ...parts], options);
}

export const reportCsvDataUrl = (prefix: string): string => prefix + csvTimestampRow();

export function drawReportPdfTimestamp(pdf: jsPDF): void {
  const size = pdf.getFontSize();
  const color = pdf.getTextColor();
  pdf.setFontSize(8).setTextColor("#374151");
  pdf.text(reportExportTimestamp(), pdf.internal.pageSize.getWidth() - 14, 8, { align: "right" });
  pdf.setFontSize(size).setTextColor(color);
}

export async function stampDownloadedReportPdf(blob: Blob): Promise<Blob> {
  const { PDFDocument, StandardFonts, degrees, rgb } = await import("pdf-lib");
  const document = await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false });
  const [page] = document.getPages();
  if (!page) return blob;

  const crop = page.getCropBox();
  const media = page.getMediaBox();
  const rotation = (page.getRotation().angle % 360 + 360) % 360;
  const headerHeight = 20;
  const margin = 14;
  const baseline = 8;
  const growTop = (box: typeof crop) => {
    switch (rotation) {
      case 90:
        return [box.x - headerHeight, box.y, box.width + headerHeight, box.height] as const;
      case 180:
        return [box.x, box.y - headerHeight, box.width, box.height + headerHeight] as const;
      case 270:
        return [box.x, box.y, box.width + headerHeight, box.height] as const;
      default:
        return [box.x, box.y, box.width, box.height + headerHeight] as const;
    }
  };

  page.setMediaBox(...growTop(media));
  page.setCropBox(...growTop(crop));
  const right = crop.x + crop.width;
  const top = crop.y + crop.height;
  let x = crop.x + margin;
  let y = top + baseline;
  switch (rotation) {
    case 90:
      x = crop.x - baseline;
      y = crop.y + margin;
      break;
    case 180:
      x = right - margin;
      y = crop.y - baseline;
      break;
    case 270:
      x = right + baseline;
      y = top - margin;
      break;
  }

  page.drawText(reportExportTimestamp(), {
    x,
    y,
    rotate: degrees(rotation),
    size: 8,
    font: await document.embedFont(StandardFonts.Helvetica),
    color: rgb(0.216, 0.255, 0.318),
  });
  const bytes = await document.save({ updateFieldAppearances: false });
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}

const timestampStyle = "display:block; margin:0 0 8px; color:#374151; font:10px Arial,sans-serif; text-align:right;";

export const reportPrintTimestampHtml = (): string =>
  `<div data-report-export-timestamp style="${timestampStyle}">${reportExportTimestamp()}</div>`;

export function printReportWindow(target: Window | null | undefined): void {
  if (!target) return;

  const body = target.document.body;
  if (body && target.document.contentType === "text/html") {
    body.querySelector("[data-report-export-timestamp]")?.remove();
    const header = target.document.createElement("div");
    header.setAttribute("data-report-export-timestamp", "");
    header.style.cssText = timestampStyle;
    header.textContent = reportExportTimestamp();
    body.prepend(header);
    target.addEventListener("afterprint", () => header.remove(), { once: true });
  }
  target.print();
}
