import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, RotateCcw, Shuffle, Volume2 } from 'lucide-react';
import {
  CATEGORY_META,
  type EngineeringCategory,
  type MasteryStatus,
  type SavedWordRecord,
  type WordEntry,
} from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { makeClozeSentence } from '../utils/highlightTerm';

interface FlashcardReviewViewProps {
  allEntries: WordEntry[];
  savedWords: SavedWordRecord[];
  dictionaryMap: Map<string, WordEntry>;
  speed: PlaybackSpeed;
  defaultDeck?: 'saved' | EngineeringCategory;
  onMarkSavedMastery: (normalizedTerm: string, status: MasteryStatus) => void;
  onEnsureBookmarkedAndMark: (entry: WordEntry, status: MasteryStatus) => void;
}

export const FlashcardReviewView: React.FC<FlashcardReviewViewProps> = ({
  allEntries,
  savedWords,
  dictionaryMap,
  speed,
  defaultDeck,
  onMarkSavedMastery,
  onEnsureBookmarkedAndMark,
}) => {
  const initialSource =
    defaultDeck || (savedWords.length > 0 ? 'saved' : 'project-progress');
  const [deckSource, setDeckSource] = useState<'saved' | EngineeringCategory>(initialSource);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const deck = useMemo(() => {
    let list: WordEntry[] = [];
    if (deckSource === 'saved') {
      list = savedWords
        .filter((s) => s.masteryStatus !== 'mastered')
        .map((s) => dictionaryMap.get(s.normalizedTerm))
        .filter((e): e is WordEntry => Boolean(e));
      if (list.length === 0) {
        list = savedWords
          .map((s) => dictionaryMap.get(s.normalizedTerm))
          .filter((e): e is WordEntry => Boolean(e));
      }
    } else {
      list = allEntries.filter((e) => e.category === deckSource);
    }

    if (shuffleSeed > 0 && list.length > 1) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.abs((i * 31 + shuffleSeed * 17) % (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }
    return list;
  }, [deckSource, savedWords, dictionaryMap, allEntries, shuffleSeed]);

  const safeIndex = deck.length > 0 ? currentIndex % deck.length : 0;
  const currentEntry = deck[safeIndex];

  const handleReveal = () => {
    setRevealed(true);
    if (currentEntry) {
      pronunciationEngine.playWord(
        currentEntry.term,
        `flashcard:${currentEntry.normalizedTerm}`,
        speed,
        currentEntry.audioUrl
      );
    }
  };

  const advanceNext = (nextStatus?: MasteryStatus) => {
    if (currentEntry && nextStatus) {
      const isAlreadySaved = savedWords.some(
        (s) => s.normalizedTerm === currentEntry.normalizedTerm
      );
      if (isAlreadySaved) {
        onMarkSavedMastery(currentEntry.normalizedTerm, nextStatus);
      } else if (nextStatus === 'learning') {
        onEnsureBookmarkedAndMark(currentEntry, 'learning');
      }
    }
    setRevealed(false);
    setScenarioIdx((s) => (s + 1) % 3);
    setCurrentIndex((idx) => idx + 1);
  };

  const activeExample =
    currentEntry?.examples[scenarioIdx % Math.max(1, currentEntry.examples.length)] ??
    currentEntry?.examples[0];
  const cloze = currentEntry && activeExample
    ? makeClozeSentence(activeExample.en, currentEntry.term)
    : { masked: '', matched: false };

  return (
    <div className="review-stage">
      <div className="review-Deck-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <label htmlFor="select-review-deck" className="form-label">
            选择速刷词包：
          </label>
          <select
            id="select-review-deck"
            className="form-input"
            value={deckSource}
            onChange={(e) => {
              setDeckSource(e.target.value as 'saved' | EngineeringCategory);
              setCurrentIndex(0);
              setRevealed(false);
            }}
          >
            <option value="saved">我的生词收藏本 ({savedWords.length} 词)</option>
            {(Object.keys(CATEGORY_META) as EngineeringCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                会前专题：{CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {deck.length > 0 && (
            <span className="badge">
              进度 {safeIndex + 1} / {deck.length}
            </span>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setShuffleSeed((s) => s + 1);
              setCurrentIndex(0);
              setRevealed(false);
            }}
          >
            <Shuffle size={14} />
            <span>打乱顺序</span>
          </button>
        </div>
      </div>

      {!currentEntry ? (
        <div className="flashcard-surface empty-state-box">
          <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>当前词包暂无待复习词条</p>
          <p style={{ fontSize: '0.9rem' }}>
            你可以切换到任意「会前专题」（例如站会与项目进度）直接开始实战造句训练，或先收藏几个生词。
          </p>
        </div>
      ) : (
        <div className="flashcard-surface">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="scenario-tag">
              {activeExample?.scenario ?? CATEGORY_META[currentEntry.category]?.label}
            </span>
            <span className="word-pos">{currentEntry.pos}</span>
          </div>

          <p style={{ margin: '0.85rem 0 0.35rem', fontSize: '0.96rem', color: 'var(--text-secondary)' }}>
            <strong>研发沟通意图：</strong>
            {currentEntry.techMeaning}
          </p>

          {activeExample && (
            <>
              <p className="cloze-sentence">
                {revealed ? activeExample.en : cloze.masked}
              </p>
              <p className="example-zh">中文原意：{activeExample.zh}</p>
            </>
          )}

          {revealed && (
            <div className="flashcard-reveal">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.65rem' }}>
                  <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-text)' }}>
                    {currentEntry.term}
                  </span>
                  <span className="word-phonetic">US {currentEntry.phonetic}</span>
                </div>

                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      pronunciationEngine.playWord(
                        currentEntry.term,
                        `fc-word:${currentEntry.normalizedTerm}`,
                        speed,
                        currentEntry.audioUrl
                      )
                    }
                  >
                    <Volume2 size={14} />
                    <span>读单词</span>
                  </button>
                  {activeExample && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        pronunciationEngine.playSentence(
                          activeExample.en,
                          `fc-sent:${currentEntry.normalizedTerm}`,
                          speed
                        )
                      }
                    >
                      <Volume2 size={14} />
                      <span>读整句 ({speed}x)</span>
                    </button>
                  )}
                </div>
              </div>

              {currentEntry.usages.length > 0 && (
                <ul className="collocation-list" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                  {currentEntry.usages.map((u, i) => (
                    <li key={i} className="collocation-pill">
                      {u}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flashcard-footer">
            {!revealed ? (
              <button
                type="button"
                id="btn-reveal-flashcard"
                className="btn btn-primary"
                style={{ width: '100%', padding: '0.7rem' }}
                onClick={handleReveal}
              >
                <Eye size={16} />
                <span>揭晓答案并播放美式发音</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  id="btn-review-again"
                  className="btn btn-amber"
                  onClick={() => advanceNext('learning')}
                >
                  <RotateCcw size={15} />
                  <span>还需强化（加入/保留强化中）</span>
                </button>

                <button
                  type="button"
                  id="btn-review-mastered"
                  className="btn btn-primary"
                  onClick={() => advanceNext('mastered')}
                >
                  <CheckCircle2 size={15} />
                  <span>已能脱口而出（下一题）</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
