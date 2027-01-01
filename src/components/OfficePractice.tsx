import { useMemo, useState } from 'react';
import type { WordEntry, SavedWordRecord } from '../types/vocabulary';
import type { PolishResult } from '../types/polish';
import { polishExpressionWithDeepSeek } from '../services/deepseek';
import { recordLocalDataChange } from '../services/storage';
import { wordLookupMatches, lookupKey } from '../utils/wordLookup';
import { gapPlan, readingParts, sample, selection, threads } from '../utils/office';
import { completeScenarioReview, loadScenarioReviews, persistScenarioReviews } from '../utils/scenarioReview';
import { localDay } from '../utils/dailyLearning';
import './OfficePractice.css';

export interface OfficeData {
  dictionary: WordEntry[];
  excluded: ReadonlySet<string>;
  saved: SavedWordRecord[];
  enroll: (entry: WordEntry) => Promise<boolean>;
}
type Props = OfficeData & { back: () => void; complete: (id: string) => void };
const tabs = ['阅读查词','搭配填空','消息实战','写作纠错'];

export function OfficePractice(props: Props) {
  const [tab, setTab] = useState(0);
  return <section className="learn-session office">
    <div className="learn-session-top"><button className="btn btn-sm" onClick={props.back}>← 今日学习</button>
      <span className="learn-muted">完成一组填空或消息实战可计入今日实战</span></div>
    <div className="learn-action-row">{tabs.map((name,i) => <button key={name} aria-pressed={tab===i}
      className={tab===i ? 'btn btn-primary' : 'btn'} onClick={() => setTab(i)}>{name}</button>)}</div>
    <div hidden={tab!==0}><Reader {...props}/></div>
    <div hidden={tab!==1}><Gaps {...props}/></div>
    <div hidden={tab!==2}><Messages complete={props.complete}/></div>
    <div hidden={tab!==3}><Writer/></div>
  </section>;
}

function Reader({dictionary,saved,enroll,excluded}: OfficeData) {
  const [text,setText] = useState(sample);
  const [query,setQuery] = useState('extend');
  const [pending,setPending] = useState(false);
  const [notice,setNotice] = useState('');
  const progress = useMemo(() => new Map(saved.map(w=>[w.normalizedTerm,w.masteryStatus])),[saved]);
  const parts = useMemo(() => readingParts(text),[text]);
  const matches = useMemo(() => wordLookupMatches(dictionary,query,6),[dictionary,query]);
  const entry = matches[0];
  function select(s:string) { setNotice(''); setQuery(selection(s)); }
  async function join(item: WordEntry) {
    setPending(true);
    const ok = await enroll(item);
    setPending(false);
    setNotice(ok ? item.term + ' 已加入复习' : '加入失败，请检查本地存储。');
  }
  return <div className="office-grid">
    <article className="learn-task">
      <h3>读一段英文</h3>
      <p>点词或划选短语查本地词库。实线标出学习中的词，虚线标出已掌握的词。</p>
      <textarea autoComplete="off" spellCheck={false} aria-label="阅读原文" maxLength={6000} placeholder="在这里粘贴英文，最多 6000 个字符" rows={4}
        value={text} onChange={e=>{setText(e.target.value);select('');}}/>
      <div className="learn-action-row"><button className="btn btn-sm" onClick={()=>{setText('');select('');}}>清空</button>
        <button className="btn btn-sm" onClick={()=>{setText(sample);select('extend');}}>载入示例</button></div>
      <div className="office-copy" lang="en" onPointerUp={e=>{
        const range = window.getSelection();
        if (range && !range.isCollapsed && e.currentTarget.contains(range.anchorNode) && e.currentTarget.contains(range.focusNode)) select(range.toString());
      }}>{parts.map((part,i) => {
        if (i%2===0) return part;
        const key = lookupKey(part);
        return <button key={i} className="office-token" data-state={progress.get(key)} aria-pressed={key===lookupKey(query)}
          onClick={e=>{if (!e.detail || !window.getSelection()?.toString().trim()) select(part);}}>{part}</button>;
      })}</div>
      <p>原文仅在本页使用，返回今日学习后清空。</p>
    </article>
    <aside className="learn-task" aria-live="polite">
      <input aria-label="本地词典" value={query} maxLength={80} placeholder="输入单词或短语" onChange={e=>setQuery(e.target.value)}/>
      {!entry ? <p>{query.trim() ? '本地没有匹配，请尝试原形或缩短短语。' : '选中正文里的英文，在这里查看释义。'}</p> : <>
        {lookupKey(entry.term)!==lookupKey(query) && <p>未精确命中，以下是相关词条</p>}
        <h3>{entry.term} <span className="learn-muted">{entry.phonetic}</span></h3>
        <strong>{entry.generalMeaning}</strong>
        {entry.techMeaning!==entry.generalMeaning && <p>{entry.techMeaning}</p>}
        <p>{entry.usageNote}</p>
        {entry.examples[0] && <div>{entry.examples[0].en}<p>{entry.examples[0].zh}</p></div>}
        <button className="btn btn-primary" disabled={pending || progress.has(entry.normalizedTerm)}
          onClick={()=>void join(entry)}>{excluded.has(entry.normalizedTerm) ? '恢复并加入学习' : progress.has(entry.normalizedTerm) ? '已在学习计划中' : '加入学习'}</button>
        <div className="learn-action-row">{matches.slice(1).map(w=><button className="btn btn-sm" key={w.normalizedTerm} onClick={()=>select(w.term)}>{w.term}</button>)}</div>
      </>}
      <span role="status">{notice}</span>
    </aside>
  </div>;
}

