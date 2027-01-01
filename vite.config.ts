import { writingPrompt } from './src/utils/writingPrompt.ts';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { MEETING_TURN_LIMIT, meetingMessages, parseMeetingFeedback, validateMeetingRequest } from './src/utils/meetingCoach.ts';

const SYSTEM_PROMPT = `You are an expert American Staff Software Engineer (with deep embedded software UI/HMI and smart home appliances experience — coffee machines, washing machines, dryers, heat pumps, and kitchen appliances) and bilingual English communication coach helping a Chinese software engineer communicate naturally with US/international colleagues about software development, embedded UI/HMI, smart appliances, code reviews, system architecture, and project progress.

Given an English word, phrasal verb, acronym, or tech idiom, return ONLY a valid JSON object matching this exact schema:
{
  "term": "exact canonical English word or phrase",
  "phonetic": "American English (US) IPA enclosed in slashes, e.g. /ˈbændwɪdθ/",
  "pos": "part of speech, e.g. n., v., adj., adv., phr. v., idiom, abbr.",
  "category": "one of: embedded-ui | home-appliances | project-progress | code-review | cross-team-comms | system-architecture | debugging-incident | backend-data | devops-cloud | frontend-product | engineering-verbs | analytical-nuance",
  "generalMeaning": "简明准确的通用中文释义",
  "techMeaning": "在软件开发、嵌入式 UI/HMI、智能家电控制、跨国研发团队协作、PR评审或项目进度同步中的地道专属释义",
  "usages": [
    "高频工程搭配 1 (简明中文说明)",
    "高频工程搭配 2 (简明中文说明)",
    "高频工程搭配 3 (简明中文说明)"
  ],
  "usageNote": "一句实用的语域/语气提示（如适用于站会口语、Slack异步沟通或正式邮件）或中式英语升级建议",
  "pronunciationAlert": "若该词为中国程序员高频易读错词，给出美式发音提醒；否则留空字符串",
  "examples": [
    {
      "scenario": "项目进度与站会 (Standup & Progress)",
      "en": "Natural idiomatic US workplace English sentence reporting sprint progress, ETA, blockers, or timeline using the term.",
      "zh": "地道自然的中文翻译"
    },
    {
      "scenario": "代码评审与技术讨论 (Code Review & Tech)",
      "en": "Natural idiomatic US engineering sentence in a PR review, tech design, or debugging discussion using the term.",
      "zh": "地道自然的中文翻译"
    },
    {
      "scenario": "跨国异步沟通 (Slack & Email)",
      "en": "Natural idiomatic US cross-team Slack or email sentence aligning specs, trade-offs, or collaboration using the term.",
      "zh": "地道自然的中文翻译"
    }
  ]
}

Rules:
- Every example sentence MUST sound like an authentic US software engineer at work and naturally contain the target term (or a grammatical inflection).
- Provide at least 3 distinct scenario examples.`;

