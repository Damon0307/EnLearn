import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  EMAIL_CATEGORY_META,
  EMAIL_TONE_META,
  type EmailScenarioCategory,
  type EmailTemplate,
  type EmailTone,
} from '../types/emails';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';

interface EmailPlaybookViewProps {
  templates: EmailTemplate[];
  savedEmailIds: string[];
  speed: PlaybackSpeed;
  onToggleSaveEmail: (id: string) => void;
  onOpenPolisherWithEmail: () => void;
}

function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\[([A-Za-z0-9_]+)\]/g, (full, key: string) => {
    if (key in values) {
      return values[key].trim() || `[${key}]`;
    }
    return full;
  });
}

function getDefaultValues(tpl: EmailTemplate): Record<string, string> {
  const map: Record<string, string> = {};
  for (const ph of tpl.placeholders) {
    map[ph.key] = ph.defaultValue;
  }
  return map;
}

export const EmailPlaybookView: React.FC<EmailPlaybookViewProps> = ({
  templates,
  savedEmailIds,
  speed,
  onToggleSaveEmail,
  onOpenPolisherWithEmail,
}) => {
  const activeAudioId = useActiveAudio();
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'favorites' | EmailScenarioCategory
  >('all');
  const [selectedTone, setSelectedTone] = useState<'all' | EmailTone>('all');
  const [keyword, setKeyword] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [placeholderOverrides, setPlaceholderOverrides] = useState<
    Record<string, Record<string, string>>
  >({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shownZhIds, setShownZhIds] = useState<Set<string>>(() => new Set());

  const savedSet = useMemo(() => new Set(savedEmailIds), [savedEmailIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: templates.length };
    for (const tpl of templates) {
      counts[tpl.category] = (counts[tpl.category] || 0) + 1;
    }
    return counts;
  }, [templates]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (selectedCategory === 'favorites' && !savedSet.has(tpl.id)) return false;
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'favorites' &&
        tpl.category !== selectedCategory
      ) {
        return false;
      }
      if (selectedTone !== 'all' && tpl.tone !== selectedTone) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.scenarioSummary.toLowerCase().includes(q) ||
        tpl.subjectTag.toLowerCase().includes(q) ||
        tpl.subjectTemplate.toLowerCase().includes(q) ||
        tpl.bodyTemplate.toLowerCase().includes(q) ||
        tpl.zhTranslation.toLowerCase().includes(q) ||
        tpl.whyItWorks.toLowerCase().includes(q) ||
        tpl.avoidExample.toLowerCase().includes(q)
      );
    });
  }, [templates, savedSet, selectedCategory, selectedTone, keyword]);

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

  const toggleExpand = (id: string, currentlyExpanded: boolean) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (currentlyExpanded) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleZh = (id: string) => {
    setShownZhIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updatePlaceholder = (tpl: EmailTemplate, key: string, value: string) => {
    setPlaceholderOverrides((prev) => ({
      ...prev,
      [tpl.id]: {
        ...(prev[tpl.id] || getDefaultValues(tpl)),
        [key]: value,
      },
    }));
  };

  const resetPlaceholders = (tplId: string) => {
    setPlaceholderOverrides((prev) => {
      const next = { ...prev };
      delete next[tplId];
      return next;
    });
  };

  const currentChapterMeta =
    selectedCategory !== 'all' && selectedCategory !== 'favorites'
      ? EMAIL_CATEGORY_META[selectedCategory]
      : null;

  return (
    <div className="explorer-layout">
      <aside className="category-sidebar" aria-label="邮件往来章节分类">
        <button
          type="button"
          id="email-cat-all"
          className={`category-btn ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          <span>全部邮件模板</span>
          <span className="category-count">{categoryCounts.all || 0}</span>
        </button>

        <button
          type="button"
          id="email-cat-favorites"
          className={`category-btn ${selectedCategory === 'favorites' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('favorites')}
        >
          <span>我的常用邮件收藏</span>
          <span className="category-count">{savedSet.size}</span>
        </button>

        <div className="phrase-sidebar-divider" aria-hidden="true" />

        {(Object.keys(EMAIL_CATEGORY_META) as EmailScenarioCategory[]).map((catId) => (
          <button
            key={catId}
            type="button"
            id={`email-cat-${catId}`}
            className={`category-btn ${selectedCategory === catId ? 'active' : ''}`}
            onClick={() => setSelectedCategory(catId)}
          >
            <span>{EMAIL_CATEGORY_META[catId].label}</span>
            <span className="category-count">{categoryCounts[catId] || 0}</span>
          </button>
        ))}
      </aside>

      <section className="list-panel" aria-label="跨国研发邮件往来模板库">
        <div className="phrase-intro-strip email-intro-flex">
          <div>
            <h2 className="phrase-intro-title">
              {selectedCategory === 'favorites'
                ? '我的常用邮件收藏'
                : currentChapterMeta
                  ? `${currentChapterMeta.label} · ${currentChapterMeta.enLabel}`
                  : '职场与研发邮件往来 · Email Playbook'}
            </h2>
            <p className="phrase-intro-desc">
              {selectedCategory === 'favorites'
                ? '收藏的邮件骨架会随 JSON 同步包在家里电脑与公司电脑之间自动合并保留。'
                : currentChapterMeta
                  ? currentChapterMeta.description
                  : '内置 24 封跨国研发/嵌入式 UI/智能家电高频实战邮件：在线填写占位符即时生成成品邮件，附逐段礼仪批注与避坑对比。'}
            </p>
          </div>

          <button
            type="button"
            id="btn-email-open-polish"
            className="btn btn-primary btn-sm"
            onClick={onOpenPolisherWithEmail}
          >
            <Sparkles size={14} />
            <span>用 DeepSeek 润色邮件草稿</span>
          </button>
        </div>

        <div className="list-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <input
              type="search"
              id="input-email-search"
              className="filter-input"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索邮件场景、标题标签或关键词（如：延期、PVT、屏厂、安规）..."
            />

            <select
              id="select-email-tone"
              className="form-input phrase-tone-select"
              value={selectedTone}
              onChange={(e) => setSelectedTone(e.target.value as 'all' | EmailTone)}
              aria-label="按邮件语气筛选"
            >
              <option value="all">全部语气</option>
              {(Object.keys(EMAIL_TONE_META) as EmailTone[]).map((tone) => (
                <option key={tone} value={tone}>
                  {EMAIL_TONE_META[tone].label}
                </option>
              ))}
            </select>
          </div>

          <span style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
            共匹配 <strong>{filtered.length}</strong> 封实战邮件模板
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state-box">
            <p>
              {selectedCategory === 'favorites'
                ? '还没有收藏任何邮件模板。点击任一模板右上角「收藏」即可沉淀你的个人邮件库。'
                : '当前筛选条件下没有匹配的邮件模板，请清空搜索词或切换语气。'}
            </p>
          </div>
        ) : (
          <div className="phrase-list">
            {filtered.map((tpl, idx) => {
              const catMeta = EMAIL_CATEGORY_META[tpl.category];
              const toneMeta = EMAIL_TONE_META[tpl.tone];
              const isSaved = savedSet.has(tpl.id);
              const isExpanded =
                expandedIds.has(tpl.id) || (expandedIds.size === 0 && idx === 0);
              const values = placeholderOverrides[tpl.id] || getDefaultValues(tpl);
              const renderedSubject = `${tpl.subjectTag} ${fillTemplate(tpl.subjectTemplate, values)}`;
              const renderedBody = fillTemplate(tpl.bodyTemplate, values);
              const fullEmailText = `Subject: ${renderedSubject}\n\n${renderedBody}`;
              const audioId = `email:${tpl.id}:body`;
              const showZh = shownZhIds.has(tpl.id);

              return (
                <article key={tpl.id} className="phrase-card email-card" data-email-id={tpl.id}>
                  <header className="phrase-card-header">
                    <div className="phrase-card-meta">
                      <span className="badge badge-accent">{catMeta.label}</span>
                      <span className="badge badge-sage" title={toneMeta.hint}>
                        {toneMeta.label}
                      </span>
                      <span className="badge email-tag-mono">{tpl.subjectTag}</span>
                    </div>

                    <div className="phrase-card-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${isSaved ? 'btn-amber' : ''}`}
                        onClick={() => onToggleSaveEmail(tpl.id)}
                      >
                        {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                        <span>{isSaved ? '已收藏' : '收藏'}</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => toggleExpand(tpl.id, isExpanded)}
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        <span>{isExpanded ? '收起' : '展开填表生成'}</span>
                      </button>
                    </div>
                  </header>

                  <div
                    className="email-card-heading"
                    onClick={() => toggleExpand(tpl.id, isExpanded)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleExpand(tpl.id, isExpanded);
                      }
                    }}
                  >
                    <h3 className="phrase-intent">{tpl.title}</h3>
                    <p className="phrase-zh-summary" style={{ marginTop: '0.2rem' }}>
                      {tpl.scenarioSummary}
                    </p>
                  </div>

                  {isExpanded && (
                    <div className="email-expanded-body">
                      <div className="email-fill-panel">
                        <div className="email-fill-header">
                          <span className="phrase-subsection-title">
                            1. 在线填写占位符（下方成品实时更新）
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => resetPlaceholders(tpl.id)}
                          >
                            <RotateCcw size={13} />
                            <span>还原示例</span>
                          </button>
                        </div>
                        <div className="email-placeholder-grid">
                          {tpl.placeholders.map((ph) => (
                            <label key={ph.key} className="email-field-item">
                              <span className="email-field-label">{ph.label}</span>
                              <input
                                type="text"
                                className="form-input email-field-input"
                                data-placeholder-key={ph.key}
                                value={values[ph.key] ?? ph.defaultValue}
                                onChange={(e) => updatePlaceholder(tpl, ph.key, e.target.value)}
                              />
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="email-preview-box">
                        <div className="email-preview-toolbar">
                          <span className="phrase-subsection-title">2. 成品邮件预览（可直接粘贴至 Outlook / Gmail）</span>
                          <div className="phrase-inline-actions" style={{ flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${activeAudioId === audioId ? 'btn-playing' : ''}`}
                              onClick={() =>
                                pronunciationEngine.playSentence(renderedBody, audioId, speed)
                              }
                            >
                              {activeAudioId === audioId ? (
                                <Square size={13} />
                              ) : (
                                <Volume2 size={13} />
                              )}
                              <span>朗读正文</span>
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => handleCopy(renderedSubject, `${tpl.id}:subj`)}
                            >
                              {copiedId === `${tpl.id}:subj` ? <Check size={13} /> : <Copy size={13} />}
                              <span>{copiedId === `${tpl.id}:subj` ? '已复制主题' : '复制主题'}</span>
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => handleCopy(renderedBody, `${tpl.id}:body`)}
                            >
                              {copiedId === `${tpl.id}:body` ? <Check size={13} /> : <Copy size={13} />}
                              <span>{copiedId === `${tpl.id}:body` ? '已复制正文' : '复制正文'}</span>
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => handleCopy(fullEmailText, `${tpl.id}:all`)}
                            >
                              {copiedId === `${tpl.id}:all` ? <Check size={13} /> : <Copy size={13} />}
                              <span>{copiedId === `${tpl.id}:all` ? '已复制整封' : '复制整封邮件'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="email-subject-line">
                          <span className="email-subject-prefix">Subject:</span>
                          <span className="email-subject-value">{renderedSubject}</span>
                        </div>
                        <pre className="email-body-pre">{renderedBody}</pre>

                        <div className="email-zh-toggle-row">
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => toggleZh(tpl.id)}
                          >
                            {showZh ? '隐藏中文参考译文' : '查看中文参考译文'}
                          </button>
                        </div>
                        {showZh && <p className="email-zh-box">{tpl.zhTranslation}</p>}
                      </div>

                      <div className="phrase-compare-grid">
                        <div className="phrase-avoid-box">
                          <span className="phrase-compare-label avoid">
                            ❌ 尽量避免（中式 / 生硬写法）
                          </span>
                          <p className="phrase-compare-text avoid">{tpl.avoidExample}</p>
                        </div>
                        <div className="phrase-why-box">
                          <span className="phrase-compare-label why">✅ 为什么这样写更得体</span>
                          <p className="phrase-compare-text">{tpl.whyItWorks}</p>
                        </div>
                      </div>

                      <div className="phrase-subsection">
                        <h4 className="phrase-subsection-title">逐段邮件礼仪批注</h4>
                        <div className="email-annotations-list">
                          {tpl.annotations.map((ann, aIdx) => (
                            <div key={aIdx} className="email-annotation-item">
                              <span className="email-annotation-seg">{ann.segment}</span>
                              <span className="email-annotation-note">{ann.note}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
