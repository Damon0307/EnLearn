import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  EMAIL_CATEGORY_META,
  EMAIL_TONE_META,
  type EmailPlaceholder,
  type EmailScenarioCategory,
  type EmailTemplate,
  type EmailTone,
  type UserEmailProfile,
} from '../types/emails';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';

interface EmailPlaybookViewProps {
  templates: EmailTemplate[];
  savedEmailIds: string[];
  emailProfile: UserEmailProfile;
  speed: PlaybackSpeed;
  initialFocusEmailId?: string;
  onToggleSaveEmail: (id: string) => void;
  onSaveEmailProfile: (profile: UserEmailProfile) => void;
  onAddCustomEmail: (tpl: EmailTemplate) => void;
  onDeleteCustomEmail: (id: string) => void;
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

function getDefaultValues(tpl: EmailTemplate, profile: UserEmailProfile): Record<string, string> {
  const map: Record<string, string> = {};
  for (const ph of tpl.placeholders) {
    let val = ph.defaultValue;
    if (ph.key === 'sender' && profile.senderName.trim()) {
      val = profile.senderName.trim();
    } else if (ph.key === 'project' && profile.defaultProject.trim()) {
      val = profile.defaultProject.trim();
    } else if (
      (ph.key === 'teamShoutout' || ph.key === 'recipient') &&
      ph.key === 'teamShoutout' &&
      profile.defaultTeam.trim()
    ) {
      val = profile.defaultTeam.trim();
    }
    map[ph.key] = val;
  }
  return map;
}

function extractPlaceholdersFromText(subject: string, body: string): EmailPlaceholder[] {
  const combined = `${subject}\n${body}`;
  const seen = new Set<string>();
  const list: EmailPlaceholder[] = [];
  for (const match of combined.matchAll(/\[([A-Za-z0-9_]+)\]/g)) {
    const key = match[1];
    if (!seen.has(key)) {
      seen.add(key);
      list.push({ key, label: key, defaultValue: key });
    }
  }
  return list;
}

export const EmailPlaybookView: React.FC<EmailPlaybookViewProps> = ({
  templates,
  savedEmailIds,
  emailProfile,
  speed,
  initialFocusEmailId,
  onToggleSaveEmail,
  onSaveEmailProfile,
  onAddCustomEmail,
  onDeleteCustomEmail,
  onOpenPolisherWithEmail,
}) => {
  const activeAudioId = useActiveAudio();
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'favorites' | EmailScenarioCategory
  >('all');
  const [selectedTone, setSelectedTone] = useState<'all' | EmailTone>('all');
  const [keyword, setKeyword] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() =>
    initialFocusEmailId ? new Set([initialFocusEmailId]) : new Set()
  );
  const [placeholderOverrides, setPlaceholderOverrides] = useState<
    Record<string, Record<string, string>>
  >({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shownZhIds, setShownZhIds] = useState<Set<string>>(() => new Set());

  // Global profile preset bar
  const [showProfileBar, setShowProfileBar] = useState(false);
  const [profileDraft, setProfileDraft] = useState<UserEmailProfile>(emailProfile);
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  // Add custom email drawer
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<EmailScenarioCategory>('status-milestone');
  const [newTone, setNewTone] = useState<EmailTone>('formal');
  const [newTitle, setNewTitle] = useState('');
  const [newSubjectTag, setNewSubjectTag] = useState('[Update]');
  const [newSubjectTpl, setNewSubjectTpl] = useState('[project] — status update');
  const [newBodyTpl, setNewBodyTpl] = useState(
    'Hi [recipient],\n\nQuick update on [project]: ...\n\nBest regards,\n[sender]'
  );
  const [newWhy, setNewWhy] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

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
    const list = templates.filter((tpl) => {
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
    if (initialFocusEmailId && !q && selectedCategory === 'all') {
      const idx = list.findIndex((t) => t.id === initialFocusEmailId);
      if (idx > 0) {
        const copy = [...list];
        const [focused] = copy.splice(idx, 1);
        copy.unshift(focused);
        return copy;
      }
    }
    return list;
  }, [templates, savedSet, selectedCategory, selectedTone, keyword, initialFocusEmailId]);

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
        ...(prev[tpl.id] || getDefaultValues(tpl, emailProfile)),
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

  const handleSaveProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveEmailProfile(profileDraft);
    setPlaceholderOverrides({});
    setProfileSavedToast(true);
    window.setTimeout(() => setProfileSavedToast(false), 1800);
  };

