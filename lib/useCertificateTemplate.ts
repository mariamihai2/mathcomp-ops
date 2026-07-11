'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { resolveTemplate } from '@/lib/certificateTemplate';
import type { CertificateTemplate, CertificateTemplateConfig } from '@/lib/types';

export function useCertificateTemplate(competitionId: string, competitionName = '') {
  const [templateRow, setTemplateRow] = useState<CertificateTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    const { data, error: fetchError } = await supabase
      .from('certificate_templates')
      .select('*')
      .eq('competition_id', competitionId)
      .is('division', null)
      .maybeSingle();

    if (fetchError) {
      setError(fetchError.message);
      setTemplateRow(null);
    } else {
      setTemplateRow((data as CertificateTemplate | null) ?? null);
    }

    setLoading(false);
  }, [competitionId]);

  useEffect(() => {
    load();
  }, [load]);

  const resolvedTemplate = resolveTemplate(
    templateRow?.config ?? null,
    competitionName
  );

  async function saveTemplate(config: CertificateTemplateConfig) {
    setError('');

    if (templateRow) {
      const { data, error: updateError } = await supabase
        .from('certificate_templates')
        .update({ config, updated_at: new Date().toISOString() })
        .eq('id', templateRow.id)
        .select('*')
        .single();

      if (updateError) {
        setError(updateError.message);
        return { ok: false as const };
      }

      setTemplateRow(data as CertificateTemplate);
      return { ok: true as const };
    }

    const { data, error: insertError } = await supabase
      .from('certificate_templates')
      .insert({
        competition_id: competitionId,
        division: null,
        config,
      })
      .select('*')
      .single();

    if (insertError) {
      setError(insertError.message);
      return { ok: false as const };
    }

    setTemplateRow(data as CertificateTemplate);
    return { ok: true as const };
  }

  return {
    templateRow,
    resolvedTemplate,
    loading,
    error,
    setError,
    reload: load,
    saveTemplate,
  };
}
