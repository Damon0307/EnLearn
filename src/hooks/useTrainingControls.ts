import { createContext, useContext, useEffect, useState } from 'react';
import { defaultWorkspacePreferences } from '../utils/workspacePreferences';
export const WorkspaceContext = createContext(defaultWorkspacePreferences());

/** Preserve native editing, IME, and focused control activation. Never score on a repeated key. */
export function canHandleTrainingKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
  if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return false;
  const target = event.target;
  return !(target instanceof HTMLElement && (target.isContentEditable ||
    !!target.closest('input, textarea, select, [contenteditable="true"]') ||
    ((event.key === ' ' || event.key === 'Enter') && !!target.closest('button, a, summary, [role="button"]'))));
}
export function useTrainingFocus(active: boolean, auto = true) {
  const { autoFocus } = useContext(WorkspaceContext);
  const [override, setOverride] = useState<boolean | null>(null);
  const focus = active && (override ?? (auto && autoFocus));
  useEffect(() => {
    if (!focus) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing && !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) {
        e.preventDefault();
        setOverride(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [focus]);
  return { focus, toggle: () => setOverride(!focus), reset: () => setOverride(null) };
}
export function useTrainingKeys(active: boolean, onKey: (key: string) => boolean) {
  const { shortcuts } = useContext(WorkspaceContext);
  useEffect(() => {
    if (!active || !shortcuts) return;
    function handler(event: KeyboardEvent) {
      if (canHandleTrainingKey(event) && onKey(event.key)) event.preventDefault();
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [active, shortcuts, onKey]);
}
