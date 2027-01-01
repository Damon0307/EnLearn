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

const forms = new Map<string, string[]>(Object.entries({
  went:['go'], gone:['go'], took:['take'], taken:['take'], better:['good','well'], best:['good','well'],
  saw:['see'], seen:['see'], made:['make'], got:['get'], gotten:['get'], gave:['give'], given:['give'],
  brought:['bring'], bought:['buy'], thought:['think'], said:['say'], told:['tell'], found:['find'],
  wrote:['write'], written:['write'], ran:['run'], did:['do'], done:['do'], had:['have'], has:['have'],
  was:['be'], were:['be'], been:['be'], ate:['eat'], eaten:['eat'], children:['child'], mice:['mouse'],
  'put off':['postpone','delay'], postpone:['put off','delay'], delay:['postpone','put off'],
}));

function relatedTerms(key: string) {
  const [head, ...rest] = key.split(' ');
  const stems = new Set(forms.get(head));
  if (/^[a-z]{3,}$/.test(head)) {
    if (/ies$|ied$/.test(head)) stems.add(head.slice(0,-3) + 'y');
    if (/s$/.test(head)) stems.add(head.slice(0,-1));
    if (/es$/.test(head)) stems.add(head.slice(0,-2));
    if (/ed$|ing$/.test(head)) {
      const base = head.replace(/(ed|ing)$/, '');
      stems.add(base);
      stems.add(base + 'e');
      if (/(.)\1$/.test(base)) stems.add(base.slice(0,-1));
    }
  }
  return new Set([...(forms.get(key) ?? []), ...[...stems].map(s => [s,...rest].join(' '))]);
}

// One insertion, deletion, substitution or neighboring letter swap.
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || !/^[a-z]+$/.test(b)) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.length > b.length
    ? a.slice(i+1) === b.slice(i) : b.slice(i+1) === a.slice(i);
  return a.slice(i+1) === b.slice(i+1) ||
    (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2));
}

export function wordLookupMatches(entries: WordEntry[], input: string, limit = 10): WordEntry[] {
  const key = lookupKey(input);
  if (!key || limit <= 0) return [];
  const exact: WordEntry[] = [];
  const related = relatedTerms(key);
  const base: WordEntry[] = [];
  const prefixes: WordEntry[] = [];
  const contains: WordEntry[] = [];
  const exactMeanings: WordEntry[] = [];
  const meanings: { item: WordEntry; score: number }[] = [];
  for (const item of entries) {
    const term = lookupKey(item.normalizedTerm);
    if (term === key) exact.push(item);
    else if (related.has(term)) base.push(item);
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
  const suggestions = !exact.length && !base.length && /^[a-z]{5,}$/.test(key)
    ? entries.filter(item => near(key, item.normalizedTerm) ||
      [...related].some(stem => stem.length >= 5 && near(stem, item.normalizedTerm))).slice(0, 4) : [];
  return [...new Set([...exact, ...base, ...suggestions, ...prefixes, ...contains, ...exactMeanings, ...meanings.map((m) => m.item)])].slice(0, limit);
}

/** Only newly looked-up non-catalog words are passive cache entries. Expanding
 * an existing built-in/custom learning word must keep its previous eligibility. */
export function prepareLookupEntry(entry: WordEntry, previous?: WordEntry): WordEntry {
  return { ...entry, lookupOnly: !previous || previous.lookupOnly === true };
}
