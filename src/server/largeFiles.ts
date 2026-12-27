import crypto from 'crypto';

// Netlify functions can't return more than about 6 MB in one response. Uploaded images and
// PDFs are stored as text inside the data, so the ones that don't fit are sent separately.
const MAX_INLINE_LENGTH = 4 * 1024 * 1024;
const MIN_FILE_LENGTH = 20 * 1024;
const FILE_REFERENCE = 'portfolio-file:';

const isLargeFile = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= MIN_FILE_LENGTH && value.startsWith('data:');

const hashOf = (file: string) => crypto.createHash('sha1').update(file).digest('hex');

function collectFiles(value: unknown, found = new Set<string>()): Set<string> {
  if (isLargeFile(value)) found.add(value);
  else if (value && typeof value === 'object') Object.values(value).forEach(v => collectFiles(v, found));
  return found;
}

function replaceStrings(value: any, replacements: Map<string, string>): any {
  if (typeof value === 'string') return replacements.get(value) ?? value;
  if (Array.isArray(value)) return value.map(v => replaceStrings(v, replacements));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceStrings(v, replacements)]));
  }
  return value;
}

/** Keeps as many files as fit and swaps the rest for references, which the browser fetches one by one. */
export function moveLargeFilesOut<T>(data: T): T {
  const files = [...collectFiles(data)].sort((a, b) => a.length - b.length);
  const references = new Map<string, string>();
  let inlineLength = 0;
  for (const file of files) {
    inlineLength += file.length;
    if (inlineLength > MAX_INLINE_LENGTH) references.set(file, FILE_REFERENCE + hashOf(file));
  }
  return references.size > 0 ? replaceStrings(data, references) : data;
}

export function findLargeFile(data: unknown, hash: string): string | undefined {
  return [...collectFiles(data)].find(file => hashOf(file) === hash);
}
