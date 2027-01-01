import { writingPrompt } from '../utils/writingPrompt';
import { CATEGORY_META, type EngineeringCategory, type WordEntry } from '../types/vocabulary';
import type { PolishResult, PolishScenario, PolishedVariant } from '../types/polish';

export interface DeepSeekConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

const SETTINGS_STORAGE_KEY = 'enlearn_deepseek_settings_v1';

export function loadDeepSeekConfig(): DeepSeekConfig {
  if (typeof window === 'undefined') {
    return { apiKey: '', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { apiKey: '', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' };
    }
    const parsed = JSON.parse(raw) as Partial<DeepSeekConfig>;
    return {
      apiKey: parsed.apiKey ?? '',
      baseUrl: parsed.baseUrl || 'https://api.deepseek.com',
      model: parsed.model || 'deepseek-chat',
    };
  } catch {
    return { apiKey: '', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' };
  }
}

export function saveDeepSeekConfig(config: DeepSeekConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      apiKey: config.apiKey.trim(),
      baseUrl: (config.baseUrl || 'https://api.deepseek.com').trim().replace(/\/+$/, ''),
      model: (config.model || 'deepseek-chat').trim(),
    })
  );
}

export async function checkServerDeepSeekStatus(): Promise<{ hasServerKey: boolean; model: string }> {
  try {
    const resp = await fetch('/api/deepseek/status');
    if (!resp.ok) return { hasServerKey: false, model: 'deepseek-chat' };
    return (await resp.json()) as { hasServerKey: boolean; model: string };
  } catch {
    return { hasServerKey: false, model: 'deepseek-chat' };
  }
}

function normalizeEntry(raw: Partial<WordEntry>, fallbackTerm: string): WordEntry {
  const term = (raw.term || fallbackTerm).trim();
  const validCategories = Object.keys(CATEGORY_META) as EngineeringCategory[];
  const category: EngineeringCategory =
    raw.category && validCategories.includes(raw.category) ? raw.category : 'cross-team-comms';

  const examples = Array.isArray(raw.examples)
    ? raw.examples
        .filter((e) => e && typeof e.en === 'string' && e.en.trim())
        .map((e, idx) => ({
          scenario:
            e.scenario ||
            (idx === 0
              ? '项目进度与站会 (Standup & Progress)'
              : idx === 1
                ? '代码评审与技术讨论 (Code Review & Tech)'
                : '跨国异步沟通 (Slack & Email)'),
          en: e.en.trim(),
          zh: (e.zh || '').trim(),
        }))
    : [];

  return {
    term,
    normalizedTerm: term.toLowerCase(),
    phonetic: raw.phonetic || '',
    pos: raw.pos || 'n.',
    category,
    generalMeaning: raw.generalMeaning || '常用英文表达',
    techMeaning: raw.techMeaning || raw.generalMeaning || '',
    usages: Array.isArray(raw.usages) ? raw.usages.filter(Boolean) : [],
    usageNote: raw.usageNote || '',
    pronunciationAlert: raw.pronunciationAlert || undefined,
    examples,
    audioUrl: raw.audioUrl,
    source: 'deepseek',
    createdAt: raw.createdAt || Date.now(),
  };
}

function parseLlmJson<T>(raw: string): T {
  let clean = raw.trim();
  const fenceMatch = clean.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    clean = fenceMatch[1].trim();
  }
  try {
    return JSON.parse(clean) as T;
  } catch {
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(clean.slice(start, end + 1)) as T;
    }
    throw new Error('DeepSeek 返回格式无法解析，请稍后重试。');
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 35_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`DeepSeek 请求超时（超过 ${Math.round(timeoutMs / 1000)} 秒），请检查网络或重试。`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupWithDeepSeek(term: string): Promise<WordEntry> {
  const config = loadDeepSeekConfig();
  const cleanTerm = term.trim();
  if (!cleanTerm) {
    throw new Error('请输入要查询的英文单词或短语。');
  }

  // Prefer local Vite server proxy (/api/deepseek/lookup) to avoid CORS and support .env.local
  try {
    const resp = await fetchWithTimeout('/api/deepseek/lookup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        term: cleanTerm,
        apiKey: config.apiKey,
        baseUrl: config.baseUrl,
        model: config.model,
      }),
    });

    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = (await resp.json()) as { entry?: Partial<WordEntry>; error?: string };
      if (!resp.ok) {
        throw new Error(payload.error || `DeepSeek 请求失败 (${resp.status})`);
      }
      if (payload.entry) {
        return normalizeEntry(payload.entry, cleanTerm);
      }
    }
  } catch (err) {
    // If server returned a structured error message (e.g. missing API key / timeout / 401), surface it directly
    if (
      err instanceof Error &&
      (err.message.includes('DeepSeek') || err.message.includes('尚未配置') || err.message.includes('超时'))
    ) {
      throw err;
    }
  }

  // Fallback: direct browser call when hosted as static bundle without local Node proxy
  if (!config.apiKey) {
    throw new Error('该词条不在内置核心词库中。请先在右上角「API 与同步设置」中配置 DeepSeek API Key 以启用实时 AI 查词。');
  }

  const directResp = await fetchWithTimeout(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model || 'deepseek-chat',
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Return ONLY a JSON object with fields: term, phonetic (US IPA), pos, category (embedded-ui|home-appliances|project-progress|code-review|cross-team-comms|system-architecture|debugging-incident|backend-data|devops-cloud|frontend-product|engineering-verbs|analytical-nuance|daily-core|daily-time|daily-home|daily-food|daily-shopping|daily-transport|daily-social|daily-health|daily-feelings|daily-money|daily-weather|daily-services|daily-learning), generalMeaning (Chinese), techMeaning (Chinese context meaning; for everyday words use the everyday meaning), usages (array of 3 English collocations with Chinese glosses), usageNote (Chinese practical tip), pronunciationAlert (optional Chinese tip), examples (array of 3 objects with scenario, en, zh appropriate to the chosen category). Choose a daily category for ordinary life vocabulary and a professional category for engineering terms.',
        },
        {
          role: 'user',
          content: `Explain "${cleanTerm}" for a Chinese learner who needs both everyday English and professional English. Use natural American English and realistic contexts.`,
        },
      ],
    }),
  });

  if (!directResp.ok) {
    const text = await directResp.text();
    throw new Error(`DeepSeek 接口调用失败 (${directResp.status}): ${text.slice(0, 200)}`);
  }

  const data = (await directResp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('DeepSeek 返回为空，请重试。');
  }

  return normalizeEntry(parseLlmJson<Partial<WordEntry>>(content), cleanTerm);
}