function saveAttempt(id:string, results:boolean[]) {
  try {
    if (!persistScenarioReviews(completeScenarioReview(loadScenarioReviews(),id,results,localDay()))) return false;
    recordLocalDataChange();
    return true;
  } catch { return false; }
}

function Gaps({excluded,complete}: Props) {
  const makePlan = () => gapPlan(loadScenarioReviews(),excluded,localDay());
  const [queue,setQueue] = useState(makePlan);
  const [index,setIndex] = useState(0);
  const [draft,setDraft] = useState('');
  const [open,setOpen] = useState(false);
  const [failed,setFailed] = useState(false);
  const [score,setScore] = useState(0);
  const q = queue[index];
  const correct = q && lookupKey(draft)===q.answer;
  function submit() {
    if (!open) {
      if (!saveAttempt(q.id,[correct])) setFailed(true);
      if (correct) setScore(score+1);
      setOpen(true);
      if (index===queue.length-1) complete('gaps');
    } else { setIndex(index+1); setDraft(''); setOpen(false); }
  }
  return <article className="learn-task">
    {failed && <p role="alert">错题记录未保存，请检查浏览器存储。</p>}
    {q ? <>
      <p>搭配填空 · {index+1} / {queue.length} · 优先练错题</p>
      <h2>{q.masked}</h2><p>{q.example.zh}</p>
      <form onSubmit={e=>{e.preventDefault();submit();}}>
        <input aria-label="填入英文单词" lang="en" autoComplete="off" spellCheck={false} placeholder="输入缺少的单词" value={draft} maxLength={60} readOnly={open} onChange={e=>setDraft(e.target.value)}/>
        {open && <div className="learn-feedback" role="status"><strong>{correct?'答对了':'目标搭配未命中，已安排复练'} · {q.usage}</strong>
          <p>{q.example.en}</p><p>{q.tip}</p></div>}
        <button className="btn btn-primary">{open ? index+1===queue.length?'本轮结果':'下一题' : draft.trim()?'核对答案':'想不起来，查看答案'}</button>
      </form>
    </> : queue.length ? <><h3>本轮答对 {score} / {queue.length}</h3>
      <button className="btn" onClick={()=>{setQueue(makePlan());setIndex(0);setScore(0);}}>再练一组</button></> : <p>相关词均已停学，可在词库中恢复。</p>}
  </article>;
}

