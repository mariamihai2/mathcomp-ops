import type { CertificateEntry } from '@/lib/types';
import type { CertificateTemplateConfig } from '@/lib/types';

export const DEFAULT_CERTIFICATE_TEMPLATE: CertificateTemplateConfig = {
  headerText: '',
  titleText: 'Certificate of Achievement',
  subtitleText: 'This certifies that',
  placementText: 'placed {{ordinalRank}} in the {{division}} Division',
  detailText: '{{school}} — Total score: {{total}}',
  colors: {
    primary: '#1b2a4a',
    accent: '#c9a227',
    text: '#1a1a1a',
  },
  images: {
    logoUrl: null,
    signatureUrl: null,
    backgroundUrl: null,
  },
};

export const CERTIFICATE_PLACEHOLDERS = [
  '{{fullName}}',
  '{{rank}}',
  '{{ordinalRank}}',
  '{{division}}',
  '{{school}}',
  '{{total}}',
] as const;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return String(n) + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function interpolate(text: string, entry: CertificateEntry): string {
  return text
    .replace(/\{\{fullName\}\}/g, entry.fullName)
    .replace(/\{\{rank\}\}/g, String(entry.rank))
    .replace(/\{\{ordinalRank\}\}/g, ordinal(entry.rank))
    .replace(/\{\{division\}\}/g, entry.division)
    .replace(/\{\{school\}\}/g, entry.school)
    .replace(/\{\{total\}\}/g, String(entry.total));
}

export function resolveTemplate(
  saved: Partial<CertificateTemplateConfig> | null | undefined,
  competitionName: string
): CertificateTemplateConfig {
  const defaults = DEFAULT_CERTIFICATE_TEMPLATE;
  const headerText =
    saved?.headerText?.trim() || competitionName || defaults.headerText;

  return {
    headerText,
    titleText: saved?.titleText?.trim() || defaults.titleText,
    subtitleText: saved?.subtitleText?.trim() || defaults.subtitleText,
    placementText: saved?.placementText?.trim() || defaults.placementText,
    detailText: saved?.detailText?.trim() || defaults.detailText,
    colors: {
      primary: saved?.colors?.primary || defaults.colors.primary,
      accent: saved?.colors?.accent || defaults.colors.accent,
      text: saved?.colors?.text || defaults.colors.text,
    },
    images: {
      logoUrl: saved?.images?.logoUrl ?? defaults.images.logoUrl,
      signatureUrl: saved?.images?.signatureUrl ?? defaults.images.signatureUrl,
      backgroundUrl: saved?.images?.backgroundUrl ?? defaults.images.backgroundUrl,
    },
  };
}

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value);
}

export function validateTemplateConfig(
  config: CertificateTemplateConfig
): string | null {
  const required: Array<[keyof Pick<CertificateTemplateConfig, 'headerText' | 'titleText' | 'subtitleText' | 'placementText' | 'detailText'>, string]> = [
    ['headerText', 'Header text'],
    ['titleText', 'Title text'],
    ['subtitleText', 'Subtitle text'],
    ['placementText', 'Placement line'],
    ['detailText', 'Detail line'],
  ];

  for (const [key, label] of required) {
    if (!config[key].trim()) {
      return `${label} is required.`;
    }
  }

  for (const [key, value] of Object.entries(config.colors)) {
    if (!isValidHexColor(value)) {
      return `Color "${key}" must be a valid hex value like #1b2a4a.`;
    }
  }

  return null;
}

export const SAMPLE_CERTIFICATE_ENTRY: CertificateEntry = {
  fullName: 'Alex Johnson',
  school: 'Lincoln High School',
  division: 'Intermediate',
  rank: 2,
  total: 42,
};
