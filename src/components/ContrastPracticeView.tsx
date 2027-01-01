import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, CircleAlert, RotateCcw, Search, Volume2 } from 'lucide-react';
import { CONTRAST_CATEGORIES, WORD_CONTRASTS, type ContrastCategory, type ContrastGroup } from '../data/wordContrasts';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { localDay } from '../utils/dailyLearning';
import {
  contrastItemCount, contrastPlan, contrastQuizScore, contrastStatus, contrastWeakIndices,
  fillContrastSentence, finishContrastAttempt, isContrastAnswer, isContrastBlocked, loadContrastState,
  orderedChoices, orderedContrastGroups, persistContrastState, setContrastPaused,
  type ContrastFilter, type ContrastMode, type ContrastState,
} from '../utils/contrastTraining';
import './DailyLearningView.css';
import './ContrastPracticeView.css';
import { type Checkpoint, readCheckpoint, saveCheckpoint, clearCheckpoint, validTurnCheckpoint } from '../utils/trainingResume';
import { useTrainingFocus, useTrainingKeys } from '../hooks/useTrainingControls';
import { FocusToggle, TrainingKeyHint } from './TrainingControls';
import { ResumePanel } from './ResumePanel';

interface Props {
  resumeRequest?: Checkpoint | null;
  speed: PlaybackSpeed;
  excluded: ReadonlySet<string>;
  onBack: () => void;
}
interface SessionSpec {
  id: string;
  mode: ContrastMode;
  indices: number[];
  seed: number;
  serial: number;
  resumed: SessionResult[];
}
interface SessionResult {
  index: number;
  correct: boolean;
  choice?: string;
  draft?: string;
}

function AudioButton({ sentence, id, speed, label = '听例句' }: { sentence: string; id: string; speed: PlaybackSpeed; label?: string }) {
  const active = useActiveAudio();
  return <button type="button" className="btn btn-sm" onClick={() => void pronunciationEngine.playSentence(sentence, id, speed)}>
    <Volume2 size={14} /> {active === id ? '停止' : label}
  </button>;
}

