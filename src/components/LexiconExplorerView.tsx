import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Square, Volume2 } from 'lucide-react';
import {
  CATEGORY_META,
  type EngineeringCategory,
  type SavedWordRecord,
  type WordEntry,
} from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';

interface LexiconExplorerViewProps {
  allEntries: WordEntry[];
  savedMap: Map<string, SavedWordRecord>;
  speed: PlaybackSpeed;
  onSelectEntry: (entry: WordEntry) => void;
  onToggleBookmark: (entry: WordEntry) => void;
}

const PAGE_SIZE = 25;

export const LexiconExplorerView: React.FC<LexiconExplorerViewProps> = ({
  allEntries,
  savedMap,
  speed,
  onSelectEntry,
  onToggleBookmark,
}) => {
  const activeAudioId = useActiveAudio();
  const [selectedCategory, setSelectedCategory] = useState<'all' | EngineeringCategory>('all');
  const [keyword, setKeyword] = useState('');
  const [onlyUnbookmarked, setOnlyUnbookmarked] = useState(false);
  const [page, setPage] = useState(1);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allEntries.length };
    for (const item of allEntries) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [allEntries]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (onlyUnbookmarked && savedMap.has(entry.normalizedTerm)) return false;
      if (!q) return true;
      return (
        entry.normalizedTerm.includes(q) ||
        entry.techMeaning.toLowerCase().includes(q) ||
        entry.generalMeaning.toLowerCase().includes(q) ||
        entry.usages.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [allEntries, selectedCategory, onlyUnbookmarked, savedMap, keyword]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleCategoryChange = (cat: 'all' | EngineeringCategory) => {
    setSelectedCategory(cat);
    setPage(1);
  };

  return (
    <div className="explorer-layout">
      <aside className="category-sidebar" aria-label="研发英语专题分类">
        <button
          type="button"
          id="cat-filter-all"
          className={`category-btn ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => handleCategoryChange('all')}
        >
          <span>全部研发高频词</span>
          <span className="category-count">{categoryCounts.all || 0}</span>
        </button>

        {(Object.keys(CATEGORY_META) as EngineeringCategory[]).map((catId) => (
          <button
            key={catId}
            type="button"
            id={`cat-filter-${catId}`}
            className={`category-btn ${selectedCategory === catId ? 'active' : ''}`}
            onClick={() => handleCategoryChange(catId)}
          >
            <span>{CATEGORY_META[catId].label}</span>
            <span className="category-count">{categoryCounts[catId] || 0}</span>
          </button>
        ))}
      </aside>

      <section className="list-panel" aria-label="高频研发词条列表">
        <div className="list-toolbar">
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
              placeholder="搜索英文单词、短语或中文研发释义..."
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
          </div>

          <span style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
            共匹配 <strong>{filtered.length}</strong> 个词条（点击任一词条查看 3+ 场景例句详情）
          </span>
        </div>

        {pageItems.length === 0 ? (
          <div className="empty-state-box">
            <p>当前筛选条件下没有匹配的词条，可前往「查词与解析」使用 DeepSeek 实时解析并加入词库。</p>
          </div>
        ) : (
          <div className="vocab-rows">
            {pageItems.map((entry) => {
              const isSaved = savedMap.has(entry.normalizedTerm);
              const audioId = `explorer:${entry.normalizedTerm}`;
              const isPlaying = activeAudioId === audioId;
              const catLabel = CATEGORY_META[entry.category]?.label ?? entry.category;

              return (
                <div key={entry.normalizedTerm} className="vocab-row">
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
                    </div>
                    <p className="vocab-row-meaning">
                      <strong>研发语境：</strong>
                      {entry.techMeaning}
                    </p>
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
