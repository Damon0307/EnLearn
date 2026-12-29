export type PlaybackSpeed = 1.0 | 0.8;

type PlaybackListener = (activeId: string | null) => void;

function splitTextForSpeech(text: string, maxLen = 175): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const para of paragraphs) {
    if (para.length <= maxLen) {
      chunks.push(para);
      continue;
    }
    const sentences = para.split(/(?<=[.!?。！？;:])\s+/);
    let buffer = '';
    for (const sentence of sentences) {
      if (!sentence.trim()) continue;
      if (sentence.length > maxLen) {
        if (buffer) {
          chunks.push(buffer.trim());
          buffer = '';
        }
        const words = sentence.split(/\s+/);
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).trim().length > maxLen && sub) {
            chunks.push(sub.trim());
            sub = w;
          } else {
            sub = (sub + ' ' + w).trim();
          }
        }
        if (sub) chunks.push(sub.trim());
      } else if ((buffer + ' ' + sentence).trim().length > maxLen && buffer) {
        chunks.push(buffer.trim());
        buffer = sentence;
      } else {
        buffer = (buffer + ' ' + sentence).trim();
      }
    }
    if (buffer) chunks.push(buffer.trim());
  }

  return chunks;
}

class UsPronunciationEngine {
  private activeId: string | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private finishPending: (() => void) | null = null;
  private listeners = new Set<PlaybackListener>();
  private audioUrlCache = new Map<string, string | null>();
  private cachedVoices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        this.cachedVoices = window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    }
  }

  subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    listener(this.activeId);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  private setActive(id: string | null) {
    this.activeId = id;
    for (const listener of this.listeners) {
      listener(id);
    }
  }

  stop() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const resolvePending = this.finishPending;
    this.finishPending = null;
    if (this.activeId !== null) {
      this.setActive(null);
    }
    if (resolvePending) {
      resolvePending();
    }
  }

  private pickBestUsVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    const voices =
      this.cachedVoices.length > 0 ? this.cachedVoices : window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const usVoices = voices.filter(
      (v) => v.lang === 'en-US' || v.lang === 'en_US' || v.lang.toLowerCase().startsWith('en-us')
    );
    const pool = usVoices.length > 0 ? usVoices : voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    if (!pool.length) return null;

    const preferredPatterns = [
      /Google US English/i,
      /Microsoft (Aria|Jenny|Guy|Christopher|Andrew|Emma).*Natural/i,
      /Samantha/i,
      /Alex/i,
      /Natural/i,
      /Premium/i,
    ];

    for (const pattern of preferredPatterns) {
      const match = pool.find((v) => pattern.test(v.name));
      if (match) return match;
    }
    return pool[0];
  }

  private async resolveUsDictionaryAudio(term: string, presetUrl?: string): Promise<string | null> {
    if (presetUrl) return presetUrl;
    const clean = term.trim().toLowerCase();
    if (!clean || clean.includes(' ') || clean.includes('/')) {
      return null;
    }
    if (this.audioUrlCache.has(clean)) {
      return this.audioUrlCache.get(clean) ?? null;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    try {
      const resp = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`,
        { signal: controller.signal }
      );
      if (!resp.ok) {
        this.audioUrlCache.set(clean, null);
        return null;
      }
      const data = (await resp.json()) as Array<{
        phonetics?: Array<{ audio?: string }>;
      }>;
      const phonetics = Array.isArray(data) ? data.flatMap((d) => d.phonetics ?? []) : [];
      const usAudio =
        phonetics.find((p) => p.audio && p.audio.includes('-us.mp3'))?.audio ||
        phonetics.find((p) => p.audio && p.audio.endsWith('.mp3'))?.audio ||
        null;
      this.audioUrlCache.set(clean, usAudio);
      return usAudio;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private speakSingleChunk(chunk: string, id: string, speed: PlaybackSpeed): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.activeId !== id) {
        resolve();
        return;
      }

      let settled = false;
      const watchdogMs = Math.max(8000, Math.round((chunk.length * 140) / speed));
      const watchdog = window.setTimeout(() => {
        if (!settled) {
          window.speechSynthesis.cancel();
          finish();
        }
      }, watchdogMs);

      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(watchdog);
        if (this.finishPending === finish) {
          this.finishPending = null;
        }
        resolve();
      };

      this.finishPending = finish;
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = 'en-US';
      utterance.rate = speed;
      utterance.pitch = 1.0;

      const bestVoice = this.pickBestUsVoice();
      if (bestVoice) {
        utterance.voice = bestVoice;
      }

      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    });
  }

  private async speakViaWebSpeech(text: string, id: string, speed: PlaybackSpeed): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (this.activeId === id) {
        this.setActive(null);
      }
      return;
    }

    const chunks = splitTextForSpeech(text);
    if (chunks.length === 0) {
      if (this.activeId === id) {
        this.setActive(null);
      }
      return;
    }

    window.speechSynthesis.cancel();
    for (const chunk of chunks) {
      if (this.activeId !== id) return;
      await this.speakSingleChunk(chunk, id, speed);
    }
    if (this.activeId === id) {
      this.setActive(null);
    }
  }

  async playWord(term: string, id: string, speed: PlaybackSpeed = 1.0, presetAudioUrl?: string): Promise<void> {
    if (this.activeId === id) {
      this.stop();
      return;
    }
    this.stop();
    this.setActive(id);

    const audioUrl = await this.resolveUsDictionaryAudio(term, presetAudioUrl);
    if (this.activeId !== id) return;

    if (audioUrl) {
      try {
        const audio = new Audio(audioUrl);
        audio.playbackRate = speed;
        this.currentAudio = audio;
        await new Promise<void>((resolve, reject) => {
          let settled = false;
          const finishResolve = () => {
            if (settled) return;
            settled = true;
            if (this.finishPending === finishResolve) {
              this.finishPending = null;
            }
            resolve();
          };
          const finishReject = (err: unknown) => {
            if (settled) return;
            settled = true;
            if (this.finishPending === finishResolve) {
              this.finishPending = null;
            }
            reject(err);
          };
          this.finishPending = finishResolve;
          audio.onended = finishResolve;
          audio.onerror = () => finishReject(new Error('Audio failed'));
          audio.play().catch(finishReject);
        });
        if (this.activeId === id) {
          this.setActive(null);
        }
        this.currentAudio = null;
        return;
      } catch {
        this.currentAudio = null;
      }
    }

    if (this.activeId === id) {
      await this.speakViaWebSpeech(term, id, speed);
    }
  }

  async playSentence(sentence: string, id: string, speed: PlaybackSpeed = 1.0): Promise<void> {
    if (this.activeId === id) {
      this.stop();
      return;
    }
    this.stop();
    this.setActive(id);
    await this.speakViaWebSpeech(sentence, id, speed);
  }
}

export const pronunciationEngine = new UsPronunciationEngine();
