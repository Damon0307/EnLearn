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

export function wordLookupMatches(entries: WordEntry[], input: string, limit = 10): WordEntry[] {
  const key = lookupKey(input);
  if (!key || limit <= 0) return [];
  const exact: WordEntry[] = [];
  const prefixes: WordEntry[] = [];
  const contains: WordEntry[] = [];
  const exactMeanings: WordEntry[] = [];
  const meanings: WordEntry[] = [];
  for (const item of entries) {
    const term = lookupKey(item.normalizedTerm);
    if (term === key) exact.push(item);
    else if (term.startsWith(key)) prefixes.push(item);
    else if (term.includes(key)) contains.push(item);
    else if (lookupKey(item.generalMeaning) === key || lookupKey(item.techMeaning) === key) exactMeanings.push(item);
    else if (item.generalMeaning.toLowerCase().includes(key) || item.techMeaning.toLowerCase().includes(key)) meanings.push(item);
  }
  prefixes.sort((a,b) => a.normalizedTerm.length - b.normalizedTerm.length);
  return [...exact, ...prefixes, ...contains, ...exactMeanings, ...meanings].slice(0,limit);
}

/** Only newly looked-up non-catalog words are passive cache entries. Expanding
 * an existing built-in/custom learning word must keep its previous eligibility. */
export function prepareLookupEntry(entry: WordEntry, previous?: WordEntry): WordEntry {
  return { ...entry, lookupOnly: !previous || previous.lookupOnly === true };
}
