import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  RotateCcw,
  Shuffle,
  Volume2,
} from 'lucide-react';
import {
  CATEGORY_META,
  type EngineeringCategory,
  type MasteryStatus,
  type SavedWordRecord,
  type WordEntry,
} from '../types/vocabulary';
import {
  PHRASE_CATEGORY_META,
  type CommunicationPattern,
  type PhraseScenarioCategory,
} from '../types/phrases';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';
import { makeClozeSentence } from '../utils/highlightTerm';
import { isWordDueForReview } from '../utils/srs';

export type ReviewDeckSource = 'due' | 'saved' | 'pronunciation' | EngineeringCategory;

interface FlashcardReviewViewProps {
  allEntries: WordEntry[];
  savedWords: SavedWordRecord[];
  dictionaryMap: Map<string, WordEntry>;
  patterns: CommunicationPattern[];
  savedPhraseIds: string[];
  speed: PlaybackSpeed;
  defaultDeck?: ReviewDeckSource;
  onMarkSavedMastery: (normalizedTerm: string, status: MasteryStatus) => void;
  onEnsureBookmarkedAndMark: (entry: WordEntry, status: MasteryStatus) => void;
  onExcludeWord: (normalizedTerm: string, excluded: boolean) => boolean;
  onToggleSavePhrase: (id: string) => void;
}

