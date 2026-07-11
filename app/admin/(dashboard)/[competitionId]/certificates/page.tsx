'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { AdminNav } from '@/components/AdminNav';
import { useCompetition } from '@/lib/useCompetition';
import { useCertificateTemplate } from '@/lib/useCertificateTemplate';
import {
  CERTIFICATE_PLACEHOLDERS,
  DEFAULT_CERTIFICATE_TEMPLATE,
  SAMPLE_CERTIFICATE_ENTRY,
  validateTemplateConfig,
} from '@/lib/certificateTemplate';
import { downloadPdf, generateCertificates } from '@/lib/certificates';
import type { CertificateTemplateConfig } from '@/lib/types';

type ImageField = 'logoUrl' | 'signatureUrl' | 'backgroundUrl';
type AssetType = 'logo' | 'signature' | 'background';

const IMAGE_FIELDS: Array<{
  key: ImageField;
  assetType: AssetType;
  label: string;
  description: string;
}> = [
  {
    key: 'logoUrl',
    assetType: 'logo',
    label: 'Logo',
    description: 'Shown above the header text. PNG or JPG, max 2 MB.',
  },
  {
    key: 'signatureUrl',
    assetType: 'signature',
    label: 'Signature',
    description: 'Shown near the bottom of the certificate.',
  },
  {
    key: 'backgroundUrl',
    assetType: 'background',
    label: 'Background',
    description: 'Full-page background image behind borders and text.',
  },
];

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function cloneConfig(config: CertificateTemplateConfig): CertificateTemplateConfig {
  return {
    ...config,
    colors: { ...config.colors },
    images: { ...config.images },
  };
}

