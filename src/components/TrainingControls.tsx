import { useContext } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { WorkspaceContext } from '../hooks/useTrainingControls';
export function FocusToggle({ focus, toggle }: { focus: boolean; toggle: () => void }) {
  return <button type="button" className="btn btn-sm btn-ghost focus-toggle" aria-pressed={focus}
    title={focus ? '退出专注（Esc）' : '收起导航，专注当前练习'} onClick={toggle}>
    {focus ? <Minimize2 size={15}/> : <Maximize2 size={15}/>} {focus ? '退出专注' : '专注模式'}
  </button>;
}
export function TrainingKeyHint({ children }: { children: React.ReactNode }) {
  const { shortcuts } = useContext(WorkspaceContext);
  return shortcuts ? <p className="training-key-hint">{children}</p> : null;
}