export const FlashcardReviewView: React.FC<FlashcardReviewViewProps> = ({
  allEntries,
  savedWords,
  dictionaryMap,
  patterns,
  savedPhraseIds,
  speed,
  defaultDeck,
  onMarkSavedMastery,
  onEnsureBookmarkedAndMark,
  onExcludeWord,
  onToggleSavePhrase,
}) => {
  const dueWordsCount = useMemo(
    () => savedWords.filter((s) => isWordDueForReview(s)).length,
    [savedWords]
  );
  const pronunciationCount = useMemo(
    () => allEntries.filter((e) => Boolean(e.pronunciationAlert?.trim())).length,
    [allEntries]
  );

  const [reviewMode, setReviewMode] = useState<'words' | 'phrases'>('words');
  const initialSource: ReviewDeckSource =
    defaultDeck || (dueWordsCount > 0 ? 'due' : savedWords.length > 0 ? 'saved' : 'project-progress');
  const [deckSource, setDeckSource] = useState<ReviewDeckSource>(initialSource);
  const [phraseDeck, setPhraseDeck] = useState<'all' | 'favorites' | PhraseScenarioCategory>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const savedPhraseSet = useMemo(() => new Set(savedPhraseIds), [savedPhraseIds]);

  const wordDeck = useMemo(() => {
    let list: WordEntry[] = [];
    if (deckSource === 'due') {
      list = savedWords
        .filter((s) => isWordDueForReview(s))
        .map((s) => dictionaryMap.get(s.normalizedTerm))
        .filter((e): e is WordEntry => Boolean(e));
    } else if (deckSource === 'saved') {
      list = savedWords
        .filter((s) => s.masteryStatus !== 'mastered')
        .map((s) => dictionaryMap.get(s.normalizedTerm))
        .filter((e): e is WordEntry => Boolean(e));
      if (list.length === 0) {
        list = savedWords
          .map((s) => dictionaryMap.get(s.normalizedTerm))
          .filter((e): e is WordEntry => Boolean(e));
      }
    } else if (deckSource === 'pronunciation') {
      list = allEntries.filter((e) => Boolean(e.pronunciationAlert?.trim()));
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

  const phraseList = useMemo(() => {
    let list: CommunicationPattern[] = [];
    if (phraseDeck === 'all') {
      list = patterns;
    } else if (phraseDeck === 'favorites') {
      list = patterns.filter((p) => savedPhraseSet.has(p.id));
    } else {
      list = patterns.filter((p) => p.category === phraseDeck);
    }

    if (shuffleSeed > 0 && list.length > 1) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.abs((i * 37 + shuffleSeed * 19) % (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }
    return list;
  }, [phraseDeck, patterns, savedPhraseSet, shuffleSeed]);

  const safeWordIdx = wordDeck.length > 0 ? currentIndex % wordDeck.length : 0;
  const currentEntry = wordDeck[safeWordIdx];

  const safePhraseIdx = phraseList.length > 0 ? currentIndex % phraseList.length : 0;
  const currentPhrase = phraseList[safePhraseIdx];

  const activeExample =
    currentEntry?.examples[scenarioIdx % Math.max(1, currentEntry.examples.length)] ??
    currentEntry?.examples[0];
  const cloze =
    currentEntry && activeExample
      ? makeClozeSentence(activeExample.en, currentEntry.term)
      : { masked: '', matched: false };

  const speakCurrent = useCallback(() => {
    if (reviewMode === 'words' && currentEntry) {
      void pronunciationEngine.playWord(
        currentEntry.term,
        `flashcard:${currentEntry.normalizedTerm}`,
        speed,
        currentEntry.audioUrl
      );
    } else if (reviewMode === 'phrases' && currentPhrase) {
      void pronunciationEngine.playSentence(
        currentPhrase.pattern.replace(/\[([^\]]+)\]/g, '$1'),
        `fc-phrase:${currentPhrase.id}`,
        speed
      );
    }
  }, [reviewMode, currentEntry, currentPhrase, speed]);

  const handleReveal = useCallback(() => {
    setRevealed(true);
    speakCurrent();
  }, [speakCurrent]);

  const advanceWordNext = useCallback(
    (nextStatus?: MasteryStatus) => {
      if (currentEntry && nextStatus) {
        const isAlreadySaved = savedWords.some(
          (s) => s.normalizedTerm === currentEntry.normalizedTerm
        );
        if (isAlreadySaved) {
          onMarkSavedMastery(currentEntry.normalizedTerm, nextStatus);
        } else if (nextStatus === 'learning' || nextStatus === 'new') {
          onEnsureBookmarkedAndMark(currentEntry, nextStatus);
        }
      }
      setRevealed(false);
      setScenarioIdx((s) => (s + 1) % 3);
      setCurrentIndex((idx) => idx + 1);
    },
    [currentEntry, savedWords, onMarkSavedMastery, onEnsureBookmarkedAndMark]
  );

  const advancePhraseNext = useCallback(() => {
    setRevealed(false);
    setCurrentIndex((idx) => idx + 1);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        if ((reviewMode === 'words' && currentEntry) || (reviewMode === 'phrases' && currentPhrase)) {
          e.preventDefault();
          if (!revealed) {
            handleReveal();
          } else if (reviewMode === 'words') {
            advanceWordNext('mastered');
          } else {
            advancePhraseNext();
          }
        }
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        speakCurrent();
      } else if (revealed && (e.key === '1' || e.key === '2' || e.key === '3')) {
        e.preventDefault();
        if (reviewMode === 'words' && currentEntry) {
          const status: MasteryStatus =
            e.key === '1' ? 'new' : e.key === '2' ? 'learning' : 'mastered';
          advanceWordNext(status);
        } else if (reviewMode === 'phrases' && currentPhrase) {
          advancePhraseNext();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    reviewMode,
    currentEntry,
    currentPhrase,
    revealed,
    handleReveal,
    advanceWordNext,
    advancePhraseNext,
    speakCurrent,
  ]);

  const deckCount = reviewMode === 'words' ? wordDeck.length : phraseList.length;
  const activePos = reviewMode === 'words' ? safeWordIdx : safePhraseIdx;

  return (
    <div className="review-stage">
      <div className="review-mode-tabs">
        <div className="mastery-segmented" role="tablist" aria-label="切换闪卡练习模式">
          <button
            type="button"
            role="tab"
            id="btn-review-mode-words"
            aria-selected={reviewMode === 'words'}
            className={`mastery-opt ${reviewMode === 'words' ? 'active' : ''}`}
            onClick={() => {
              setReviewMode('words');
              setCurrentIndex(0);
              setRevealed(false);
            }}
          >
            单词挖空速刷
          </button>
          <button
            type="button"
            role="tab"
            id="btn-review-mode-phrases"
            aria-selected={reviewMode === 'phrases'}
            className={`mastery-opt ${reviewMode === 'phrases' ? 'active' : ''}`}
            onClick={() => {
              setReviewMode('phrases');
              setCurrentIndex(0);
              setRevealed(false);
            }}
          >
            沟通句式情景开口练 ({patterns.length})
          </button>
        </div>

        <span className="review-shortcut-hint">
          快捷键：<kbd>Space</kbd> 揭晓/下一题 · <kbd>R</kbd> 重播 · <kbd>1/2/3</kbd> 标记熟练度
        </span>
      </div>

      <div className="review-Deck-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {reviewMode === 'words' ? (
            <>
              <label htmlFor="select-review-deck" className="form-label">
                速刷词包：
              </label>
              <select
                id="select-review-deck"
                className="form-input"
                value={deckSource}
                onChange={(e) => {
                  setDeckSource(e.target.value as ReviewDeckSource);
                  setCurrentIndex(0);
                  setRevealed(false);
                }}
              >
                <option value="due">📅 今日到期复习 ({dueWordsCount} 词)</option>
                <option value="saved">我的生词收藏本 ({savedWords.length} 词)</option>
                <option value="pronunciation">🔊 开会易读错词 ({pronunciationCount} 词)</option>
                {(Object.keys(CATEGORY_META) as EngineeringCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    分类专题：{CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <label htmlFor="select-phrase-deck" className="form-label">
                情景章节：
              </label>
              <select
                id="select-phrase-deck"
                className="form-input"
                value={phraseDeck}
                onChange={(e) => {
                  setPhraseDeck(e.target.value as 'all' | 'favorites' | PhraseScenarioCategory);
                  setCurrentIndex(0);
                  setRevealed(false);
                }}
              >
                <option value="all">全部沟通句式 ({patterns.length})</option>
                <option value="favorites">我的常用句式收藏 ({savedPhraseIds.length})</option>
                {(Object.keys(PHRASE_CATEGORY_META) as PhraseScenarioCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {PHRASE_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {deckCount > 0 && (
            <span className="badge">
              进度 {activePos + 1} / {deckCount}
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

      {reviewMode === 'words' ? (
        !currentEntry ? (
          <div className="flashcard-surface empty-state-box">
            <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>
              {deckSource === 'due' ? '太棒了！今日到期生词已全部复习完成' : '当前词包暂无待复习词条'}
            </p>
            <p style={{ fontSize: '0.9rem' }}>
              你可以切换到「开会易读错词」、任意「会前专题」，或者切换上方标签进入「沟通句式情景开口练」。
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
              <strong>场景含义：</strong>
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
                    <span className="word-phonetic">{currentEntry.detailLevel === 'reference' ? '源音标' : 'US'} {currentEntry.phonetic}</span>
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

                {currentEntry.pronunciationAlert?.trim() && (
                  <p className="vocab-pron-alert" style={{ marginTop: '0.65rem' }}>
                    🔊 易错发音：{currentEntry.pronunciationAlert}
                  </p>
                )}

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
              <button type="button" className="btn btn-ghost" onClick={() => {
                if (onExcludeWord(currentEntry.normalizedTerm, true)) {
                  setRevealed(false);
                  pronunciationEngine.stop();
                }
              }}>不再学习此词</button>
              {!revealed ? (
                <button
                  type="button"
                  id="btn-reveal-flashcard"
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '0.7rem' }}
                  onClick={handleReveal}
                >
                  <Eye size={16} />
                  <span>揭晓答案并播放美式发音 (Space)</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    id="btn-review-new"
                    className="btn"
                    onClick={() => advanceWordNext('new')}
                  >
                    <span>1 · 仍不熟</span>
                  </button>

                  <button
                    type="button"
                    id="btn-review-again"
                    className="btn btn-amber"
                    onClick={() => advanceWordNext('learning')}
                  >
                    <RotateCcw size={15} />
                    <span>2 · 还需强化</span>
                  </button>

                  <button
                    type="button"
                    id="btn-review-mastered"
                    className="btn btn-primary"
                    onClick={() => advanceWordNext('mastered')}
                  >
                    <CheckCircle2 size={15} />
                    <span>3 · 已掌握（下一题）</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )
      ) : !currentPhrase ? (
        <div className="flashcard-surface empty-state-box">
          <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>当前句式库为空</p>
          <p style={{ fontSize: '0.9rem' }}>
            {phraseDeck === 'favorites'
              ? '还没有收藏任何沟通句式，先切换至「全部沟通句式」开始开口练吧。'
              : '正在加载沟通句式数据，请稍候。'}
          </p>
        </div>
      ) : (
        <div className="flashcard-surface">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <span className="badge badge-accent">
                {PHRASE_CATEGORY_META[currentPhrase.category].label}
              </span>
              <span className="badge">{currentPhrase.channel}</span>
            </div>

            <button
              type="button"
              className={`btn btn-sm ${savedPhraseSet.has(currentPhrase.id) ? 'btn-amber' : ''}`}
              onClick={() => onToggleSavePhrase(currentPhrase.id)}
            >
              {savedPhraseSet.has(currentPhrase.id) ? (
                <BookmarkCheck size={14} />
              ) : (
                <Bookmark size={14} />
              )}
              <span>{savedPhraseSet.has(currentPhrase.id) ? '已收藏' : '收藏'}</span>
            </button>
          </div>

          <h3 style={{ margin: '1rem 0 0.4rem', fontSize: '1.22rem', fontWeight: 700 }}>
            {currentPhrase.intent}
          </h3>
          <p style={{ margin: '0 0 0.85rem', fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            表达目标：{currentPhrase.zhSummary}
          </p>

          <div className="phrase-avoid-box">
            <span className="phrase-compare-label avoid">❌ 尽量避免这么说（先自己试着开口升级）</span>
            <p className="phrase-compare-text avoid">{currentPhrase.avoidSaying}</p>
          </div>

          {revealed && (
            <div className="flashcard-reveal" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="phrase-pattern-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
                  <p className="phrase-pattern-text" style={{ margin: 0 }}>
                    {currentPhrase.pattern}
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={speakCurrent}
                  >
                    <Volume2 size={14} />
                    <span>朗读</span>
                  </button>
                </div>
              </div>

              <div className="phrase-why-box">
                <span className="phrase-compare-label why">✅ 为什么这样更合理</span>
                <p className="phrase-compare-text">
                  {currentPhrase.whyItWorks.replace(/\*\*/g, '').replace(/`/g, '')}
                </p>
              </div>

              {currentPhrase.examples[0] && (
                <div className="phrase-example-item">
                  <div className="phrase-example-body">
                    <span className="scenario-tag">{currentPhrase.examples[0].context}</span>
                    <p className="phrase-example-en">{currentPhrase.examples[0].en}</p>
                    <p className="phrase-example-zh">{currentPhrase.examples[0].zh}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      pronunciationEngine.playSentence(
                        currentPhrase.examples[0].en,
                        `fc-pex:${currentPhrase.id}`,
                        speed
                      )
                    }
                  >
                    <Volume2 size={13} />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flashcard-footer">
            {!revealed ? (
              <button
                type="button"
                id="btn-reveal-phrase-card"
                className="btn btn-primary"
                style={{ width: '100%', padding: '0.7rem' }}
                onClick={handleReveal}
              >
                <Eye size={16} />
                <span>揭晓地道表达并播放美音 (Space)</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  id="btn-phrase-review-again"
                  className="btn btn-amber"
                  onClick={advancePhraseNext}
                >
                  <RotateCcw size={15} />
                  <span>稍后再练 (1/2)</span>
                </button>
                <button
                  type="button"
                  id="btn-phrase-review-next"
                  className="btn btn-primary"
                  onClick={advancePhraseNext}
                >
                  <CheckCircle2 size={15} />
                  <span>已能脱口而出 (3)</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
