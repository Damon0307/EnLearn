import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookOpenCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Settings2,
  KeyRound,
  Layers,
  Mail,
  MessagesSquare,
  Palette,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import './App.css';
import { BOOTSTRAP_ENTRY, loadBuiltinSeedWords } from './data/seedWords';
import { loadCommunicationPatterns } from './data/communicationPatterns';
import { loadEmailTemplates } from './data/emailTemplates';
import type { CommunicationPattern } from './types/phrases';
import type { EmailTemplate } from './types/emails';
import type { PolishResult, PolishScenario } from './types/polish';
import {
  CATEGORY_META,
  type MasteryStatus,
  type SavedWordRecord,
  type WordEntry,
} from './types/vocabulary';
import {
  enrollWordForLearning,
  getAllCustomEntries,
  getAllSavedWords,
  getSavedEmailIds,
  getSavedPhraseIds,
  getSavedPolishedItems,
  getSyncMeta,
  getWordExclusions,
  setWordExcluded,
  removePolishedItem,
  removeSavedWord,
  saveCustomEntry,
  saveOrUpdateWord,
  savePolishedItem,
  shouldShowSyncReminder,
  toggleBookmarkWord,
  toggleSavedEmailId,
  toggleSavedPhraseId,
  updateWordMastery,
  updateWordNoteAndTags,
  type SyncMeta,
} from './services/storage';
import { lookupWithDeepSeek } from './services/deepseek';
import type { PlaybackSpeed } from './services/pronunciation';
import { isWordDueForReview } from './utils/srs';
import { filterLearningData, getExcludedKeys } from './utils/wordExclusions';
import { cleanLookupQuery, lookupKey, prepareLookupEntry, wordLookupMatches } from './utils/wordLookup';
import { WordStudySheet } from './components/WordStudySheet';
import { LexiconExplorerView } from './components/LexiconExplorerView';
import { CommunicationPlaybookView } from './components/CommunicationPlaybookView';
import { EmailPlaybookView } from './components/EmailPlaybookView';
import { SavedNotebookView } from './components/SavedNotebookView';
import { FlashcardReviewView, type ReviewDeckSource } from './components/FlashcardReviewView';
import { SyncAndSettingsModal } from './components/SyncAndSettingsModal';
import { DailyLearningView } from './components/DailyLearningView';
import { APP_THEMES, loadAppTheme, parseAppTheme, persistAppTheme } from './utils/theme';
import { loadWorkspacePreferences, persistWorkspacePreferences, type WorkspacePreferences } from './utils/workspacePreferences';
import { WorkspaceContext } from './hooks/useTrainingControls';
import { type Checkpoint } from './utils/trainingResume';
import { ReadingPreferences } from './components/ReadingPreferences';
import './Workspace.css';

const ContrastPracticeView = React.lazy(() => import('./components/ContrastPracticeView').then(module => ({ default: module.ContrastPracticeView })));

const LearningRecordsView = React.lazy(() => import('./components/LearningRecordsView').then(module => ({ default: module.LearningRecordsView })));
type NavTab = 'daily' | 'lookup' | 'lexicon' | 'contrast' | 'phrases' | 'emails' | 'scene' | 'meeting' | 'saved' | 'review' | 'records';
const NAV_GROUPS = [
  { id: 'daily', label: '今日学习', icon: CalendarDays, tabs: [{ id: 'daily', label: '今日学习', icon: CalendarDays }] },
  { id: 'vocab', label: '词汇书房', icon: Layers, tabs: [{ id: 'lexicon', label: '核心词库', icon: Layers }, { id: 'lookup', label: '查词解析', icon: Search }, { id: 'contrast', label: '近义辨析', icon: ArrowLeftRight }] },
  { id: 'expression', label: '表达训练', icon: MessagesSquare, tabs: [{ id: 'scene', label: '生活实战', icon: MessagesSquare }, { id: 'phrases', label: '沟通句式', icon: MessagesSquare }, { id: 'meeting', label: '会议模拟', icon: MessagesSquare }, { id: 'emails', label: '邮件往来', icon: Mail }] },
  { id: 'review', label: '巩固复习', icon: BookOpenCheck, tabs: [{ id: 'review', label: '闪卡速刷', icon: BookOpenCheck }, { id: 'saved', label: '生词本', icon: Bookmark }] },
  { id: 'records', label: '学习记录', icon: ChartNoAxesCombined, tabs: [{ id: 'records', label: '学习记录', icon: ChartNoAxesCombined }] },
] as const;

