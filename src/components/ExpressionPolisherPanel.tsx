import React, { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  KeyRound,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  POLISH_SCENARIO_META,
  type PolishResult,
  type PolishScenario,
} from '../types/polish';
import { polishExpressionWithDeepSeek } from '../services/deepseek';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';

interface ExpressionPolisherPanelProps {
  initialScenario?: PolishScenario;
  savedPolishedItems: PolishResult[];
  speed: PlaybackSpeed;
  onSavePolishedItem: (item: PolishResult) => void;
  onRemovePolishedItem: (id: string) => void;
  onOpenDeepSeekSettings: () => void;
}

const SAMPLE_DRAFTS: Array<{ label: string; scenario: PolishScenario; text: string }> = [
  {
    label: '委婉拒接加塞',
    scenario: 'slack',
    text: '我这周没时间做这个新需求，我在搞热泵 UI 冻结，下周再说吧。',
  },
  {
    label: '催屏厂给驱动',
    scenario: 'email',
    text: '你为什么还没回复我昨天的邮件？我们板子点不亮了，今天必须把初始化代码发给我。',
  },
  {
    label: '温和提 PR 问题',
    scenario: 'code-review',
    text: 'Don’t call malloc inside this interrupt handler, it is very bad and will crash our firmware.',
  },
  {
    label: '站会预警延期',
    scenario: 'meeting',
    text: '周五可能做不完，因为 2 号低温测试箱被认证占了，但是我会先在模拟器测。',
  },
];

const TIER_BADGE_MAP: Record<'casual' | 'diplomatic' | 'formal', string> = {
  casual: 'badge',
  diplomatic: 'badge badge-sage',
  formal: 'badge badge-accent',
};

