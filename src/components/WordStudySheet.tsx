import React, { useState } from 'react';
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

interface WordStudySheetProps {
  entry: WordEntry;
  savedRecord?: SavedWordRecord;
  excluded: boolean;
  onSetExcluded: (normalizedTerm: string, excluded: boolean) => boolean;
  speed: PlaybackSpeed;
  isRefreshingDeepSeek?: boolean;
  onToggleBookmark: (entry: WordEntry) => void;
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
  onToggleBookmark,
  onChangeMastery,
  onSaveNoteAndTags,
  onRefreshWithDeepSeek,
}) => {
  const activeAudioId = useActiveAudio();
  const [noteDraft, setNoteDraft] = useState(savedRecord?.personalNote ?? '');
  const [customTagInput, setCustomTagInput] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  const wordAudioId = `word:${entry.normalizedTerm}`;
  const isWordPlaying = activeAudioId === wordAudioId;
  const categoryInfo = CATEGORY_META[entry.category] ?? CATEGORY_META['cross-team-comms'];
  const everyday = isEverydayCategory(entry.category);
  const isBookmarked = Boolean(savedRecord);

  const handleTagToggle = (tag: string) => {
    if (!savedRecord) return;
    const exists = savedRecord.tags.includes(tag);
    const nextTags = exists ? savedRecord.tags.filter((t) => t !== tag) : [...savedRecord.tags, tag];
    onSaveNoteAndTags(entry.normalizedTerm, { tags: nextTags });
  };

  const handleAddCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customTagInput.trim().replace(/^#/, '');
    if (!clean || !savedRecord) return;
    if (!savedRecord.tags.includes(clean)) {
      onSaveNoteAndTags(entry.normalizedTerm, { tags: [...savedRecord.tags, clean] });
    }
    setCustomTagInput('');
  };

  const handleNoteBlurOrSave = () => {
    if (!savedRecord) return;
    if (noteDraft !== savedRecord.personalNote) {
      onSaveNoteAndTags(entry.normalizedTerm, { personalNote: noteDraft });
      setNoteSavedToast(true);
      setTimeout(() => setNoteSavedToast(false), 1600);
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
            <span className="badge">
              {entry.source === 'deepseek' ? 'DeepSeek AI 解析' : entry.detailLevel === 'reference' ? '通用速查词' : everyday ? '内置日常核心词库' : '内置高频研发词库'}
            </span>
            {excluded && <span className="badge badge-amber">已停学 · 不参加复习</span>}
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

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onSetExcluded(entry.normalizedTerm, !excluded)}
            title={excluded ? '恢复学习，保留原收藏与笔记' : '永久跳过此词，仍可查词或恢复'}
          >
            {excluded ? '恢复学习' : '不再学习'}
          </button>

          <button
            type="button"
            id="btn-toggle-bookmark"
            className={`btn ${isBookmarked ? 'btn-amber' : 'btn-primary'}`}
            onClick={() => onToggleBookmark(entry)}
          >
            {isBookmarked ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
            <span>{isBookmarked ? '已收藏生词' : '收藏到生词本'}</span>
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
                  onClick={() => onChangeMastery(entry.normalizedTerm, opt.id)}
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
              }}
            >
              <label htmlFor="textarea-personal-note" className="quick-label">
                个人实战笔记（记录国外同事在会议 / PR / Slack 中的真实原句，跨电脑导出自动合并）：
              </label>
              {noteSavedToast && (
                <span style={{ fontSize: '0.78rem', color: 'var(--sage-accent)', fontWeight: 600 }}>
                  已自动保存至本地
                </span>
              )}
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
