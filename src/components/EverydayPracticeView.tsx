import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Headphones, MessagesSquare, Volume2 } from 'lucide-react';
import { EVERYDAY_SCENARIOS } from '../data/everydayScenarios';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';

interface Props {
  speed: PlaybackSpeed;
  completedIds: string[];
  onComplete: (id: string) => void;
  onBack: () => void;
}
type Result = { draft: string; confident: boolean };

export function EverydayPracticeView({ speed, completedIds, onComplete, onBack }: Props) {
  const [scenarioId, setScenarioId] = useState(EVERYDAY_SCENARIOS.find(item => !completedIds.includes(item.id))?.id ?? EVERYDAY_SCENARIOS[0].id);
  const [started, setStarted] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [draft, setDraft] = useState('');
  const [transcript, setTranscript] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const activeAudio = useActiveAudio();
  const scenario = EVERYDAY_SCENARIOS.find(item => item.id === scenarioId) ?? EVERYDAY_SCENARIOS[0];
  const current = scenario.turns[results.length];
  const complete = !current;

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
  function start() {
    resetTurn();
    setResults([]);
    setStarted(true);
  }
  function finishTurn(confident: boolean) {
    if (!current || !revealed) return;
    const next = [...results, { draft: draft.trim(), confident }];
    setResults(next);
    resetTurn();
    if (next.length === scenario.turns.length) onComplete(scenario.id);
  }

  return <section className="learn-session everyday-session">
    <div className="learn-session-top">
      <button type="button" className="btn btn-sm btn-ghost" onClick={onBack}><ArrowLeft size={16} /> 返回今日学习</button>
      <span className="learn-muted">生活实战 · 离线引导</span>
    </div>
    {!started ? <>
      <div className="learn-section-intro">
        <h2>把生活里的真实需求说出来</h2>
        <p>先听对方说什么，按中文任务开口回答，再对照参考表达、跟读，并换一个条件重新说。无需 API，不自动评分。</p>
      </div>
      <div className="learn-scenario-grid">
        {EVERYDAY_SCENARIOS.map(item => <button key={item.id} type="button" aria-pressed={scenarioId === item.id} className={'learn-scenario ' + (scenarioId === item.id ? 'selected' : '')} onClick={() => setScenarioId(item.id)}>
          <div className="everyday-scene-card-head"><MessagesSquare size={20}/>{completedIds.includes(item.id) && <span className="learn-done"><CheckCircle2 size={14}/> 今日已练</span>}</div>
          <strong>{item.title}</strong><span>{item.situation}</span>
        </button>)}
      </div>
      <div className="learn-brief"><strong>本场景：{scenario.title}</strong><p>{scenario.turns.length} 轮 · 对话方：{scenario.role} · 约 3–5 分钟</p></div>
      <button type="button" className="btn btn-primary learn-start" onClick={start}>开始生活实战</button>
    </> : <>
      <div className="learn-meeting-head">
        <div><span className="learn-muted">{scenario.role} · {scenario.title}</span><h2>{complete ? '场景练习完成' : '第 ' + (results.length + 1) + ' 轮'}</h2></div>
        <span className="learn-count">{results.length} / {scenario.turns.length}</span>
      </div>
      <progress className="learn-progress" aria-label="生活实战进度" value={results.length} max={scenario.turns.length}/>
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
      {complete && <div className="learn-completed">
        <CheckCircle2 size={28}/><h3>{scenario.title} · 三轮完成</h3>
        <p>独立表达自评：{results.filter(r => r.confident).length} / {results.length} 轮。今日完成状态已记录在本机。</p>
        {scenario.turns.map((turn, i) => <details key={i} className="everyday-recap"><summary>第 {i + 1} 轮 · {results[i].confident ? '能独立表达' : '还需练习'}</summary>
          <p>{turn.goal}</p>{results[i].draft && <p className="learn-answer">我的回答：{results[i].draft}</p>}
          <p className="learn-english">{turn.sample}</p><p>{turn.sampleZh}</p><p>{turn.tip}</p>
          <button type="button" className="btn btn-sm" onClick={() => play(turn.sample, 'everyday-recap-' + i)}><Volume2 size={15}/> {activeAudio === 'everyday-recap-' + i ? '停止' : '复听'}</button>
        </details>)}
        <div className="learn-action-row"><button type="button" className="btn btn-primary" onClick={onBack}>返回今日学习</button><button type="button" className="btn" onClick={() => { resetTurn(); setStarted(false); setResults([]); }}>选择其他场景</button></div>
      </div>}
    </>}
  </section>;
}

