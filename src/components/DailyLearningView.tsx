import { loadScenarioReviews, orderedScenes } from '../utils/scenarioReview';
import { useContext, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, BookOpenCheck, CheckCircle2, Layers, Mail, MessagesSquare, Search, Sparkles, Volume2 } from 'lucide-react';
import type { CommunicationPattern } from '../types/phrases';
import { CATEGORY_META, isEverydayCategory, type MasteryStatus, type SavedWordRecord, type WordEntry } from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { makeClozeSentence } from '../utils/highlightTerm';
import { DAILY_PHRASE_GOAL, DAILY_WORD_GOAL, dailyPhraseQueue, dailyWordQueue, loadDailyProgress, localDay, persistDailyProgress, recordDailyCompletion, loadWordPracticeHistory, persistWordPracticeHistory, recordWordPractice, practicedDay, wordPracticeCoverage, type LearningTrack, type EverydayPriority } from '../utils/dailyLearning';
import { OfficePractice, type OfficeData } from './OfficePractice';
import { SkillPractice } from './SkillPractice';
import { MeetingPracticeView } from './MeetingPracticeView';
import { EverydayPracticeView } from './EverydayPracticeView';
import { EVERYDAY_PATTERNS, EVERYDAY_SCENARIOS, type EverydayPattern } from '../data/everydayScenarios';
import './DailyLearningView.css';
import { type Checkpoint, clearCheckpoint, listCheckpoints, saveCheckpoint } from '../utils/trainingResume';
import { useTrainingFocus, useTrainingKeys, WorkspaceContext } from '../hooks/useTrainingControls';
import { FocusToggle, TrainingKeyHint } from './TrainingControls';
import { ResumePanel } from './ResumePanel';
import { type QuickEntry } from '../utils/workspacePreferences';

type Mode = 'office' | 'skills' | 'overview' | 'words' | 'phrases' | 'meeting' | 'scene';
export type DailyQuickAction = 'lookup' | 'polish' | 'emails' | 'review' | 'contrast';
interface Props {
  office: OfficeData;
  initialMode?: Mode;
  resumeRequest?: Checkpoint | null;
  onResume: (checkpoint: Checkpoint) => void;
  onReturnHome?: () => void;
  entries: WordEntry[];
  savedWords: SavedWordRecord[];
  patterns: CommunicationPattern[];
  savedPhraseIds: string[];
  speed: PlaybackSpeed;
  dueCount: number;
  ready: boolean;
  onMarkSavedMastery: (id: string, status: MasteryStatus) => Promise<void>;
  onEnsureBookmarkedAndMark: (entry: WordEntry, status: MasteryStatus) => Promise<void>;
  onExcludeWord: (normalizedTerm: string, excluded: boolean) => boolean;
  onQuickAction: (action: DailyQuickAction) => void;
  onOpenSettings: () => void;
}

