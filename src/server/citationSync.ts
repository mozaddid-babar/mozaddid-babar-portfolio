import * as cheerio from 'cheerio';
import { db } from './db.ts';

// Google blocks frequent automated requests, so visits share one check per window.
const RECHECK_AFTER_SUCCESS_MS = 6 * 60 * 60 * 1000;
const RECHECK_AFTER_FAILURE_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10 * 1000;

export type CitationSyncResult =
  | { status: 'updated'; updatedCount: number }
  | { status: 'unchanged' | 'skipped' }
  | { status: 'failed'; message: string };

let nextCheckAt = 0;
let runningCheck: Promise<CitationSyncResult> | null = null;

const normalizeTitle = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Builds the profile address from the saved link, and only ever for Google Scholar itself. */
function scholarProfileUrl(savedUrl: string | undefined): string | null {
  try {
    const url = new URL(savedUrl || '');
    const user = url.searchParams.get('user');
    if (!user || !url.hostname.startsWith('scholar.google.')) return null;
    return `https://scholar.google.com/citations?user=${encodeURIComponent(user)}&hl=en&pagesize=100`;
  } catch {
    return null;
  }
}

async function fetchScholarCounts(profileUrl: string): Promise<Map<string, number>> {
  const response = await fetch(profileUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9'
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Google Scholar responded with status ${response.status}`);

  const $ = cheerio.load(await response.text());
  const rows = $('.gsc_a_tr').toArray();
  // A CAPTCHA or consent page arrives with status 200 but has no publication rows
  if (rows.length === 0) throw new Error('Google Scholar returned no publications (request probably blocked)');

  const counts = new Map<string, number>();
  for (const row of rows) {
    const title = normalizeTitle($(row).find('.gsc_a_at').text());
    const count = parseInt($(row).find('.gsc_a_ac').text().trim(), 10);
    if (title && !isNaN(count)) counts.set(title, Math.max(count, counts.get(title) ?? 0));
  }
  return counts;
}

async function runCheck(): Promise<CitationSyncResult> {
  try {
    const profileUrl = scholarProfileUrl(db.getFullData().profile.social.scholar);
    if (!profileUrl) throw new Error('No valid Google Scholar profile link is saved');

    const scholarCounts = await fetchScholarCounts(profileUrl);
    const countsById: Record<string, number> = {};
    for (const pub of db.getPublications()) {
      const count = scholarCounts.get(normalizeTitle(pub.title));
      if (count !== undefined) countsById[pub.id] = count;
    }

    const updatedCount = await db.raiseCitationCounts(countsById);
    nextCheckAt = Date.now() + RECHECK_AFTER_SUCCESS_MS;
    return updatedCount > 0 ? { status: 'updated', updatedCount } : { status: 'unchanged' };
  } catch (err: any) {
    nextCheckAt = Date.now() + RECHECK_AFTER_FAILURE_MS;
    console.warn('[CitationSync] Saved counts kept:', err.message);
    return { status: 'failed', message: err.message };
  }
}

/**
 * Checks Google Scholar and saves any higher citation counts to the database.
 * If Scholar can't be read, the saved counts stay exactly as they are.
 */
export function syncCitations(): Promise<CitationSyncResult> {
  if (runningCheck) return runningCheck;
  if (Date.now() < nextCheckAt) return Promise.resolve({ status: 'skipped' });
  runningCheck = runCheck().finally(() => { runningCheck = null; });
  return runningCheck;
}
