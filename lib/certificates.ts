import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFPage, type PDFFont, type RGB } from 'pdf-lib';
import { interpolate } from '@/lib/certificateTemplate';
import type { CertificateEntry, CertificateTemplateConfig } from '@/lib/types';

export type { CertificateEntry };

const PAGE_W = 792; // 11in landscape
const PAGE_H = 612; // 8.5in landscape

function hexToRgb(hex: string): RGB {
  const normalized = hex.replace('#', '');
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

async function fetchImageBytes(url: string): Promise<Uint8Array | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
}

async function embedImage(
  pdf: PDFDocument,
  url: string | null
): Promise<PDFImage | null> {
  if (!url) return null;

  const bytes = await fetchImageBytes(url);
  if (!bytes) return null;

  const lowerUrl = url.toLowerCase();
  if (lowerUrl.endsWith('.png') || lowerUrl.includes('.png?')) {
    try {
      return await pdf.embedPng(bytes);
    } catch {
      return null;
    }
  }

  try {
    return await pdf.embedJpg(bytes);
  } catch {
    try {
      return await pdf.embedPng(bytes);
    } catch {
      return null;
    }
  }
}

type EmbeddedImages = {
  logo: PDFImage | null;
  signature: PDFImage | null;
  background: PDFImage | null;
};

function drawCenteredText(
  page: PDFPage,
  text: string,
  y: number,
  font: PDFFont,
  size: number,
  color: RGB
) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: (PAGE_W - width) / 2, y, size, font, color });
}

function drawImageCentered(
  page: PDFPage,
  image: PDFImage,
  centerY: number,
  maxWidth: number,
  maxHeight: number
) {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
  const width = image.width * scale;
  const height = image.height * scale;
  page.drawImage(image, {
    x: (PAGE_W - width) / 2,
    y: centerY - height / 2,
    width,
    height,
  });
}

/**
 * Builds a single PDF with one certificate page per entry, in the order
 * given. Returns the PDF as bytes, ready to be turned into a download link.
 */
export async function generateCertificates(
  entries: CertificateEntry[],
  template: CertificateTemplateConfig
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);

  const primary = hexToRgb(template.colors.primary);
  const accent = hexToRgb(template.colors.accent);
  const textColor = hexToRgb(template.colors.text);

  const images: EmbeddedImages = {
    logo: await embedImage(pdf, template.images.logoUrl),
    signature: await embedImage(pdf, template.images.signatureUrl),
    background: await embedImage(pdf, template.images.backgroundUrl),
  };

  const hasBackground = images.background !== null;

  for (const entry of entries) {
    const page = pdf.addPage([PAGE_W, PAGE_H]);

    if (images.background) {
      page.drawImage(images.background, {
        x: 0,
        y: 0,
        width: PAGE_W,
        height: PAGE_H,
      });
    }

    page.drawRectangle({
      x: 28,
      y: 28,
      width: PAGE_W - 56,
      height: PAGE_H - 56,
      borderColor: primary,
      borderWidth: hasBackground ? 1 : 2,
      opacity: hasBackground ? 0.85 : 1,
    });

    if (!hasBackground) {
      page.drawRectangle({
        x: 42,
        y: 42,
        width: PAGE_W - 84,
        height: PAGE_H - 84,
        borderColor: accent,
        borderWidth: 1,
      });
    }

    if (images.logo) {
      drawImageCentered(page, images.logo, PAGE_H - 72, 120, 48);
    }

    const headerY = images.logo ? PAGE_H - 130 : PAGE_H - 110;
    drawCenteredText(
      page,
      template.headerText.toUpperCase(),
      headerY,
      sans,
      14,
      primary
    );
    drawCenteredText(page, template.titleText, PAGE_H - 170, serif, 30, primary);
    drawCenteredText(page, template.subtitleText, PAGE_H - 240, serifItalic, 14, textColor);
    drawCenteredText(
      page,
      entry.fullName,
      PAGE_H - 280,
      serif,
      26,
      primary
    );
    drawCenteredText(
      page,
      interpolate(template.placementText, entry),
      PAGE_H - 320,
      sans,
      14,
      textColor
    );
    drawCenteredText(
      page,
      interpolate(template.detailText, entry),
      PAGE_H - 346,
      sans,
      11,
      primary
    );

    if (images.signature) {
      drawImageCentered(page, images.signature, 90, 180, 60);
    }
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