interface SessionProps {
  group: ContrastGroup;
  spec: SessionSpec;
  speed: PlaybackSpeed;
  state: ContrastState;
  onFinish: (outcomes: boolean[]) => void;
  onBack: () => void;
  onRetry: () => void;
}
function ContrastSession({ group, spec, speed, state, onFinish, onBack, onRetry }: SessionProps) {
  const [results, setResults] = useState<SessionResult[]>(spec.resumed);
  const [resumeWarning, setResumeWarning] = useState(false);
  const [choice, setChoice] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [draft, setDraft] = useState('');
  const [revealed, setRevealed] = useState(false);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const index = spec.indices[results.length];
  const question = group.questions[index];
  const complete = results.length === spec.indices.length;
  const questionResults = results.filter(item => item.index < group.questions.length);
  const transferResult = results.find(item => item.index === group.questions.length);
  const weakCount = contrastWeakIndices(group, state).length;
  const focus = useTrainingFocus(!complete);
  const review = state.records[group.id];
  const correct = question && submitted ? isContrastAnswer(question, choice) : false;

  useEffect(() => {
    promptRef.current?.focus();
    return () => pronunciationEngine.stop();
  }, [index]);

  function checkpoint(next: SessionResult[]) {
    setResumeWarning(!saveCheckpoint({ kind: 'contrast', id: group.id, label: group.words.map(word => word.term).join(' / '), mode: spec.mode, indices: spec.indices,
      attempts: spec.seed, answers: next.map(({correct,choice}) => ({correct,...(choice ? {choice} : {})})) }));
  }

  function finish(result: SessionResult) {
    pronunciationEngine.stop();
    const next = [...results, result];
    setResults(next);
    setChoice('');
    setSubmitted(false);
    setDraft('');
    setRevealed(false);
    if (next.length === spec.indices.length) {
      onFinish(next.map(item => item.correct));
      setResumeWarning(!clearCheckpoint('contrast'));
    } else checkpoint(next);
  }

  useTrainingKeys(!complete, key => {
    if (question) {
      if (!submitted && /^[1-9]$/.test(key)) { const option = orderedChoices(question, spec.seed + index)[Number(key)-1]; if (option) { setChoice(option); return true; } }
      if (key === 'Enter') {
        if (!submitted && choice) { setSubmitted(true); return true; }
        if (submitted) { finish({ index, correct, choice }); return true; }
      }
      if (key === ' ' && submitted) { void pronunciationEngine.playSentence(fillContrastSentence(question), 'contrast-question-' + group.id + '-' + index, speed); return true; }
    } else if (index === group.questions.length) {
      if (key === 'Enter' && !revealed) { setRevealed(true); return true; }
      if (key === ' ' && revealed) { void pronunciationEngine.playSentence(group.transfer.sample, 'contrast-transfer-' + group.id, speed); return true; }
    }
    return false;
  });
  return <section className="learn-session contrast-session" aria-label="近义词辨析训练" data-focus={focus.focus ? 'true' : 'false'}>
    <div className="learn-session-top">
      <button type="button" className="btn btn-sm btn-ghost" onClick={onBack}><ArrowLeft size={16}/> 返回辨析列表</button>
      <span className="learn-muted">{spec.mode === 'weak' ? '薄弱题复练' : '完整训练'}{!complete && ' · 已完成项可续学'}</span>
      {!complete && <FocusToggle focus={focus.focus} toggle={focus.toggle}/>}
      <span className="learn-count">{results.length} / {spec.indices.length}</span>
    </div>
    <progress className="learn-progress" aria-label="本组练习进度" value={results.length} max={Math.max(1, spec.indices.length)} />
    <div className="contrast-session-heading">
      <p className="learn-muted">{group.words.map(word => word.term).join(' / ')}</p>
      <h2 tabIndex={-1} ref={promptRef}>{complete ? '本组训练完成' : question ? '情境选词 · 第 ' + (index + 1) + ' 题' : '主动表达 · 不看原句开口'}</h2>
    </div>
    {!complete && question && <>
      <div className="contrast-question">
        <p className="learn-muted">{question.context}</p>
        <p className="contrast-cloze">{question.sentence.split('___')[0]}<span className="contrast-blank">{submitted ? question.answer : choice || '____'}</span>{question.sentence.split('___')[1]}</p>
        <div className="contrast-choices" role="group" aria-label="选择合适的词">
          {orderedChoices(question, spec.seed + index).map((option, choiceIndex) => {
            const isTarget = submitted && option === question.answer;
            const accepted = submitted && question.alternatives.includes(option);
            const wrong = submitted && option === choice && !correct;
            return <button key={option} type="button" disabled={submitted}
              aria-pressed={choice === option}
              className={['contrast-choice', choice === option ? 'chosen' : '', isTarget || accepted ? 'correct' : '', wrong ? 'incorrect' : ''].filter(Boolean).join(' ')}
              onClick={() => setChoice(option)}>
              <strong><span className="contrast-choice-number">{choiceIndex+1}.</span> {option}</strong>
              {isTarget && <span><CheckCircle2 size={14}/> 目标表达</span>}
              {accepted && <span><CheckCircle2 size={14}/> 亦可使用</span>}
              {wrong && <span><CircleAlert size={14}/> 需复练</span>}
            </button>;
          })}
        </div>
        {!submitted && <button type="button" className="btn btn-primary learn-start" disabled={!choice} onClick={() => setSubmitted(true)}>确认答案</button>}
      </div>
      {submitted && <aside className={'contrast-feedback ' + (correct ? 'correct' : 'incorrect')} role="status" aria-live="polite">
        <strong className="contrast-feedback-title">{correct ? <CheckCircle2 size={18}/> : <CircleAlert size={18}/>}
          {correct ? choice === question.answer ? '答对了' : '这个表达也成立' : '这道题需要再练'}</strong>
        <p className="learn-english">{fillContrastSentence(question)}</p>
        <p>{question.zh}</p>
        {choice !== question.answer && correct && <p>你选择的：<strong>{fillContrastSentence(question, choice)}</strong></p>}
        <p><strong>为什么：</strong>{question.why}</p>
        {question.alternatives.length > 0 && <p className="learn-muted">同一语境中也可接受：{question.alternatives.join(' / ')}。此处优先展示目标表达。</p>}
        <div className="learn-action-row">
          <AudioButton sentence={fillContrastSentence(question)} id={'contrast-question-' + group.id + '-' + index} speed={speed} label="听完整句"/>
          <button type="button" className="btn btn-primary" onClick={() => finish({ index, correct, choice })}>{results.length + 1 === spec.indices.length ? '查看本次结果' : '下一项'} <ArrowRight size={15}/></button>
        </div>
      </aside>}
    </>}
    {!complete && !question && index === group.questions.length && <div className="learn-active-question">
      <p className="learn-muted">把这一组的区别放进自己的生活。先开口，答案不必逐字相同。</p>
      <h3>{group.transfer.goal}</h3>
      <label className="learn-answer-label" htmlFor="contrast-draft">你的英文（可选）</label>
      <textarea id="contrast-draft" value={draft} maxLength={1000} rows={3} onChange={event => setDraft(event.target.value)} placeholder="尝试说出来，再根据要点自己检查。"/>
      {!revealed ? <button type="button" className="btn btn-primary learn-start" onClick={() => setRevealed(true)}>我已尝试 · 对照参考表达</button> : <div className="learn-feedback">
        <p className="learn-muted">一种参考说法（不是唯一正确答案）</p>
        <p className="learn-english">{group.transfer.sample}</p><p>{group.transfer.zh}</p>
        <AudioButton sentence={group.transfer.sample} id={'contrast-transfer-' + group.id} speed={speed} label="听参考表达"/>
        {draft.trim() && <p className="learn-answer"><strong>你的表达：</strong>{draft.trim()}</p>}
        <p><strong>自查要点：</strong>{group.transfer.check}</p>
        <p className="learn-muted">这里记录自评，不自动判断自由英文、语法或发音。</p>
        <div className="learn-action-row">
          <button type="button" className="btn" onClick={() => { setRevealed(false); setDraft(''); pronunciationEngine.stop(); }}>再尝试</button>
          <button type="button" className="btn" onClick={() => finish({ index, correct: false, draft: draft.trim() })}>还需练习</button>
          <button type="button" className="btn btn-primary" onClick={() => finish({ index, correct: true, draft: draft.trim() })}>能独立表达</button>
        </div>
      </div>}
    </div>}
    {!complete && <TrainingKeyHint>{question ? <><kbd>1–4</kbd> 选词 · <kbd>Enter</kbd> 确认 / 下一项 · 答案揭晓后 <kbd>Space</kbd> 朗读</> : <><kbd>Enter</kbd> 对照表达 · <kbd>Space</kbd> 朗读参考答案</>}</TrainingKeyHint>}
    {resumeWarning && <p className="learn-error" role="alert">续学断点无法更新，已完成的复习记录不受影响。</p>}
    {complete && <div className="contrast-result">
      <div className="contrast-result-summary">
        <CheckCircle2 size={30}/>
        {questionResults.length > 0 && <div><span className="learn-muted">本次选词（含可接受答案）</span><strong>{questionResults.filter(item => item.correct).length} / {questionResults.length}</strong></div>}
        {transferResult && <div><span className="learn-muted">主动表达自评</span><strong>{transferResult.correct ? '能独立表达' : '还需练习'}</strong></div>}
      </div>
      {review && <div className="learn-brief"><strong>下次完整复习：{review.nextDay}</strong><p>{weakCount ? '尚有薄弱项，可以立即单独复练。' : '各项已通过本轮记录，下次尝试不看对照资料再完成。'}{spec.mode === 'weak' && ' 本次定向复练不代替完整复习。'}</p></div>}
      {results.map(item => {
        const q = group.questions[item.index];
        return <details key={item.index} className="contrast-recap">
          <summary><span>{q ? '选词第 ' + (item.index + 1) + ' 题' : '主动表达'}</span><span className={item.correct ? 'good-text' : 'weak-text'}>{item.correct ? q ? '正确 / 可接受' : '能独立表达' : '待复练'}</span></summary>
          {q ? <><p>{q.context}</p><p>你的选择：<strong>{item.choice}</strong> · 目标答案：<strong>{q.answer}</strong></p><p className="learn-english">{fillContrastSentence(q)}</p><p>{q.why}</p></> :
            <><p>{group.transfer.goal}</p>{item.draft && <p className="learn-answer">你的表达：{item.draft}</p>}<p className="learn-english">{group.transfer.sample}</p><p>{group.transfer.check}</p></>}
        </details>;
      })}
      <div className="learn-action-row">
        <button type="button" className="btn btn-primary" onClick={onBack}>选择其他词组</button>
        {weakCount > 0 && <button type="button" className="btn" onClick={onRetry}><RotateCcw size={15}/> 立即复练 {weakCount} 项</button>}
      </div>
    </div>}
  </section>;
}

