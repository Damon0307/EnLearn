import type { WordEntry } from '../types/vocabulary';

/** Trim surrounding punctuation when a user pastes a word from a sentence.
 * Preserve internal hyphens, apostrophes, digits and symbols such as C++ or C#. */
export function cleanLookupQuery(input: string): string {
  return input.trim()
    .replace(/^[\s"'“”‘’「」『』【】《》（）([{，。！？、；：,.!?;:]+|[\s"'“”‘’「」『』【】《》（）)\]}，。！？、；：,.!?;:]+$/g, '')
    .replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
}
export function lookupKey(value: string): string {
  return cleanLookupQuery(value).toLowerCase();
}

function scoreMeaningMatch(entry: WordEntry, key: string): number {
  const fields = [entry.techMeaning, entry.generalMeaning].filter(Boolean);
  let best = 99999;
  for (const text of fields) {
    const lower = text.toLowerCase();
    const idx = lower.indexOf(key);
    if (idx < 0) continue;
    const segments = lower
      .split(/[；;，,（(）)/、：:]/)
      .map((s) => s.trim())
      .filter(Boolean);
    let tier = 3;
    if (segments.some((s) => s === key)) {
      tier = 0;
    } else if (segments[0]?.includes(key)) {
      tier = segments[0].startsWith(key) ? 0 : 1;
    } else if (segments.some((s) => s.startsWith(key))) {
      tier = 2;
    }
    const score = tier * 1000 + Math.min(idx, 200) * 3 + Math.min(lower.length, 150);
    if (score < best) best = score;
  }
  return best;
}

export function wordLookupMatches(entries: WordEntry[], input: string, limit = 10): WordEntry[] {
  const key = lookupKey(input);
  if (!key || limit <= 0) return [];
  const exact: WordEntry[] = [];
  const prefixes: WordEntry[] = [];
  const contains: WordEntry[] = [];
  const exactMeanings: WordEntry[] = [];
  const meanings: { item: WordEntry; score: number }[] = [];
  for (const item of entries) {
    const term = lookupKey(item.normalizedTerm);
    if (term === key) exact.push(item);
    else if (term.startsWith(key)) prefixes.push(item);
    else if (term.includes(key)) contains.push(item);
    else if (lookupKey(item.generalMeaning) === key || lookupKey(item.techMeaning) === key) exactMeanings.push(item);
    else if (item.generalMeaning.toLowerCase().includes(key) || item.techMeaning.toLowerCase().includes(key)) {
      meanings.push({ item, score: scoreMeaningMatch(item, key) });
    }
  }
  prefixes.sort((a, b) => a.normalizedTerm.length - b.normalizedTerm.length);
  contains.sort((a, b) => a.normalizedTerm.length - b.normalizedTerm.length);
  meanings.sort((a, b) => a.score - b.score);
  return [...exact, ...prefixes, ...contains, ...exactMeanings, ...meanings.map((m) => m.item)].slice(0, limit);
}

/** Only newly looked-up non-catalog words are passive cache entries. Expanding
 * an existing built-in/custom learning word must keep its previous eligibility. */
export function prepareLookupEntry(entry: WordEntry, previous?: WordEntry): WordEntry {
  return { ...entry, lookupOnly: !previous || previous.lookupOnly === true };
}
