import { CATEGORY_META, type EngineeringCategory, type WordEntry } from '../types/vocabulary';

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

export async function lookupWithDeepSeek(term: string): Promise<WordEntry> {
  const config = loadDeepSeekConfig();
  const cleanTerm = term.trim();
  if (!cleanTerm) {
    throw new Error('请输入要查询的英文单词或短语。');
  }

  // Prefer local Vite server proxy (/api/deepseek/lookup) to avoid CORS and support .env.local
  try {
    const resp = await fetch('/api/deepseek/lookup', {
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
    // If server returned a structured error message (e.g. missing API key / 401), surface it directly
    if (err instanceof Error && (err.message.includes('DeepSeek') || err.message.includes('尚未配置'))) {
      throw err;
    }
  }

  // Fallback: direct browser call when hosted as static bundle without local Node proxy
  if (!config.apiKey) {
    throw new Error('该词条不在内置千词库中。请先在右上角「API 与同步设置」中配置 DeepSeek API Key 以启用实时 AI 查词。');
  }

  const directResp = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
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
            'Return ONLY a JSON object with fields: term, phonetic (US IPA), pos, category (embedded-ui|home-appliances|project-progress|code-review|cross-team-comms|system-architecture|debugging-incident|backend-data|devops-cloud|frontend-product|engineering-verbs|analytical-nuance), generalMeaning (Chinese), techMeaning (Chinese software engineering meaning), usages (array of 3 English collocations with Chinese glosses), usageNote (Chinese workplace tip), pronunciationAlert (optional Chinese tip), examples (array of 3 objects with scenario, en, zh covering Standup & Progress, Code Review & Tech, and Slack & Email).',
        },
        {
          role: 'user',
          content: `Explain "${cleanTerm}" for a software engineer working with US colleagues.`,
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

  return normalizeEntry(JSON.parse(content) as Partial<WordEntry>, cleanTerm);
}
