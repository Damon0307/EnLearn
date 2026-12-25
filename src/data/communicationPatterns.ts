import type { CommunicationPattern } from '../types/phrases';

let cachedPatterns: CommunicationPattern[] | null = null;

export async function loadCommunicationPatterns(): Promise<CommunicationPattern[]> {
  if (cachedPatterns) return cachedPatterns;
  const mod = await import('./communicationPatterns.json');
  cachedPatterns = (mod.default ?? mod) as CommunicationPattern[];
  return cachedPatterns;
}
