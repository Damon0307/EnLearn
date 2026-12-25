import React from 'react';

function buildTermRegex(term: string): RegExp | null {
  const clean = term.trim();
  if (!clean) return null;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // For single words >= 3 chars, also match common English morphological inflections
  if (!clean.includes(' ') && !clean.includes('-') && clean.length >= 3) {
    const stem = clean.endsWith('e')
      ? clean.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      : clean.endsWith('y')
        ? clean.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        : escaped;
    return new RegExp(`\\b(${escaped}|${stem}(?:e?s|ed|d|ing|ied|ies|er|tion|ment))\\b`, 'gi');
  }

  // For multi-word phrases like "push back" or "roll out", allow inflections on the first word
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    const first = parts[0];
    const firstEsc = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const firstStem = first.endsWith('e')
      ? first.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      : firstEsc;
    const restEsc = parts
      .slice(1)
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('[\\s-]+');
    return new RegExp(`\\b(${firstEsc}|${firstStem}(?:s|es|ed|d|ing))[\\s-]+${restEsc}\\b`, 'gi');
  }

  return new RegExp(`(${escaped})`, 'gi');
}

export function renderHighlightedSentence(sentence: string, term: string): React.ReactNode {
  const regex = buildTermRegex(term);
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
  const regex = buildTermRegex(term);
  if (!regex) return { masked: sentence, matched: false };
  let matched = false;
  const masked = sentence.replace(regex, () => {
    matched = true;
    return '________';
  });
  return { masked, matched };
}
