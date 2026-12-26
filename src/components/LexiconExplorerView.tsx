import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Mic,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import {
  CATEGORY_META,
  isEverydayCategory,
  type EngineeringCategory,
  type SavedWordRecord,
  type WordEntry,
} from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { useShadowPlayer } from '../hooks/useShadowPlayer';

interface LexiconExplorerViewProps {
  allEntries: WordEntry[];
  savedMap: Map<string, SavedWordRecord>;
  excludedKeys: ReadonlySet<string>;
  speed: PlaybackSpeed;
  onSelectEntry: (entry: WordEntry) => void;
  onToggleBookmark: (entry: WordEntry) => void;
  onSetExcluded: (normalizedTerm: string, excluded: boolean) => boolean;
}

const PAGE_SIZE = 25;

export const LexiconExplorerView: React.FC<LexiconExplorerViewProps> = ({
  allEntries,
  savedMap,
  excludedKeys,
  speed,
  onSelectEntry,
  onToggleBookmark,
  onSetExcluded,
}) => {
  const activeAudioId = useActiveAudio();
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'everyday' | 'professional' | EngineeringCategory>('all');
  const [keyword, setKeyword] = useState('');
  const [onlyUnbookmarked, setOnlyUnbookmarked] = useState(false);
  const [onlyPronunciationAlerts, setOnlyPronunciationAlerts] = useState(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [page, setPage] = useState(1);

  const visibleEntries = useMemo(() => allEntries.filter(entry => excludedKeys.has(entry.normalizedTerm) === showExcluded), [allEntries, excludedKeys, showExcluded]);
  const excludedCount = allEntries.length - allEntries.filter(entry => !excludedKeys.has(entry.normalizedTerm)).length;
  const orphanedExcluded = useMemo(() => {
    const known = new Set(allEntries.map(entry => entry.normalizedTerm));
    return [...excludedKeys].filter(key => !known.has(key));
  }, [allEntries, excludedKeys]);

  const pronunciationAlertCount = useMemo(
    () => visibleEntries.filter((e) => Boolean(e.pronunciationAlert?.trim())).length,
    [visibleEntries]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: visibleEntries.length, everyday: 0, professional: 0 };
    for (const item of visibleEntries) {
      counts[item.category] = (counts[item.category] || 0) + 1;
      counts[isEverydayCategory(item.category) ? 'everyday' : 'professional']++;
    }
    return counts;
  }, [visibleEntries]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return visibleEntries.filter((entry) => {
      if (selectedCategory === 'everyday' && !isEverydayCategory(entry.category)) return false;
      if (selectedCategory === 'professional' && isEverydayCategory(entry.category)) return false;
      if (selectedCategory !== 'all' && selectedCategory !== 'everyday' && selectedCategory !== 'professional' && entry.category !== selectedCategory) return false;
      if (onlyUnbookmarked && savedMap.has(entry.normalizedTerm)) return false;
      if (onlyPronunciationAlerts && !entry.pronunciationAlert?.trim()) return false;
      if (!q) return true;
      return (
        entry.normalizedTerm.includes(q) ||
        entry.techMeaning.toLowerCase().includes(q) ||
        entry.generalMeaning.toLowerCase().includes(q) ||
        entry.usages.some((u) => u.toLowerCase().includes(q)) ||
        (entry.pronunciationAlert?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [visibleEntries, selectedCategory, onlyUnbookmarked, onlyPronunciationAlerts, savedMap, keyword]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const player = useShadowPlayer(filtered, speed);

  const handleCategoryChange = (cat: 'all' | 'everyday' | 'professional' | EngineeringCategory) => {
    setSelectedCategory(cat);
    setPage(1);
  };

  return (
    <div className="explorer-layout">
      <aside className="category-sidebar" aria-label="日常与专业英语分类">
        <button
          type="button"
          id="cat-filter-all"
          className={`category-btn ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => handleCategoryChange('all')}
        >
          <span>{showExcluded ? '全部已停学' : '全部学习中'}</span>
          <span className="category-count">{categoryCounts.all || 0}</span>
        </button>

        {(['everyday', 'professional'] as const).map((group) => (
          <div className="lexicon-category-group" key={group}>
            <button type="button" className={`category-btn category-group-btn ${selectedCategory === group ? 'active' : ''}`} onClick={() => handleCategoryChange(group)}>
              <span>{group === 'everyday' ? '日常英语' : '专业英语'}</span>
              <span className="category-count">{categoryCounts[group]}</span>
            </button>
            {(Object.keys(CATEGORY_META) as EngineeringCategory[])
              .filter(catId => isEverydayCategory(catId) === (group === 'everyday'))
              .map(catId => (
                <button key={catId} type="button" id={`cat-filter-${catId}`}
                  className={`category-btn ${selectedCategory === catId ? 'active' : ''}`} onClick={() => handleCategoryChange(catId)}>
                  <span>{CATEGORY_META[catId].label}</span>
                  <span className="category-count">{categoryCounts[catId] || 0}</span>
                </button>
              ))}
          </div>
        ))}
      </aside>

      <section className="list-panel" aria-label="核心词条列表">
        <div className="list-toolbar">
          <div className="lexicon-learning-filter" role="group" aria-label="词汇学习状态">
            <button type="button" className={'btn btn-sm ' + (!showExcluded ? 'btn-primary' : '')} aria-pressed={!showExcluded}
              onClick={() => { player.stop(); setShowExcluded(false); handleCategoryChange('all'); setOnlyUnbookmarked(false); setOnlyPronunciationAlerts(false); }}>
              学习中 ({allEntries.length - excludedCount})
            </button>
            <button type="button" className={'btn btn-sm ' + (showExcluded ? 'btn-primary' : '')} aria-pressed={showExcluded}
              onClick={() => { player.stop(); setShowExcluded(true); handleCategoryChange('all'); setOnlyUnbookmarked(false); setOnlyPronunciationAlerts(false); }}>
              已停学 ({excludedKeys.size}) · 恢复
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <input
              type="search"
              id="input-lexicon-filter"
              className="filter-input"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="搜索英文单词、短语或中文释义..."
            />
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.83rem',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                id="chk-only-unbookmarked"
                checked={onlyUnbookmarked}
                onChange={(e) => {
                  setOnlyUnbookmarked(e.target.checked);
                  setPage(1);
                }}
              />
              <span>仅看未收藏</span>
            </label>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.83rem',
                color: 'var(--amber-accent)',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                id="chk-only-pronunciation-alerts"
                checked={onlyPronunciationAlerts}
                onChange={(e) => {
                  setOnlyPronunciationAlerts(e.target.checked);
                  setPage(1);
                }}
              />
              <span>仅看易读错提示词 ({pronunciationAlertCount})</span>
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              id="btn-lexicon-continuous"
              className={`btn btn-sm ${player.isPlaying && player.mode === 'continuous' ? 'btn-playing' : ''}`}
              disabled={filtered.length === 0 || showExcluded}
              onClick={() =>
                player.isPlaying && player.mode === 'continuous'
                  ? player.stop()
                  : player.start('continuous', (safePage - 1) * PAGE_SIZE)
              }
              title="磨耳朵连续播报当前筛选列表"
            >
              {player.isPlaying && player.mode === 'continuous' ? (
                <Square size={13} />
              ) : (
                <Headphones size={14} />
              )}
              <span>磨耳朵连播</span>
            </button>

            <button
              type="button"
              id="btn-lexicon-shadow"
              className={`btn btn-sm ${player.isPlaying && player.mode === 'shadow' ? 'btn-playing' : ''}`}
              disabled={filtered.length === 0 || showExcluded}
              onClick={() =>
                player.isPlaying && player.mode === 'shadow'
                  ? player.stop()
                  : player.start('shadow', (safePage - 1) * PAGE_SIZE)
              }
              title="影子跟读：0.8x 慢速单词 → 1.0x 常速单词 → 1.0x 例句"
            >
              {player.isPlaying && player.mode === 'shadow' ? (
                <Square size={13} />
              ) : (
                <Mic size={14} />
              )}
              <span>影子跟读</span>
            </button>

            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              共 <strong>{filtered.length}</strong> 词
            </span>
          </div>
        </div>

        {(player.isPlaying || player.stepLabel === '本轮已播完') && player.currentEntry && (
          <div className="shadow-player-bar" role="status" aria-live="polite">
            <div className="shadow-player-info">
              <span className="badge badge-accent">
                {player.mode === 'shadow' ? '影子跟读' : '磨耳朵连播'}
              </span>
              <strong>{player.currentEntry.term}</strong>
              {player.currentEntry.phonetic && (
                <span className="suggestion-phonetic">{player.currentEntry.phonetic}</span>
              )}
              <span className="shadow-step-text">
                {player.stepLabel}（{player.currentIndex + 1} / {player.total}）
              </span>
            </div>
            <div className="phrase-inline-actions">
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={player.skipPrev}
                title="上一词"
              >
                <SkipBack size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={player.skipNext}
                title="下一词"
              >
                <SkipForward size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={player.stop}
                title="停止播报"
              >
                <Square size={13} />
                <span>停止</span>
              </button>
            </div>
          </div>
        )}

        {pageItems.length === 0 ? (
          <div className="empty-state-box">
            <p>{showExcluded ? '当前没有符合条件的停学词。' : '当前筛选条件下没有匹配的学习词条。可以切换到已停学，或清除筛选。'}</p>
          </div>
        ) : (
          <div className="vocab-rows">
            {pageItems.map((entry) => {
              const isSaved = savedMap.has(entry.normalizedTerm);
              const audioId = `explorer:${entry.normalizedTerm}`;
              const isPlaying = activeAudioId === audioId;
              const isShadowCurrent =
                player.isPlaying && player.currentEntry?.normalizedTerm === entry.normalizedTerm;
              const catLabel = CATEGORY_META[entry.category]?.label ?? entry.category;

              return (
                <div
                  key={entry.normalizedTerm}
                  className={`vocab-row ${isShadowCurrent ? 'vocab-row-active' : ''}`}
                >
                  <div
                    className="vocab-row-main"
                    onClick={() => onSelectEntry(entry)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectEntry(entry);
                      }
                    }}
                  >
                    <div className="vocab-row-top">
                      <span className="vocab-row-term">{entry.term}</span>
                      {entry.phonetic && <span className="suggestion-phonetic">{entry.phonetic}</span>}
                      <span className="word-pos">{entry.pos}</span>
                      <span className="badge">{catLabel}</span>
                      {entry.detailLevel === 'reference' && <span className="badge">速查</span>}
                    </div>
                    <p className="vocab-row-meaning">
                      <strong>{isEverydayCategory(entry.category) ? "常用含义：" : "研发语境："}</strong>
                      {isEverydayCategory(entry.category) ? entry.generalMeaning : entry.techMeaning}
                    </p>
                    {entry.pronunciationAlert?.trim() && (
                      <p className="vocab-pron-alert">
                        🔊 易错发音：{entry.pronunciationAlert}
                      </p>
                    )}
                    {entry.examples[0] && (
                      <p className="vocab-row-example">
                        “{entry.examples[0].en}”
                      </p>
                    )}
                  </div>

                  <div className="vocab-row-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${isPlaying ? 'btn-playing' : ''}`}
                      onClick={() =>
                        pronunciationEngine.playWord(entry.term, audioId, speed, entry.audioUrl)
                      }
                      title="播放美式发音"
                    >
                      {isPlaying ? <Square size={14} /> : <Volume2 size={15} />}
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => { player.stop(); onSetExcluded(entry.normalizedTerm, !showExcluded); }}
                      title={showExcluded ? '恢复到学习与复习队列' : '移出学习队列，仍可搜索和恢复'}
                    >
                      {showExcluded ? '恢复学习' : '不再学习'}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${isSaved ? 'btn-amber' : ''}`}
                      onClick={() => onToggleBookmark(entry)}
                      title={isSaved ? '取消收藏' : '加入生词本'}
                    >
                      {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                      <span>{isSaved ? '已收藏' : '收藏'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {showExcluded && selectedCategory === 'all' && orphanedExcluded.filter(key => key.includes(keyword.trim().toLowerCase())).map(key => (
          <div className="vocab-row" key={key}>
            <span>{key} · 未解析的自定义词目</span>
            <button type="button" className="btn btn-sm" onClick={() => onSetExcluded(key, false)}>恢复学习</button>
          </div>
        ))}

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
  );
};