export function DailyLearningView({ office, initialMode = 'overview', resumeRequest, onResume, onReturnHome, entries, savedWords, patterns, savedPhraseIds, speed, dueCount, ready, onMarkSavedMastery, onEnsureBookmarkedAndMark, onExcludeWord, onQuickAction, onOpenSettings }: Props) {
  const [progress, setProgress] = useState(loadDailyProgress);
  const [track, setTrack] = useState<LearningTrack>(() => {
    try {
      const value = localStorage.getItem('enlearn_learning_track');
      return value === 'professional' || value === 'mixed' ? value : 'everyday';
    } catch { return 'everyday'; }
  });
  const [priority, setPriority] = useState<EverydayPriority>(() => {
    try {
      const value = localStorage.getItem('enlearn_everyday_priority');
      return value === 'balanced' || value === 'scene' ? value : 'core';
    } catch { return 'core'; }
  });
  const [history, setHistory] = useState(() => {
    let saved = loadWordPracticeHistory();
    // Today's completed word IDs from the previous version are still valid.
    for (const id of progress.words) saved = recordWordPractice(saved, id, progress.date);
    return saved;
  });
  const [historyPersistFailed, setHistoryPersistFailed] = useState(false);
  const preferences = useContext(WorkspaceContext);
  const [resumeWarning, setResumeWarning] = useState(false);
  const [, refreshCheckpoints] = useState(0);
  useEffect(() => {
    try { localStorage.setItem('enlearn_learning_track', track); } catch { /* optional preference */ }
  }, [track]);
  useEffect(() => {
    try { localStorage.setItem('enlearn_everyday_priority', priority); } catch { /* optional preference */ }
  }, [priority]);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [resumeTarget, setResumeTarget] = useState(resumeRequest && 'itemId' in resumeRequest ? resumeRequest.itemId : '');
  const focus = useTrainingFocus(mode === 'words' || mode === 'phrases');
  const [revealed, setRevealed] = useState(false);
  const [wordDraft, setWordDraft] = useState('');
  const [exampleIndex, setExampleIndex] = useState(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [persistFailed, setPersistFailed] = useState(false);
  const [deferred, setDeferred] = useState<string[]>([]);

  useEffect(() => {
    setPersistFailed(!persistDailyProgress(progress));
  }, [progress]);

  useEffect(() => {
    const refreshDate = () => {
      const date = localDay();
      setProgress((prev) => prev.date === date ? prev : loadDailyProgress(date));
    };
    window.addEventListener('focus', refreshDate);
    const timer = window.setInterval(refreshDate, 60000);
    return () => {
      window.removeEventListener('focus', refreshDate);
      window.clearInterval(timer);
      pronunciationEngine.stop();
    };
  }, []);

  const words = useMemo(() => dailyWordQueue(entries, savedWords, progress, undefined, track, history, priority), [entries, savedWords, progress, track, history, priority]);
  const phrases = useMemo(() => {
    const pool: (CommunicationPattern | EverydayPattern)[] = track === 'everyday' ? EVERYDAY_PATTERNS :
      track === 'professional' ? patterns : [...EVERYDAY_PATTERNS, ...patterns];
    return dailyPhraseQueue(pool, savedPhraseIds, progress);
  }, [patterns, savedPhraseIds, progress, track]);
  const coverage = useMemo(() => wordPracticeCoverage(entries, history), [entries, history]);
  const currentWord = words.find(item => item.normalizedTerm === resumeTarget) ?? words[0];
  const currentPhrase = phrases.find(item => item.id === resumeTarget && !deferred.includes(item.id)) ?? phrases.find((item) => !deferred.includes(item.id)) ?? phrases[0];
  const wordCount = Math.min(progress.words.length, DAILY_WORD_GOAL);
  const phraseCount = Math.min(progress.phrases.length, DAILY_PHRASE_GOAL);
  const meetingCount = progress.meetings.length > 0 ? 1 : 0;
  const sceneCount = progress.scenarios.length > 0 ? 1 : 0;
  const practicalCount = progress.written?.length ? 1 : track === 'professional' ? meetingCount : track === 'everyday' ? sceneCount : Math.max(meetingCount, sceneCount);
  const doneTasks = Number(wordCount >= DAILY_WORD_GOAL) + Number(phraseCount >= DAILY_PHRASE_GOAL) + practicalCount;

  const reviewNumber = savedWords.find(record => record.normalizedTerm === currentWord?.normalizedTerm)?.reviewCount ?? 0;
  useEffect(() => {
    setWordDraft('');
    setHintUsed(false);
    setExampleIndex(reviewNumber % (currentWord?.examples.length || 1));
    setShowHint(false);
    if (mode === 'words') setRevealed(false);
  }, [currentWord?.normalizedTerm, mode, reviewNumber, currentWord?.examples.length]);

  useEffect(() => {
    if (!ready || (mode !== 'words' && mode !== 'phrases')) return;
    const itemId = mode === 'words' ? currentWord?.normalizedTerm : currentPhrase?.id;
    const saved = itemId ? saveCheckpoint({ kind: mode, date: progress.date, itemId }) : clearCheckpoint(mode);
    let current = true;
    queueMicrotask(() => { if (current) setResumeWarning(!saved); });
    return () => { current = false; };
  }, [mode, ready, currentWord?.normalizedTerm, currentPhrase?.id, progress.date]);

  function record(kind: 'words' | 'phrases' | 'meetings' | 'scenarios' | 'written', id: string) {
    setProgress((prev) => recordDailyCompletion(prev.date === localDay() ? prev : loadDailyProgress(), kind, id));
  }

  function navigate(next: Mode) {
    pronunciationEngine.stop();
    if (next === 'overview' && onReturnHome) { onReturnHome(); return; }
    focus.reset();
    setResumeTarget('');
    setMode(next);
    setRevealed(false);
    setError('');
  }

  async function finishWord(status: MasteryStatus) {
    if (!currentWord || busy) return;
    if (hintUsed && status === 'mastered') status = 'learning';
    const entry = currentWord;
    setBusy(true);
    setError('');
    try {
      if (savedWords.some((record) => record.normalizedTerm === entry.normalizedTerm)) {
        await onMarkSavedMastery(entry.normalizedTerm, status);
      } else {
        await onEnsureBookmarkedAndMark(entry, status);
      }
      const nextHistory = recordWordPractice(history, entry.normalizedTerm, localDay());
      setHistory(nextHistory);
      setHistoryPersistFailed(!persistWordPracticeHistory(nextHistory));
      record('words', entry.normalizedTerm);
      setRevealed(false);
      pronunciationEngine.stop();
    } catch {
      setError('保存复习进度失败，请再试一次。');
    } finally {
      setBusy(false);
    }
  }

  function finishPhrase() {
    if (!currentPhrase) return;
    record('phrases', currentPhrase.id);
    setDeferred((prev) => prev.filter((id) => id !== currentPhrase.id));
    setRevealed(false);
    setError('');
    pronunciationEngine.stop();
  }

  function deferPhrase() {
    if (!currentPhrase) return;
    setDeferred((prev) => {
      const next = [...new Set([...prev, currentPhrase.id])];
      return phrases.every((item) => next.includes(item.id)) ? [] : next;
    });
    setRevealed(false);
    setError('这条句式会继续留在今日练习中，再尝试一次吧。');
    pronunciationEngine.stop();
  }

  useTrainingKeys((mode === 'words' || mode === 'phrases') && ready && !busy, key => {
    if (key === 'Enter' && !revealed && (mode === 'words' ? currentWord : currentPhrase)) {
      setRevealed(true); setError(''); return true;
    }
    if (key === ' ' && revealed) {
      if (mode === 'words' && currentWord) {
        const example = currentWord.examples[exampleIndex] ?? currentWord.examples[0];
        if (example) void pronunciationEngine.playSentence(example.en, 'daily-example', speed);
        else void pronunciationEngine.playWord(currentWord.term, 'daily-word', speed, currentWord.audioUrl);
        return true;
      }
      if (mode === 'phrases' && currentPhrase?.examples[0]) { void pronunciationEngine.playSentence(currentPhrase.examples[0].en, 'daily-phrase', speed); return true; }
    }
    if (revealed && mode === 'words' && currentWord && ['1','2','3'].includes(key)) {
      void finishWord(key === '1' ? 'new' : key === '2' ? 'learning' : 'mastered'); return true;
    }
    if (revealed && mode === 'phrases' && currentPhrase && ['1','2'].includes(key)) {
      if (key === '1') deferPhrase(); else finishPhrase();
      return true;
    }
    return false;
  });

  if (mode === 'office') return <OfficePractice {...office} complete={id=>record('written',id)} back={()=>navigate('overview')} />;
  if (mode === 'skills') {
    const personal = new Set(savedWords.map(s => s.normalizedTerm));
    const rank = (word: WordEntry) => personal.has(word.normalizedTerm) ? 0 : practicedDay(history, word.normalizedTerm) ? 1 : 2;
    const pool = entries.filter(e => e.examples.length && (personal.has(e.normalizedTerm) ||
      track === 'mixed' || isEverydayCategory(e.category) === (track === 'everyday')));
    return <SkillPractice entries={pool.sort((a,b) => rank(a)-rank(b))} speed={speed} back={() => navigate('overview')} />;
  }
  if (mode === 'meeting') return <MeetingPracticeView speed={speed} onComplete={(id) => record('meetings', id)} onBack={() => navigate('overview')} onOpenSettings={onOpenSettings} />;
  if (mode === 'scene') return <EverydayPracticeView resumeRequest={resumeRequest?.kind === 'scene' ? resumeRequest : null} speed={speed} completedIds={progress.scenarios} onComplete={(id) => record('scenarios', id)} onBack={() => navigate('overview')} />;

  if (mode !== 'overview') {
    const isWord = mode === 'words';
    const example = currentWord?.examples[exampleIndex] ?? currentWord?.examples[0];
    const everydayWord = currentWord && isEverydayCategory(currentWord.category);
    const cloze = currentWord && example ? makeClozeSentence(example.en, currentWord.term) : null;
    const finished = isWord ? !currentWord : !currentPhrase;
    return (
      <section className="learn-session" data-focus={focus.focus ? "true" : "false"}>
        <div className="learn-session-top">
          <button className="btn btn-sm btn-ghost" type="button" disabled={busy} onClick={() => navigate('overview')}><ArrowLeft size={16} /> 返回今日学习</button>
          <FocusToggle focus={focus.focus} toggle={focus.toggle}/>
          <span className="learn-count">{isWord ? wordCount + ' / ' + DAILY_WORD_GOAL : phraseCount + ' / ' + DAILY_PHRASE_GOAL}</span>
        </div>
        <progress className="learn-progress" aria-label="今日任务进度" value={isWord ? wordCount : phraseCount} max={isWord ? DAILY_WORD_GOAL : DAILY_PHRASE_GOAL} />
        {!ready ? <p role="status">正在加载今日词库…</p> : finished ? (
          <div className="learn-completed"><CheckCircle2 size={30} /><h2>{(isWord ? wordCount >= DAILY_WORD_GOAL : phraseCount >= DAILY_PHRASE_GOAL) ? '今日任务已完成' : '当前没有更多可练习内容'}</h2>
            <button type="button" className="btn btn-primary" onClick={() => navigate('overview')}>返回今日学习</button>
            {isWord && <button type="button" className="btn" onClick={() => navigate('phrases')}>继续沟通句式</button>}
          </div>
        ) : isWord && currentWord ? (
          <div className="learn-practice-card">
            <span className="learn-muted">{CATEGORY_META[currentWord.category]?.label} · {everydayWord && example ? '情景主动表达' : '先想再揭晓'}</span>
            {practicedDay(history, currentWord.normalizedTerm) && <p className="learn-muted">上次完成主动训练：{practicedDay(history, currentWord.normalizedTerm)}</p>}
            <h2>{isEverydayCategory(currentWord.category) ? currentWord.generalMeaning : currentWord.techMeaning}</h2>
            {example && (everydayWord ? (
              <div className="learn-active-question">
                <span className="learn-muted">{example.scenario} · 例句 {exampleIndex + 1} / {currentWord.examples.length}</span>
                <h3>{example.zh}</h3>
                {!revealed && <>
                  <label htmlFor="daily-word-draft" className="learn-answer-label">先写出你的英文，或默想后再对照</label>
                  <textarea id="daily-word-draft" rows={2} maxLength={500} value={wordDraft} onChange={event => setWordDraft(event.target.value)} placeholder="用自己的说法，不必逐字翻译。"/>
                  <button className="learn-text-button" type="button" aria-expanded={showHint} onClick={() => { setHintUsed(true); setShowHint(prev => !prev); }}>{showHint ? '隐藏提示' : '需要提示'}</button>
                  {showHint && <p className="learn-question-en">{cloze?.matched ? cloze.masked : '尝试使用：' + currentWord.term}</p>}
                </>}
                {revealed && <><p className="learn-english">{example.en}</p>{wordDraft.trim() && <p className="learn-answer"><strong>你的表达</strong>{wordDraft}</p>}</>}
              </div>
            ) : <p className="learn-question-en">{revealed ? example.en : cloze?.matched ? cloze.masked : example.zh}</p>)}
            {revealed ? (
              <>
                <div className="learn-feedback"><strong className="learn-english">{currentWord.term} <span className="learn-muted">{currentWord.phonetic}</span></strong>
                  {currentWord.usages.length > 0 && <p>{currentWord.usages.join(' · ')}</p>}
                  {everydayWord && currentWord.usageNote && <p><strong>使用要点：</strong>{currentWord.usageNote}</p>}
                  {currentWord.detailLevel === 'reference' && <p className="learn-muted">速查词条 · 仅词义与源音标</p>}
                  <button type="button" className="btn btn-sm" onClick={() => void pronunciationEngine.playWord(currentWord.term, 'daily-word', speed, currentWord.audioUrl)}><Volume2 size={15} /> 听单词</button>
                  {example && <button type="button" className="btn btn-sm" onClick={() => void pronunciationEngine.playSentence(example.en, 'daily-example', speed)}><Volume2 size={15} /> 听整句</button>}
                  {everydayWord && currentWord.examples.length > 1 && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => {
                    pronunciationEngine.stop();
                    setExampleIndex(index => (index + 1) % currentWord.examples.length);
                    setWordDraft('');
                    setHintUsed(false);
                    setShowHint(false);
                    setRevealed(false);
                  }}>换个情景再表达</button>}
                </div>
                {everydayWord && example && <p className="learn-muted">试着换人、物品或时间，重新写一遍。</p>}
                <div className="learn-action-row">
                  <button type="button" className="btn" disabled={busy} onClick={() => void finishWord('new')}>不熟悉</button>
                  <button type="button" className="btn" disabled={busy} onClick={() => void finishWord('learning')}>还需强化</button>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void finishWord('mastered')}>{hintUsed ? '借助提示完成 · 明天复习' : everydayWord && example ? '能独立使用' : '已掌握'}</button>
                </div>
                <p className="learn-muted">自评后加入生词本。不熟悉的词 10 分钟后可在到期闪卡重练，还需强化的词明天复习。</p>
              </>
            ) : <button type="button" className="btn btn-primary learn-start" onClick={() => setRevealed(true)}>{everydayWord && example ? '我已尝试 · 对照表达' : '揭晓答案'}</button>}
            <button type="button" className="btn btn-ghost" disabled={busy}
              onClick={() => {
                if (onExcludeWord(currentWord.normalizedTerm, true)) {
                  setRevealed(false);
                  setError('');
                  pronunciationEngine.stop();
                }
              }}>不再学习此词 · 直接换下一词</button>
            <span className="learn-muted">停学词不会进入每日训练或闪卡复习，可在核心词库的「已停学」中恢复。</span>
          </div>
        ) : currentPhrase ? (
          <div className="learn-practice-card">
            <span className="learn-muted">沟通句式 · 尝试用英文表达</span><h2>{currentPhrase.intent}</h2><p>{currentPhrase.zhSummary}</p>
            {revealed ? (
              <>
                <div className="learn-feedback">
                  <strong>地道句式</strong><p className="learn-english">{currentPhrase.pattern}</p>
                  {currentPhrase.examples[0] && <><p className="learn-english">{currentPhrase.examples[0].en}</p><p>{currentPhrase.examples[0].zh}</p><button type="button" className="btn btn-sm" onClick={() => void pronunciationEngine.playSentence(currentPhrase.examples[0].en, 'daily-phrase', speed)}><Volume2 size={15} /> 听例句并跟读</button></>}
                  <p>{currentPhrase.whyItWorks.replace(/\*\*/g, '')}</p>
                  <p className="learn-muted">把例句中的人物、物品或时间换成自己的实际情况，再尝试表达。</p>
                </div>
                <div className="learn-action-row"><button type="button" className="btn" onClick={deferPhrase}>稍后再练</button><button type="button" className="btn btn-primary" onClick={finishPhrase}>可以表达了</button></div>
              </>
            ) : <button type="button" className="btn btn-primary learn-start" onClick={() => { setRevealed(true); setError(''); }}>查看地道表达</button>}
          </div>
        ) : null}
        <TrainingKeyHint><kbd>Enter</kbd> 揭晓 · 揭晓后 <kbd>Space</kbd> 朗读 · <kbd>{isWord ? '1/2/3' : '1/2'}</kbd> {isWord ? '自评熟练度' : '稍后练 / 可以表达'}</TrainingKeyHint>
        {resumeWarning && <p role="alert" className="learn-error">续学断点无法保存，已完成的学习记录不受影响。</p>}
        {historyPersistFailed && <p role="alert" className="learn-error">累计练习记录无法保存，刷新后可能丢失。</p>}
        {error && <p role="status" className="learn-muted">{error}</p>}
      </section>
    );
  }

  const sceneReviews = loadScenarioReviews();
  const sceneDueCount = orderedScenes(EVERYDAY_SCENARIOS, sceneReviews, localDay(), 'due').length;
  const sceneWeakCount = orderedScenes(EVERYDAY_SCENARIOS, sceneReviews, localDay(), 'weak').length;
  const sceneDescription = sceneDueCount ? `有 ${sceneDueCount} 个场景到期复习，优先完整练习，再巩固薄弱轮。` : sceneWeakCount ? `有 ${sceneWeakCount} 个场景含薄弱轮，可单独复练；也可开展完整训练。` : `${EVERYDAY_SCENARIOS.length} 个日常对话场景，先听后说，再举一反三。`;
  const tasks = [
    { id: 'words' as const, icon: Layers, title: '词汇主动表达', desc: dueCount ? '优先复习 ' + dueCount + ' 个到期生词，再按方向优先学习完整词卡。' : '读中文情景，写下英文，再换个条件表达。', count: wordCount, total: DAILY_WORD_GOAL, duration: '5–8 分钟' },
    { id: 'phrases' as const, icon: BookOpenCheck, title: track === 'everyday' ? '生活句式' : '沟通句式', desc: '先尝试英文表达，再对照自然句式与用法，替换条件举一反三。', count: phraseCount, total: DAILY_PHRASE_GOAL, duration: '3 分钟' },
    ...(track === 'professional'
      ? [{ id: 'meeting' as const, icon: MessagesSquare, title: '会议模拟', desc: '站会、HMI 技术讨论、需求变更或排障复盘。', count: practicalCount, total: 1, duration: '7 分钟' }]
      : [{ id: 'scene' as const, icon: MessagesSquare, title: '生活实战', desc: sceneDescription, count: practicalCount, total: 1, duration: '3–5 分钟' }]),
  ];
  return (
    <div className="learn-dashboard">
      <header className="learn-hero">
        <div className="learn-hero-copy">
          <span className="learn-date">{progress.date} · 今日学习</span>
          <h2>{doneTasks === 3 ? '今天的学习计划已完成' : '今天，试着用英语解决一件小事'}</h2>
          <p>约 15 分钟 · 主动回忆、自然句式、{track === 'professional' ? '工作会议' : track === 'mixed' ? '生活实战或工作会议' : '生活实战'}。</p>
          <div className="learn-action-row"><button className="btn btn-primary" disabled={!ready} onClick={()=>navigate('office')}>办公静学 · 阅读与写作</button></div>
          <progress className="learn-progress" aria-label="今日任务整体进度" value={doneTasks} max={3} />
          <span className="learn-muted">{doneTasks} / 3 项任务完成 · 进度保存在当前浏览器</span>
        </div>
        <div className="learn-hero-stat">
          <span>到期生词</span><strong>{ready ? dueCount : '…'}</strong>
          <button type="button" className="btn btn-sm" disabled={!ready} onClick={() => onQuickAction('review')}>完整闪卡复习</button>
        </div>
      </header>
      <ResumePanel checkpoints={listCheckpoints()} onResume={onResume} onDismiss={checkpoint => { setResumeWarning(!clearCheckpoint(checkpoint.kind)); refreshCheckpoints(v => v+1); }}/>
      {resumeWarning && <p role="alert" className="learn-error">无法更新续学断点。</p>}
      <div className="learn-title-row"><h3>今日训练</h3><button className="btn btn-sm" disabled={!ready} onClick={() => navigate('skills')}>听写与表达 · 错题复练</button></div>
      <div className="learn-task-grid">
        {tasks.map((task) => {
          const finished = task.count >= task.total;
          const TaskIcon = task.icon;
          return (
            <article className="learn-task" key={task.id}>
              <div className="learn-task-top"><span className="learn-task-icon"><TaskIcon size={22} /></span><span className="learn-muted">{task.duration}</span></div>
              <h3>{progress.written?.length && (task.id==='meeting'||task.id==='scene') ? '书面实战' : task.title}</h3><p>{progress.written?.length && (task.id==='meeting'||task.id==='scene') ? '已用文字练习完成今日实战，还可以自由选练其他场景。' : task.desc}</p>
              {(task.id==='meeting'||task.id==='scene') && <button className="btn btn-sm" disabled={!ready} onClick={()=>navigate('office')}>{progress.written?.length ? '已用书面练习完成 · 继续' : '改做书面练习'}</button>}
              <div className="learn-task-progress"><span>{task.count} / {task.total} {task.id === 'words' ? '个词' : task.id === 'phrases' ? '条句式' : '场实战'}</span>{finished && <span className="learn-done"><CheckCircle2 size={14} /> 已完成</span>}</div>
              <progress aria-label={task.title + '进度'} className="learn-progress" value={task.count} max={task.total} />
              <button type="button" className={'btn ' + (finished ? '' : 'btn-primary')} disabled={(!ready || finished) && (task.id === 'words' || task.id === 'phrases')} onClick={() => navigate(task.id)}>
                {finished ? (task.id === 'meeting' || task.id === 'scene' ? (progress.written?.length ? '选练' + task.title : '再练一场') : '今日已完成') : task.count > 0 ? '继续训练' : '开始训练'}
              </button>
            </article>
          );
        })}
      </div>
      <details className="daily-plan-settings"><summary>学习计划与词卡覆盖</summary>
      <div className="learn-track" role="group" aria-label="选择新词学习方向">
        <div><strong>学习方向</strong><p className="learn-muted">到期生词优先；新词先练尚未完成过的完整词卡。句式和实战随方向调整。</p></div>
        <div className="learn-track-buttons">
          {([['everyday', '日常英语'], ['professional', '专业英语'], ['mixed', '双轨混合']] as const).map(([value, label]) => (
            <button type="button" key={value} className={'btn ' + (track === value ? 'btn-primary' : '')} aria-pressed={track === value} onClick={() => setTrack(value)}>{label}</button>
          ))}
        </div>
      </div>
      {track !== 'professional' && <section className="learn-coverage">
        <div className="learn-coverage-heading">
          <div><h3>完整日常词卡 · 练习覆盖</h3><p className="learn-muted">仅统计本版起在今日学习中完成的词卡（不含停学词），不是掌握率。</p></div>
          <strong>{ready ? coverage.practiced + ' / ' + coverage.total : '…'}</strong>
        </div>
        <progress className="learn-progress" aria-label="日常词卡练习覆盖" value={coverage.practiced} max={Math.max(1, coverage.total)} />
        <div className="learn-priority">
          <div><strong>新词优先顺序</strong><p className="learn-muted">先复习到期词，再按下列偏好安排未练完整词卡；核心优先约每两词搭配一个生活场景词。</p></div>
          <div className="learn-track-buttons" role="group" aria-label="日常新词优先顺序">
            {([['core', '核心优先'], ['balanced', '均衡轮换'], ['scene', '场景优先']] as const).map(([value, label]) => (
              <button key={value} type="button" className={'btn btn-sm ' + (priority === value ? 'btn-primary' : '')} aria-pressed={priority === value} onClick={() => setPriority(value)}>{label}</button>
            ))}
          </div>
        </div>
      </section>}
      </details>
      {preferences.quickOrder.some(id => !preferences.hiddenQuick.includes(id)) && <>
        <div className="learn-title-row"><h3>更多练习</h3></div>
        <div className="learn-quick-grid">
          {preferences.quickOrder.filter(id => !preferences.hiddenQuick.includes(id)).map(id => {
            const quick: Record<QuickEntry, {icon: typeof ArrowLeftRight; title: string; desc: string; action: () => void}> = {
              contrast: { icon: ArrowLeftRight, title: '近义词辨析', desc: '情境选词与薄弱项复练', action: () => onQuickAction('contrast') },
              extra: { icon: MessagesSquare, title: track === 'professional' ? '生活实战' : '工作会议模拟', desc: track === 'professional' ? '日常对话情境' : '离线引导或 AI 自适应', action: () => navigate(track === 'professional' ? 'scene' : 'meeting') },
              lookup: { icon: Search, title: '快速查词', desc: '支持 / 快捷键', action: () => onQuickAction('lookup') },
              polish: { icon: Sparkles, title: 'AI 表达润色', desc: 'Slack、会议或邮件', action: () => onQuickAction('polish') },
              emails: { icon: Mail, title: '邮件往来', desc: '实用表达模板', action: () => onQuickAction('emails') },
            };
            const item = quick[id];
            return <button key={id} type="button" onClick={item.action}><item.icon size={20}/><span>{item.title}<small>{item.desc}</small></span></button>;
          })}
        </div>
      </>}
      {historyPersistFailed && <p role="alert" className="learn-error">累计练习记录无法保存，刷新后可能丢失。</p>}
      {persistFailed && <p role="alert" className="learn-error">无法保存今日进度。本次仍可练习，但刷新后进度可能丢失。</p>}
    </div>
  );
}