  const handleCreateCustomEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSubjectTpl.trim() || !newBodyTpl.trim()) {
      setAddError('请至少填写模板标题、邮件主题骨架与正文模板。');
      return;
    }
    const placeholders = extractPlaceholdersFromText(newSubjectTpl, newBodyTpl);
    const created: EmailTemplate = {
      id: `custom-email-${Date.now()}`,
      category: newCategory,
      title: newTitle.trim(),
      scenarioSummary: '个人自定义常用邮件模板（支持在线填空与双端同步）',
      tone: newTone,
      subjectTag: newSubjectTag.trim() || '[Update]',
      subjectTemplate: newSubjectTpl.trim(),
      bodyTemplate: newBodyTpl.trim(),
      zhTranslation: newWhy.trim() || '自定义英文邮件模板。',
      placeholders,
      avoidExample: '（自定义模板）',
      whyItWorks: newWhy.trim() || '结合个人日常业务沉淀的常用邮件骨架，方便下次直接填空复用。',
      annotations: [
        { segment: '占位符语法 [key]', note: '在主题或正文中用 [project]/[sender] 等括号标记，即可在线自动生成输入框。' },
      ],
      source: 'custom',
    };
    onAddCustomEmail(created);
    setExpandedIds(new Set([created.id]));
    setShowAddForm(false);
    setNewTitle('');
    setNewWhy('');
    setAddError(null);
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

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              id="btn-toggle-email-profile"
              className={`btn btn-sm ${showProfileBar ? 'btn-playing' : ''}`}
              onClick={() => setShowProfileBar((v) => !v)}
              title="设置默认署名与当前项目名，自动预填所有邮件模板"
            >
              <Settings2 size={14} />
              <span>默认发件预设</span>
            </button>

            <button
              type="button"
              id="btn-toggle-add-email"
              className={`btn btn-sm ${showAddForm ? 'btn-playing' : ''}`}
              onClick={() => setShowAddForm((v) => !v)}
            >
              <Plus size={14} />
              <span>新建个人模板</span>
            </button>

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
        </div>

        {showProfileBar && (
          <form className="custom-drawer-panel" onSubmit={handleSaveProfileSubmit}>
            <div className="email-fill-header">
              <span className="phrase-subsection-title">
                全局默认发件预设（保存后自动预填所有模板的署名与项目名）
              </span>
              {profileSavedToast && (
                <span style={{ fontSize: '0.78rem', color: 'var(--sage-accent)', fontWeight: 600 }}>
                  已保存并应用至所有模板
                </span>
              )}
            </div>
            <div className="email-profile-grid">
              <label className="email-field-item">
                <span className="email-field-label">常用英文署名 ([sender])</span>
                <input
                  id="input-profile-sender"
                  type="text"
                  className="form-input email-field-input"
                  value={profileDraft.senderName}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, senderName: e.target.value }))
                  }
                  placeholder="例如：Damon"
                />
              </label>
              <label className="email-field-item">
                <span className="email-field-label">当前主力项目名 ([project])</span>
                <input
                  id="input-profile-project"
                  type="text"
                  className="form-input email-field-input"
                  value={profileDraft.defaultProject}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, defaultProject: e.target.value }))
                  }
                  placeholder="例如：Gen-3 Espresso HMI"
                />
              </label>
              <label className="email-field-item">
                <span className="email-field-label">常协作团队名 ([teamShoutout])</span>
                <input
                  id="input-profile-team"
                  type="text"
                  className="form-input email-field-input"
                  value={profileDraft.defaultTeam}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, defaultTeam: e.target.value }))
                  }
                  placeholder="例如：Hardware & QA team"
                />
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.6rem' }}>
              <button type="submit" id="btn-save-email-profile" className="btn btn-sm btn-primary">
                保存并应用预设
              </button>
            </div>
          </form>
        )}

        {showAddForm && (
          <form className="custom-drawer-panel" onSubmit={handleCreateCustomEmail}>
            <div className="email-fill-header">
              <span className="phrase-subsection-title">
                新建个人邮件模板（主题或正文中用 [key] 标记占位符即可自动填空）
              </span>
            </div>
            {addError && <div className="status-banner error">{addError}</div>}
            <div className="email-placeholder-grid" style={{ marginTop: '0.45rem' }}>
              <label className="email-field-item">
                <span className="email-field-label">模板标题 *</span>
                <input
                  id="input-custom-email-title"
                  type="text"
                  className="form-input email-field-input"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：向欧洲客户同步试产固件包"
                />
              </label>
              <label className="email-field-item">
                <span className="email-field-label">归属章节</span>
                <select
                  className="form-input email-field-input"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as EmailScenarioCategory)}
                >
                  {(Object.keys(EMAIL_CATEGORY_META) as EmailScenarioCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {EMAIL_CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="email-field-item">
                <span className="email-field-label">主题前缀标签</span>
                <input
                  type="text"
                  className="form-input email-field-input"
                  value={newSubjectTag}
                  onChange={(e) => setNewSubjectTag(e.target.value)}
                  placeholder="[Action Needed] / [Weekly Update]"
                />
              </label>
              <label className="email-field-item">
                <span className="email-field-label">表达语气</span>
                <select
                  className="form-input email-field-input"
                  value={newTone}
                  onChange={(e) => setNewTone(e.target.value as EmailTone)}
                >
                  {(Object.keys(EMAIL_TONE_META) as EmailTone[]).map((t) => (
                    <option key={t} value={t}>
                      {EMAIL_TONE_META[t].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="email-field-item" style={{ marginTop: '0.55rem' }}>
              <span className="email-field-label">主题骨架 *</span>
              <input
                id="input-custom-email-subject"
                type="text"
                className="form-input email-field-input"
                value={newSubjectTpl}
                onChange={(e) => setNewSubjectTpl(e.target.value)}
              />
            </label>
            <label className="email-field-item" style={{ marginTop: '0.55rem' }}>
              <span className="email-field-label">英文正文骨架 *</span>
              <textarea
                id="input-custom-email-body"
                className="note-textarea"
                rows={4}
                value={newBodyTpl}
                onChange={(e) => setNewBodyTpl(e.target.value)}
              />
            </label>
            <label className="email-field-item" style={{ marginTop: '0.55rem' }}>
              <span className="email-field-label">使用场景 / 注意事项（可选）</span>
              <input
                type="text"
                className="form-input email-field-input"
                value={newWhy}
                onChange={(e) => setNewWhy(e.target.value)}
                placeholder="记录这封模板适合什么时候发、需要注意哪些细节"
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.65rem' }}>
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
              <button type="submit" id="btn-submit-custom-email" className="btn btn-sm btn-primary">
                保存个人模板
              </button>
            </div>
          </form>
        )}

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
              const values = placeholderOverrides[tpl.id] || getDefaultValues(tpl, emailProfile);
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
                      {tpl.source === 'custom' && <span className="badge badge-amber">个人模板</span>}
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

                      {tpl.source === 'custom' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => onDeleteCustomEmail(tpl.id)}
                          title="删除个人模板"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}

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
                      {tpl.placeholders.length > 0 && (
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
                      )}

                      <div className="email-preview-box">
                        <div className="email-preview-toolbar">
                          <span className="phrase-subsection-title">
                            2. 成品邮件预览（可直接粘贴至 Outlook / Gmail）
                          </span>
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

                      {tpl.annotations.length > 0 && (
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
                      )}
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
