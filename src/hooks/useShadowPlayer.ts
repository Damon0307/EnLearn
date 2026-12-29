import { useCallback, useEffect, useRef, useState } from 'react';
import type { WordEntry } from '../types/vocabulary';
import { pronunciationEngine, type PlaybackSpeed } from '../services/pronunciation';

export type ShadowPlayMode = 'continuous' | 'shadow';

interface ShadowPlayerState {
  isPlaying: boolean;
  mode: ShadowPlayMode;
  currentIndex: number;
  total: number;
  currentEntry: WordEntry | null;
  stepLabel: string;
}

export function useShadowPlayer(entries: WordEntry[], defaultSpeed: PlaybackSpeed = 1.0) {
  const [state, setState] = useState<ShadowPlayerState>({
    isPlaying: false,
    mode: 'continuous',
    currentIndex: 0,
    total: 0,
    currentEntry: null,
    stepLabel: '',
  });

  const sessionRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const entriesRef = useRef<WordEntry[]>(entries);

  const listSignature = `${entries.length}:${entries[0]?.normalizedTerm ?? ''}:${entries[entries.length - 1]?.normalizedTerm ?? ''}`;
  const prevSigRef = useRef(listSignature);

  useEffect(() => {
    entriesRef.current = entries;
    if (prevSigRef.current !== listSignature) {
      prevSigRef.current = listSignature;
      sessionRef.current += 1;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pronunciationEngine.stop();
      queueMicrotask(() => {
        setState((prev) =>
          prev.isPlaying ? { ...prev, isPlaying: false, stepLabel: '' } : prev
        );
      });
    }
  }, [entries, listSignature]);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const pause = (ms: number, sessionId: number): Promise<boolean> =>
    new Promise((resolve) => {
      if (sessionRef.current !== sessionId) {
        resolve(false);
        return;
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        resolve(sessionRef.current === sessionId);
      }, ms);
    });

  const stop = useCallback(() => {
    sessionRef.current += 1;
    clearTimer();
    pronunciationEngine.stop();
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      stepLabel: '',
    }));
  }, []);

  const runQueue = useCallback(
    async (mode: ShadowPlayMode, startIndex: number, speed: PlaybackSpeed) => {
      const list = entriesRef.current;
      if (list.length === 0) return;

      sessionRef.current += 1;
      const mySession = sessionRef.current;
      clearTimer();
      pronunciationEngine.stop();

      const safeStart = ((startIndex % list.length) + list.length) % list.length;

      for (let i = safeStart; i < list.length; i++) {
        if (sessionRef.current !== mySession) return;
        const entry = list[i];

        if (mode === 'shadow') {
          setState({
            isPlaying: true,
            mode,
            currentIndex: i,
            total: list.length,
            currentEntry: entry,
            stepLabel: '0.8x 慢速跟读单词',
          });
          await pronunciationEngine.playWord(
            entry.term,
            `shadow:${mySession}:${i}:slow`,
            0.8,
            entry.audioUrl
          );
          if (!(await pause(650, mySession))) return;

          setState((prev) => ({ ...prev, stepLabel: '1.0x 常速复读单词' }));
          await pronunciationEngine.playWord(
            entry.term,
            `shadow:${mySession}:${i}:fast`,
            1.0,
            entry.audioUrl
          );
          if (!(await pause(550, mySession))) return;

          if (entry.examples[0]?.en) {
            setState((prev) => ({ ...prev, stepLabel: '1.0x 场景例句跟读' }));
            await pronunciationEngine.playSentence(
              entry.examples[0].en,
              `shadow:${mySession}:${i}:ex`,
              1.0
            );
            if (!(await pause(900, mySession))) return;
          }
        } else {
          setState({
            isPlaying: true,
            mode,
            currentIndex: i,
            total: list.length,
            currentEntry: entry,
            stepLabel: `${speed.toFixed(1)}x 单词连播`,
          });
          await pronunciationEngine.playWord(
            entry.term,
            `cont:${mySession}:${i}:word`,
            speed,
            entry.audioUrl
          );
          if (!(await pause(500, mySession))) return;

          if (entry.examples[0]?.en) {
            setState((prev) => ({ ...prev, stepLabel: `${speed.toFixed(1)}x 例句连播` }));
            await pronunciationEngine.playSentence(
              entry.examples[0].en,
              `cont:${mySession}:${i}:ex`,
              speed
            );
            if (!(await pause(800, mySession))) return;
          }
        }
      }

      if (sessionRef.current === mySession) {
        setState((prev) => ({ ...prev, isPlaying: false, stepLabel: '本轮已播完' }));
      }
    },
    []
  );

  const start = useCallback(
    (mode: ShadowPlayMode, startIndex = 0) => {
      void runQueue(mode, startIndex, defaultSpeed);
    },
    [runQueue, defaultSpeed]
  );

  const skipNext = useCallback(() => {
    const list = entriesRef.current;
    if (list.length === 0) return;
    const nextIdx = (state.currentIndex + 1) % list.length;
    void runQueue(state.mode, nextIdx, defaultSpeed);
  }, [runQueue, state.currentIndex, state.mode, defaultSpeed]);

  const skipPrev = useCallback(() => {
    const list = entriesRef.current;
    if (list.length === 0) return;
    const prevIdx = (state.currentIndex - 1 + list.length) % list.length;
    void runQueue(state.mode, prevIdx, defaultSpeed);
  }, [runQueue, state.currentIndex, state.mode, defaultSpeed]);

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      clearTimer();
      pronunciationEngine.stop();
    };
  }, []);

  return {
    ...state,
    start,
    stop,
    skipNext,
    skipPrev,
  };
}