const DEFAULT_TIER_LABELS: Record<'casual' | 'diplomatic' | 'formal', string> = {
  casual: '日常 Slack 轻快版',
  diplomatic: '委婉高情商版',
  formal: '正式邮件书面版',
};

function normalizePolishResult(
  raw: Partial<PolishResult>,
  draft: string,
  scenario: PolishScenario
): PolishResult {
  const tiers: Array<'casual' | 'diplomatic' | 'formal'> = ['casual', 'diplomatic', 'formal'];
  const rawList = Array.isArray(raw.variants) ? raw.variants : [];
  const variants: PolishedVariant[] = rawList
    .filter((v) => v && typeof v.en === 'string' && v.en.trim())
    .slice(0, 3)
    .map((v, idx) => {
      const tier =
        v.tier === 'casual' || v.tier === 'diplomatic' || v.tier === 'formal'
          ? v.tier
          : tiers[idx] || 'diplomatic';
      return {
        tier,
        label: (v.label || DEFAULT_TIER_LABELS[tier]).trim(),
        subject: typeof v.subject === 'string' && v.subject.trim() ? v.subject.trim() : undefined,
        en: v.en.trim(),
        zhBackTranslation: (v.zhBackTranslation || '').trim(),
        reason: (v.reason || '').trim(),
      };
    });

  if (variants.length === 0) {
    throw new Error('DeepSeek 返回的润色版本为空，请稍后重试。');
  }

  return {
    id: raw.id || `polish-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    draft,
    scenario,
    diagnosis: (raw.diagnosis || '').trim(),
    variants,
    createdAt: raw.createdAt || Date.now(),
  };
}

export async function polishExpressionWithDeepSeek(
  draft: string,
  scenario: PolishScenario,
  writing = false
): Promise<PolishResult> {
  const config = loadDeepSeekConfig();
  const cleanDraft = draft.trim();
  if (!cleanDraft) {
    throw new Error('请输入你想表达的中文想法或英文草稿。');
  }

  try {
    const resp = await fetchWithTimeout('/api/deepseek/polish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draft: cleanDraft,
        writing,
        scenario,
        apiKey: config.apiKey,
        baseUrl: config.baseUrl,
        model: config.model,
      }),
    });
    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = (await resp.json()) as { result?: Partial<PolishResult>; error?: string };
      if (!resp.ok) {
        throw new Error(payload.error || `DeepSeek 润色失败 (${resp.status})`);
      }
      if (payload.result) {
        return normalizePolishResult(payload.result, cleanDraft, scenario);
      }
    }
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('DeepSeek') || err.message.includes('尚未配置') || err.message.includes('超时'))
    ) {
      throw err;
    }
  }

  if (!config.apiKey) {
    throw new Error('请先在右上角「DeepSeek」中配置 API Key 以启用 AI 表达润色功能。');
  }

  const directResp = await fetchWithTimeout(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model || 'deepseek-chat',
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: writing ? writingPrompt :
            'You are a senior US Staff Software Engineer and bilingual communication coach. Return ONLY a JSON object with fields: diagnosis (Chinese 1-2 sentences critiquing tone/clarity of the draft), variants (array of 3 objects in order: casual, diplomatic, formal; each with tier, label in Chinese, optional subject for formal, en in natural US engineering English, zhBackTranslation in Chinese, reason in Chinese).',
        },
        {
          role: 'user',
          content: `Scenario: ${scenario}\nDraft:\n"""${cleanDraft}"""`,
        },
      ],
    }),
  });

  if (!directResp.ok) {
    const text = await directResp.text();
    throw new Error(`DeepSeek 润色调用失败 (${directResp.status}): ${text.slice(0, 200)}`);
  }

  const data = (await directResp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('DeepSeek 返回为空，请重试。');
  }

  return normalizePolishResult(parseLlmJson<Partial<PolishResult>>(content), cleanDraft, scenario);
}
