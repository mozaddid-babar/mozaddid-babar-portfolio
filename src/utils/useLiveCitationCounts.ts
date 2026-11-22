import { useEffect, useState } from 'react';
import { Publication } from '../types';
import { syncCitationsForPublications } from './citationSync';

const EMPTY_COUNTS: Record<string, number> = {};

export function useLiveCitationCounts(publications: Publication[], scholarUrl?: string) {
  const [result, setResult] = useState<{
    publications: Publication[];
    scholarUrl?: string;
    counts: Record<string, number>;
  }>();

  useEffect(() => {
    if (!publications.length) return;
    let current = true;
    syncCitationsForPublications(publications, scholarUrl)
      .then(counts => {
        if (current) setResult({ publications, scholarUrl, counts });
      })
      .catch(error => console.error('Failed to sync citations.', error));
    return () => { current = false; };
  }, [publications, scholarUrl]);

  return result?.publications === publications && result.scholarUrl === scholarUrl
    ? result.counts
    : EMPTY_COUNTS;
}