export const ExpressionPolisherPanel: React.FC<ExpressionPolisherPanelProps> = ({
  initialScenario = 'slack',
  savedPolishedItems,
  speed,
  onSavePolishedItem,
  onRemovePolishedItem,
  onOpenDeepSeekSettings,
}) => {
  const activeAudioId = useActiveAudio();
  const [scenario, setScenario] = useState<PolishScenario>(initialScenario);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<PolishResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isCurrentSaved = currentResult
    ? savedPolishedItems.some((item) => item.id === currentResult.id)
    : false;

  const handleCopy = async (text: string, id: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handlePolish = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = draft.trim();
    if (!clean) {
      setError('请先输入一段中文想法或不太确定的英文草稿。');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const res = await polishExpressionWithDeepSeek(clean, scenario);
      setCurrentResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : '润色失败，请稍后重试。');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="polish-panel">
      <form className="polish-input-card" onSubmit={handlePolish}>
        <div className="polish-scenario-row">
          <span className="phrase-subsection-title">沟通场景：</span>
          <div className="mastery-segmented" role="group" aria-label="选择润色场景">
            {(Object.keys(POLISH_SCENARIO_META) as PolishScenario[]).map((scId) => (
              <button
                key={scId}
                type="button"
                id={`btn-polish-scenario-${scId}`}
                className={`mastery-opt ${scenario === scId ? 'active' : ''}`}
                onClick={() => setScenario(scId)}
                title={POLISH_SCENARIO_META[scId].hint}
              >
                {POLISH_SCENARIO_META[scId].label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id="textarea-polish-draft"
          className="note-textarea polish-textarea"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          placeholder="输入中文想法或中式英文草稿，例如：这周没空做这个新需求，我在赶 PVT 冻结，能不能下周再看？"
          rows={4}
        />

        <div className="polish-footer-row">
          <div className="quick-chips-row" style={{ marginTop: 0 }}>
            <span className="quick-label">快速体验示例：</span>
            {SAMPLE_DRAFTS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                className="term-chip"
                onClick={() => {
                  setScenario(sample.scenario);
                  setDraft(sample.text);
                  setError(null);
                }}
              >
                {sample.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            id="btn-run-polish"
            className="btn btn-primary"
            disabled={isLoading}
          >
            <Sparkles size={15} />
            <span>{isLoading ? 'DeepSeek 润色中...' : '生成 3 档地道表达'}</span>
          </button>
        </div>

        {error && (
          <div
            className="status-banner error"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <span>{error}</span>
            {error.includes('Key') && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenDeepSeekSettings}
              >
                <KeyRound size={14} />
                <span>配置 DeepSeek Key</span>
              </button>
            )}
          </div>
        )}
      </form>

      {currentResult && (
        <div className="polish-result-section">
          <div className="polish-diagnosis-bar">
            <div style={{ flex: 1, minWidth: 0 }}>
              <span className="phrase-compare-label why">原草稿语气诊断</span>
              <p className="phrase-compare-text" style={{ marginTop: '0.2rem' }}>
                {currentResult.diagnosis || '已根据职场礼仪与沟通目标完成语气优化。'}
              </p>
            </div>
            <button
              type="button"
              id="btn-save-polish-result"
              className={`btn btn-sm ${isCurrentSaved ? 'btn-amber' : ''}`}
              onClick={() =>
                isCurrentSaved
                  ? onRemovePolishedItem(currentResult.id)
                  : onSavePolishedItem(currentResult)
              }
            >
              {isCurrentSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              <span>{isCurrentSaved ? '已收藏本次润色' : '收藏本次润色'}</span>
            </button>
          </div>

          <div className="polish-variants-grid">
            {currentResult.variants.map((variant, idx) => {
              const audioId = `polish:${currentResult.id}:${idx}`;
              const copyId = `polish-copy:${currentResult.id}:${idx}`;
              const fullText = variant.subject
                ? `Subject: ${variant.subject}\n\n${variant.en}`
                : variant.en;
              return (
                <article key={`${variant.tier}-${idx}`} className="polish-variant-card">
                  <header className="phrase-card-header">
                    <span className={TIER_BADGE_MAP[variant.tier]}>{variant.label}</span>
                    <div className="phrase-inline-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${activeAudioId === audioId ? 'btn-playing' : ''}`}
                        onClick={() =>
                          pronunciationEngine.playSentence(variant.en, audioId, speed)
                        }
                        title="美音朗读"
                      >
                        {activeAudioId === audioId ? (
                          <Square size={13} />
                        ) : (
                          <Volume2 size={13} />
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleCopy(fullText, copyId)}
                        title="复制此版本"
                      >
                        {copiedId === copyId ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedId === copyId ? '已复制' : '复制'}</span>
                      </button>
                    </div>
                  </header>

                  {variant.subject && (
                    <div className="polish-subject-line">
                      <strong>Subject:</strong> {variant.subject}
                    </div>
                  )}

                  <p className="polish-variant-en">{variant.en}</p>
                  <p className="polish-variant-zh">回译：{variant.zhBackTranslation}</p>
                  <p className="polish-variant-reason">💡 {variant.reason}</p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <div className="polish-saved-section">
        <div className="polish-saved-header">
          <h3 className="phrase-intro-title" style={{ fontSize: '0.98rem' }}>
            我的润色表达收藏 ({savedPolishedItems.length})
          </h3>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            随 JSON 同步包在家里与公司电脑间自动合并
          </span>
        </div>

        {savedPolishedItems.length === 0 ? (
          <div className="empty-state-box" style={{ padding: '1.6rem 1rem' }}>
            <p style={{ margin: 0, fontSize: '0.88rem' }}>
              尚未收藏润色结果。生成 3 档地道表达后，点击「收藏本次润色」即可长期沉淀你的专属话术。
            </p>
          </div>
        ) : (
          <div className="polish-saved-list">
            {savedPolishedItems.map((item) => (
              <div key={item.id} className="polish-saved-card">
                <div className="phrase-card-header">
                  <div className="phrase-card-meta">
                    <span className="badge badge-accent">
                      {POLISH_SCENARIO_META[item.scenario]?.label || item.scenario}
                    </span>
                    <span className="polish-saved-draft">原稿：{item.draft}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onRemovePolishedItem(item.id)}
                    title="移除收藏"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="polish-saved-variants">
                  {item.variants.map((v, vIdx) => {
                    const vAudioId = `saved-polish:${item.id}:${vIdx}`;
                    const vCopyId = `saved-polish-copy:${item.id}:${vIdx}`;
                    return (
                      <div key={vIdx} className="phrase-variation-item">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span className={TIER_BADGE_MAP[v.tier]} style={{ marginRight: '0.45rem' }}>
                            {v.label}
                          </span>
                          <span className="phrase-variation-text">{v.en}</span>
                        </div>
                        <div className="phrase-inline-actions">
                          <button
                            type="button"
                            className={`btn btn-sm btn-ghost ${activeAudioId === vAudioId ? 'btn-playing' : ''}`}
                            onClick={() =>
                              pronunciationEngine.playSentence(v.en, vAudioId, speed)
                            }
                          >
                            {activeAudioId === vAudioId ? (
                              <Square size={13} />
                            ) : (
                              <Volume2 size={13} />
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => handleCopy(v.en, vCopyId)}
                          >
                            {copiedId === vCopyId ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