export default function CertificatesPage() {
  const params = useParams();
  const competitionId = params.competitionId as string;
  const { competition } = useCompetition(competitionId);
  const {
    resolvedTemplate,
    loading: templateLoading,
    error: templateError,
    setError,
    saveTemplate,
  } = useCertificateTemplate(competitionId, competition?.name ?? '');

  const [config, setConfig] = useState<CertificateTemplateConfig>(
    cloneConfig(DEFAULT_CERTIFICATE_TEMPLATE)
  );
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [uploadingField, setUploadingField] = useState<ImageField | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!templateLoading && !initialized) {
      setConfig(cloneConfig(resolvedTemplate));
      setInitialized(true);
    }
  }, [templateLoading, resolvedTemplate, initialized]);

  useEffect(() => {
    if (competition && initialized && !config.headerText.trim()) {
      setConfig((current) => ({
        ...current,
        headerText: competition.name,
      }));
    }
  }, [competition, initialized, config.headerText]);

  function updateText(field: keyof CertificateTemplateConfig, value: string) {
    setConfig((current) => ({ ...current, [field]: value }));
  }

  function updateColor(field: keyof CertificateTemplateConfig['colors'], value: string) {
    setConfig((current) => ({
      ...current,
      colors: { ...current.colors, [field]: value },
    }));
  }

  function removeImage(field: ImageField) {
    setConfig((current) => ({
      ...current,
      images: { ...current.images, [field]: null },
    }));
  }

  async function handleImageUpload(field: ImageField, assetType: AssetType, file: File) {
    const allowedTypes = ['image/png', 'image/jpeg'];
    if (!allowedTypes.includes(file.type)) {
      setError('Images must be PNG or JPG.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Images must be 2 MB or smaller.');
      return;
    }

    setUploadingField(field);
    setError('');
    setMessage('');

    const path = `${competitionId}/${assetType}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage
      .from('certificate-assets')
      .upload(path, file);

    if (uploadError) {
      setUploadingField(null);
      setError(
        `Upload failed: ${uploadError.message}. Make sure the "certificate-assets" storage bucket exists (see README).`
      );
      return;
    }

    const { data: urlData } = supabase.storage.from('certificate-assets').getPublicUrl(path);
    setConfig((current) => ({
      ...current,
      images: { ...current.images, [field]: urlData.publicUrl },
    }));
    setUploadingField(null);
  }

  async function handleSave() {
    const validationError = validateTemplateConfig(config);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    const result = await saveTemplate(config);
    setSaving(false);

    if (result.ok) {
      setMessage('Template saved.');
    }
  }

  async function handlePreview() {
    const validationError = validateTemplateConfig(config);
    if (validationError) {
      setError(validationError);
      return;
    }

    setPreviewing(true);
    setError('');
    setMessage('');

    try {
      const bytes = await generateCertificates([SAMPLE_CERTIFICATE_ENTRY], config);
      downloadPdf(bytes, 'certificate-preview.pdf');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate preview.');
    }

    setPreviewing(false);
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <span className="bib mb-2 inline-block">{competition?.name ?? '…'}</span>
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">Certificates</h1>
        <p className="text-ink/60 mb-6 text-sm">
          Customize the certificate design for this competition. Saved settings
          are used when downloading certificates from the Rankings page.
        </p>

        <AdminNav />

        {(templateError || message) && (
          <p
            className={`text-sm rounded-sm px-3 py-2 mb-4 border ${
              templateError
                ? 'text-red-700 bg-red-50 border-red-200'
                : 'text-green-800 bg-green-50 border-green-200'
            }`}
          >
            {templateError || message}
          </p>
        )}

        {templateLoading ? (
          <p className="text-ink/50">Loading template…</p>
        ) : (
          <>
            <section className="mb-10 border border-navy/10 rounded-sm p-5">
              <h2 className="font-display text-lg font-semibold text-navy mb-4">Text</h2>
              <p className="text-xs text-ink/50 mb-4">
                Placeholders: {CERTIFICATE_PLACEHOLDERS.join(', ')}
              </p>
              <div className="space-y-4">
                <label className="block">
                  <span className="block text-xs font-medium text-ink/70 mb-1.5">
                    Header text
                  </span>
                  <input
                    type="text"
                    value={config.headerText}
                    onChange={(e) => updateText('headerText', e.target.value)}
                    className="input"
                  />
                  <span className="block text-xs text-ink/50 mt-1">
                    Printed in uppercase at the top of each certificate.
                  </span>
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-ink/70 mb-1.5">Title</span>
                  <input
                    type="text"
                    value={config.titleText}
                    onChange={(e) => updateText('titleText', e.target.value)}
                    className="input"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-ink/70 mb-1.5">Subtitle</span>
                  <input
                    type="text"
                    value={config.subtitleText}
                    onChange={(e) => updateText('subtitleText', e.target.value)}
                    className="input"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-ink/70 mb-1.5">
                    Placement line
                  </span>
                  <input
                    type="text"
                    value={config.placementText}
                    onChange={(e) => updateText('placementText', e.target.value)}
                    className="input"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-ink/70 mb-1.5">Detail line</span>
                  <input
                    type="text"
                    value={config.detailText}
                    onChange={(e) => updateText('detailText', e.target.value)}
                    className="input"
                  />
                </label>
              </div>
            </section>

            <section className="mb-10 border border-navy/10 rounded-sm p-5">
              <h2 className="font-display text-lg font-semibold text-navy mb-4">Colors</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(
                  [
                    ['primary', 'Primary'],
                    ['accent', 'Accent'],
                    ['text', 'Text'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block">
                    <span className="block text-xs font-medium text-ink/70 mb-1.5">{label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={config.colors[key]}
                        onChange={(e) => updateColor(key, e.target.value)}
                        className="h-10 w-12 border border-navy/20 rounded-sm p-0.5 bg-white"
                      />
                      <input
                        type="text"
                        value={config.colors[key]}
                        onChange={(e) => updateColor(key, e.target.value)}
                        className="input"
                      />
                    </div>
                  </label>
                ))}
              </div>
            </section>

            <section className="mb-10 border border-navy/10 rounded-sm p-5">
              <h2 className="font-display text-lg font-semibold text-navy mb-4">Images</h2>
              <div className="space-y-5">
                {IMAGE_FIELDS.map(({ key, assetType, label, description }) => (
                  <div
                    key={key}
                    className="border border-navy/10 rounded-sm p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium text-navy">{label}</p>
                      <p className="text-xs text-ink/50 mt-1">{description}</p>
                      {config.images[key] && (
                        <div className="mt-3 flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={config.images[key]!}
                            alt={`${label} preview`}
                            className="h-16 w-auto max-w-[160px] object-contain border border-navy/10 rounded-sm bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(key)}
                            className="text-sm text-ink/60 hover:text-ink"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                    <label className="block sm:w-56">
                      <span className="sr-only">Upload {label}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        disabled={uploadingField === key}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleImageUpload(key, assetType, file);
                          }
                          e.target.value = '';
                        }}
                        className="input"
                      />
                      {uploadingField === key && (
                        <span className="block text-xs text-ink/50 mt-1">Uploading…</span>
                      )}
                    </label>
                  </div>
                ))}
              </div>
            </section>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save template'}
              </button>
              <button
                type="button"
                onClick={handlePreview}
                disabled={previewing}
                className="border border-navy/20 text-navy px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy/5 transition-colors disabled:opacity-50"
              >
                {previewing ? 'Generating…' : 'Preview sample certificate'}
              </button>
            </div>
          </>
        )}
      </div>

      <style jsx global>{`
        .input {
          width: 100%;
          border: 1px solid rgba(27, 42, 74, 0.2);
          border-radius: 2px;
          padding: 0.5rem 0.7rem;
          background: white;
          font-size: 0.9rem;
        }
        .input:focus {
          border-color: #1b2a4a;
        }
      `}</style>
    </main>
  );
}
