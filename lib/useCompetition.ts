'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import type { Competition } from '@/lib/types';

/**
 * Loads the competition a given admin page is scoped to. RLS means this
 * naturally returns nothing (and callers should treat that as "not
 * found / not yours") if the signed-in user doesn't organize it.
 */
export function useCompetition(competitionId: string) {
  const [competition, setCompetition] = useState<Competition | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data } = await supabase
        .from('competitions')
        .select('*')
        .eq('id', competitionId)
        .maybeSingle();
      if (mounted) {
        setCompetition(data ?? null);
        setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [competitionId]);

  return { competition, loading };
}
