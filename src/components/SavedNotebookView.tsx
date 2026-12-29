import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Headphones,
  Mic,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { MasteryStatus, SavedWordRecord, StudyStats, WordEntry } from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { useActiveAudio } from '../hooks/useActiveAudio';
import { useShadowPlayer } from '../hooks/useShadowPlayer';
import { formatDueStatusLabel, isWordDueForReview } from '../utils/srs';
import { LearningProgressStrip } from './LearningProgressStrip';

interface SavedNotebookViewProps {
  allEntries: WordEntry[];
  savedWords: SavedWordRecord[];
  dictionaryMap: Map<string, WordEntry>;
  totalPatterns: number;
  masteredPhraseIds: string[];
  studyStats: StudyStats;
  speed: PlaybackSpeed;
  onSelectWord: (normalizedTerm: string) => void;
  onChangeMastery: (normalizedTerm: string, status: MasteryStatus) => void;
  onRemoveSaved: (normalizedTerm: string) => void;
  onSetExcluded: (normalizedTerm: string, excluded: boolean) => boolean;
  onOpenSyncModal: () => void;
  onStartReviewSaved: (deck?: 'due' | 'saved') => void;
}

export const SavedNotebookView: React.FC<SavedNotebookViewProps> = ({
  allEntries,
  savedWords,
  dictionaryMap,
  totalPatterns,
  masteredPhraseIds,
  studyStats,
  speed,
  onSelectWord,
  onChangeMastery,
  onRemoveSaved,
  onSetExcluded,
  onOpenSyncModal,
  onStartReviewSaved,
}) => {
  const activeAudioId = useActiveAudio();
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | MasteryStatus>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const dueCount = useMemo(
    () => savedWords.filter((w) => isWordDueForReview(w)).length,
    [savedWords]
  );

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
      if (statusFilter === 'due' && !isWordDueForReview(item)) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'due' &&
        item.masteryStatus !== statusFilter
      ) {
        return false;
      }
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

  const playableEntries = useMemo(
    () =>
      filtered
        .map((item) => dictionaryMap.get(item.normalizedTerm))
        .filter((e): e is WordEntry => Boolean(e)),
    [filtered, dictionaryMap]
  );
  const player = useShadowPlayer(playableEntries, speed);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <LearningProgressStrip
        allEntries={allEntries}
        savedWords={savedWords}
        totalPatterns={totalPatterns}
        masteredPhraseIds={masteredPhraseIds}
        studyStats={studyStats}
      />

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
                { id: 'due', label: `待复习 (${dueCount})` },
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
                id={`btn-saved-filter-${tab.id}`}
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

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {playableEntries.length > 0 && (
            <>
              <button
                type="button"
                id="btn-saved-continuous"
                className={`btn btn-sm ${player.isPlaying && player.mode === 'continuous' ? 'btn-playing' : ''}`}
                onClick={() =>
                  player.isPlaying && player.mode === 'continuous'
                    ? player.stop()
                    : player.start('continuous', 0)
                }
              >
                {player.isPlaying && player.mode === 'continuous' ? (
                  <Square size={13} />
                ) : (
                  <Headphones size={14} />
                )}
                <span>磨耳朵</span>
              </button>
              <button
                type="button"
                id="btn-saved-shadow"
                className={`btn btn-sm ${player.isPlaying && player.mode === 'shadow' ? 'btn-playing' : ''}`}
                onClick={() =>
                  player.isPlaying && player.mode === 'shadow'
                    ? player.stop()
                    : player.start('shadow', 0)
                }
              >
                {player.isPlaying && player.mode === 'shadow' ? (
                  <Square size={13} />
                ) : (
                  <Mic size={14} />
                )}
                <span>跟读</span>
              </button>
            </>
          )}
          {savedWords.length > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onStartReviewSaved(dueCount > 0 ? 'due' : 'saved')}
            >
              <Play size={14} />
              <span>{dueCount > 0 ? `复习到期 (${dueCount})` : '闪卡复习'}</span>
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={onOpenSyncModal}>
            <ArrowLeftRight size={14} />
            <span>导入导出</span>
          </button>
        </div>
      </div>

      {(player.isPlaying || player.stepLabel === '本轮已播完') && player.currentEntry && (
        <div className="shadow-player-bar" role="status" aria-live="polite">
          <div className="shadow-player-info">
            <span className="badge badge-accent">
              {player.mode === 'shadow' ? '影子跟读' : '磨耳朵连播'}
            </span>
            <strong>{player.currentEntry.term}</strong>
            <span className="shadow-step-text">
              {player.stepLabel}（{player.currentIndex + 1} / {player.total}）
            </span>
          </div>
          <div className="phrase-inline-actions">
            <button type="button" className="btn btn-sm btn-ghost" onClick={player.skipPrev}>
              <SkipBack size={14} />
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={player.skipNext}>
              <SkipForward size={14} />
            </button>
            <button type="button" className="btn btn-sm" onClick={player.stop}>
              <Square size={13} />
              <span>停止</span>
            </button>
          </div>
        </div>
      )}

      {savedWords.length === 0 ? (
        <div className="empty-state-box">
          <p style={{ margin: '0 0 0.75rem', fontWeight: 600 }}>生词本暂时为空</p>
          <p style={{ margin: '0 0 1.1rem', fontSize: '0.9rem' }}>
            你可以在「查词解析」或「核心词库」中一键收藏高频表达，也可以直接导入另一台电脑导出的词表同步包。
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
            const due = formatDueStatusLabel(item);
            const isShadowCurrent =
              player.isPlaying && player.currentEntry?.normalizedTerm === item.normalizedTerm;

            return (
              <div
                key={item.normalizedTerm}
                className={`vocab-row ${isShadowCurrent ? 'vocab-row-active' : ''}`}
              >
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
                    <span className={`badge ${due.isDue ? 'badge-amber' : 'badge-sage'}`}>
                      {due.label}
                    </span>
                    {item.tags.map((tag) => (
                      <span key={tag} className="badge badge-accent">
                        #{tag}
                      </span>
                    ))}
                  </div>

                  {entry && (
                    <p className="vocab-row-meaning">
                      <strong>场景释义：</strong>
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
                    onClick={() => { player.stop(); onSetExcluded(item.normalizedTerm, true); }}
                    title="保留收藏与笔记，但以后不参加学习和复习"
                  >不再学习</button>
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
    </div>
  );
};