function Messages({complete}: Pick<Props,'complete'>) {
  const [topic,setTopic] = useState(() => {
    const reviews = loadScenarioReviews();
    const priority = (id:string) => {
      const r = reviews['written-'+id];
      return !r ? '1' : (r.results[0] ? '2' : '0') + r.lastDay;
    };
    return threads.indexOf([...threads].sort((a,b)=>priority(a.id).localeCompare(priority(b.id)))[0]);
  });
  const [sent,setSent] = useState<string[]>([]);
  const [draft,setDraft] = useState('');
  const [failed,setFailed] = useState(false);
  const thread = threads[topic];
  const turn = thread.turns[sent.length];
  function switchTo(i:number) { setTopic(i);setSent([]);setDraft(''); }
  return <article className="learn-task">
    <div className="learn-action-row">{threads.map((s,i)=><button className={topic===i?'btn btn-primary':'btn'} key={s.id}
      disabled={!!sent.length || !!draft} onClick={()=>switchTo(i)}>{s.title}</button>)}</div>
    <p>模拟消息 · 每轮先写回复，再核对参考表达。不会发送消息或保存原文。</p>
    {sent.map((s,i)=><div className="learn-feedback" key={i}><strong>{thread.turns[i][0]}</strong><p>我的回复 · {s}</p>
      <div>参考 · {thread.turns[i][2]}</div><p>{thread.turns[i][3]}</p></div>)}
    {turn ? <><h3>{turn[0]}</h3><p>{turn[1]}</p>
      <textarea aria-label="英文回复" rows={3} maxLength={600} value={draft} onChange={e=>setDraft(e.target.value)}/>
      <div className="learn-action-row"><button className="btn btn-primary" disabled={!/[A-Za-z]/.test(draft)} onClick={()=>{
        setSent([...sent,draft.trim()]);setDraft('');

      }}>提交并对照</button><button className="btn" onClick={()=>switchTo(topic)}>重新开始</button></div></>
      : <><h3>三轮已完成 · 自评后计入今日实战</h3>
        <div className="learn-action-row">{[false,true].map(pass=><button className="btn" key={String(pass)} onClick={()=>{
          const ok = saveAttempt('written-'+thread.id,[pass]);
          setFailed(!ok);
          complete(thread.id);
          if (ok) switchTo((topic+1)%threads.length);
        }}>{pass?'能独立写出':'还需练习'}</button>)}</div></>}
    {failed && <p role="alert">自评未保存，请检查浏览器存储。</p>}
  </article>;
}

function Writer() {
  const [draft,setDraft] = useState('');
  const [result,setResult] = useState<PolishResult>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function check() {
    setBusy(true);setError('');setResult(undefined);
    try {setResult(await polishExpressionWithDeepSeek(draft,'slack',true));}
    catch {setError('批改未完成，请检查 DeepSeek 设置和网络后重试。');}
    finally {setBusy(false);}
  }
  return <article className="learn-task">
    <h3>这句话怎么写？</h3>
    <p>写英文看修改理由，或写中文找自然表达。点击批改会把本框内容发送给配置的 DeepSeek 服务，请勿输入公司机密。</p>
    <textarea autoComplete="off" spellCheck={false} rows={5} aria-label="写作草稿" placeholder="例如 I look forward to hear from you." maxLength={1600} disabled={busy}
      value={draft} onChange={e=>{setDraft(e.target.value);setResult(undefined);setError('');}}/>
    <div className="learn-action-row"><button className="btn btn-primary" disabled={busy || !draft.trim()} onClick={()=>void check()}>{busy?'批改中…':'发送给 DeepSeek 批改'}</button>
      <button className="btn" disabled={busy} onClick={()=>{setResult(undefined);setDraft('');setError('');}}>清空</button></div>
    {error && <p role="alert">{error}</p>}
    {result && <><strong>{result.diagnosis}</strong>{result.variants.map((v,i)=><div key={i} className="learn-feedback">
      <p>{v.label}</p><h3>{v.en}</h3><p>{v.zhBackTranslation}</p><p>{v.reason}</p></div>)}</>}
  </article>;
}
