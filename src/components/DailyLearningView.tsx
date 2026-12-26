import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpenCheck, CheckCircle2, Layers, Mail, MessagesSquare, Search, Sparkles, Volume2 } from 'lucide-react';
import type { CommunicationPattern } from '../types/phrases';
import { CATEGORY_META, isEverydayCategory, type MasteryStatus, type SavedWordRecord, type WordEntry } from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { makeClozeSentence } from '../utils/highlightTerm';
import { DAILY_PHRASE_GOAL, DAILY_WORD_GOAL, dailyPhraseQueue, dailyWordQueue, loadDailyProgress, localDay, persistDailyProgress, recordDailyCompletion, type LearningTrack } from '../utils/dailyLearning';
import { MeetingPracticeView } from './MeetingPracticeView';
import './DailyLearningView.css';

type Mode = 'overview' | 'words' | 'phrases' | 'meeting';
export type DailyQuickAction = 'lookup' | 'polish' | 'emails' | 'review';
interface Props {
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

export function DailyLearningView({ entries, savedWords, patterns, savedPhraseIds, speed, dueCount, ready, onMarkSavedMastery, onEnsureBookmarkedAndMark, onExcludeWord, onQuickAction, onOpenSettings }: Props) {
  const [progress, setProgress] = useState(loadDailyProgress);
  const [track, setTrack] = useState<LearningTrack>(() => {
    try {
      const value = localStorage.getItem('enlearn_learning_track');
      return value === 'professional' || value === 'mixed' ? value : 'everyday';
    } catch { return 'everyday'; }
  });
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    try { localStorage.setItem('enlearn_learning_track', track); } catch { /* optional preference */ }
  }, [track]);
  const [mode, setMode] = useState<Mode>('overview');
  const [revealed, setRevealed] = useState(false);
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

  const words = useMemo(() => dailyWordQueue(entries, savedWords, progress, undefined, track), [entries, savedWords, progress, track]);
  const phrases = useMemo(() => dailyPhraseQueue(patterns, savedPhraseIds, progress), [patterns, savedPhraseIds, progress]);
  const currentWord = words[0];
  const currentPhrase = phrases.find((item) => !deferred.includes(item.id)) ?? phrases[0];
  const wordCount = Math.min(progress.words.length, DAILY_WORD_GOAL);
  const phraseCount = Math.min(progress.phrases.length, DAILY_PHRASE_GOAL);
  const meetingCount = progress.meetings.length > 0 ? 1 : 0;
  const doneTasks = Number(wordCount >= DAILY_WORD_GOAL) + Number(phraseCount >= DAILY_PHRASE_GOAL) + meetingCount;

  function record(kind: 'words' | 'phrases' | 'meetings', id: string) {
    setProgress((prev) => recordDailyCompletion(prev.date === localDay() ? prev : loadDailyProgress(), kind, id));
  }

  function navigate(next: Mode) {
    pronunciationEngine.stop();
    setMode(next);
    setRevealed(false);
    setError('');
  }

  async function finishWord(status: MasteryStatus) {
    if (!currentWord || busy) return;
    const entry = currentWord;
    setBusy(true);
    setError('');
    try {
      if (savedWords.some((record) => record.normalizedTerm === entry.normalizedTerm)) {
        await onMarkSavedMastery(entry.normalizedTerm, status);
      } else if (status !== 'mastered') {
        await onEnsureBookmarkedAndMark(entry, status);
      }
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

  if (mode === 'meeting') return <MeetingPracticeView speed={speed} onComplete={(id) => record('meetings', id)} onBack={() => navigate('overview')} onOpenSettings={onOpenSettings} />;

  if (mode !== 'overview') {
    const isWord = mode === 'words';
    const example = currentWord?.examples[0];
    const cloze = currentWord && example ? makeClozeSentence(example.en, currentWord.term) : null;
    const finished = isWord ? !currentWord : !currentPhrase;
    return (
      <section className="learn-session" data-focus={focus ? "true" : "false"}>
        <div className="learn-session-top">
          <button className="btn btn-sm btn-ghost" type="button" disabled={busy} onClick={() => navigate('overview')}><ArrowLeft size={16} /> 返回今日学习</button>
          <button className="btn btn-sm" type="button" aria-pressed={focus} onClick={() => setFocus(v => !v)}>{focus ? '退出专注' : '专注模式'}</button>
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
            <span className="learn-muted">{CATEGORY_META[currentWord.category]?.label} · 先想再揭晓</span>
            <h2>{isEverydayCategory(currentWord.category) ? currentWord.generalMeaning : currentWord.techMeaning}</h2>
            {example && <p className="learn-question-en">{revealed ? example.en : cloze?.matched ? cloze.masked : example.zh}</p>}
            {revealed ? (
              <>
                <div className="learn-feedback"><strong className="learn-english">{currentWord.term} <span className="learn-muted">{currentWord.phonetic}</span></strong>
                  {currentWord.usages.length > 0 && <p>{currentWord.usages.join(' · ')}</p>}
                  {currentWord.detailLevel === 'reference' && <p className="learn-muted">速查词条 · 仅词义与源音标</p>}
                  <button type="button" className="btn btn-sm" onClick={() => void pronunciationEngine.playWord(currentWord.term, 'daily-word', speed, currentWord.audioUrl)}><Volume2 size={15} /> 听单词</button>
                  {example && <button type="button" className="btn btn-sm" onClick={() => void pronunciationEngine.playSentence(example.en, 'daily-example', speed)}><Volume2 size={15} /> 听整句</button>}
                </div>
                <div className="learn-action-row">
                  <button type="button" className="btn" disabled={busy} onClick={() => void finishWord('new')}>不熟悉</button>
                  <button type="button" className="btn" disabled={busy} onClick={() => void finishWord('learning')}>还需强化</button>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void finishWord('mastered')}>已掌握</button>
                </div>
                <p className="learn-muted">复习已收藏词会更新 SRS；不熟悉的新词会进入生词本。</p>
              </>
            ) : <button type="button" className="btn btn-primary learn-start" onClick={() => setRevealed(true)}>揭晓答案</button>}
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
                  {currentPhrase.examples[0] && <><p>{currentPhrase.examples[0].en}</p><button type="button" className="btn btn-sm" onClick={() => void pronunciationEngine.playSentence(currentPhrase.examples[0].en, 'daily-phrase', speed)}><Volume2 size={15} /> 听例句</button></>}
                  <p>{currentPhrase.whyItWorks.replace(/\*\*/g, '')}</p>
                </div>
                <div className="learn-action-row"><button type="button" className="btn" onClick={deferPhrase}>稍后再练</button><button type="button" className="btn btn-primary" onClick={finishPhrase}>可以表达了</button></div>
              </>
            ) : <button type="button" className="btn btn-primary learn-start" onClick={() => { setRevealed(true); setError(''); }}>查看地道表达</button>}
          </div>
        ) : null}
        {error && <p role="status" className="learn-muted">{error}</p>}
      </section>
    );
  }

  const tasks = [
    { id: 'words' as const, icon: Layers, title: '词汇回忆', desc: dueCount ? '优先复习 ' + dueCount + ' 个到期生词，再按所选方向学习新词。' : '按所选方向回忆高频词，陌生词自动进入生词本。', count: wordCount, total: DAILY_WORD_GOAL, duration: '5 分钟' },
    { id: 'phrases' as const, icon: BookOpenCheck, title: '沟通句式', desc: '先尝试英文表达，再对照自然句式与用法。', count: phraseCount, total: DAILY_PHRASE_GOAL, duration: '3 分钟' },
    { id: 'meeting' as const, icon: MessagesSquare, title: '会议模拟', desc: '站会、HMI 技术讨论、需求变更或排障复盘。', count: meetingCount, total: 1, duration: '7 分钟' },
  ];
  return (
    <div className="learn-dashboard">
      <header className="learn-hero">
        <div className="learn-hero-copy">
          <span className="learn-date">{progress.date} · 今日学习</span>
          <h2>{doneTasks === 3 ? '今天的学习计划已完成' : '把学过的英语，变成开口表达的能力'}</h2>
          <p>每天约 15 分钟，积累日常或专业词汇，练习工作句式，再完成一场会议模拟。</p>
          <progress className="learn-progress" aria-label="今日任务整体进度" value={doneTasks} max={3} />
          <span className="learn-muted">{doneTasks} / 3 项任务完成 · 进度保存在当前浏览器</span>
        </div>
        <div className="learn-hero-stat">
          <span>到期生词</span><strong>{ready ? dueCount : '…'}</strong>
          <button type="button" className="btn btn-sm" disabled={!ready} onClick={() => onQuickAction('review')}>完整闪卡复习</button>
        </div>
      </header>
      <div className="learn-track" role="group" aria-label="选择新词学习方向">
        <div><strong>词汇学习方向</strong><p className="learn-muted">到期生词仍优先复习，后续新词按方向安排。</p></div>
        <div className="learn-track-buttons">
          {([['everyday', '日常英语'], ['professional', '专业英语'], ['mixed', '双轨混合']] as const).map(([value, label]) => (
            <button type="button" key={value} className={'btn ' + (track === value ? 'btn-primary' : '')} aria-pressed={track === value} onClick={() => setTrack(value)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="learn-title-row"><h3>今日训练</h3><span className="learn-muted">建议按顺序进行，也可自由选择</span></div>
      <div className="learn-task-grid">
        {tasks.map((task) => {
          const finished = task.count >= task.total;
          const TaskIcon = task.icon;
          return (
            <article className="learn-task" key={task.id}>
              <div className="learn-task-top"><span className="learn-task-icon"><TaskIcon size={22} /></span><span className="learn-muted">{task.duration}</span></div>
              <h3>{task.title}</h3><p>{task.desc}</p>
              <div className="learn-task-progress"><span>{task.count} / {task.total} {task.id === 'words' ? '个词' : task.id === 'phrases' ? '条句式' : '场会议'}</span>{finished && <span className="learn-done"><CheckCircle2 size={14} /> 已完成</span>}</div>
              <progress aria-label={task.title + '进度'} className="learn-progress" value={task.count} max={task.total} />
              <button type="button" className={'btn ' + (finished ? '' : 'btn-primary')} disabled={(!ready && task.id !== 'meeting') || (finished && task.id !== 'meeting')} onClick={() => navigate(task.id)}>
                {finished ? (task.id === 'meeting' ? '再练一场' : '今日已完成') : task.count > 0 ? '继续训练' : '开始训练'}
              </button>
            </article>
          );
        })}
      </div>
      <h3 className="learn-quick-title">工作快捷入口</h3>
      <div className="learn-quick-grid">
        <button type="button" onClick={() => onQuickAction('lookup')}><Search size={20} /><span>快速查词<small>支持 / 快捷键</small></span></button>
        <button type="button" onClick={() => onQuickAction('polish')}><Sparkles size={20} /><span>AI 表达润色<small>Slack、会议或邮件</small></span></button>
        <button type="button" onClick={() => onQuickAction('emails')}><Mail size={20} /><span>邮件往来<small>实战模板</small></span></button>
      </div>
      {persistFailed && <p role="alert" className="learn-error">无法保存今日进度。本次仍可练习，但刷新后进度可能丢失。</p>}
    </div>
  );
}
