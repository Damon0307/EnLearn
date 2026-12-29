import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  BookOpen,
  Lightbulb,
  Plus,
  RefreshCw,
  Square,
  Volume2,
} from 'lucide-react';
import {
  CATEGORY_META,
  isEverydayCategory,
  PRESET_SCENARIO_TAGS,
  type MasteryStatus,
  type SavedWordRecord,
  type WordEntry,
} from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { renderHighlightedSentence } from '../utils/highlightTerm';
import { formatDueStatusLabel } from '../utils/srs';

interface WordStudySheetProps {
  entry: WordEntry;
  savedRecord?: SavedWordRecord;
  excluded: boolean;
  onSetExcluded: (normalizedTerm: string, excluded: boolean) => boolean;
  speed: PlaybackSpeed;
  isRefreshingDeepSeek?: boolean;
  onEnroll: (entry: WordEntry) => Promise<boolean>;
  onRemoveSaved: (normalizedTerm: string) => Promise<void>;
  onChangeMastery: (normalizedTerm: string, status: MasteryStatus) => void;
  onSaveNoteAndTags: (normalizedTerm: string, updates: { personalNote?: string; tags?: string[] }) => void;
  onRefreshWithDeepSeek?: (term: string) => void;
}

export const WordStudySheet: React.FC<WordStudySheetProps> = ({
  entry,
  savedRecord,
  excluded,
  onSetExcluded,
  speed,
  isRefreshingDeepSeek = false,
  onEnroll,
  onRemoveSaved,
  onChangeMastery,
  onSaveNoteAndTags,
  onRefreshWithDeepSeek,
}) => {
  const activeAudioId = useActiveAudio();
  const [noteDraft, setNoteDraft] = useState(savedRecord?.personalNote ?? '');
  const [customTagInput, setCustomTagInput] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const wordAudioId = `word:${entry.normalizedTerm}`;
  const isWordPlaying = activeAudioId === wordAudioId;
  const categoryInfo = CATEGORY_META[entry.category] ?? CATEGORY_META['cross-team-comms'];
  const everyday = isEverydayCategory(entry.category);
  const [savingDecision, setSavingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const isNoteDirty = Boolean(savedRecord && noteDraft !== savedRecord.personalNote);
  const dueLabel = savedRecord ? formatDueStatusLabel(savedRecord).label : '';
  const learningLabel = excluded
    ? '已停学'
    : savedRecord
      ? '已加入学习'
      : entry.lookupOnly
        ? '仅查阅'
        : '核心词库 · 未加入生词本';
  const decisionDescription = excluded
    ? '不进入每日学习或闪卡复习；原笔记和学习记录保留。'
    : savedRecord
      ? dueLabel + ' · 已进入个人生词本，按复习计划安排。'
      : entry.lookupOnly
        ? '暂不进入训练；只有主动加入学习才会安排复习。'
        : '查阅不改变原词库学习计划。主动加入后会进入生词本，优先安排到期复习。';

  const sourceLabel =
    entry.source === 'deepseek'
      ? 'DeepSeek AI 解析'
      : entry.source === 'custom'
        ? '自定义导入词条'
        : entry.detailLevel === 'reference'
          ? '通用速查词'
          : everyday
            ? '内置日常核心词库'
            : '内置高频研发词库';

  const triggerSavedToast = () => {
    setNoteSavedToast(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setNoteSavedToast(false);
      toastTimerRef.current = null;
    }, 1600);
  };

  async function enroll() {
    if (savingDecision) return;
    setSavingDecision(true);
    setDecisionError('');
    try {
      if (!(await onEnroll(entry))) {
        setDecisionError('未能完成加入或恢复学习，请检查本地存储后再试。');
      }
    } catch {
      setDecisionError('无法保存学习状态，请重试。');
    } finally {
      setSavingDecision(false);
    }
  }

  async function removeBookmark() {
    if (savingDecision || !savedRecord) return;
    if (
      (savedRecord.personalNote || savedRecord.reviewCount > 0) &&
      !window.confirm(
        '移出生词本会删除该词的个人笔记和复习记录。若只想停止学习，可选择「不再学习」。确定移出？'
      )
    ) {
      return;
    }
    setSavingDecision(true);
    setDecisionError('');
    try {
      await onRemoveSaved(entry.normalizedTerm);
    } catch {
      setDecisionError('无法移出生词本，请重试。');
    } finally {
      setSavingDecision(false);
    }
  }

  const handleTagToggle = (tag: string) => {
    if (!savedRecord) return;
    const exists = savedRecord.tags.includes(tag);
    const nextTags = exists ? savedRecord.tags.filter((t) => t !== tag) : [...savedRecord.tags, tag];
    const payload: { tags: string[]; personalNote?: string } = { tags: nextTags };
    if (noteDraft !== savedRecord.personalNote) {
      payload.personalNote = noteDraft;
    }
    onSaveNoteAndTags(entry.normalizedTerm, payload);
  };

  const handleAddCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customTagInput.trim().replace(/^#/, '');
    if (!clean || !savedRecord) return;
    if (!savedRecord.tags.includes(clean)) {
      const payload: { tags: string[]; personalNote?: string } = {
        tags: [...savedRecord.tags, clean],
      };
      if (noteDraft !== savedRecord.personalNote) {
        payload.personalNote = noteDraft;
      }
      onSaveNoteAndTags(entry.normalizedTerm, payload);
    }
    setCustomTagInput('');
  };

  const handleNoteBlurOrSave = () => {
    if (!savedRecord) return;
    if (noteDraft !== savedRecord.personalNote) {
      onSaveNoteAndTags(entry.normalizedTerm, { personalNote: noteDraft });
      triggerSavedToast();
    }
  };

  const allDisplayTags = Array.from(
    new Set([...PRESET_SCENARIO_TAGS, ...(savedRecord?.tags ?? [])])
  );

  return (
    <article className="word-sheet" id={`word-sheet-${entry.normalizedTerm}`}>
      <header className="word-sheet-header">
        <div className="word-headline-group">
          <div className="word-meta-badges">
            <span className="badge badge-accent">{categoryInfo.label}</span>
            <span className="badge">{sourceLabel}</span>
            {savedRecord && (
              <span className="badge badge-sage">
                {savedRecord.masteryStatus === 'mastered'
                  ? '已掌握'
                  : savedRecord.masteryStatus === 'learning'
                    ? '强化中'
                    : '已收藏 · 待学习'}
              </span>
            )}
          </div>

          <div className="word-display-row">
            <h2 className="word-title">{entry.term}</h2>
            {entry.phonetic && <span className="word-phonetic">{entry.detailLevel === 'reference' ? '源音标' : 'US'} {entry.phonetic}</span>}
            {entry.pos && <span className="word-pos">{entry.pos}</span>}
          </div>

          {entry.pronunciationAlert && (
            <div className="pronunciation-alert-bar" role="note">
              <AlertTriangle size={15} />
              <span>发音提示：{entry.pronunciationAlert}</span>
            </div>
          )}
        </div>

        <div className="word-header-actions">
          <button
            type="button"
            id="btn-play-headword"
            className={`btn ${isWordPlaying ? 'btn-playing' : ''}`}
            onClick={() =>
              pronunciationEngine.playWord(entry.term, wordAudioId, speed, entry.audioUrl)
            }
            title="播放美式英语发音"
          >
            {isWordPlaying ? <Square size={15} /> : <Volume2 size={16} />}
            <span>{isWordPlaying ? '停止朗读' : `美音朗读 (${speed}x)`}</span>
          </button>

          {onRefreshWithDeepSeek && (
            <button
              type="button"
              id="btn-deepseek-refresh"
              className="btn btn-ghost"
              disabled={isRefreshingDeepSeek}
              onClick={() => onRefreshWithDeepSeek(entry.term)}
              title="调用 DeepSeek 重新生成研发语境解析与例句"
            >
              <RefreshCw size={15} className={isRefreshingDeepSeek ? 'spin' : ''} />
              <span>{isRefreshingDeepSeek ? '生成中...' : 'DeepSeek 扩展'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Dual-Layer Meaning */}
      <section className={everyday ? "definitions-grid everyday-definition" : "definitions-grid"} aria-label="单词释义">
        {!everyday && <div className="definition-col">
          <h3 className="section-eyebrow tech">
            <Briefcase size={14} />
            <span>软件工程与跨国协作释义</span>
          </h3>
          <p className="tech-meaning-text">{entry.techMeaning}</p>
        </div>}

        <div className="definition-col">
          <h3 className="section-eyebrow">
            <BookOpen size={14} />
            <span>通用基础释义</span>
          </h3>
          <p className="general-meaning-text">{entry.generalMeaning}</p>
        </div>
      </section>

      <section className="word-learning-decision" aria-label="是否加入学习">
        <div className="word-decision-copy">
          <div className="word-decision-title"><h3>学习安排</h3><span role="status" className={'badge '+(excluded?'badge-amber':savedRecord?'badge-sage':'')}>{learningLabel}</span></div>
          <p>{decisionDescription}</p>
        </div>
        <div className="word-decision-actions">
          {(!savedRecord || excluded) && <button type="button" id="btn-toggle-bookmark" className="btn btn-primary" disabled={savingDecision} onClick={() => void enroll()}><Bookmark size={16}/>{savingDecision?'保存中…':excluded?savedRecord?'恢复学习':'恢复并加入学习':'加入学习'}</button>}
          {savedRecord && !excluded && <span className="word-enrolled"><BookmarkCheck size={16}/> 已加入生词本</span>}
          {!excluded && <button type="button" className="btn btn-ghost" disabled={savingDecision} onClick={() => { setDecisionError(''); if(!onSetExcluded(entry.normalizedTerm,true)) setDecisionError('无法保存停学状态。'); }}>不再学习</button>}
          {excluded && !savedRecord && <button type="button" className="btn btn-ghost" disabled={savingDecision} onClick={() => { setDecisionError(''); if(!onSetExcluded(entry.normalizedTerm,false)) setDecisionError('无法恢复学习状态。'); }}>仅恢复原状态</button>}
          {savedRecord && <button type="button" className="btn btn-sm btn-ghost" disabled={savingDecision} onClick={() => void removeBookmark()} title="移除个人收藏记录，不删除词条">移出生词本</button>}
        </div>
        {decisionError && <p className="status-banner error word-decision-error" role="alert">{decisionError}</p>}
      </section>

      {/* Common Usages & Workplace Collocations */}
      <section className="usages-section" aria-label="常用用法与固定搭配">
        <h3 className="section-eyebrow">{entry.detailLevel === 'reference' ? '速查说明' : '常用用法与高频搭配 (Common Usages)'}</h3>
        {entry.usages.length > 0 && (
          <ul className="collocation-list">
            {entry.usages.map((u, idx) => (
              <li key={idx} className="collocation-pill">
                {u}
              </li>
            ))}
          </ul>
        )}
        {entry.usageNote && (
          <div className="usage-note-box">
            <Lightbulb size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{entry.usageNote}</span>
          </div>
        )}
      </section>

      {/* >= 3 Common Engineering Scenarios */}
      {entry.examples.length > 0 && <section className="examples-section" aria-label="高频情景双语例句">
        <h3 className="section-eyebrow">
          {everyday ? '日常情景例句' : '研发沟通场景例句'} ({entry.examples.length} 个实战场景 · 点击右侧按钮跟读美音整句)
        </h3>
        <div className="example-rows">
          {entry.examples.map((ex, idx) => {
            const exAudioId = `sentence:${entry.normalizedTerm}:${idx}`;
            const isExPlaying = activeAudioId === exAudioId;
            return (
              <div key={idx} className="example-row">
                <div className="example-content">
                  <span className="scenario-tag">{ex.scenario}</span>
                  <p className="example-en">{renderHighlightedSentence(ex.en, entry.term)}</p>
                  <p className="example-zh">{ex.zh}</p>
                </div>
                <button
                  type="button"
                  id={`btn-play-example-${idx}`}
                  className={`btn btn-sm ${isExPlaying ? 'btn-playing' : ''}`}
                  onClick={() => pronunciationEngine.playSentence(ex.en, exAudioId, speed)}
                  title="美式英语整句朗读"
                >
                  {isExPlaying ? <Square size={14} /> : <Volume2 size={15} />}
                  <span>{isExPlaying ? '停止' : '读整句'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>}

      {/* Saved Word Notebook Panel */}
      {savedRecord && (
        <section className="notebook-editor-strip" aria-label="个人收藏标签与实战笔记">
          <div className="notebook-controls-row">
            <div className="tag-selector-group">
              <span className="quick-label">场景标签：</span>
              {allDisplayTags.map((tag) => {
                const selected = savedRecord.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`tag-toggle ${selected ? 'selected' : ''}`}
                    onClick={() => handleTagToggle(tag)}
                  >
                    #{tag}
                  </button>
                );
              })}
              <form onSubmit={handleAddCustomTag} style={{ display: 'inline-flex', gap: '0.25rem' }}>
                <input
                  type="text"
                  id="input-custom-tag"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  placeholder="+ 自定义标签"
                  className="form-input"
                  style={{ padding: '0.18rem 0.5rem', fontSize: '0.78rem', width: '108px' }}
                />
                {customTagInput.trim() && (
                  <button type="submit" className="btn btn-sm" aria-label="添加标签">
                    <Plus size={13} />
                  </button>
                )}
              </form>
            </div>

            <div className="mastery-segmented" role="group" aria-label="掌握程度">
              {(
                [
                  { id: 'new', label: '待学习' },
                  { id: 'learning', label: '强化中' },
                  { id: 'mastered', label: '已掌握' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`mastery-opt ${savedRecord.masteryStatus === opt.id ? 'active' : ''}`}
                  onClick={() => {
                    if (isNoteDirty) {
                      onSaveNoteAndTags(entry.normalizedTerm, { personalNote: noteDraft });
                    }
                    onChangeMastery(entry.normalizedTerm, opt.id);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.32rem',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <label htmlFor="textarea-personal-note" className="quick-label">
                个人实战笔记（记录国外同事在会议 / PR / Slack 中的真实原句，跨电脑导出自动合并）：
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                {isNoteDirty && (
                  <button
                    type="button"
                    id="btn-save-personal-note"
                    className="btn btn-sm btn-primary"
                    onClick={handleNoteBlurOrSave}
                  >
                    保存笔记
                  </button>
                )}
                {noteSavedToast && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--sage-accent)', fontWeight: 600 }}>
                    已自动保存至本地
                  </span>
                )}
              </div>
            </div>
            <textarea
              id="textarea-personal-note"
              className="note-textarea"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={handleNoteBlurOrSave}
              placeholder="例如：周四站会 Tech Lead 说 'Let's timebox this spike to two days so our Friday release doesn't slip.'"
            />
          </div>
        </section>
      )}
    </article>
  );
};
