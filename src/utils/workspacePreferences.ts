export const QUICK_ENTRIES = [
  ['contrast', '近义词辨析'], ['extra', '另一类实战'], ['lookup', '快速查词'],
  ['polish', 'AI 表达润色'], ['emails', '邮件往来'],
] as const;
export type QuickEntry = typeof QUICK_ENTRIES[number][0];
export type WorkspacePreferences = {
  fontSize: 'small' | 'standard' | 'large';
  lineSpacing: 'compact' | 'comfortable' | 'relaxed';
  readingWidth: 'narrow' | 'standard' | 'wide';
  autoFocus: boolean;
  shortcuts: boolean;
  quickOrder: QuickEntry[];
  hiddenQuick: QuickEntry[];
};
const KEY = 'enlearn_workspace_preferences_v1';
const quickIds = QUICK_ENTRIES.map(([id]) => id);
export const defaultWorkspacePreferences = (): WorkspacePreferences => ({
  fontSize: 'standard', lineSpacing: 'comfortable', readingWidth: 'standard',
  autoFocus: true, shortcuts: true, quickOrder: [...quickIds], hiddenQuick: [],
});
function quickList(value: unknown): QuickEntry[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is QuickEntry => quickIds.includes(id)))] : [];
}
export function parseWorkspacePreferences(raw: string | null): WorkspacePreferences {
  const defaults = defaultWorkspacePreferences();
  try {
    const v = JSON.parse(raw ?? 'null');
    if (!v || typeof v !== 'object' || v.version !== 1) return defaults;
    const order = quickList(v.quickOrder);
    return {
      fontSize: v.fontSize === 'small' || v.fontSize === 'large' ? v.fontSize : 'standard',
      lineSpacing: v.lineSpacing === 'compact' || v.lineSpacing === 'relaxed' ? v.lineSpacing : 'comfortable',
      readingWidth: v.readingWidth === 'narrow' || v.readingWidth === 'wide' ? v.readingWidth : 'standard',
      autoFocus: typeof v.autoFocus === 'boolean' ? v.autoFocus : true,
      shortcuts: typeof v.shortcuts === 'boolean' ? v.shortcuts : true,
      quickOrder: [...order, ...quickIds.filter(id => !order.includes(id))],
      hiddenQuick: quickList(v.hiddenQuick),
    };
  } catch { return defaults; }
}
export function loadWorkspacePreferences(): WorkspacePreferences {
  try { return parseWorkspacePreferences(localStorage.getItem(KEY)); }
  catch { return defaultWorkspacePreferences(); }
}
export function persistWorkspacePreferences(value: WorkspacePreferences): boolean {
  try { localStorage.setItem(KEY, JSON.stringify({ version: 1, ...value })); return true; }
  catch { return false; }
}
export function moveQuickEntry(order: QuickEntry[], id: QuickEntry, direction: -1 | 1): QuickEntry[] {
  const index = order.indexOf(id), next = index + direction;
  if (index < 0 || next < 0 || next >= order.length) return order;
  const copy = [...order];
  [copy[index], copy[next]] = [copy[next], copy[index]];
  return copy;
}
