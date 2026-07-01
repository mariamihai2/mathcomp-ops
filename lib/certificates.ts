import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export type CertificateEntry = {
  fullName: string;
  school: string;
  division: string;
  rank: number;
  total: number;
};

const NAVY = rgb(0x1b / 255, 0x2a / 255, 0x4a / 255);
const GOLD = rgb(0xc9 / 255, 0xa2 / 255, 0x27 / 255);
const INK = rgb(0x1a / 255, 0x1a / 255, 0x1a / 255);

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/**
 * Builds a single PDF with one certificate page per entry, in the order
 * given. Returns the PDF as bytes, ready to be turned into a download link.
 */
export async function generateCertificates(
  entries: CertificateEntry[],
  competitionName: string
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);

  const PAGE_W = 792; // 11in landscape
  const PAGE_H = 612; // 8.5in landscape

  for (const entry of entries) {
    const page = pdf.addPage([PAGE_W, PAGE_H]);

    // Outer border
    page.drawRectangle({
      x: 28,
      y: 28,
      width: PAGE_W - 56,
      height: PAGE_H - 56,
      borderColor: NAVY,
      borderWidth: 2,
    });
    // Inner gold accent rule
    page.drawRectangle({
      x: 42,
      y: 42,
      width: PAGE_W - 84,
      height: PAGE_H - 84,
      borderColor: GOLD,
      borderWidth: 1,
    });

    const centerText = (
      text: string,
      y: number,
      font: typeof serif,
      size: number,
      color = INK
    ) => {
      const width = font.widthOfTextAtSize(text, size);
      page.drawText(text, { x: (PAGE_W - width) / 2, y, size, font, color });
    };

    centerText(competitionName.toUpperCase(), PAGE_H - 110, sans, 14, NAVY);
    centerText('Certificate of Achievement', PAGE_H - 150, serif, 30, NAVY);

    centerText('This certifies that', PAGE_H - 220, serifItalic, 14, INK);
    centerText(entry.fullName, PAGE_H - 260, serif, 26, NAVY);

    const placementLine = `placed ${ordinal(entry.rank)} in the ${entry.division} Division`;
    centerText(placementLine, PAGE_H - 300, sans, 14, INK);

    const detailLine = `${entry.school} — Total score: ${entry.total}`;
    centerText(detailLine, PAGE_H - 326, sans, 11, NAVY);
  }

  return pdf.save();
}

export function downloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
