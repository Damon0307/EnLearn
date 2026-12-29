export type AppTheme = 'light' | 'dark' | 'ink' | 'meadow';
export const APP_THEMES: { value: AppTheme; label: string }[] = [
  { value: 'light', label: '温暖书房' },
  { value: 'dark', label: '深夜专注' },
  { value: 'ink', label: '水墨书院' },
  { value: 'meadow', label: '雪山晨烟' },
];
export function parseAppTheme(value: unknown): AppTheme {
  return value === 'dark' || value === 'ink' || value === 'meadow' ? value : 'light';
}
export function loadAppTheme(): AppTheme {
  try { return parseAppTheme(window.localStorage.getItem('enlearn_theme')); }
  catch { return 'light'; }
}
export function persistAppTheme(theme: AppTheme): boolean {
  try { window.localStorage.setItem('enlearn_theme', theme); return true; }
  catch { return false; }
}