const FEATURED_QUICK_TERMS = [
  'framebuffer',
  'vsync',
  'screen tearing',
  'bring-up',
  'hmi',
  'heat pump',
  'descaling',
  'tumble dryer',
  'bandwidth',
  'address',
  'push back',
  'idempotent',
  'nit',
  'sanity check',
  'workaround',
];

export function App() {
  const [activeTab, setTab] = useState<NavTab>('daily');
  const [viewSerial, setViewSerial] = useState(0);
  const [resumeRequest, setResumeRequest] = useState<Checkpoint | null>(null);
  const [preferences, setPreferences] = useState(loadWorkspacePreferences);
  const [readingSettingsOpen, setReadingSettingsOpen] = useState(false);
  const [preferencesError, setPreferencesError] = useState(false);
  const setActiveTab = useCallback((tab: NavTab) => {
    setResumeRequest(null);
    setTab(tab);
    setViewSerial(v => v + 1);
  }, []);
  function continueTraining(checkpoint: Checkpoint) {
    setResumeRequest(checkpoint);
    setTab(checkpoint.kind === 'contrast' ? 'contrast' : checkpoint.kind === 'scene' ? 'scene' : 'daily');
    setViewSerial(v => v + 1);
  }
  function changePreferences(next: WorkspacePreferences) {
    setPreferences(next);
    setPreferencesError(!persistWorkspacePreferences(next));
  }
  const [theme, setTheme] = useState(loadAppTheme);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1.0);

  // Vocabulary, Phrases, Emails & User Data State
  const [learningReady, setLearningReady] = useState(false);
  const [learningError, setLearningError] = useState(false);
  const [builtinWords, setBuiltinWords] = useState<WordEntry[]>([BOOTSTRAP_ENTRY]);
  const [customEntries, setCustomEntries] = useState<WordEntry[]>([]);
  const [savedWords, setSavedWords] = useState<SavedWordRecord[]>([]);
  const [wordExclusions, setWordExclusions] = useState(getWordExclusions);
  const [exclusionError, setExclusionError] = useState('');
  const [communicationPatterns, setCommunicationPatterns] = useState<CommunicationPattern[]>([]);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([]);
  const [savedPhraseIds, setSavedPhraseIds] = useState<string[]>(() => getSavedPhraseIds());
  const [savedEmailIds, setSavedEmailIds] = useState<string[]>(() => getSavedEmailIds());
  const [savedPolishedItems, setSavedPolishedItems] = useState<PolishResult[]>(() =>
    getSavedPolishedItems()
  );
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(() => getSyncMeta());
  const [selectedTermKey, setSelectedTermKey] = useState<string>('');
  const [phrasesConfig, setPhrasesConfig] = useState<{
    subMode: 'book' | 'polish';
    scenario: PolishScenario;
    seq: number;
  }>({ subMode: 'book', scenario: 'slack', seq: 0 });

  // Search & DeepSeek Lookup State
  const [searchInput, setSearchInput] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [submittedTerm, setSubmittedTerm] = useState('');
  const lookupGeneration = useRef(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [isLookingUpAi, setIsLookingUpAi] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Modal & Review Deck State
  const [modalState, setModalState] = useState<{ open: boolean; tab: 'sync' | 'deepseek' }>({
    open: false,
    tab: 'sync',
  });
  const [reviewDefaultDeck, setReviewDefaultDeck] = useState<ReviewDeckSource | undefined>(
    undefined
  );

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const globalSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    persistAppTheme(theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.readingFont = preferences.fontSize;
    root.dataset.readingSpacing = preferences.lineSpacing;
    root.dataset.readingWidth = preferences.readingWidth;
  }, [preferences.fontSize, preferences.lineSpacing, preferences.readingWidth]);

  const reloadLocalData = useCallback(async () => {
    const [saved, custom] = await Promise.all([getAllSavedWords(), getAllCustomEntries()]);
    setSavedWords(saved);
    setCustomEntries(custom);
    setSavedPhraseIds(getSavedPhraseIds());
    setSavedEmailIds(getSavedEmailIds());
    setSavedPolishedItems(getSavedPolishedItems());
    setWordExclusions(getWordExclusions());
    setSyncMeta(getSyncMeta());
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadBuiltinSeedWords(),
      loadCommunicationPatterns(),
      loadEmailTemplates(),
      getAllSavedWords(),
      getAllCustomEntries(),
    ]).then(([builtin, patterns, emails, saved, custom]) => {
      if (mounted) {
        setBuiltinWords(builtin);
        setCommunicationPatterns(patterns);
        setEmailTemplates(emails);
        setSavedWords(saved);
        setCustomEntries(custom);
        setLearningReady(true);
      }
    }).catch(() => { if (mounted) setLearningError(true); });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (readingSettingsOpen || e.isComposing || e.defaultPrevented) return;
      if (e.key === 'Escape' && modalState.open) {
        e.preventDefault();
        setModalState((s) => ({ ...s, open: false }));
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing =
        tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;

      const isLookupShortcut = (!modalState.open && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') ||
        (preferences.shortcuts && e.key === '/' && !isEditing && !modalState.open && !e.metaKey && !e.ctrlKey && !e.altKey);
      if (isLookupShortcut) {
        e.preventDefault();
        const quick = globalSearchRef.current;
        if (quick && quick.getClientRects().length > 0) { quick.focus(); quick.select(); }
        else {
          setActiveTab('lookup');
          window.setTimeout(() => { searchInputRef.current?.focus(); searchInputRef.current?.select(); },20);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [modalState.open, readingSettingsOpen, preferences.shortcuts, setActiveTab]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Combined Dictionary Map (Custom DeepSeek entries override or augment built-in 1,000+ entries)
  const { allEntries, dictionaryMap } = useMemo(() => {
    const map = new Map<string, WordEntry>();
    for (const entry of builtinWords) {
      map.set(entry.normalizedTerm, entry);
    }
    for (const custom of customEntries) {
      // If a future built-in vocabulary update includes a cached word, keep
      // that core word eligible regardless of its old lookup-only flag.
      map.set(custom.normalizedTerm, map.has(custom.normalizedTerm) ? { ...custom, lookupOnly:false } : custom);
    }
    return {
      allEntries: Array.from(map.values()),
      dictionaryMap: map,
    };
  }, [builtinWords, customEntries]);

  const savedMap = useMemo(
    () => new Map(savedWords.map((item) => [item.normalizedTerm, item])),
    [savedWords]
  );

  const excludedKeys = useMemo(() => getExcludedKeys(wordExclusions), [wordExclusions]);
  const activeLearning = useMemo(() => filterLearningData(allEntries, savedWords, excludedKeys), [allEntries, savedWords, excludedKeys]);

  function handleSetWordExcluded(normalizedTerm: string, excluded: boolean): boolean {
    try {
      setWordExclusions(setWordExcluded(normalizedTerm, excluded));
      setSyncMeta(getSyncMeta());
      setExclusionError('');
      return true;
    } catch {
      setExclusionError('无法保存停学设置，请检查浏览器存储空间后重试。');
      return false;
    }
  }

  const currentEntry = dictionaryMap.get(selectedTermKey);
  const suggestions = useMemo(() => wordLookupMatches(allEntries, searchInput), [searchInput, allEntries]);
  const resultMatches = useMemo(() => wordLookupMatches(allEntries, submittedTerm, 12), [allEntries, submittedTerm]);

  function invalidateLookup() {
    lookupGeneration.current += 1;
    setIsLookingUpAi(false);
    setLookupError(null);
  }

  function changeLookupInput(value: string) {
    invalidateLookup();
    setSearchInput(value);
    setSelectedTermKey('');
    setSubmittedTerm('');
    setHighlightIdx(-1);
    setShowDropdown(Boolean(value.trim()));
  }

  const selectWordEntry = (entry: WordEntry) => {
    invalidateLookup();
    setSearchInput(entry.term);
    setSubmittedTerm(entry.term);
    setSelectedTermKey(entry.normalizedTerm);
    setActiveTab('lookup');
    setShowDropdown(false);
    setHighlightIdx(-1);
  };

  function searchWord(raw: string) {
    const clean = cleanLookupQuery(raw);
    if (!clean || (!learningReady && !learningError)) return;
    const key = lookupKey(clean);
    const exact = dictionaryMap.get(key) ?? wordLookupMatches(allEntries, clean).find(entry => lookupKey(entry.normalizedTerm) === key);
    if (exact) { selectWordEntry(exact); return; }
    invalidateLookup();
    setSearchInput(clean);
    setSubmittedTerm(clean);
    setSelectedTermKey('');
    setActiveTab('lookup');
    setShowDropdown(false);
    setHighlightIdx(-1);
  }

  const handleDeepSeekLookup = async (rawTerm: string) => {
    const clean = cleanLookupQuery(rawTerm);
    if (!clean) return;
    const generation = ++lookupGeneration.current;
    setSearchInput(clean);
    setSubmittedTerm(clean);
    setSelectedTermKey(dictionaryMap.has(lookupKey(clean)) ? lookupKey(clean) : '');
    setActiveTab('lookup');
    setLookupError(null);
    setIsLookingUpAi(true);
    setShowDropdown(false);
    try {
      const result = await lookupWithDeepSeek(clean);
      if (generation !== lookupGeneration.current) return;
      const entry = prepareLookupEntry(result, dictionaryMap.get(result.normalizedTerm));
      await saveCustomEntry(entry);
      if (generation !== lookupGeneration.current) return;
      await reloadLocalData();
      if (generation !== lookupGeneration.current) return;
      setSearchInput(entry.term);
      setSubmittedTerm(entry.term);
      setSelectedTermKey(entry.normalizedTerm);
    } catch (err) {
      if (generation === lookupGeneration.current) setLookupError(err instanceof Error ? err.message : 'DeepSeek 查词失败');
    } finally {
      if (generation === lookupGeneration.current) setIsLookingUpAi(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showDropdown && highlightIdx >= 0 && suggestions[highlightIdx]) {
      selectWordEntry(suggestions[highlightIdx]);
      return;
    }
    searchWord(searchInput);
  };

  async function handleEnrollWord(entry: WordEntry): Promise<boolean> {
    try {
      await enrollWordForLearning(entry, [CATEGORY_META[entry.category]?.label || '主动加入']);
      const restored = !excludedKeys.has(entry.normalizedTerm) || handleSetWordExcluded(entry.normalizedTerm, false);
      await reloadLocalData();
      return restored;
    } catch {
      return false;
    }
  }

  const handleToggleBookmark = async (entry: WordEntry) => {
    const defaultTag = CATEGORY_META[entry.category]?.label
      ? [CATEGORY_META[entry.category].label]
      : [];
    await toggleBookmarkWord(entry, defaultTag);
    await reloadLocalData();
  };

  const handleChangeMastery = async (normalizedTerm: string, status: MasteryStatus) => {
    await updateWordMastery(normalizedTerm, status, true);
    await reloadLocalData();
  };

  const handleEnsureBookmarkedAndMark = async (entry: WordEntry, status: MasteryStatus) => {
    const now = Date.now();
    await saveOrUpdateWord({
      normalizedTerm: entry.normalizedTerm,
      term: entry.term,
      masteryStatus: status,
      tags: [CATEGORY_META[entry.category]?.label || '会前速刷'],
      personalNote: '',
      reviewCount: 1,
      lastReviewedAt: now,
      favoritedAt: now,
      updatedAt: now,
    });
    await reloadLocalData();
  };

  const handleSaveNoteAndTags = async (
    normalizedTerm: string,
    updates: { personalNote?: string; tags?: string[] }
  ) => {
    await updateWordNoteAndTags(normalizedTerm, updates);
    await reloadLocalData();
  };

  const handleRemoveSaved = async (normalizedTerm: string) => {
    await removeSavedWord(normalizedTerm);
    await reloadLocalData();
  };

  const handleToggleSavePhrase = (phraseId: string) => {
    const result = toggleSavedPhraseId(phraseId);
    setSavedPhraseIds(result.ids);
    setSyncMeta(getSyncMeta());
  };

  const handleToggleSaveEmail = (emailId: string) => {
    const result = toggleSavedEmailId(emailId);
    setSavedEmailIds(result.ids);
    setSyncMeta(getSyncMeta());
  };

  const handleSavePolishedItem = (item: PolishResult) => {
    const next = savePolishedItem(item);
    setSavedPolishedItems(next);
    setSyncMeta(getSyncMeta());
  };

  const handleRemovePolishedItem = (id: string) => {
    const next = removePolishedItem(id);
    setSavedPolishedItems(next);
    setSyncMeta(getSyncMeta());
  };

  const dueCount = useMemo(
    () => activeLearning.saved.filter((w) => isWordDueForReview(w)).length,
    [activeLearning.saved]
  );

  const totalUserItems =
    savedWords.length +
    customEntries.length +
    savedPhraseIds.length +
    savedEmailIds.length +
    savedPolishedItems.length +
    wordExclusions.length;

  const syncReminder = useMemo(
    () => shouldShowSyncReminder(syncMeta, totalUserItems),
    [syncMeta, totalUserItems]
  );

  const group = NAV_GROUPS.find(item => item.tabs.some(tab => tab.id === activeTab)) ?? NAV_GROUPS[0];
  function navigateTab(tab: NavTab) {
    if (tab === 'phrases') setPhrasesConfig(prev => ({ subMode: 'book', scenario: 'slack', seq: prev.seq + 1 }));
    if (tab === 'review') setReviewDefaultDeck(undefined);
    setActiveTab(tab);
  }
  const navCount = (tab: NavTab) => tab === 'lexicon' ? activeLearning.entries.length : tab === 'phrases' ? communicationPatterns.length : tab === 'emails' ? emailTemplates.length : tab === 'saved' ? activeLearning.saved.length : tab === 'review' ? dueCount || null : null;
  return (
    <WorkspaceContext.Provider value={preferences}>
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              EN
            </div>
            <div className="brand-title-wrap">
              <h1 className="brand-title">EnLearn 个人英语书房</h1>
              <span className="brand-subtitle">
                日常英语 · 专业研发英语 · 美音跟读
              </span>
            </div>
          </div>

          <div className="toolbar-actions">
            <button
              type="button"
              id="btn-toggle-speed"
              className="btn speed-pill"
              onClick={() => setSpeed((s) => (s === 1.0 ? 0.8 : 1.0))}
              title="切换美式英语发音语速（1.0x 会议常速 / 0.8x 慢速清晰跟读）"
            >
              US {speed.toFixed(1)}x
            </button>

            <button
              type="button"
              id="btn-open-sync"
              className="btn"
              onClick={() => setModalState({ open: true, tab: 'sync' })}
              title={
                syncReminder.remind
                  ? syncReminder.reason
                  : '家里电脑与公司电脑导入/导出生词本'
              }
              style={{ position: 'relative' }}
            >
              <ArrowLeftRight size={15} />
              <span>导入 / 导出</span>
              {syncReminder.remind && (
                <span className="sync-dot" aria-label="有未导出本地变更" />
              )}
            </button>

            <button
              type="button"
              id="btn-open-deepseek"
              className="btn"
              onClick={() => setModalState({ open: true, tab: 'deepseek' })}
              title="配置 DeepSeek API 接口密钥"
            >
              <KeyRound size={15} />
              <span>DeepSeek</span>
            </button>

            <label className="theme-selector" title="选择网站主题">
              <Palette size={16} aria-hidden="true" />
              <select id="btn-toggle-theme" value={theme} onChange={event => setTheme(parseAppTheme(event.target.value))} aria-label="网站主题">
                {APP_THEMES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <button type="button" className="btn reading-settings-button" onClick={() => setReadingSettingsOpen(true)} aria-label="阅读与学习设置" title="阅读与学习设置"><Settings2 size={16}/> <span>阅读设置</span></button>
          </div>
          <div className="workspace-nav-row">
          <nav className="primary-nav workspace-nav" aria-label="主导航">
            {NAV_GROUPS.map(item => <button type="button" key={item.id} id={item.tabs.length === 1 ? 'nav-tab-' + item.tabs[0].id : 'nav-group-' + item.id}
              className={'nav-tab ' + (group.id === item.id ? 'active' : '')}
              aria-current={group.id === item.id ? 'true' : undefined}
              onClick={() => navigateTab(item.tabs[0].id)}><item.icon size={16}/><span>{item.label}</span></button>)}
          </nav>
          {activeTab !== 'lookup' && <form className="global-lookup" role="search" aria-label="全站快速查词" onSubmit={event => {
            event.preventDefault();
            if (!cleanLookupQuery(globalSearch)) { setActiveTab('lookup'); window.setTimeout(() => searchInputRef.current?.focus(),20); return; }
            searchWord(globalSearch); setGlobalSearch('');
          }}>
            <Search size={17} aria-hidden="true" className="global-lookup-icon"/>
            <input ref={globalSearchRef} id="input-global-lookup" aria-label="全站查词" type="search" value={globalSearch}
              onChange={event => setGlobalSearch(event.target.value)} placeholder="输入单词或短语" autoComplete="off" maxLength={200}/>
            {!globalSearch && preferences.shortcuts && <kbd className="global-lookup-key">/</kbd>}
            <button type="submit" id="btn-global-lookup" className="btn btn-sm" disabled={!!globalSearch.trim() && !learningReady && !learningError}>查词</button>
          </form>}
          </div>
          {group.tabs.length > 1 && <nav className="workspace-subnav" aria-label={group.label + '子导航'}>
            {group.tabs.map(tab => <button type="button" key={tab.id} id={'nav-tab-' + tab.id} className={'workspace-subtab ' + (activeTab === tab.id ? 'active' : '')}
              aria-current={activeTab === tab.id ? 'page' : undefined} onClick={() => navigateTab(tab.id)}>{tab.label}{navCount(tab.id) !== null && <span className="nav-count">{navCount(tab.id)}</span>}</button>)}
          </nav>}
        </div>
      </header>

      <main className="main-container">
        {exclusionError && <div className="status-banner error" role="alert">{exclusionError}</div>}
        {preferencesError && <div className="status-banner error" role="alert">阅读偏好无法写入本地存储，刷新后可能丢失。</div>}
        {(activeTab === 'daily' || activeTab === 'scene' || activeTab === 'meeting') && (
          <>
            {learningError && <div className="status-banner error" role="alert">无法加载本地学习资料。请刷新重试；会议模拟仍可使用。 <button className="btn btn-sm" type="button" onClick={() => window.location.reload()}>刷新</button></div>}
            <DailyLearningView
              key={activeTab + ':' + viewSerial}
              initialMode={activeTab === 'scene' ? 'scene' : activeTab === 'meeting' ? 'meeting' : resumeRequest?.kind === 'words' || resumeRequest?.kind === 'phrases' ? resumeRequest.kind : 'overview'}
              resumeRequest={resumeRequest}
              onResume={continueTraining}
              onReturnHome={activeTab !== 'daily' ? () => setActiveTab('daily') : undefined}
              entries={activeLearning.entries}
              savedWords={activeLearning.saved}
              onExcludeWord={handleSetWordExcluded}
              patterns={communicationPatterns}
              savedPhraseIds={savedPhraseIds}
              dueCount={dueCount}
              ready={learningReady}
              speed={speed}
              onMarkSavedMastery={handleChangeMastery}
              onEnsureBookmarkedAndMark={handleEnsureBookmarkedAndMark}
              onOpenSettings={() => setModalState({ open: true, tab: 'deepseek' })}
              onQuickAction={(action) => {
                if (action === 'polish') {
                  setPhrasesConfig((prev) => ({ subMode: 'polish', scenario: 'slack', seq: prev.seq + 1 }));
                  setActiveTab('phrases');
                } else if (action === 'review') {
                  setReviewDefaultDeck(dueCount > 0 ? 'due' : activeLearning.saved.length > 0 ? 'saved' : 'daily-core');
                  setActiveTab('review');
                } else {
                  setActiveTab(action);
                  if (action === 'lookup') window.setTimeout(() => searchInputRef.current?.focus(), 20);
                }
              }}
            />
          </>
        )}

        {activeTab === 'contrast' && <React.Suspense fallback={<div className="status-banner" role="status">正在加载近义词辨析…</div>}><ContrastPracticeView key={viewSerial} speed={speed} excluded={excludedKeys} resumeRequest={resumeRequest} onBack={() => setActiveTab('daily')} /></React.Suspense>}

        {activeTab === 'records' && <React.Suspense fallback={<div className="status-banner" role="status">正在加载学习记录…</div>}><LearningRecordsView entries={activeLearning.entries} excluded={excludedKeys} dueCount={dueCount} ready={learningReady} onNavigate={navigateTab}/></React.Suspense>}

        {activeTab === 'lookup' && (
          <>
            <section className="lookup-search-panel lookup-main-panel" aria-label="英语查词搜索">
              <div className="lookup-heading-row"><h2 className="lookup-heading">查词解析</h2>{dueCount > 0 && <button type="button" id="btn-lookup-due-banner" className="btn btn-sm btn-ghost" onClick={() => {setReviewDefaultDeck('due');setActiveTab('review');}}>到期复习 {dueCount} 个词</button>}</div>
              <div ref={searchBoxRef} style={{position:'relative'}}>
                <form className="search-bar-row" onSubmit={handleSearchSubmit}>
                  <div className="search-input-wrap">
                    <Search size={18} className="search-icon"/>
                    <input ref={searchInputRef} id="input-word-lookup" aria-label="搜索英文单词或中文释义" type="search" className="search-input"
                      value={searchInput} onFocus={() => setShowDropdown(!!searchInput.trim())}
                      onChange={event => changeLookupInput(event.target.value)}
                      onKeyDown={event => {
                        if (event.nativeEvent.isComposing) return;
                        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length > 0) {
                          event.preventDefault(); setShowDropdown(true);
                          setHighlightIdx(i => event.key === 'ArrowDown' ? (i+1)%suggestions.length : i < 0 ? suggestions.length-1 : (i-1+suggestions.length)%suggestions.length);
                        } else if (event.key === 'Escape') { setShowDropdown(false); setHighlightIdx(-1); }
                      }}
                      role="combobox" aria-autocomplete="list" aria-expanded={showDropdown && !!searchInput.trim()}
                      aria-controls={showDropdown && searchInput.trim() ? 'lookup-suggestions' : undefined}
                      aria-activedescendant={showDropdown && highlightIdx >= 0 ? 'lookup-option-'+highlightIdx : undefined}
                      placeholder="输入英文单词、短语或中文释义" autoComplete="off" maxLength={200}/>
                    {searchInput && <button type="button" className="clear-search-btn" onClick={() => { changeLookupInput(''); searchInputRef.current?.focus(); }} aria-label="清空输入"><X size={16}/></button>}
                  </div>
                  <button type="submit" id="btn-submit-lookup" className="btn btn-primary" disabled={!searchInput.trim() || (!learningReady && !learningError)}><Search size={16}/> 立即查词</button>
                </form>
                {showDropdown && searchInput.trim() && <div className="suggestions-dropdown" id="lookup-suggestions" role="listbox" aria-label="本地匹配词条">
                  {suggestions.map((item,idx) => <button type="button" role="option" aria-selected={idx === highlightIdx} id={'lookup-option-'+idx} key={item.normalizedTerm}
                    className={'suggestion-item '+(idx===highlightIdx?'highlighted':'')} onClick={() => selectWordEntry(item)}>
                    <span className="suggestion-left"><span className="suggestion-term">{item.term}</span>{item.pos && <span className="word-pos">{item.pos}</span>}</span>
                    <span className="suggestion-meaning">{item.generalMeaning}</span>
                  </button>)}
                  {!suggestions.length && <div className="lookup-no-suggestion">暂无本地匹配，按回车查看进一步查词选项。</div>}
                </div>}
              </div>
              {!searchInput && !currentEntry && <><p className="lookup-helper">支持 {learningReady ? allEntries.length + ' 个本地词目' : '本地词库'}。查阅不改变学习计划，遇到值得记住的词再加入学习。</p>
                <details className="lookup-quick-terms"><summary>常用研发词快捷入口</summary><div className="quick-chips-row">
                  {FEATURED_QUICK_TERMS.map(term => <button key={term} type="button" className="term-chip" onClick={() => searchWord(term)}>{term}</button>)}
                </div></details></>}
              {isLookingUpAi && <p className="lookup-helper" role="status">正在使用 DeepSeek 解析「{submittedTerm}」…</p>}
              {lookupError && <div className="status-banner error lookup-error" role="alert"><span>{lookupError}</span>
                {/(Key|配置)/i.test(lookupError) && <button type="button" className="btn btn-sm" onClick={() => setModalState({open:true,tab:'deepseek'})}>配置 DeepSeek</button>}
              </div>}
            </section>
            {submittedTerm && !currentEntry && !isLookingUpAi && <section className="lookup-search-panel lookup-results" aria-label="查词结果">
              <h3>{/[\u4e00-\u9fff]/.test(submittedTerm) && resultMatches.length ? '本地检索结果' : '本地词库未找到精确词条'}</h3>
              <p className="lookup-helper">“{submittedTerm}”{resultMatches.length ? '：选择下方相关词条，或继续 AI 解析。' : ' 暂无本地释义，可检查拼写或使用已配置的 DeepSeek 解析。'}</p>
              {!!resultMatches.length && <div className="lookup-result-list">{resultMatches.map(item => <button type="button" className="lookup-result-row" key={item.normalizedTerm} onClick={() => selectWordEntry(item)}>
                <strong>{item.term}</strong><span>{item.generalMeaning || item.techMeaning}</span>
              </button>)}</div>}
              <button id="btn-force-deepseek" className="btn btn-primary" type="button" disabled={isLookingUpAi} onClick={() => void handleDeepSeekLookup(submittedTerm)}><Sparkles size={16}/> 使用 DeepSeek 解析</button>
              <p className="lookup-helper">新词解析后默认仅查阅；主动加入学习才进入复习队列。AI 释义可能有误，请结合实际语境。</p>
            </section>}
            {currentEntry && (
              <WordStudySheet
                key={`${currentEntry.normalizedTerm}:${savedMap.get(currentEntry.normalizedTerm)?.updatedAt ?? 0}`}
                entry={currentEntry}
                savedRecord={savedMap.get(currentEntry.normalizedTerm)}
                excluded={excludedKeys.has(currentEntry.normalizedTerm)}
                onSetExcluded={handleSetWordExcluded}
                speed={speed}
                isRefreshingDeepSeek={isLookingUpAi}
                onEnroll={handleEnrollWord}
                onRemoveSaved={handleRemoveSaved}
                onChangeMastery={handleChangeMastery}
                onSaveNoteAndTags={handleSaveNoteAndTags}
                onRefreshWithDeepSeek={handleDeepSeekLookup}
              />
            )}
          </>
        )}

        {activeTab === 'lexicon' && (
          <LexiconExplorerView
            allEntries={activeLearning.catalog}
            savedMap={savedMap}
            excludedKeys={excludedKeys}
            onSetExcluded={handleSetWordExcluded}
            speed={speed}
            onSelectEntry={selectWordEntry}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {activeTab === 'phrases' && (
          <CommunicationPlaybookView
            key={phrasesConfig.seq}
            patterns={communicationPatterns}
            savedPhraseIds={savedPhraseIds}
            savedPolishedItems={savedPolishedItems}
            speed={speed}
            initialSubMode={phrasesConfig.subMode}
            initialPolishScenario={phrasesConfig.scenario}
            onToggleSavePhrase={handleToggleSavePhrase}
            onSavePolishedItem={handleSavePolishedItem}
            onRemovePolishedItem={handleRemovePolishedItem}
            onOpenDeepSeekSettings={() => setModalState({ open: true, tab: 'deepseek' })}
          />
        )}

        {activeTab === 'emails' && (
          <EmailPlaybookView
            templates={emailTemplates}
            savedEmailIds={savedEmailIds}
            speed={speed}
            onToggleSaveEmail={handleToggleSaveEmail}
            onOpenPolisherWithEmail={() => {
              setPhrasesConfig((prev) => ({ subMode: 'polish', scenario: 'email', seq: prev.seq + 1 }));
              setActiveTab('phrases');
            }}
          />
        )}

        {activeTab === 'saved' && (
          <SavedNotebookView
            savedWords={activeLearning.saved}
            dictionaryMap={dictionaryMap}
            speed={speed}
            onSelectWord={(norm) => {
              const entry = dictionaryMap.get(norm);
              if (entry) {
                selectWordEntry(entry);
              } else {
                const term = savedMap.get(norm)?.term || norm;
                searchWord(term);
              }
            }}
            onChangeMastery={handleChangeMastery}
            onRemoveSaved={handleRemoveSaved}
            onSetExcluded={handleSetWordExcluded}
            onOpenSyncModal={() => setModalState({ open: true, tab: 'sync' })}
            onStartReviewSaved={(deck) => {
              setReviewDefaultDeck(deck || 'saved');
              setActiveTab('review');
            }}
          />
        )}

        {activeTab === 'review' && (
          <FlashcardReviewView
            allEntries={activeLearning.entries}
            savedWords={activeLearning.saved}
            onExcludeWord={handleSetWordExcluded}
            dictionaryMap={dictionaryMap}
            patterns={communicationPatterns}
            savedPhraseIds={savedPhraseIds}
            speed={speed}
            defaultDeck={reviewDefaultDeck}
            onMarkSavedMastery={handleChangeMastery}
            onEnsureBookmarkedAndMark={handleEnsureBookmarkedAndMark}
            onToggleSavePhrase={handleToggleSavePhrase}
          />
        )}
      </main>

      {readingSettingsOpen && <ReadingPreferences value={preferences} onChange={changePreferences} onClose={() => setReadingSettingsOpen(false)}/>}
      {modalState.open && (
        <SyncAndSettingsModal
          initialTab={modalState.tab}
          savedWords={savedWords}
          dictionaryMap={dictionaryMap}
          syncReminder={syncReminder}
          onClose={() => setModalState((s) => ({ ...s, open: false }))}
          onDataImported={reloadLocalData}
        />
      )}
    </div>
    </WorkspaceContext.Provider>
  );
}

export default App;