const POLISH_SYSTEM_PROMPT = `You are an expert American Staff Software Engineer (with deep embedded software UI/HMI and smart home appliances experience — coffee machines, washing machines, dryers, heat pumps, kitchen appliances) and bilingual workplace English coach.

Given a Chinese idea or rough/Chinglish English draft plus a communication scenario (slack | email | code-review | meeting), return ONLY a valid JSON object matching this exact schema:
{
  "diagnosis": "1-2句中文诊断原草稿的问题（如语气太冲、直译生硬、缺少背景/行动项或过度道歉）",
  "variants": [
    {
      "tier": "casual",
      "label": "日常 Slack 轻快版",
      "en": "Natural, concise US workplace English suitable for familiar teammates in Slack/chat.",
      "zhBackTranslation": "准确自然的中文回译，方便确认语气分寸",
      "reason": "1句中文说明这个版本的表达亮点与适用对象"
    },
    {
      "tier": "diplomatic",
      "label": "委婉高情商版",
      "en": "Tactful, collaborative, emotionally intelligent phrasing that preserves relationships while staying clear.",
      "zhBackTranslation": "准确自然的中文回译",
      "reason": "1句中文说明为何这样写更得体、不伤和气"
    },
    {
      "tier": "formal",
      "label": "正式邮件书面版",
      "subject": "[Tag] Concise scannable email subject line",
      "en": "Polished, structured professional English ready for cross-team email, leadership, or external vendors.",
      "zhBackTranslation": "准确自然的中文回译",
      "reason": "1句中文说明结构与正式度把控"
    }
  ]
}

Rules:
- ALWAYS return exactly 3 variants in order: casual, diplomatic, formal.
- Keep "subject" filled on the formal variant (and optionally omit on casual/diplomatic).
- Sound like an authentic, calm, senior US engineer — never robotic, never overly apologetic, never using archaic phrases like "kindly do the needful".`;

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    let tooLarge = false;
    req.on('data', (chunk) => {
      if (tooLarge) return;
      raw += chunk;
      if (raw.length > 100_000) {
        tooLarge = true;
        reject(Object.assign(new Error('Request payload too large'), { statusCode: 413 }));
      }
    });
    req.on('end', () => {
      if (tooLarge) return;
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function parseLlmJsonContent(raw: string): Record<string, unknown> {
  let clean = raw.trim();
  const fenceMatch = clean.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    clean = fenceMatch[1].trim();
  }
  try {
    return JSON.parse(clean) as Record<string, unknown>;
  } catch {
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(clean.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('模型返回内容不是合法的 JSON 格式，请重试。');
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
      throw new Error(`DeepSeek 接口响应超时（超过 ${Math.round(timeoutMs / 1000)} 秒），请检查网络后重试。`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchUsDictionaryAudio(term: string): Promise<{ audioUrl?: string; phonetic?: string }> {
  if (term.includes(' ') || term.includes('/')) return {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const resp = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(term.toLowerCase())}`,
      { signal: controller.signal }
    );
    if (!resp.ok) return {};
    const data = (await resp.json()) as Array<{
      phonetic?: string;
      phonetics?: Array<{ text?: string; audio?: string }>;
    }>;
    if (!Array.isArray(data) || data.length === 0) return {};
    const phonetics = data.flatMap((entry) => entry.phonetics ?? []);
    const usAudio =
      phonetics.find((p) => p.audio && p.audio.includes('-us.mp3'))?.audio ||
      phonetics.find((p) => p.audio && p.audio.endsWith('.mp3'))?.audio;
    const usPhonetic =
      phonetics.find((p) => p.audio?.includes('-us.mp3') && p.text)?.text ||
      data[0]?.phonetic ||
      phonetics.find((p) => p.text)?.text;
    return { audioUrl: usAudio, phonetic: usPhonetic };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

function deepseekProxyPlugin(env: Record<string, string>): Plugin {
  const attachMiddleware = (middlewares: {
    use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
  }) => {
    middlewares.use(async (req, res, next) => {
      const url = req.url?.split('?')[0];
      if (url === '/api/deepseek/status' && req.method === 'GET') {
        const serverKey = env.DEEPSEEK_API_KEY || process.env.DEEPSEEK_API_KEY || '';
        sendJson(res, 200, {
          hasServerKey: Boolean(serverKey.trim()),
          baseUrl: env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
          model: env.DEEPSEEK_MODEL || 'deepseek-chat',
        });
        return;
      }

      if (url === '/api/deepseek/lookup' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const term = String(body.term ?? '').trim();
          const clientKey = String(body.apiKey ?? req.headers['x-deepseek-api-key'] ?? '').trim();
          const apiKey = clientKey || (env.DEEPSEEK_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim();
          const baseUrl = (
            String(body.baseUrl ?? '').trim() ||
            env.DEEPSEEK_BASE_URL ||
            'https://api.deepseek.com'
          ).replace(/\/+$/, '');
          const model = String(body.model ?? '').trim() || env.DEEPSEEK_MODEL || 'deepseek-chat';

          if (!term) {
            sendJson(res, 400, { error: '请输入要查询的英文单词或短语。' });
            return;
          }
          if (!apiKey) {
            sendJson(res, 401, {
              error: '尚未配置 DeepSeek API Key。请在右上角「DeepSeek」中填入密钥，或在项目根目录 .env.local 中配置 DEEPSEEK_API_KEY。',
            });
            return;
          }

          const [llmResp, dictMeta] = await Promise.all([
            fetchWithTimeout(`${baseUrl}/chat/completions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
              },
              body: JSON.stringify({
                model,
                temperature: 0.3,
                response_format: { type: 'json_object' },
                messages: [
                  { role: 'system', content: SYSTEM_PROMPT },
                  {
                    role: 'user',
                    content: `Analyze the English term or expression for a software engineer working with international colleagues: "${term}"`,
                  },
                ],
              }),
            }),
            fetchUsDictionaryAudio(term),
          ]);

          if (!llmResp.ok) {
            const errText = await llmResp.text();
            sendJson(res, llmResp.status, {
              error: `DeepSeek 接口请求失败 (HTTP ${llmResp.status}): ${errText.slice(0, 240)}`,
            });
            return;
          }

          const completion = (await llmResp.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = completion.choices?.[0]?.message?.content;
          if (!content) {
            sendJson(res, 502, { error: 'DeepSeek 返回内容为空，请重试。' });
            return;
          }

          const parsed = parseLlmJsonContent(content);
          const canonicalTerm = String(parsed.term || term).trim();
          const entry = {
            term: canonicalTerm,
            normalizedTerm: canonicalTerm.toLowerCase(),
            phonetic: String(parsed.phonetic || dictMeta.phonetic || ''),
            pos: String(parsed.pos || 'n.'),
            category: String(parsed.category || 'cross-team-comms'),
            generalMeaning: String(parsed.generalMeaning || ''),
            techMeaning: String(parsed.techMeaning || ''),
            usages: Array.isArray(parsed.usages) ? parsed.usages.map(String) : [],
            usageNote: String(parsed.usageNote || ''),
            pronunciationAlert: parsed.pronunciationAlert ? String(parsed.pronunciationAlert) : undefined,
            examples: Array.isArray(parsed.examples) ? parsed.examples : [],
            audioUrl: dictMeta.audioUrl,
            source: 'deepseek',
            createdAt: Date.now(),
          };

          sendJson(res, 200, { entry });
        } catch (err) {
          const status =
            err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
              ? err.statusCode
              : 500;
          const message = err instanceof Error ? err.message : '未知错误';
          sendJson(res, status, { error: `查词解析异常: ${message}` });
        }
        return;
      }

      if (url === '/api/deepseek/meeting' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const { scenario, turns } = validateMeetingRequest(body);
          const clientKey = String(body.apiKey ?? '').trim();
          const apiKey = clientKey || (env.DEEPSEEK_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim();
          if (!apiKey) {
            sendJson(res, 401, { error: '尚未配置 DeepSeek API Key。请打开设置或使用离线练习。' });
            return;
          }
          const official = 'https://api.deepseek.com';
          const configured = (env.DEEPSEEK_BASE_URL || official).replace(/\/+$/, '');
          const requested = String(body.baseUrl ?? official).trim().replace(/\/+$/, '');
          // Never send the server's key to a URL supplied by a client.
          const baseUrl = clientKey ? requested : configured;
          if (baseUrl !== official && baseUrl !== configured) {
            sendJson(res, 400, { error: '会议训练仅使用 DeepSeek 官方或服务端配置的 API 地址。请在 .env.local 中配置自定义服务地址。' });
            return;
          }
          const model = String(body.model ?? '').trim() || env.DEEPSEEK_MODEL || 'deepseek-chat';
          const llmResp = await fetch(baseUrl + '/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
            body: JSON.stringify({
              model,
              temperature: 0.4,
              response_format: { type: 'json_object' },
              messages: meetingMessages(scenario, turns),
            }),
            signal: AbortSignal.timeout(40000),
          });
          if (!llmResp.ok) {
            sendJson(res, llmResp.status, { error: 'DeepSeek 会议请求失败 (HTTP ' + llmResp.status + ')，请检查配置或稍后重试。' });
            return;
          }
          const completion = await llmResp.json() as { choices?: { message?: { content?: string } }[] };
          const content = completion.choices?.[0]?.message?.content;
          if (!content) throw new Error('DeepSeek 返回内容为空');
          const result = parseMeetingFeedback(parseLlmJsonContent(content), turns.length === MEETING_TURN_LIMIT);
          sendJson(res, 200, { result });
        } catch {
          sendJson(res, 502, { error: '会议训练暂时无法取得有效反馈，请重试或切换为离线练习。' });
        }
        return;
      }

      if (url === '/api/deepseek/polish' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const draft = String(body.draft ?? '').trim();
          const scenario = String(body.scenario ?? 'slack').trim();
          const clientKey = String(body.apiKey ?? req.headers['x-deepseek-api-key'] ?? '').trim();
          const apiKey = clientKey || (env.DEEPSEEK_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim();
          const baseUrl = (
            String(body.baseUrl ?? '').trim() ||
            env.DEEPSEEK_BASE_URL ||
            'https://api.deepseek.com'
          ).replace(/\/+$/, '');
          const model = String(body.model ?? '').trim() || env.DEEPSEEK_MODEL || 'deepseek-chat';

          if (!draft) {
            sendJson(res, 400, { error: '请输入你想表达的中文想法或英文草稿。' });
            return;
          }
          if (!apiKey) {
            sendJson(res, 401, {
              error: '尚未配置 DeepSeek API Key。请在右上角「DeepSeek」中填入密钥，或在项目根目录 .env.local 中配置 DEEPSEEK_API_KEY。',
            });
            return;
          }

          const llmResp = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              temperature: 0.4,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: body.writing === true ? writingPrompt : POLISH_SYSTEM_PROMPT },
                {
                  role: 'user',
                  content: `Scenario: ${scenario}\nDraft to polish:\n"""${draft}"""`,
                },
              ],
            }),
          });

          if (!llmResp.ok) {
            const errText = await llmResp.text();
            sendJson(res, llmResp.status, {
              error: `DeepSeek 润色接口失败 (HTTP ${llmResp.status}): ${errText.slice(0, 240)}`,
            });
            return;
          }

          const completion = (await llmResp.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = completion.choices?.[0]?.message?.content;
          if (!content) {
            sendJson(res, 502, { error: 'DeepSeek 返回内容为空，请重试。' });
            return;
          }

          const parsed = parseLlmJsonContent(content);
          sendJson(res, 200, {
            result: {
              id: `polish-${Date.now()}`,
              draft,
              scenario,
              diagnosis: String(parsed.diagnosis || ''),
              variants: Array.isArray(parsed.variants) ? parsed.variants : [],
              createdAt: Date.now(),
            },
          });
        } catch (err) {
          const status =
            err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
              ? err.statusCode
              : 500;
          const message = err instanceof Error ? err.message : '未知错误';
          sendJson(res, status, { error: `表达润色异常: ${message}` });
        }
        return;
      }

      next();
    });
  };

  return {
    name: 'enlearn-deepseek-proxy',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), deepseekProxyPlugin(env)],
  };
});
