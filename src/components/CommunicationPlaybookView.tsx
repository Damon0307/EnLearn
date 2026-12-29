import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  PHRASE_CATEGORY_META,
  TONE_META,
  type CommunicationPattern,
  type CommunicationTone,
  type PhraseScenarioCategory,
} from '../types/phrases';
import type { PolishResult, PolishScenario } from '../types/polish';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { ExpressionPolisherPanel } from './ExpressionPolisherPanel';

interface CommunicationPlaybookViewProps {
  patterns: CommunicationPattern[];
  savedPhraseIds: string[];
  savedPolishedItems: PolishResult[];
  speed: PlaybackSpeed;
  initialSubMode?: 'book' | 'polish';
  initialPolishScenario?: PolishScenario;
  initialFocusPhraseId?: string;
  onToggleSavePhrase: (id: string) => void;
  onAddCustomPhrase: (pattern: CommunicationPattern) => void;
  onDeleteCustomPhrase: (id: string) => void;
  onSavePolishedItem: (item: PolishResult) => void;
  onRemovePolishedItem: (id: string) => void;
  onOpenDeepSeekSettings: () => void;
}

const PAGE_SIZE = 12;

function formatSpeakablePattern(pattern: string): string {
  return pattern.replace(/\[([^\]]+)\]/g, '$1').replace(/`/g, '');
}

function formatCopyableText(text: string): string {
  return text.replace(/`/g, '');
}

