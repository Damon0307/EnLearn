import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mic, MessagesSquare, Volume2 } from 'lucide-react';
import { MEETING_SCENARIOS } from '../data/meetingScenarios';
import { requestMeetingFeedback } from '../services/meetingPractice';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { useTrainingFocus, useTrainingKeys } from '../hooks/useTrainingControls';
import { FocusToggle, TrainingKeyHint } from './TrainingControls';
import { MEETING_TURN_LIMIT, type MeetingFeedback, type MeetingTurn } from '../utils/meetingCoach';

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

type PracticeMode = 'offline' | 'ai';
type CompletedTurn = MeetingTurn & MeetingFeedback & { mode: PracticeMode };

interface Props {
  speed: PlaybackSpeed;
  onComplete: (scenarioId: string) => void;
  onBack: () => void;
  onOpenSettings: () => void;
}

export function MeetingPracticeView({ speed, onComplete, onBack, onOpenSettings }: Props) {
  const [scenarioId, setScenarioId] = useState(MEETING_SCENARIOS[0].id);
  const [mode, setMode] = useState<PracticeMode>('offline');
  const [started, setStarted] = useState(false);
  const [history, setHistory] = useState<CompletedTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [draft, setDraft] = useState('');
  const [showQuestion, setShowQuestion] = useState(false);
  const [pending, setPending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const [voiceNote, setVoiceNote] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const activeAudio = useActiveAudio();
  const scenario = MEETING_SCENARIOS.find((item) => item.id === scenarioId) ?? MEETING_SCENARIOS[0];
  const complete = history.length >= MEETING_TURN_LIMIT;
  const focus = useTrainingFocus(started && !complete);
  const currentPromptId = 'meeting-question-' + scenario.id + '-' + history.length;
  const SpeechRecognition = typeof window !== 'undefined' ?
    (window as RecognitionWindow).SpeechRecognition || (window as RecognitionWindow).webkitSpeechRecognition : undefined;

  useEffect(() => () => {
    requestRef.current?.abort();
    recognitionRef.current?.abort();
    pronunciationEngine.stop();
  }, []);

  function playQuestion(text: string, id: string) {
    void pronunciationEngine.playSentence(text, id, speed);
  }

  function startSession() {
    setStarted(true);
    focus.reset();
    setHistory([]);
    setQuestion(scenario.prompts[0].question);
    setShowQuestion(false);
    setDraft('');
    setError('');
    setVoiceNote('');
  }

  function startRecording() {
    if (!SpeechRecognition || pending) return;
    if (recording) { recognitionRef.current?.stop(); return; }
    pronunciationEngine.stop();
    setVoiceNote('');
    try {
      const recognizer = new SpeechRecognition();
      recognitionRef.current = recognizer;
      recognizer.lang = 'en-US';
      recognizer.interimResults = false;
      recognizer.continuous = false;
      recognizer.onresult = (event) => {
        const transcript = Array.from(event.results).map((item) => item[0]?.transcript ?? '').join(' ').trim();
        if (transcript) setDraft((prev) => (prev.trim() ? prev.trim() + ' ' + transcript : transcript).slice(0, 1500));
      };
      recognizer.onerror = () => {
        setVoiceNote('语音识别未能完成，请检查麦克风权限或直接输入英文。');
        setRecording(false);
      };
      recognizer.onend = () => { setRecording(false); recognitionRef.current = null; };
      recognizer.start();
      setRecording(true);
    } catch {
      setVoiceNote('当前浏览器无法启动语音识别，请直接输入英文。');
    }
  }

  async function submitAnswer() {
    const answer = draft.trim();
    if (!answer || pending || recording || complete || requestRef.current) return;
    setError('');
    const nextTurns = [...history.map(({ question, answer }) => ({ question, answer })), { question, answer }];
    const final = nextTurns.length === MEETING_TURN_LIMIT;
    const prompt = scenario.prompts[history.length];
    let feedback: MeetingFeedback;
    if (mode === 'ai') {
      const controller = new AbortController();
      requestRef.current = controller;
      setPending(true);
      try {
        feedback = await requestMeetingFeedback(scenario.id, nextTurns, controller.signal);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : '请求失败，请重试。');
        return;
      } finally {
        if (requestRef.current === controller) requestRef.current = null;
        if (!controller.signal.aborted) setPending(false);
      }
      if (controller.signal.aborted) return;
    } else {
      feedback = {
        feedback: question === prompt.question ? prompt.tip : '以下是本场景参考表达；离线模式不会自动判断你的回答。',
        betterAnswer: prompt.sample,
        nextQuestion: final ? '' : scenario.prompts[history.length + 1].question,
      };
    }
    setHistory([...history, { question, answer, ...feedback, mode }]);
    setDraft('');
    setShowQuestion(false);
    setVoiceNote('');
    setQuestion(feedback.nextQuestion);
    if (final) onComplete(scenario.id);
  }

  useTrainingKeys(started && !complete && !recording && !pending, key => {
    if (key === ' ' && question) { playQuestion(question,currentPromptId); return true; }
    return false;
  });
  return (
    <section className="learn-session" data-focus={focus.focus ? 'true' : 'false'}>
      <div className="learn-session-top">
        <button type="button" className="btn btn-sm btn-ghost" onClick={onBack}><ArrowLeft size={16} /> 返回今日学习</button>
        <span className="learn-muted">实战会议 · {MEETING_TURN_LIMIT} 轮</span>{started && !complete && <FocusToggle focus={focus.focus} toggle={focus.toggle}/>}
      </div>
      {started && !complete && <TrainingKeyHint><kbd>Space</kbd> 朗读对方的问题</TrainingKeyHint>}
      {!started ? (
        <>
          <div className="learn-section-intro">
            <h2>用英语参加一场真实场景的模拟会议</h2>
            <p>先听对方的问题，再开口回答。选择离线引导或 AI 自适应追问，7 分钟完成一场练习。</p>
          </div>
          <div className="learn-scenario-grid">
            {MEETING_SCENARIOS.map((item) => (
              <button type="button" key={item.id} aria-pressed={item.id === scenario.id}
                className={'learn-scenario ' + (item.id === scenario.id ? 'selected' : '')}
                onClick={() => setScenarioId(item.id)}>
                <MessagesSquare size={20} />
                <strong>{item.title}</strong>
                <span>{item.situation}</span>
              </button>
            ))}
          </div>
          <div className="learn-brief">
            <strong>表达目标</strong><p>{scenario.goal}</p>
          </div>
          <div className="learn-mode-grid" role="group" aria-label="选择会议模式">
            <button type="button" aria-pressed={mode === 'offline'} className={'learn-mode ' + (mode === 'offline' ? 'selected' : '')} onClick={() => setMode('offline')}>
              <strong>离线引导</strong><span>预设三轮问题及参考表达，无需 API。</span>
            </button>
            <button type="button" aria-pressed={mode === 'ai'} className={'learn-mode ' + (mode === 'ai' ? 'selected' : '')} onClick={() => setMode('ai')}>
              <strong>AI 自适应对话</strong><span>DeepSeek 根据你的回答继续追问，并提供表达改进建议。</span>
            </button>
          </div>
          {mode === 'ai' && <p className="learn-muted">回答文本将发送到已配置的 AI 服务。请使用虚构项目，不输入公司机密、客户或同事个人信息。<button type="button" className="learn-text-button" onClick={onOpenSettings}>API 设置</button></p>}
          <button type="button" className="btn btn-primary learn-start" onClick={startSession}>进入会议</button>
        </>
      ) : (
        <>
          <div className="learn-meeting-head">
            <div><span className="learn-muted">{mode === 'ai' ? 'AI 自适应' : '离线引导'}</span><h2>{scenario.title}</h2><p>{scenario.role} · {scenario.goal}</p></div>
            <span className="learn-count">{history.length} / {MEETING_TURN_LIMIT} 轮</span>
          </div>
          <progress className="learn-progress" aria-label="会议进度" value={history.length} max={MEETING_TURN_LIMIT} />
          {history.map((turn, idx) => (
            <article className="learn-turn" key={idx}>
              <span className="learn-muted">第 {idx + 1} 轮 · {turn.mode === 'ai' ? 'AI 反馈' : '离线参考'}</span>
              <p className="learn-question-en">{turn.question}</p>
              <p className="learn-answer"><strong>我的回答</strong> {turn.answer}</p>
              <div className="learn-feedback">
                <strong>{turn.mode === 'ai' ? '表达建议' : '练习提示'}</strong><p>{turn.feedback}</p>
                <strong>{turn.mode === 'ai' ? '更自然的表达' : '场景参考表达'}</strong>
                <p className="learn-english">{turn.betterAnswer}</p>
                <button className="btn btn-sm" type="button" onClick={() => playQuestion(turn.betterAnswer, 'meeting-sample-' + idx)}><Volume2 size={15} /> {activeAudio === 'meeting-sample-' + idx ? '停止' : '听参考表达'}</button>
              </div>
            </article>
          ))}
          {complete ? (
            <div className="learn-completed">
              <h3>会议完成！</h3><p>已完成三轮表达训练，今日会议任务已记录。可复听上面的参考表达。</p>
              <button type="button" className="btn btn-primary" onClick={onBack}>返回今日学习</button>
              <button type="button" className="btn" onClick={() => setStarted(false)}>再练一场</button>
            </div>
          ) : (
            <div className="learn-active-question">
              <div className="learn-meeting-head">
                <div><span className="learn-muted">{scenario.role} · 第 {history.length + 1} 轮</span><h3>先听同事的问题</h3></div>
                <button type="button" className="btn btn-primary" onClick={() => playQuestion(question, currentPromptId)}><Volume2 size={16} /> {activeAudio === currentPromptId ? '停止播放' : '听问题'}</button>
              </div>
              <button className="learn-text-button" type="button" onClick={() => setShowQuestion((prev) => !prev)}>{showQuestion ? '隐藏英文字幕' : '显示英文字幕'}</button>
              {showQuestion && <p className="learn-question-en">{question}</p>}
              <label className="learn-answer-label" htmlFor="meeting-answer">你的英文回答</label>
              <textarea id="meeting-answer" value={draft} maxLength={1500} rows={4} disabled={pending} onChange={(event) => setDraft(event.target.value)} placeholder="先尝试说出来，再输入英文或使用语音转文字。" />
              <div className="learn-action-row">
                {SpeechRecognition && <button type="button" className="btn" onClick={startRecording} disabled={pending}><Mic size={16} /> {recording ? '结束语音识别' : '语音转文字'}</button>}
                <button type="button" className="btn btn-primary" disabled={!draft.trim() || pending || recording} onClick={() => void submitAnswer()}>{pending ? '同事正在回应…' : '提交回答'}</button>
              </div>
              {SpeechRecognition ? <p className="learn-muted">语音输入使用浏览器的识别服务（可能联网），转文字后可编辑；不提供发音评分。</p> : <p className="learn-muted">当前浏览器不支持语音转文字，仍可先开口练习，再输入回答。</p>}
              {voiceNote && <p role="status" className="learn-muted">{voiceNote}</p>}
              {error && (
                <div className="learn-error" role="alert">
                  <p>{error}</p>
                  {mode === 'ai' && <div className="learn-action-row"><button className="btn btn-sm" type="button" onClick={onOpenSettings}>检查 API 设置</button><button type="button" className="btn btn-sm" onClick={() => { setMode('offline'); setError(''); }}>切换为离线引导</button></div>}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