export function ContrastPracticeView({ speed, excluded, onBack, resumeRequest }: Props) {
  const [state, setState] = useState(loadContrastState);
  const [filter, setFilter] = useState<ContrastFilter>('all');
  const [category, setCategory] = useState<ContrastCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [checkpoint, setCheckpoint] = useState(() => readCheckpoint('contrast'));
  const [resumeWarning, setResumeWarning] = useState(false);
  function specFromCheckpoint(value: Checkpoint | null | undefined, currentState: ContrastState): SessionSpec | null {
    if (value?.kind !== 'contrast') return null;
    const group = WORD_CONTRASTS.find(item => item.id === value.id);
    if (!group || isContrastBlocked(group, excluded) || currentState.paused.includes(group.id)) return null;
    const plan = contrastPlan(group, currentState, value.mode);
    if (!validTurnCheckpoint(value, 'contrast', group.id, plan, currentState.records[group.id]?.attempts ?? 0)) return null;
    const resumed = value.answers.map((answer, i) => ({index: plan[i], ...answer}));
    if (resumed.some(item => { const q = group.questions[item.index]; return q ? !item.choice || !q.choices.includes(item.choice) || isContrastAnswer(q, item.choice) !== item.correct : item.choice !== undefined; })) return null;
    return { id: group.id, mode: value.mode, indices: plan, seed: value.attempts, serial: 0, resumed };
  }
  const [session, setSession] = useState<SessionSpec | null>(() => specFromCheckpoint(resumeRequest, state));
  const [persistFailed, setPersistFailed] = useState(false);
  const serial = useRef(0);
  const studyRef = useRef<HTMLElement>(null);
  const today = localDay();
  const ranked = orderedContrastGroups(WORD_CONTRASTS, state, today, excluded);
  const counts = useMemo(() => ({
    due: orderedContrastGroups(WORD_CONTRASTS, state, today, excluded, 'due').length,
    weak: orderedContrastGroups(WORD_CONTRASTS, state, today, excluded, 'weak').length,
    new: orderedContrastGroups(WORD_CONTRASTS, state, today, excluded, 'new').length,
    paused: orderedContrastGroups(WORD_CONTRASTS, state, today, excluded, 'paused').length,
  }), [state, today, excluded]);
  const blockedCount = WORD_CONTRASTS.filter(group => isContrastBlocked(group, excluded)).length;
  const normalizedQuery = query.trim().toLowerCase();
  const visible = orderedContrastGroups(WORD_CONTRASTS, state, today, excluded, filter).filter(group =>
    (category === 'all' || category === group.category) &&
    (!normalizedQuery || [group.title, group.distinction, ...group.words.flatMap(word => [word.term, word.meaning])].join(' ').toLowerCase().includes(normalizedQuery)));
  const selected = visible.find(group => group.id === selectedId) ?? visible[0];
  const current = session ? WORD_CONTRASTS.find(group => group.id === session.id && !isContrastBlocked(group, excluded) && !state.paused.includes(group.id)) : undefined;

  useEffect(() => () => pronunciationEngine.stop(), []);
  function save(next: ContrastState) {
    setState(next);
    setPersistFailed(!persistContrastState(next));
  }
  function start(group: ContrastGroup, mode: ContrastMode) {
    if (isContrastBlocked(group, excluded) || state.paused.includes(group.id)) return;
    const indices = contrastPlan(group, state, mode);
    if (!indices.length) return;
    pronunciationEngine.stop();
    setSelectedId(group.id);
    const seed = state.records[group.id]?.attempts ?? 0;
    setSession({ id: group.id, indices, mode, seed, serial: ++serial.current, resumed: [] });
    setResumeWarning(!saveCheckpoint({ kind:'contrast', id:group.id, label:group.words.map(word => word.term).join(' / '), mode, indices, answers:[], attempts:seed }));
    setCheckpoint(readCheckpoint('contrast'));
  }
  function backToLibrary() {
    pronunciationEngine.stop();
    setSession(null);
    setCheckpoint(readCheckpoint('contrast'));
  }

  const resumeNotice = resumeWarning && <p role="alert" className="learn-error">续学断点无法保存或清除。</p>;
  const resumable = specFromCheckpoint(checkpoint, state);
  const storageWarning = persistFailed && <p className="learn-error" role="alert">无法保存本次辨析记录，仍可继续训练，但刷新后可能丢失。</p>;
  if (current && session) return <>
    <ContrastSession key={session.serial} group={current} spec={session} speed={speed} state={state}
      onFinish={outcomes => save(finishContrastAttempt(state, current, session.indices, outcomes, localDay(), session.mode))}
      onBack={backToLibrary} onRetry={() => start(current, 'weak')}/>
    {storageWarning}{resumeNotice}
  </>;

  return <section className="learn-dashboard contrast-page" aria-label="近义词辨析">
    <header className="learn-hero contrast-hero">
      <div className="learn-hero-copy"><button type="button" className="btn btn-sm btn-ghost" onClick={onBack}><ArrowLeft size={15}/> 今日学习</button>
        <h2>近义词辨析</h2><p>同一个中文意思，英语里可能有不同的用法。先看区别，再在生活情境中选词，最后尝试自己说一句。</p>
        <span className="learn-muted">{WORD_CONTRASTS.length} 组 · 每组 {contrastItemCount(WORD_CONTRASTS[0]) - 1} 道情境题 + 1 道主动表达</span>
      </div>
      <div className="contrast-hero-action">
        <button type="button" className="btn btn-primary" disabled={!ranked.length} onClick={() => ranked[0] && start(ranked[0], 'full')}>开始推荐训练 <ArrowRight size={16}/></button>
        {ranked[0] && <p className="learn-muted">推荐：{ranked[0].words.map(word => word.term).join(' / ')}</p>}
      </div>
    </header>
    {checkpoint && resumable && <ResumePanel checkpoints={[checkpoint]} onResume={() => setSession({...resumable, serial:++serial.current})} onDismiss={() => { setResumeWarning(!clearCheckpoint('contrast')); setCheckpoint(readCheckpoint('contrast')); }}/>}
    {(checkpoint && !resumable) && <p className="learn-muted">上次断点因停练、全局停学或复习记录变化而无法继续。<button type="button" className="learn-text-button" onClick={() => {setResumeWarning(!clearCheckpoint('contrast')); setCheckpoint(null);}}>清除失效断点</button></p>}
    {resumeNotice}
    <div className="contrast-stat-grid" role="group" aria-label="辨析复习进度">
      {([['due','到期复习'], ['weak','有薄弱项'], ['new','尚未练习']] as const).map(([key,label]) =>
        <button key={key} type="button" aria-pressed={filter === key} className={'contrast-stat ' + (filter === key ? 'selected' : '')} onClick={() => setFilter(filter === key ? 'all' : key)}>
          <strong>{counts[key]}</strong><span>{label}</span>
        </button>)}
    </div>
    <div className="contrast-browser">
      <aside className="contrast-library" aria-label="词组列表">
        <div className="contrast-filter-row" role="group" aria-label="词组筛选">
          {([['all','全部'], ['due','到期'], ['weak','薄弱'], ['new','未练'], ['paused','已停练']] as const).map(([key,label]) =>
            <button key={key} type="button" className={'btn btn-sm ' + (filter === key ? 'btn-primary' : '')} aria-pressed={filter === key} onClick={() => { pronunciationEngine.stop(); setFilter(key); }}>{label}{key === 'paused' ? ' ' + counts.paused : ''}</button>)}
        </div>
        <div className="contrast-search"><Search size={16}/><input aria-label="搜索辨析词组" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜英文词或中文区别"/></div>
        <select className="contrast-category" aria-label="按场景筛选" value={category} onChange={event => setCategory(event.target.value as ContrastCategory | 'all')}>
          <option value="all">全部类别</option>{Object.entries(CONTRAST_CATEGORIES).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <span className="learn-muted">{visible.length} 组{blockedCount > 0 ? ' · 全局停学已隐藏 ' + blockedCount + ' 组' : ''}</span>
        <div className="contrast-list">
          {visible.map(group => {
            const status = contrastStatus(group, state, today);
            const score = contrastQuizScore(group, state);
            const weak = contrastWeakIndices(group, state).length;
            return <button type="button" key={group.id} aria-pressed={selected?.id === group.id} className={'contrast-group-button ' + (selected?.id === group.id ? 'selected' : '')}
              onClick={() => {
                pronunciationEngine.stop(); setSelectedId(group.id);
                if (window.matchMedia('(max-width: 760px)').matches) window.requestAnimationFrame(() =>
                  studyRef.current?.scrollIntoView({ block:'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
              }}>
              <strong>{group.words.map(word => word.term).join(' / ')}</strong><span>{group.title}</span>
              <div className="contrast-tags">
                {state.paused.includes(group.id) ? <span>已停练</span> : <>
                  <span className={status === 'due' ? 'due-tag' : ''}>{status === 'new' ? '未练习' : status === 'due' ? '到期' : '已练习'}</span>
                  {score && <span>选词 {score.correct}/{score.total}</span>}{weak > 0 && <span className="weak-tag">{weak} 项薄弱</span>}
                </>}
              </div>
            </button>;
          })}
        </div>
        {!visible.length && <div className="learn-brief"><p>当前没有符合条件的词组。</p><button type="button" className="btn btn-sm" onClick={() => { setQuery(''); setCategory('all'); setFilter('all'); }}>清除筛选</button></div>}
      </aside>
      <article className="contrast-study" ref={studyRef}>
        {selected ? <>
          <div className="contrast-study-heading">
            <div><span className="learn-muted">{CONTRAST_CATEGORIES[selected.category]}</span><h2>{selected.words.map(word => word.term).join(' / ')}</h2><p>{selected.title}</p></div>
            {state.paused.includes(selected.id) ?
              <button className="btn btn-sm btn-primary" type="button" onClick={() => { save(setContrastPaused(state, selected.id, false)); setFilter('all'); }}>恢复训练</button> :
              <button className="btn btn-sm btn-ghost" type="button" onClick={() => { pronunciationEngine.stop(); save(setContrastPaused(state, selected.id, true)); if(checkpoint?.kind === 'contrast' && checkpoint.id === selected.id) { setResumeWarning(!clearCheckpoint('contrast')); setCheckpoint(readCheckpoint('contrast')); } }}>不再练此组</button>}
          </div>
          {state.paused.includes(selected.id) ? <p className="learn-brief">此组不会进入推荐和复习，也不会删除历史成绩。可随时恢复，不影响词库中的独立单词。</p> : <>
            {contrastQuizScore(selected, state) && <div className="contrast-last-review">
              <span>已练 {state.records[selected.id].attempts} 次 · 下次 {state.records[selected.id].nextDay}</span>
              <span>{contrastWeakIndices(selected,state).length ? '有薄弱项待复练' : '上次各项自评/选词已通过'}</span>
            </div>}
            <details className="contrast-comparison" key={selected.id} open={contrastStatus(selected, state, today) === 'new'}>
              <summary><BookOpen size={16}/> 查看核心区别与例句</summary>
              <div className="contrast-distinction"><strong>真正的区别</strong><p>{selected.distinction}</p></div>
              <div className="contrast-word-grid">
                {selected.words.map(word => <div className="contrast-word" key={word.term}>
                  <h3>{word.term}</h3><p><strong>{word.meaning}</strong></p>
                  <p className="contrast-pattern">{word.pattern}</p>
                  <p className="learn-english">{word.example}</p><p>{word.zh}</p>
                  <AudioButton sentence={word.example} id={'contrast-word-' + selected.id + '-' + word.term} speed={speed}/>
                </div>)}
              </div>
            </details>
            <div className="learn-action-row contrast-start-row">
              <button type="button" className="btn btn-primary" onClick={() => start(selected, 'full')}>开始完整训练 <ArrowRight size={15}/></button>
              {contrastWeakIndices(selected,state).length > 0 && <button type="button" className="btn" onClick={() => start(selected, 'weak')}><RotateCcw size={15}/> 只练薄弱项（{contrastWeakIndices(selected,state).length}）</button>}
            </div>
            <p className="learn-muted">选词按情境判断，也接受预先标注的合理替代表达；自由表达由你自评。完成后按 1 / 3 / 7 / 14 / 30 天安排复习。可通过 JSON 同步记录。</p>
          </>}
        </> : <div className="learn-brief"><p>请搜索或选择一个词组，查看对比说明并开始训练。</p>{blockedCount > 0 && <p>包含全局停学词的组已隐藏；可在核心词库中恢复对应词。</p>}</div>}
      </article>
    </div>
    {storageWarning}
  </section>;
}