function renderRichText(text: string, highlightPlaceholders = false): React.ReactNode {
  const tokenRegex = highlightPlaceholders
    ? /(\[[^\]]+\]|\*\*[^*]+\*\*|`[^`]+`)/g
    : /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (highlightPlaceholders && part.startsWith('[') && part.endsWith(']')) {
      return (
        <span key={idx} className="phrase-placeholder">
          {part}
        </span>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="phrase-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const CommunicationPlaybookView: React.FC<CommunicationPlaybookViewProps> = ({
  patterns,
  savedPhraseIds,
  savedPolishedItems,
  speed,
  initialSubMode = 'book',
  initialPolishScenario = 'slack',
  initialFocusPhraseId,
  onToggleSavePhrase,
  onAddCustomPhrase,
  onDeleteCustomPhrase,
  onSavePolishedItem,
  onRemovePolishedItem,
  onOpenDeepSeekSettings,
}) => {
  const activeAudioId = useActiveAudio();
  const [subMode, setSubMode] = useState<'book' | 'polish'>(initialSubMode);
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'favorites' | PhraseScenarioCategory
  >('all');
  const [selectedTone, setSelectedTone] = useState<'all' | CommunicationTone>('all');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add custom phrase form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<PhraseScenarioCategory>('hardware-ui-handoff');
  const [newTone, setNewTone] = useState<CommunicationTone>('diplomatic');
  const [newChannel, setNewChannel] = useState('Slack / 会议');
  const [newIntent, setNewIntent] = useState('');
  const [newPattern, setNewPattern] = useState('');
  const [newZhSummary, setNewZhSummary] = useState('');
  const [newAvoid, setNewAvoid] = useState('');
  const [newWhy, setNewWhy] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const savedSet = useMemo(() => new Set(savedPhraseIds), [savedPhraseIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: patterns.length };
    for (const item of patterns) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [patterns]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const list = patterns.filter((item) => {
      if (selectedCategory === 'favorites' && !savedSet.has(item.id)) return false;
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'favorites' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (selectedTone !== 'all' && item.tone !== selectedTone) return false;
      if (!q) return true;

      return (
        item.intent.toLowerCase().includes(q) ||
        item.pattern.toLowerCase().includes(q) ||
        item.zhSummary.toLowerCase().includes(q) ||
        item.avoidSaying.toLowerCase().includes(q) ||
        item.whyItWorks.toLowerCase().includes(q) ||
        item.channel.toLowerCase().includes(q) ||
        item.variations.some((v) => v.toLowerCase().includes(q)) ||
        item.examples.some(
          (ex) =>
            ex.context.toLowerCase().includes(q) ||
            ex.en.toLowerCase().includes(q) ||
            ex.zh.toLowerCase().includes(q)
        )
      );
    });
    if (initialFocusPhraseId && !q && selectedCategory === 'all') {
      const idx = list.findIndex((p) => p.id === initialFocusPhraseId);
      if (idx > 0) {
        const copy = [...list];
        const [focused] = copy.splice(idx, 1);
        copy.unshift(focused);
        return copy;
      }
    }
    return list;
  }, [patterns, savedSet, selectedCategory, selectedTone, keyword, initialFocusPhraseId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleCategoryChange = (cat: 'all' | 'favorites' | PhraseScenarioCategory) => {
    setSelectedCategory(cat);
    setPage(1);
  };

  const handleCreateCustomPhrase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIntent.trim() || !newPattern.trim()) {
      setAddError('请至少填写沟通意图与英文核心句式。');
      return;
    }
    const created: CommunicationPattern = {
      id: `custom-phrase-${Date.now()}`,
      category: newCategory,
      intent: newIntent.trim(),
      pattern: newPattern.trim(),
      zhSummary: newZhSummary.trim() || newIntent.trim(),
      tone: newTone,
      channel: newChannel.trim() || 'Slack / 会议',
      avoidSaying: newAvoid.trim() || '（个人沉淀句式）',
      whyItWorks: newWhy.trim() || '个人日常跨国协作收集的地道表达，支持一键复制、美音朗读与双端同步。',
      variations: [],
      examples: [],
      source: 'custom',
    };
    onAddCustomPhrase(created);
    setShowAddForm(false);
    setNewIntent('');
    setNewPattern('');
    setNewZhSummary('');
    setNewAvoid('');
    setNewWhy('');
    setAddError(null);
    setSelectedCategory('all');
    setPage(1);
  };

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
      // Ignore clipboard failures in restricted contexts
    }
  };

  const currentChapterMeta =
    selectedCategory !== 'all' && selectedCategory !== 'favorites'
      ? PHRASE_CATEGORY_META[selectedCategory]
      : null;

  return (
    <div className="playbook-shell">
      <div className="playbook-submode-bar">
        <div className="mastery-segmented" role="tablist" aria-label="切换句式手册与 AI 表达润色">
          <button
            type="button"
            role="tab"
            id="btn-phrases-mode-book"
            aria-selected={subMode === 'book'}
            className={`mastery-opt ${subMode === 'book' ? 'active' : ''}`}
            onClick={() => setSubMode('book')}
          >
            句式手册 ({patterns.length})
          </button>
          <button
            type="button"
            role="tab"
            id="btn-phrases-mode-polish"
            aria-selected={subMode === 'polish'}
            className={`mastery-opt ${subMode === 'polish' ? 'active' : ''}`}
            onClick={() => setSubMode('polish')}
          >
            <Sparkles size={13} style={{ verticalAlign: '-2px', marginRight: '0.28rem' }} />
            AI 表达润色{savedPolishedItems.length > 0 ? ` (${savedPolishedItems.length})` : ''}
          </button>
        </div>
        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          {subMode === 'polish'
            ? '输入中文想法或中式英文草稿，用 DeepSeek 生成 Slack / 委婉 / 正式邮件 3 档表达'
            : '对比「尽量避免」与「为什么更合理」，支持一键复制与美音朗读'}
        </span>
      </div>

      {subMode === 'polish' ? (
        <ExpressionPolisherPanel
          initialScenario={initialPolishScenario}
          savedPolishedItems={savedPolishedItems}
          speed={speed}
          onSavePolishedItem={onSavePolishedItem}
          onRemovePolishedItem={onRemovePolishedItem}
          onOpenDeepSeekSettings={onOpenDeepSeekSettings}
        />
      ) : (
        <div className="explorer-layout">
          <aside className="category-sidebar" aria-label="沟通句式章节分类">
            <button
              type="button"
              id="phrase-cat-all"
              className={`category-btn ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => handleCategoryChange('all')}
            >
              <span>全部沟通句式</span>
              <span className="category-count">{categoryCounts.all || 0}</span>
            </button>

            <button
              type="button"
              id="phrase-cat-favorites"
              className={`category-btn ${selectedCategory === 'favorites' ? 'active' : ''}`}
              onClick={() => handleCategoryChange('favorites')}
            >
              <span>我的常用句式收藏</span>
              <span className="category-count">{savedSet.size}</span>
            </button>

            <div className="phrase-sidebar-divider" aria-hidden="true" />

            {(Object.keys(PHRASE_CATEGORY_META) as PhraseScenarioCategory[]).map((catId) => (
              <button
                key={catId}
                type="button"
                id={`phrase-cat-${catId}`}
                className={`category-btn ${selectedCategory === catId ? 'active' : ''}`}
                onClick={() => handleCategoryChange(catId)}
              >
                <span>{PHRASE_CATEGORY_META[catId].label}</span>
                <span className="category-count">{categoryCounts[catId] || 0}</span>
              </button>
            ))}
          </aside>

          <section className="list-panel" aria-label="职场与研发沟通句式库">
            <div className="phrase-intro-strip email-intro-flex">
              <div>
                <h2 className="phrase-intro-title">
                  {selectedCategory === 'favorites'
                    ? '我的常用句式收藏'
                    : currentChapterMeta
                      ? `${currentChapterMeta.label} · ${currentChapterMeta.enLabel}`
                      : '沟通句式手册 · Communication Playbook'}
                </h2>
                <p className="phrase-intro-desc">
                  {selectedCategory === 'favorites'
                    ? '已收藏的得体句式会随 JSON 同步包在家里电脑与公司电脑之间自动合并保留。'
                    : currentChapterMeta
                      ? currentChapterMeta.description
                      : '聚焦跨国研发沟通中的「表达得体性与合理性」——对比中式生硬直译与母语资深工程师地道说法，支持一键复制与美音跟读。'}
                </p>
              </div>

              <button
                type="button"
                id="btn-toggle-add-phrase"
                className={`btn btn-sm ${showAddForm ? 'btn-playing' : ''}`}
                onClick={() => setShowAddForm((v) => !v)}
              >
                <Plus size={14} />
                <span>新建个人句式</span>
              </button>
            </div>

            {showAddForm && (
              <form className="custom-drawer-panel" onSubmit={handleCreateCustomPhrase}>
                <div className="email-fill-header">
                  <span className="phrase-subsection-title">
                    新建个人常用句式（支持 [占位符] 高亮与双端同步）
                  </span>
                </div>
                {addError && <div className="status-banner error">{addError}</div>}
                <div className="email-placeholder-grid" style={{ marginTop: '0.4rem' }}>
                  <label className="email-field-item">
                    <span className="email-field-label">沟通意图 *</span>
                    <input
                      id="input-custom-phrase-intent"
                      type="text"
                      className="form-input email-field-input"
                      value={newIntent}
                      onChange={(e) => setNewIntent(e.target.value)}
                      placeholder="例如：提醒同事切记不要在中断里做耗时 UI 渲染"
                    />
                  </label>
                  <label className="email-field-item">
                    <span className="email-field-label">所属章节</span>
                    <select
                      className="form-input email-field-input"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as PhraseScenarioCategory)}
                    >
                      {(Object.keys(PHRASE_CATEGORY_META) as PhraseScenarioCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {PHRASE_CATEGORY_META[cat].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="email-field-item">
                    <span className="email-field-label">语气</span>
                    <select
                      className="form-input email-field-input"
                      value={newTone}
                      onChange={(e) => setNewTone(e.target.value as CommunicationTone)}
                    >
                      {(Object.keys(TONE_META) as CommunicationTone[]).map((t) => (
                        <option key={t} value={t}>
                          {TONE_META[t].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="email-field-item">
                    <span className="email-field-label">适用渠道</span>
                    <input
                      type="text"
                      className="form-input email-field-input"
                      value={newChannel}
                      onChange={(e) => setNewChannel(e.target.value)}
                      placeholder="站会口语 / Slack / PR 评审"
                    />
                  </label>
                </div>
                <label className="email-field-item" style={{ marginTop: '0.5rem' }}>
                  <span className="email-field-label">英文核心句式 *</span>
                  <input
                    id="input-custom-phrase-pattern"
                    type="text"
                    className="form-input email-field-input"
                    value={newPattern}
                    onChange={(e) => setNewPattern(e.target.value)}
                    placeholder="例如：Let's keep [operation] off the ISR path and post it to the UI queue instead."
                  />
                </label>
                <div className="email-placeholder-grid" style={{ marginTop: '0.5rem' }}>
                  <label className="email-field-item">
                    <span className="email-field-label">中文大意</span>
                    <input
                      type="text"
                      className="form-input email-field-input"
                      value={newZhSummary}
                      onChange={(e) => setNewZhSummary(e.target.value)}
                      placeholder="简明中文解释"
                    />
                  </label>
                  <label className="email-field-item">
                    <span className="email-field-label">尽量避免（生硬说法，可选）</span>
                    <input
                      type="text"
                      className="form-input email-field-input"
                      value={newAvoid}
                      onChange={(e) => setNewAvoid(e.target.value)}
                      placeholder="例如：Don't write this in interrupt!"
                    />
                  </label>
                </div>
                <label className="email-field-item" style={{ marginTop: '0.5rem' }}>
                  <span className="email-field-label">为什么更合理（可选）</span>
                  <input
                    type="text"
                    className="form-input email-field-input"
                    value={newWhy}
                    onChange={(e) => setNewWhy(e.target.value)}
                    placeholder="记录适用语境或为什么母语同事更爱这样说"
                  />
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.6rem' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setShowAddForm(false);
                      setAddError(null);
                    }}
                  >
                    取消
                  </button>
                  <button type="submit" id="btn-submit-custom-phrase" className="btn btn-sm btn-primary">
                    保存个人句式
                  </button>
                </div>
              </form>
            )}

        <div className="list-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <input
              type="search"
              id="input-phrase-search"
              className="filter-input"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="搜索沟通意图、中英文句式或场景（如：拒绝、延期、RAM）..."
            />

            <select
              id="select-phrase-tone"
              className="form-input phrase-tone-select"
              value={selectedTone}
              onChange={(e) => {
                setSelectedTone(e.target.value as 'all' | CommunicationTone);
                setPage(1);
              }}
              aria-label="按表达语气筛选"
            >
              <option value="all">全部语气</option>
              {(Object.keys(TONE_META) as CommunicationTone[]).map((tone) => (
                <option key={tone} value={tone}>
                  {TONE_META[tone].label}
                </option>
              ))}
            </select>
          </div>

          <span style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
            共匹配 <strong>{filtered.length}</strong> 条沟通句式
          </span>
        </div>

        {pageItems.length === 0 ? (
          <div className="empty-state-box">
            <p>
              {selectedCategory === 'favorites'
                ? '还没有收藏任何沟通句式。浏览左侧各章节，点击句式右上角「收藏」即可沉淀你的个人话术库。'
                : '当前筛选条件下没有匹配的句式，请尝试清空关键词或切换语气筛选。'}
            </p>
          </div>
        ) : (
          <div className="phrase-list">
            {pageItems.map((item) => {
              const catMeta = PHRASE_CATEGORY_META[item.category];
              const toneMeta = TONE_META[item.tone];
              const isSaved = savedSet.has(item.id);
              const mainAudioId = `phrase:${item.id}:main`;
              const mainCopyId = `copy:${item.id}:main`;

              return (
                <article key={item.id} className="phrase-card" data-phrase-id={item.id}>
                  <header className="phrase-card-header">
                    <div className="phrase-card-meta">
                      <span className="badge badge-accent">{catMeta.label}</span>
                      <span className="badge badge-sage" title={toneMeta.hint}>
                        {toneMeta.label}
                      </span>
                      <span className="badge">{item.channel}</span>
                      {item.source === 'custom' && <span className="badge badge-amber">个人句式</span>}
                    </div>

                    <div className="phrase-card-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${activeAudioId === mainAudioId ? 'btn-playing' : ''}`}
                        onClick={() =>
                          pronunciationEngine.playSentence(
                            formatSpeakablePattern(item.pattern),
                            mainAudioId,
                            speed
                          )
                        }
                        title="朗读核心句式（美式发音）"
                      >
                        {activeAudioId === mainAudioId ? (
                          <Square size={14} />
                        ) : (
                          <Volume2 size={14} />
                        )}
                        <span>朗读</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleCopy(formatCopyableText(item.pattern), mainCopyId)}
                        title="复制句式模板"
                      >
                        {copiedId === mainCopyId ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedId === mainCopyId ? '已复制' : '复制'}</span>
                      </button>

                      <button
                        type="button"
                        className={`btn btn-sm ${isSaved ? 'btn-amber' : ''}`}
                        onClick={() => onToggleSavePhrase(item.id)}
                        title={isSaved ? '取消收藏句式' : '收藏常用句式'}
                      >
                        {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                        <span>{isSaved ? '已收藏' : '收藏'}</span>
                      </button>

                      {item.source === 'custom' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => onDeleteCustomPhrase(item.id)}
                          title="删除个人句式"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </header>

                  <h3 className="phrase-intent">{item.intent}</h3>

                  <div className="phrase-pattern-box">
                    <p className="phrase-pattern-text">
                      {renderRichText(item.pattern, true)}
                    </p>
                    <p className="phrase-zh-summary">{item.zhSummary}</p>
                  </div>

                  <div className="phrase-compare-grid">
                    <div className="phrase-avoid-box">
                      <span className="phrase-compare-label avoid">❌ 尽量避免（生硬 / 易误解）</span>
                      <p className="phrase-compare-text avoid">{item.avoidSaying}</p>
                    </div>
                    <div className="phrase-why-box">
                      <span className="phrase-compare-label why">✅ 为什么这样更合理</span>
                      <p className="phrase-compare-text">{renderRichText(item.whyItWorks)}</p>
                    </div>
                  </div>

                  {item.variations.length > 0 && (
                    <div className="phrase-subsection">
                      <h4 className="phrase-subsection-title">同场景地道替换表达</h4>
                      <ul className="phrase-variations">
                        {item.variations.map((variant, vIdx) => {
                          const vAudioId = `phrase:${item.id}:var:${vIdx}`;
                          const vCopyId = `copy:${item.id}:var:${vIdx}`;
                          return (
                            <li key={vIdx} className="phrase-variation-item">
                              <span className="phrase-variation-text">
                                {renderRichText(variant, true)}
                              </span>
                              <div className="phrase-inline-actions">
                                <button
                                  type="button"
                                  className={`btn btn-sm btn-ghost ${activeAudioId === vAudioId ? 'btn-playing' : ''}`}
                                  onClick={() =>
                                    pronunciationEngine.playSentence(
                                      formatSpeakablePattern(variant),
                                      vAudioId,
                                      speed
                                    )
                                  }
                                  title="朗读替换表达"
                                  aria-label="朗读替换表达"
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
                                  onClick={() => handleCopy(formatCopyableText(variant), vCopyId)}
                                  title="复制替换表达"
                                  aria-label="复制替换表达"
                                >
                                  {copiedId === vCopyId ? <Check size={13} /> : <Copy size={13} />}
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {item.examples.length > 0 && (
                    <div className="phrase-subsection">
                      <h4 className="phrase-subsection-title">真实工作场景示例</h4>
                      <div className="phrase-examples">
                        {item.examples.map((ex, eIdx) => {
                          const eAudioId = `phrase:${item.id}:ex:${eIdx}`;
                          const eCopyId = `copy:${item.id}:ex:${eIdx}`;
                          return (
                            <div key={eIdx} className="phrase-example-item">
                              <div className="phrase-example-body">
                                <span className="scenario-tag">{ex.context}</span>
                                <p className="phrase-example-en">{renderRichText(ex.en)}</p>
                                <p className="phrase-example-zh">{renderRichText(ex.zh)}</p>
                              </div>
                              <div className="phrase-inline-actions">
                                <button
                                  type="button"
                                  className={`btn btn-sm ${activeAudioId === eAudioId ? 'btn-playing' : ''}`}
                                  onClick={() =>
                                    pronunciationEngine.playSentence(
                                      formatSpeakablePattern(ex.en),
                                      eAudioId,
                                      speed
                                    )
                                  }
                                  title="朗读完整例句"
                                >
                                  {activeAudioId === eAudioId ? (
                                    <Square size={13} />
                                  ) : (
                                    <Volume2 size={13} />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => handleCopy(formatCopyableText(ex.en), eCopyId)}
                                  title="复制英文例句"
                                >
                                  {copiedId === eCopyId ? <Check size={13} /> : <Copy size={13} />}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <div className="pagination-bar">
          <span>
            第 {safePage} / {totalPages} 页
          </span>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={15} />
              <span>上一页</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>下一页</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>
    </div>
  )}
</div>
  );
};
