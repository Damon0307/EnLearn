import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Play, Square, Trash2, Volume2 } from 'lucide-react';
import type { MasteryStatus, SavedWordRecord, WordEntry } from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';

interface SavedNotebookViewProps {
  savedWords: SavedWordRecord[];
  dictionaryMap: Map<string, WordEntry>;
  speed: PlaybackSpeed;
  onSelectWord: (normalizedTerm: string) => void;
  onChangeMastery: (normalizedTerm: string, status: MasteryStatus) => void;
  onRemoveSaved: (normalizedTerm: string) => void;
  onOpenSyncModal: () => void;
  onStartReviewSaved: () => void;
}

export const SavedNotebookView: React.FC<SavedNotebookViewProps> = ({
  savedWords,
  dictionaryMap,
  speed,
  onSelectWord,
  onChangeMastery,
  onRemoveSaved,
  onOpenSyncModal,
  onStartReviewSaved,
}) => {
  const activeAudioId = useActiveAudio();
  const [statusFilter, setStatusFilter] = useState<'all' | MasteryStatus>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const w of savedWords) {
      for (const t of w.tags) set.add(t);
    }
    return Array.from(set);
  }, [savedWords]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return savedWords.filter((item) => {
      if (statusFilter !== 'all' && item.masteryStatus !== statusFilter) return false;
      if (tagFilter !== 'all' && !item.tags.includes(tagFilter)) return false;
      if (!q) return true;
      const entry = dictionaryMap.get(item.normalizedTerm);
      return (
        item.normalizedTerm.includes(q) ||
        item.personalNote.toLowerCase().includes(q) ||
        (entry?.techMeaning.toLowerCase().includes(q) ?? false) ||
        (entry?.generalMeaning.toLowerCase().includes(q) ?? false)
      );
    });
  }, [savedWords, statusFilter, tagFilter, query, dictionaryMap]);

  return (
    <section className="list-panel" aria-label="我的生词收藏本">
      <div className="list-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <input
            type="search"
            id="input-saved-search"
            className="filter-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="检索收藏单词、释义或个人实战笔记..."
          />

          <div className="mastery-segmented" role="group" aria-label="按掌握状态筛选">
            {(
              [
                { id: 'all', label: `全部 (${savedWords.length})` },
                {
                  id: 'new',
                  label: `待学习 (${savedWords.filter((w) => w.masteryStatus === 'new').length})`,
                },
                {
                  id: 'learning',
                  label: `强化中 (${savedWords.filter((w) => w.masteryStatus === 'learning').length})`,
                },
                {
                  id: 'mastered',
                  label: `已掌握 (${savedWords.filter((w) => w.masteryStatus === 'mastered').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`mastery-opt ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {allTags.length > 0 && (
            <select
              id="select-saved-tag"
              className="form-input"
              style={{ padding: '0.38rem 0.65rem', fontSize: '0.82rem' }}
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
            >
              <option value="all">全部场景标签</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {savedWords.length > 0 && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onStartReviewSaved}>
              <Play size={14} />
              <span>闪卡复习生词本</span>
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={onOpenSyncModal}>
            <ArrowLeftRight size={14} />
            <span>家里/公司导入导出</span>
          </button>
        </div>
      </div>

      {savedWords.length === 0 ? (
        <div className="empty-state-box">
          <p style={{ margin: '0 0 0.75rem', fontWeight: 600 }}>生词本暂时为空</p>
          <p style={{ margin: '0 0 1.1rem', fontSize: '0.9rem' }}>
            你可以在「查词与解析」或「千词题库」中一键收藏高频表达，也可以直接导入另一台电脑导出的词表同步包。
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenSyncModal}>
            <ArrowLeftRight size={15} />
            <span>导入已有词库文件 (.json / .txt)</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state-box">
          <p>没有符合当前筛选条件的收藏单词。</p>
        </div>
      ) : (
        <div className="vocab-rows">
          {filtered.map((item) => {
            const entry = dictionaryMap.get(item.normalizedTerm);
            const audioId = `saved:${item.normalizedTerm}`;
            const isPlaying = activeAudioId === audioId;
            return (
              <div key={item.normalizedTerm} className="vocab-row">
                <div
                  className="vocab-row-main"
                  onClick={() => onSelectWord(item.normalizedTerm)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectWord(item.normalizedTerm);
                    }
                  }}
                >
                  <div className="vocab-row-top">
                    <span className="vocab-row-term">{item.term}</span>
                    {entry?.phonetic && <span className="suggestion-phonetic">{entry.phonetic}</span>}
                    {entry?.pos && <span className="word-pos">{entry.pos}</span>}
                    {item.tags.map((tag) => (
                      <span key={tag} className="badge badge-accent">
                        #{tag}
                      </span>
                    ))}
                  </div>

                  {entry && (
                    <p className="vocab-row-meaning">
                      <strong>研发释义：</strong>
                      {entry.techMeaning}
                    </p>
                  )}

                  {item.personalNote && (
                    <p className="vocab-row-example" style={{ fontStyle: 'normal', color: 'var(--amber-accent)' }}>
                      实战笔记：{item.personalNote}
                    </p>
                  )}
                </div>

                <div className="vocab-row-actions">
                  <button
                    type="button"
                    className={`btn btn-sm ${isPlaying ? 'btn-playing' : ''}`}
                    onClick={() =>
                      pronunciationEngine.playWord(item.term, audioId, speed, entry?.audioUrl)
                    }
                    title="美式发音"
                  >
                    {isPlaying ? <Square size={14} /> : <Volume2 size={15} />}
                  </button>

                  <select
                    aria-label={`${item.term} 掌握程度`}
                    className="form-input"
                    style={{ padding: '0.26rem 0.45rem', fontSize: '0.78rem' }}
                    value={item.masteryStatus}
                    onChange={(e) =>
                      onChangeMastery(item.normalizedTerm, e.target.value as MasteryStatus)
                    }
                  >
                    <option value="new">待学习</option>
                    <option value="learning">强化中</option>
                    <option value="mastered">已掌握</option>
                  </select>

                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onRemoveSaved(item.normalizedTerm)}
                    title="从生词本移除"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
