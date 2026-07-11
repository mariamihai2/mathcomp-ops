const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g;
const TAG_DELIMITERS = /[<>]/g;

export function cleanText(value: string, maxLength = 160) {
  return value
    .normalize('NFKC')
    .replace(CONTROL_CHARS, '')
    .replace(TAG_DELIMITERS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function cleanOptionalText(value: string, maxLength = 160) {
  const cleaned = cleanText(value, maxLength);
  return cleaned.length > 0 ? cleaned : null;
}

export function cleanEmail(value: string) {
  const cleaned = cleanText(value, 254).toLowerCase();
  if (!cleaned) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : null;
}

export function requireText(value: string, label: string, maxLength = 160) {
  const cleaned = cleanText(value, maxLength);
  if (!cleaned) throw new Error(`${label} is required.`);
  return cleaned;
}

export function requireOneOf<T extends string>(
  value: string,
  allowed: readonly T[],
  label: string
) {
  if (!allowed.includes(value as T)) {
    throw new Error(`${label} is not valid.`);
  }
  return value as T;
}

export function requireInteger(value: string, label: string, min: number, max: number) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`${label} must be between ${min} and ${max}.`);
  }
  return number;
}

export function requireScore(value: string, maxScore: number) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > maxScore || number * 2 % 1 !== 0) {
    throw new Error(`Scores must be between 0 and ${maxScore}, in half-point steps.`);
  }
  return number;
}

export function safeFileName(name: string) {
  const cleaned = cleanText(name, 120)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'upload.pdf';
}

export function assertPdf(file: File, maxBytes = 10 * 1024 * 1024) {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Upload a PDF file.');
  }
  if (file.size > maxBytes) {
    throw new Error('PDF uploads must be 10 MB or smaller.');
  }
}
