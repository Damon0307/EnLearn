import type { EngineeringCategory, WordEntry } from '../types/vocabulary';

export function makeReferenceEntry(row: string[]): WordEntry {
  const [group, term, phonetic, meaning, pos] = row;
  return {
    term,
    normalizedTerm: term,
    phonetic,
    pos,
    category: `daily-reference-${group}` as EngineeringCategory,
    generalMeaning: meaning,
    techMeaning: meaning,
    detailLevel: 'reference',
    usages: [],
    usageNote: '速查词条：含基础释义与源音标，尚未补充完整场景、搭配与例句。可朗读或用 DeepSeek 扩展。',
    examples: [],
    source: 'builtin',
  };
}

export async function loadReferenceWords(): Promise<WordEntry[]> {
  const packs = await Promise.all([
    import('./referenceWords/pack1.json'), import('./referenceWords/pack2.json'),
    import('./referenceWords/pack3.json'), import('./referenceWords/pack4.json'),
    import('./referenceWords/pack5.json'), import('./referenceWords/pack6.json'),
  ]);
  return packs.flatMap(pack => pack.default.map(makeReferenceEntry));
}
