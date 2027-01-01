import { ArrowRight, BookOpen, CalendarDays, RotateCcw } from 'lucide-react';
import { type WordEntry } from '../types/vocabulary';
import { DAILY_PHRASE_GOAL, DAILY_WORD_GOAL, loadDailyProgress, loadWordPracticeHistory, localDay, wordPracticeCoverage } from '../utils/dailyLearning';
import { loadScenarioReviews, orderedScenes } from '../utils/scenarioReview';
import { loadContrastState, orderedContrastGroups } from '../utils/contrastTraining';
import { EVERYDAY_SCENARIOS } from '../data/everydayScenarios';
import { WORD_CONTRASTS } from '../data/wordContrasts';
export function LearningRecordsView({ entries, excluded, dueCount, ready, onNavigate }: {
  entries: WordEntry[]; excluded: ReadonlySet<string>; dueCount: number; ready: boolean;
  onNavigate: (tab: 'daily' | 'contrast' | 'scene' | 'review') => void;
}) {
  const today = localDay(), daily = loadDailyProgress(today), coverage = wordPracticeCoverage(entries, loadWordPracticeHistory());
  const scenes = loadScenarioReviews(), contrasts = loadContrastState();
  const dueScenes = orderedScenes(EVERYDAY_SCENARIOS, scenes, today, 'due').length;
  const weakScenes = orderedScenes(EVERYDAY_SCENARIOS, scenes, today, 'weak').length;
  const dueContrasts = orderedContrastGroups(WORD_CONTRASTS, contrasts, today, excluded, 'due').length;
  const weakContrasts = orderedContrastGroups(WORD_CONTRASTS, contrasts, today, excluded, 'weak').length;
  return <section className="learn-dashboard records-page">
    <header className="learn-hero"><div className="learn-hero-copy"><span className="learn-date">{today}</span><h2>学习记录</h2><p>看清已完成的训练，以及接下来值得巩固的内容。</p></div><button className="btn" type="button" onClick={() => onNavigate('daily')}>回到今日学习 <ArrowRight size={15}/></button></header>
    <div className="records-grid">
      <article className="record-block"><h3><CalendarDays size={19}/> 今日完成</h3>
        {([['词汇主动表达',daily.words.length,DAILY_WORD_GOAL],['句式表达',daily.phrases.length,DAILY_PHRASE_GOAL],['书面实战',daily.written?.length ?? 0,1],['完整生活实战', daily.scenarios.length,1],['完整会议模拟', daily.meetings.length,1]] as const).map(([label,count,total]) => <div key={label}><div className="record-progress-heading"><span>{label}</span><strong>{count} / {total}</strong></div><progress aria-label={label} className="learn-progress" value={Math.min(count,total)} max={total}/></div>)}
      </article>
      <article className="record-block"><h3><BookOpen size={19}/> 日常词卡覆盖</h3>
        <div className="record-big">{ready ? coverage.practiced + ' / ' + coverage.total : '…'}</div>
        <progress className="learn-progress" aria-label="完整日常词卡覆盖" value={coverage.practiced} max={Math.max(1,coverage.total)}/>
        <p className="learn-muted">至少完成过一次主动练习的完整日常词卡，不等于掌握；不含已停学词。</p>
        <button className="btn btn-sm" type="button" onClick={() => onNavigate('daily')}>继续主动表达 <ArrowRight size={14}/></button>
      </article>
    </div>
    <article className="record-block"><h3><RotateCcw size={19}/> 待巩固</h3>
      {([{title:'生词闪卡',detail:ready ? dueCount + ' 个到期词' : '加载中…',tab:'review'}, {title:'近义词辨析',detail:dueContrasts+' 组到期 · '+weakContrasts+' 组有薄弱项',tab:'contrast'}, {title:'生活实战',detail:dueScenes+' 场到期 · '+weakScenes+' 场有薄弱轮',tab:'scene'}] as const).map(item => <div className="record-review-row" key={item.tab}><div><strong>{item.title}</strong><p className="learn-muted">{item.detail}</p></div><button className="btn btn-sm" type="button" onClick={() => onNavigate(item.tab)}>进入 <ArrowRight size={14}/></button></div>)}
    </article>
    <p className="learn-muted">词卡覆盖和专项复习可通过 JSON 同步。自由表达的薄弱项来自自评，不代表系统自动评分。</p>
  </section>;
}
