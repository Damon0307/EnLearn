import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { defaultWorkspacePreferences, moveQuickEntry, QUICK_ENTRIES, type WorkspacePreferences } from '../utils/workspacePreferences';
export function ReadingPreferences({ value, onChange, onClose }: {
  value: WorkspacePreferences; onChange: (next: WorkspacePreferences) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = dialog.current; if (el && !el.open) el.showModal(); return () => { if (el?.open) el.close(); }; }, []);
  const update = <K extends keyof WorkspacePreferences>(key: K, next: WorkspacePreferences[K]) => onChange({ ...value, [key]: next });
  return <dialog ref={dialog} className="reading-dialog" aria-labelledby="reading-settings-title" onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="reading-dialog-head"><h2 id="reading-settings-title">阅读与学习设置</h2><button className="btn btn-ghost btn-sm" type="button" aria-label="关闭阅读设置" onClick={onClose}><X size={19}/></button></div>
    <div className="reading-dialog-body">
      <div className="reading-setting"><label htmlFor="reading-font">字体大小</label><select id="reading-font" value={value.fontSize} onChange={e => update('fontSize', e.target.value as WorkspacePreferences['fontSize'])}><option value="small">紧凑</option><option value="standard">标准</option><option value="large">大字</option></select></div>
      <div className="reading-setting"><label htmlFor="reading-spacing">学习内容行距</label><select id="reading-spacing" value={value.lineSpacing} onChange={e => update('lineSpacing', e.target.value as WorkspacePreferences['lineSpacing'])}><option value="compact">紧凑</option><option value="comfortable">舒适</option><option value="relaxed">宽松</option></select></div>
      <div className="reading-setting"><label htmlFor="reading-width">训练阅读宽度</label><select id="reading-width" value={value.readingWidth} onChange={e => update('readingWidth', e.target.value as WorkspacePreferences['readingWidth'])}><option value="narrow">窄版</option><option value="standard">标准</option><option value="wide">宽版</option></select></div>
      <label className="reading-checkbox"><input type="checkbox" checked={value.autoFocus} onChange={e => update('autoFocus', e.target.checked)}/> 进入主动训练时自动专注</label>
      <label className="reading-checkbox"><input type="checkbox" checked={value.shortcuts} onChange={e => update('shortcuts', e.target.checked)}/> 启用训练快捷键</label>
      <div className="reading-preview"><strong>Could you tell me how to get there?</strong><p>你能告诉我怎么去那里吗？</p></div>
      <h3>首页快捷入口</h3><p className="learn-muted">可调整顺序或隐藏暂时不用的入口，不删除功能或学习记录。</p>
      <div className="reading-quick-list">
        {value.quickOrder.map((id,i) => <div key={id} className="reading-quick-row">
          <label><input type="checkbox" checked={!value.hiddenQuick.includes(id)} onChange={e => update('hiddenQuick', e.target.checked ? value.hiddenQuick.filter(item => item !== id) : [...value.hiddenQuick, id])}/> {QUICK_ENTRIES.find(([key]) => key === id)?.[1]}</label>
          <button type="button" className="btn btn-sm" aria-label={'上移 ' + QUICK_ENTRIES.find(([key]) => key === id)?.[1]} disabled={i === 0} onClick={() => update('quickOrder', moveQuickEntry(value.quickOrder,id,-1))}><ArrowUp size={15}/></button>
          <button type="button" className="btn btn-sm" aria-label={'下移 ' + QUICK_ENTRIES.find(([key]) => key === id)?.[1]} disabled={i === value.quickOrder.length - 1} onClick={() => update('quickOrder', moveQuickEntry(value.quickOrder,id,1))}><ArrowDown size={15}/></button>
        </div>)}
      </div>
    </div>
    <div className="reading-dialog-footer"><button type="button" className="btn" onClick={() => onChange(defaultWorkspacePreferences())}>恢复默认</button><button type="button" className="btn btn-primary" onClick={onClose}>完成</button></div>
  </dialog>;
}
