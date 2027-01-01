import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Headphones, MessagesSquare, Volume2 } from 'lucide-react';
import { EVERYDAY_SCENARIOS } from '../data/everydayScenarios';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { localDay } from '../utils/dailyLearning';
import { completeScenarioReview, loadScenarioReviews, mergeWeakResults, orderedScenes, persistScenarioReviews, sceneReviewState, weakTurnIndices, type ScenarioFilter } from '../utils/scenarioReview';

import { type Checkpoint, clearCheckpoint, readCheckpoint, saveCheckpoint, validTurnCheckpoint } from '../utils/trainingResume';
import { useTrainingFocus, useTrainingKeys } from '../hooks/useTrainingControls';
import { FocusToggle, TrainingKeyHint } from './TrainingControls';
import { ResumePanel } from './ResumePanel';

interface Props {
  resumeRequest?: Checkpoint | null;
  speed: PlaybackSpeed;
  completedIds: string[];
  onComplete: (id: string) => void;
  onBack: () => void;
}
type Result = { draft: string; confident: boolean };

export function EverydayPracticeView({ speed, completedIds, onComplete, onBack, resumeRequest }: Props) {
  const [reviews, setReviews] = useState(loadScenarioReviews);
  const [persistFailed, setPersistFailed] = useState(false);
  const [resumeWarning, setResumeWarning] = useState(false);
  const [checkpoint, setCheckpoint] = useState(() => readCheckpoint('scene'));
  function validate(value: Checkpoint | null | undefined) {
    if (value?.kind !== 'scene') return null;
    const item = EVERYDAY_SCENARIOS.find(scene => scene.id === value.id);
    if (!item) return null;
    const plan = value.mode === 'weak' ? weakTurnIndices(reviews[item.id], item.turns.length) : item.turns.map((_,i) => i);
    return validTurnCheckpoint(value, 'scene', item.id, plan, reviews[item.id]?.attempts ?? 0) ? value : null;
  }
  const initial = validate(resumeRequest);
  const [filter, setFilter] = useState<ScenarioFilter>('all');
  const [scenarioId, setScenarioId] = useState(() => {
    const ranked = orderedScenes(EVERYDAY_SCENARIOS, reviews, localDay());
    return initial?.id ?? ranked[0]?.id ?? EVERYDAY_SCENARIOS[0].id;
  });
  const [started, setStarted] = useState(!!initial);
  const [sessionMode, setSessionMode] = useState<'full' | 'weak'>(initial?.mode ?? 'full');
  const [turnIndices, setTurnIndices] = useState<number[]>(initial?.indices ?? []);
  const [results, setResults] = useState<Result[]>(initial?.answers.map(answer => ({ draft:'', confident:answer.correct })) ?? []);
  const [draft, setDraft] = useState('');
  const [transcript, setTranscript] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const activeAudio = useActiveAudio();
  const today = localDay();
  const ranked = orderedScenes(EVERYDAY_SCENARIOS, reviews, today);
  const visible = orderedScenes(EVERYDAY_SCENARIOS, reviews, today, filter);
  const dueCount = orderedScenes(EVERYDAY_SCENARIOS, reviews, today, 'due').length;
  const weakCount = orderedScenes(EVERYDAY_SCENARIOS, reviews, today, 'weak').length;
  const newCount = orderedScenes(EVERYDAY_SCENARIOS, reviews, today, 'new').length;
  const scenario = started
    ? EVERYDAY_SCENARIOS.find(item => item.id === scenarioId) ?? EVERYDAY_SCENARIOS[0]
    : visible.find(item => item.id === scenarioId) ?? visible[0] ?? ranked[0];
  const weakIndices = weakTurnIndices(reviews[scenario.id], scenario.turns.length);
  const current = started ? scenario.turns[turnIndices[results.length]] : undefined;
  const complete = started && turnIndices.length > 0 && results.length === turnIndices.length;
  const focus = useTrainingFocus(started && !complete);
  const resumable = validate(checkpoint);
  const assessment = sceneReviewState(reviews[scenario.id], scenario.turns.length, today) !== 'new' ? reviews[scenario.id] : undefined;

  useEffect(() => () => pronunciationEngine.stop(), []);
  function play(text: string, id: string) {
    void pronunciationEngine.playSentence(text, id, speed);
  }
  function resetTurn() {
    pronunciationEngine.stop();
    setDraft('');
    setTranscript(false);
    setRevealed(false);
  }
  function start(nextMode: 'full' | 'weak' = 'full') {
    const indices = nextMode === 'weak' ? weakIndices : scenario.turns.map((_, i) => i);
    if (!indices.length) return;
    resetTurn();
    setScenarioId(scenario.id);
    setResults([]);
    setTurnIndices(indices);
    setSessionMode(nextMode);
    setStarted(true);
    focus.reset();
    setResumeWarning(!saveCheckpoint({kind:'scene',id:scenario.id,label:scenario.title,mode:nextMode,indices,answers:[],attempts:reviews[scenario.id]?.attempts ?? 0}));
    setCheckpoint(readCheckpoint('scene'));
  }
  function finishTurn(confident: boolean) {
    if (!current || !revealed) return;
    const next = [...results, { draft: draft.trim(), confident }];
    setResults(next);
    resetTurn();
    if (next.length === turnIndices.length) {
      const answers = next.map(item => item.confident);
      const combined = sessionMode === 'full' ? answers : mergeWeakResults(reviews[scenario.id], turnIndices, answers, scenario.turns.length);
      if (combined) {
        const updated = completeScenarioReview(reviews, scenario.id, combined, localDay(), sessionMode);
        setReviews(updated);
        setPersistFailed(!persistScenarioReviews(updated));
      }
      if (sessionMode === 'full') onComplete(scenario.id);
      setResumeWarning(!clearCheckpoint('scene'));
      setCheckpoint(readCheckpoint('scene'));
    } else {
      setResumeWarning(!saveCheckpoint({kind:'scene',id:scenario.id,label:scenario.title,mode:sessionMode,indices:turnIndices,answers:next.map(r => ({correct:r.confident})),attempts:reviews[scenario.id]?.attempts ?? 0}));
    }
  }

  function resumeScene() {
    if (!resumable) return;
    resetTurn(); focus.reset();
    setScenarioId(resumable.id); setSessionMode(resumable.mode); setTurnIndices(resumable.indices);
    setResults(resumable.answers.map(answer => ({draft:'',confident:answer.correct}))); setStarted(true);
  }
  useTrainingKeys(started && !complete && !!current, key => {
    if (!current) return false;
    if (key === ' ') { play(revealed ? current.sample : current.partner, 'everyday-' + scenario.id + (revealed ? '-sample-' : '-prompt-') + results.length); return true; }
    if (key === 'Enter' && !revealed) { pronunciationEngine.stop(); setRevealed(true); return true; }
    if (revealed && (key === '1' || key === '2')) { finishTurn(key === '2'); return true; }
    return false;
  });

  return <section className="learn-session everyday-session" data-focus={focus.focus ? 'true' : 'false'}>
    <div className="learn-session-top">
      <button type="button" className="btn btn-sm btn-ghost" onClick={onBack}><ArrowLeft size={16} /> 返回今日学习</button>
      <span className="learn-muted">生活实战 · 离线引导</span>{started && !complete && <FocusToggle focus={focus.focus} toggle={focus.toggle}/>}
    </div>
    {!started ? <>
      <div className="learn-section-intro">
        <h2>把生活里的真实需求说出来</h2>
        <p>先听、再开口、对照和迁移。每轮按你自己的表达情况标记；薄弱轮可单独复练，完成全场后按间隔安排复习。</p>
      </div>
      {checkpoint && resumable && <ResumePanel checkpoints={[checkpoint]} onResume={resumeScene} onDismiss={() => { setResumeWarning(!clearCheckpoint('scene')); setCheckpoint(readCheckpoint('scene')); }}/>}
      {checkpoint && !resumable && <p className="learn-muted">上次断点已不适用。<button type="button" className="learn-text-button" onClick={() => {setResumeWarning(!clearCheckpoint('scene')); setCheckpoint(null);}}>清除失效断点</button></p>}
      <div className="scene-review-dashboard" aria-label="场景复习概况">
        <div><strong>{dueCount}</strong><span>到期场景</span></div>
        <div><strong>{weakCount}</strong><span>有薄弱轮的场景</span></div>
        <div><strong>{newCount}</strong><span>尚未练习</span></div>
      </div>
      <div className="scene-review-filters" role="group" aria-label="筛选生活场景">
        {([['all', '全部'], ['due', '到期复习'], ['weak', '薄弱轮'], ['new', '未练习']] as const).map(([value, label]) => (
          <button key={value} type="button" className={'btn btn-sm ' + (filter === value ? 'btn-primary' : '')} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
        ))}
      </div>
      {visible.length === 0 && <div className="learn-brief"><p>{filter === 'due' ? '没有到期场景，可以提前复练或学习新场景。' : filter === 'weak' ? '暂无标记的薄弱轮，可以继续完整练习。' : '所有场景都已经练过，可以继续复习。'}</p><button type="button" className="btn btn-sm" onClick={() => setFilter('all')}>查看全部场景</button></div>}
      <div className="learn-scenario-grid">
        {visible.map(item => {
          const state = sceneReviewState(reviews[item.id], item.turns.length, today);
          const record = state !== 'new' ? reviews[item.id] : undefined;
          const weak = weakTurnIndices(record, item.turns.length);
          return <button key={item.id} type="button" aria-pressed={scenario.id === item.id} className={'learn-scenario ' + (scenario.id === item.id ? 'selected' : '')} onClick={() => setScenarioId(item.id)}>
            <div className="everyday-scene-card-head"><MessagesSquare size={20}/>{completedIds.includes(item.id) && <span className="learn-done"><CheckCircle2 size={14}/> 今日已练</span>}</div>
            <strong>{item.title}</strong><span>{item.situation}</span>
            <div className="scene-progress-tags">
              {state === 'due' && <span className="scene-due">到期复习</span>}
              {state === 'new' && <span>未练习</span>}
              {record && <span>自评 {record.results.filter(Boolean).length}/{item.turns.length} · {record.attempts} 次</span>}
              {!!weak.length && <span className="scene-weak">{weak.length} 个薄弱轮</span>}
              {state === 'scheduled' && record && <span>下次 {record.nextDay.slice(5)}</span>}
            </div>
          </button>;
        })}
      </div>
      {visible.length > 0 && <>
        <div className="learn-brief"><strong>本场景：{scenario.title}</strong><p>{scenario.turns.length} 轮 · 对话方：{scenario.role} · 约 3–5 分钟</p>
          {assessment && <p className="learn-muted">下次完整复习：{assessment.nextDay}。自评和复习日期可通过 JSON 同步。</p>}</div>
        <div className="learn-action-row">
          <button type="button" className="btn btn-primary learn-start" onClick={() => start('full')}>开始完整实战</button>
          {!!weakIndices.length && <button type="button" className="btn" onClick={() => start('weak')}>只练 {weakIndices.length} 个薄弱轮</button>}
        </div>
      </>}
    </> : <>
      <div className="learn-meeting-head">
        <div><span className="learn-muted">{scenario.role} · {scenario.title} · {sessionMode === 'weak' ? '薄弱轮复练' : '完整实战'}</span><h2>{complete ? '场景练习完成' : '原场景第 ' + (turnIndices[results.length] + 1) + ' 轮'}</h2></div>
        <span className="learn-count">{results.length} / {turnIndices.length}</span>
      </div>
      <progress className="learn-progress" aria-label="生活实战进度" value={results.length} max={turnIndices.length}/>
      {current && (() => {
        const promptId = 'everyday-' + scenario.id + '-prompt-' + results.length;
        const sampleId = 'everyday-' + scenario.id + '-sample-' + results.length;
        const alternativeId = 'everyday-' + scenario.id + '-alternative-' + results.length;
        return <>
          <div className="learn-active-question">
            <div className="learn-meeting-head"><strong><Headphones size={17}/> 先听对方说</strong>
              <button type="button" className="btn" onClick={() => play(current.partner, promptId)}><Volume2 size={16}/> {activeAudio === promptId ? '停止播放' : '播放对方的话'}</button></div>
            <button type="button" className="learn-text-button" aria-expanded={transcript} onClick={() => setTranscript(v => !v)}>{transcript ? '隐藏双语字幕' : '显示双语字幕'}</button>
            {transcript && <div className="learn-brief"><p className="learn-question-en">{current.partner}</p><p>{current.partnerZh}</p></div>}
            <div className="everyday-goal"><span className="learn-muted">你的表达任务</span><h3>{current.goal}</h3></div>
            <label htmlFor="everyday-draft" className="learn-answer-label">先开口，再输入你的英文（可选）</label>
            <textarea id="everyday-draft" value={draft} maxLength={1000} rows={3} onChange={e => setDraft(e.target.value)} placeholder="不必逐字翻译，用你会的句式先说一遍。"/>
            {!revealed && <button type="button" className="btn btn-primary learn-start" onClick={() => { pronunciationEngine.stop(); setRevealed(true); }}>我已尝试 · 对照表达</button>}
          </div>
          {revealed && <div className="learn-feedback everyday-feedback">
            {!transcript && <p className="learn-muted">{current.partner} · {current.partnerZh}</p>}
            <span className="learn-muted">参考表达（不是唯一答案）</span>
            <p className="learn-english">{current.sample}</p><p>{current.sampleZh}</p>
            <button type="button" className="btn btn-sm" onClick={() => play(current.sample, sampleId)}><Volume2 size={15}/> {activeAudio === sampleId ? '停止' : '听参考表达并跟读'}</button>
            <div className="everyday-alt"><strong>另一种自然说法</strong><p className="learn-english">{current.alternative}</p>
              <button type="button" className="btn btn-sm" onClick={() => play(current.alternative, alternativeId)}><Volume2 size={15}/> {activeAudio === alternativeId ? '停止' : '听另一种表达'}</button></div>
            <p><strong>使用要点：</strong>{current.tip}</p>
            <div className="everyday-transfer"><strong>举一反三 · 换个条件再开口</strong><p>{current.transfer}</p></div>
            <span className="learn-muted">自己判断是否能脱离原句表达；这里只记录你的自评，不是发音或语法评分。</span>
            <div className="learn-action-row">
              <button type="button" className="btn" onClick={() => { pronunciationEngine.stop(); setRevealed(false); setDraft(''); }}>再尝试本轮</button>
              <button type="button" className="btn" onClick={() => finishTurn(false)}>完成 · 还需练习</button>
              <button type="button" className="btn btn-primary" onClick={() => finishTurn(true)}>完成 · 能独立表达</button>
            </div>
          </div>}
        </>;
      })()}
      {!complete && <TrainingKeyHint><kbd>Space</kbd> 朗读 · <kbd>Enter</kbd> 对照表达 · 揭晓后 <kbd>1/2</kbd> 还需练习 / 能独立表达</TrainingKeyHint>}
      {complete && <div className="learn-completed">
        <CheckCircle2 size={28}/><h3>{scenario.title} · {sessionMode === 'weak' ? '薄弱轮复练完成' : '完整实战完成'}</h3>
        <p>本次独立表达自评：{results.filter(r => r.confident).length} / {results.length} 轮。{sessionMode === 'full' ? '计入当日完整场景任务。' : '仅更新薄弱轮，不替代完整场景任务。'}</p>
        {assessment && <div className="learn-brief"><strong>下次完整复习：{assessment.nextDay}</strong><p>{weakIndices.length > 0 ? '建议先重练尚不熟练的轮次。' : '本场景各轮均已自评能表达，下次复习尝试再次脱稿。'}</p></div>}
        {turnIndices.map((turnIndex, i) => { const turn = scenario.turns[turnIndex]; return <details key={turnIndex} className="everyday-recap"><summary>原场景第 {turnIndex + 1} 轮 · {results[i].confident ? '能独立表达' : '还需练习'}</summary>
          <p>{turn.goal}</p>{results[i].draft && <p className="learn-answer">我的回答：{results[i].draft}</p>}
          <p className="learn-english">{turn.sample}</p><p>{turn.sampleZh}</p><p>{turn.tip}</p>
          <button type="button" className="btn btn-sm" onClick={() => play(turn.sample, 'everyday-recap-' + i)}><Volume2 size={15}/> {activeAudio === 'everyday-recap-' + i ? '停止' : '复听'}</button>
        </details>; })}
        <div className="learn-action-row"><button type="button" className="btn btn-primary" onClick={onBack}>返回今日学习</button>
          {!!weakIndices.length && <button type="button" className="btn" onClick={() => start('weak')}>立即重练 {weakIndices.length} 个薄弱轮</button>}
          <button type="button" className="btn" onClick={() => { resetTurn(); setStarted(false); setResults([]); setFilter('all'); setScenarioId(ranked.find(item => item.id !== scenario.id)?.id ?? scenario.id); }}>选择其他场景</button></div>
      </div>}
    </>}
    {resumeWarning && <p className="learn-error" role="alert">续学断点无法更新。</p>}
    {persistFailed && <p role="alert" className="learn-error">复习记录无法保存到浏览器，本次仍可继续，刷新后可能丢失。</p>}
  </section>;
}

