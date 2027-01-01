import { useEffect, useMemo, useState } from 'react';
import type { WordEntry } from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { recordLocalDataChange } from '../services/storage';
import { labels, loadResults, mergeResults, normalizeAnswer, plan, recordResult, saveResults, skills, type Question } from '../utils/skillPractice';

export function SkillPractice({entries, speed, back}: {entries: WordEntry[]; speed: PlaybackSpeed; back: () => void}) {
  const [results, setResults] = useState(loadResults);
  const [limit, setLimit] = useState(5);
  const [queue, setQueue] = useState<Question[]>([]);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [answer, setAnswer] = useState('');
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const active = useMemo(() => new Set(entries.filter(e => e.examples.length).map(e => e.normalizedTerm)), [entries]);
  const history = Object.values(results).filter(r => active.has(r.term));
  const weak = history.filter(r => !r.passed);
  const q = queue[step];
  const example = q?.entry.examples[q.index];
  const listen = q?.skill === 'listen';
  const target = listen ? example.en : q?.entry.term;
  const checked = listen || q?.skill === 'recall';
  const correct = checked && !!normalizeAnswer(answer) && normalizeAnswer(answer) === normalizeAnswer(target);
  useEffect(() => () => pronunciationEngine.stop(), []);

  function reset() {
    pronunciationEngine.stop();
    setAnswer('');
    setOpen(false);
    setAudioError(false);
  }
  function finish(passed: boolean) {
    const next = recordResult(mergeResults(results, loadResults()), q, passed);
    setResults(next);
    try {
      if (saveResults(next)) recordLocalDataChange();
      else setFailed(true);
    } catch { setFailed(true); }
    if (passed) setScore(s => s+1);
    reset();
    setStep(step+1);
  }
  function play(rate: PlaybackSpeed) {
    if (!('speechSynthesis' in window)) { setAudioError(true); return; }
    pronunciationEngine.stop();
    void pronunciationEngine.playSentence(example.en, 'skill-example', rate).catch(() => setAudioError(true));
  }
  function leave() {
    reset();
    if (!queue.length) back();
    else { setQueue([]); setStep(0); setScore(0); }
  }

  return <section className="learn-session">
    <div className="learn-session-top">
      <button className="btn btn-sm" onClick={leave}>← {queue.length ? '返回专项训练' : '返回今日学习'}</button>
      {q && <span>{labels[q.skill]} · {step+1} / {queue.length}</span>}
    </div>
    {failed && <p role="alert">进度未能保存到浏览器，请检查存储空间。</p>}
    {!queue.length ? <>
      <div className="learn-task">
        <h2>听写与表达</h2>
        <p className="learn-muted">先复练上次没通过的题，再练新题。只保存练习结果，输入内容不保存。</p>
        <div className="learn-action-row">{[5,15,30].map(n =>
          <button className={limit === n ? 'btn btn-primary' : 'btn'} aria-pressed={limit===n} key={n} onClick={() => setLimit(n)}>{n} 题</button>)}</div>
        <div className="learn-action-row">
          <button className="btn btn-primary" disabled={!active.size} onClick={() => setQueue(plan(entries, results, 'auto', limit))}>开始综合练习</button>
          <button className="btn" disabled={!weak.length} onClick={() => setQueue(plan(entries, results, 'weak', limit))}>错题复练 · {weak.length}</button>
        </div>
        {!active.size && <p>当前没有可练习的完整词卡。</p>}
      </div>
      <div className="learn-task-grid">{skills.map(skill => {
        const records = history.filter(r => r.skill === skill);
        return <article className="learn-task" key={skill}>
          <h3>{labels[skill]}</h3>
          <p className="learn-muted">最近一次通过 {records.filter(r => r.passed).length} / {records.length} 个已练词</p>
          <button className="btn" disabled={!active.size} onClick={() => setQueue(plan(entries, results, skill, limit))}>练习{labels[skill]}</button>
        </article>;
      })}</div>
      {!!weak.length && <details className="learn-task"><summary>查看待复练的词（{weak.length}）</summary>
        {weak.map(r => <p key={r.skill+':'+r.term}>{r.term} · {labels[r.skill]} · 累计未通过 {r.misses} 次</p>)}</details>}
    </> : !q ? <div className="learn-completed"><h2>本轮通过 {score} / {queue.length}</h2>
      <p>当前还有 {weak.length} 项待复练</p><button className="btn" onClick={leave}>返回专项训练</button></div> :
    <article key={step} className="learn-task">
      <div className="learn-active-question">
        <h2>{listen ? '听完整句，写下你听到的英文' : q.skill === 'meaning' ? q.entry.term :
          q.skill === 'transfer' ? '用 ' + q.entry.term + ' 描述一件自己的事' :
          q.skill === 'speak' ? example.zh : q.entry.generalMeaning}</h2>
        {q.skill === 'recall' && <p>写出目标词或短语 · {example.zh}</p>}
        {q.skill === 'meaning' && <p>回想词义，再查看例句。</p>}
        {(listen || open) && <div className="learn-action-row">
          <button className="btn" onClick={() => play(speed)}>播放例句</button>
          <button className="btn" onClick={() => play(speed === 1 ? 0.8 : 1)}>{speed === 1 ? '慢速' : '原速'}</button>
        </div>}
        {audioError && <p role="alert">无法朗读，请检查设备的英语语音支持。</p>}
        <textarea aria-label="你的回答" value={answer} readOnly={open} maxLength={600}
          placeholder={checked ? '写下答案，想不起来可以直接查看' : '可以口头回答，也可以写在这里'} onChange={e => setAnswer(e.target.value)} />
        {!open ? <button className="btn btn-primary" onClick={() => setOpen(true)}>查看答案</button> : <>
          <p role="status">{checked ? correct ? '与参考答案一致' : '与参考答案不同，请核对拼写或其他合理表达。' : '对照用法，自评是否能独立完成。'}</p>
          <h3>{q.entry.term} · {q.entry.generalMeaning}</h3>
          <p className="learn-english">{example.en}</p><p>{example.zh}</p>
          <p className="learn-muted">{q.entry.usageNote}</p>
          <div className="learn-action-row"><button className="btn" onClick={() => finish(false)}>加入错题</button>
            <button className="btn btn-primary" onClick={() => finish(true)}>{correct ? '通过' : '自评通过'}</button></div>
        </>}
      </div>
    </article>}
  </section>;
}
