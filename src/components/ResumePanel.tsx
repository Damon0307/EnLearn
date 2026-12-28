import { ArrowRight, History, X } from 'lucide-react';
import { type Checkpoint } from '../utils/trainingResume';
export function ResumePanel({ checkpoints, onResume, onDismiss }: {
  checkpoints: Checkpoint[]; onResume: (checkpoint: Checkpoint) => void; onDismiss: (checkpoint: Checkpoint) => void;
}) {
  if (!checkpoints.length) return null;
  return <section className="resume-panel" aria-label="继续上次学习">
    <h3><History size={17}/> 继续上次学习</h3>
    {checkpoints.map(checkpoint => {
      const title = checkpoint.kind === 'words' ? '今日词汇主动表达' : checkpoint.kind === 'phrases' ? '今日句式' :
        'label' in checkpoint ? (checkpoint.kind === 'contrast' ? '近义辨析 · ' : '生活实战 · ') + checkpoint.label : '今日学习';
      return <div className="resume-row" key={checkpoint.kind}>
        <div><strong>{title}</strong><p className="learn-muted">{'answers' in checkpoint ? '已完成 ' + checkpoint.answers.length + ' / ' + checkpoint.indices.length + ' 项，从下一项继续' : '从今日尚未完成的内容继续'}</p></div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onResume(checkpoint)}>继续 <ArrowRight size={14}/></button>
        <button type="button" className="btn btn-sm btn-ghost" aria-label={'清除续学断点：' + title} title="仅清除未完成断点，已完成记录不变" onClick={() => onDismiss(checkpoint)}><X size={16}/></button>
      </div>;
    })}
    <p className="learn-muted">只保留已完成项与位置，不保存自由回答。重新开始同类训练会替换该断点。</p>
  </section>;
}
