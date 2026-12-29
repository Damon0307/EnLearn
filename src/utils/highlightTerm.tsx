import React from 'react';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildInflectedWordPattern(word: string): string {
  const clean = word.trim();
  const lower = clean.toLowerCase();
  if (lower === 'io' || lower === 'i/o') {
    return '(?:i/o|io)';
  }
  const esc = escapeRegex(clean);
  if (clean.length < 3 || /[^a-zA-Z]/.test(clean)) {
    return esc;
  }

  const variants = new Set<string>([esc]);

  // Base suffixes (s/es/ed/ing/er/est/al/ly/tion/ment/able)
  variants.add(`${esc}(?:e?s|ed|ing|er|ers|tion|ment|able)`);

  // Silent-e drop: bake -> baking/baked, schedule -> scheduled/scheduling
  if (lower.endsWith('e') && clean.length >= 4) {
    const stem = escapeRegex(clean.slice(0, -1));
    variants.add(`${stem}(?:ed|d|ing|er|ers|ion|ation|able)`);
  }

  // Consonant + y -> ies / ied / iing: dependency -> dependencies, retry -> retried
  if (lower.endsWith('y') && clean.length >= 4 && !/[aeiou]y$/.test(lower)) {
    const stem = escapeRegex(clean.slice(0, -1));
    variants.add(`${stem}(?:ies|ied|ier|iest|ily)`);
  }

  // CVC doubled final consonant: slip -> slipped/slipping, wrap -> wrapped/wrapping, drop -> dropped, commit -> committed
  if (/[aeiou][bcdfghjklmnpqrstvz]$/.test(lower) && !/[aeiou]{2}[a-z]$/.test(lower)) {
    const lastChar = escapeRegex(clean.slice(-1));
    variants.add(`${esc}${lastChar}(?:ed|ing|er|ers)`);
  }

  // Irregular common engineering verbs
  const irregulars: Record<string, string[]> = {
    run: ['ran', 'running', 'runs'],
    take: ['took', 'taken', 'taking', 'takes'],
    keep: ['kept', 'keeping', 'keeps'],
    bring: ['brought', 'bringing', 'brings'],
    cut: ['cutting', 'cuts'],
    set: ['setting', 'sets'],
    hit: ['hitting', 'hits'],
    put: ['putting', 'puts'],
    get: ['got', 'gotten', 'getting', 'gets'],
    hold: ['held', 'holding', 'holds'],
    break: ['broke', 'broken', 'breaking', 'breaks'],
    build: ['built', 'building', 'builds'],
    catch: ['caught', 'catching', 'catches'],
    fall: ['fell', 'fallen', 'falling', 'falls'],
    freeze: ['froze', 'frozen', 'freezing', 'freezes'],
    write: ['wrote', 'written', 'writing', 'writes'],
    read: ['reading', 'reads'],
    send: ['sent', 'sending', 'sends'],
    spin: ['spun', 'spinning', 'spins'],
    draw: ['drew', 'drawn', 'drawing', 'draws'],
    drive: ['drove', 'driven', 'driving', 'drives'],
    hang: ['hung', 'hanging', 'hangs'],
    lead: ['led', 'leading', 'leads'],
    make: ['made', 'making', 'makes'],
    speak: ['spoke', 'spoken', 'speaking', 'speaks'],
    throw: ['thrown', 'threw', 'throwing', 'throws'],
    wear: ['wore', 'worn', 'wearing', 'wears'],
    io: ['i/o', 'io'],
  };
  if (irregulars[lower]) {
    for (const form of irregulars[lower]) {
      variants.add(escapeRegex(form));
    }
  }

  return `(?:${Array.from(variants).join('|')})`;
}

function buildTermRegexes(term: string): RegExp[] {
  const clean = term.trim();
  if (!clean) return [];

  const regexes: RegExp[] = [];
  const escaped = escapeRegex(clean);

  // Single non-hyphenated word
  if (!clean.includes(' ') && !clean.includes('-') && !clean.includes('/')) {
    if (clean.length >= 3 && /^[a-zA-Z]+$/.test(clean)) {
      regexes.push(new RegExp(`\\b(${buildInflectedWordPattern(clean)})\\b`, 'gi'));
    } else {
      regexes.push(new RegExp(`\\b(${escaped})\\b`, 'gi'));
    }
    return regexes;
  }

  // Split by whitespace or hyphen so "out-of-the-box" matches "out of the box" and "io bound" matches "I/O-bound"
  const parts = clean.split(/[\s-]+/).filter(Boolean);
  if (parts.length >= 2) {
    const firstPat = buildInflectedWordPattern(parts[0]);
    const middlePats = parts.slice(1, -1).map((p) => buildInflectedWordPattern(p));
    const lastPat = buildInflectedWordPattern(parts[parts.length - 1]);
    const allPats = [firstPat, ...middlePats, lastPat];

    // 1. Contiguous phrase with flexible space/hyphen separators and first/last word inflections
    regexes.push(new RegExp(`\\b(${allPats.join('[\\s-]+')})\\b`, 'gi'));

    // 2. Separable phrasal verb fallback: e.g. "take [this discussion] offline", "keep [everyone] in the loop"
    const restJoined = [...middlePats, lastPat].join('[\\s-]+');
    regexes.push(
      new RegExp(`\\b(${firstPat}(?:\\s+[a-zA-Z0-9'_-]+){1,4}[\\s-]+${restJoined})\\b`, 'gi')
    );
  }

  regexes.push(new RegExp(`(${escaped})`, 'gi'));
  return regexes;
}

function findBestRegex(sentence: string, term: string): RegExp | null {
  const regexes = buildTermRegexes(term);
  for (const rx of regexes) {
    rx.lastIndex = 0;
    if (rx.test(sentence)) {
      rx.lastIndex = 0;
      return rx;
    }
  }
  return null;
}

export function renderHighlightedSentence(sentence: string, term: string): React.ReactNode {
  const regex = findBestRegex(sentence, term);
  if (!regex) return sentence;

  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sentence)) !== null) {
    if (match.index > lastIdx) {
      parts.push(sentence.slice(lastIdx, match.index));
    }
    parts.push(
      <mark key={`${match.index}-${match[0]}`} className="term-highlight">
        {match[0]}
      </mark>
    );
    lastIdx = match.index + match[0].length;
    if (match.index === regex.lastIndex) {
      regex.lastIndex++;
    }
  }

  if (lastIdx === 0) return sentence;
  if (lastIdx < sentence.length) {
    parts.push(sentence.slice(lastIdx));
  }
  return parts;
}

export function makeClozeSentence(sentence: string, term: string): { masked: string; matched: boolean } {
  const regex = findBestRegex(sentence, term);
  if (!regex) return { masked: sentence, matched: false };
  let matched = false;
  const masked = sentence.replace(regex, () => {
    matched = true;
    return '________';
  });
  return { masked, matched };
}
