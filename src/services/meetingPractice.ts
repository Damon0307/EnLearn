import { loadDeepSeekConfig } from './deepseek';
import { MEETING_TURN_LIMIT, meetingMessages, parseMeetingFeedback, validateMeetingRequest, type MeetingFeedback, type MeetingTurn } from '../utils/meetingCoach';

export async function requestMeetingFeedback(scenarioId: string, turns: MeetingTurn[], signal?: AbortSignal): Promise<MeetingFeedback> {
  const config = loadDeepSeekConfig();
  const { scenario, turns: cleanTurns } = validateMeetingRequest({ scenarioId, turns });
  const final = cleanTurns.length === MEETING_TURN_LIMIT;
  const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(45000)]) : AbortSignal.timeout(45000);
  const response = await fetch('/api/deepseek/meeting', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenarioId, turns: cleanTurns, apiKey: config.apiKey, baseUrl: config.baseUrl, model: config.model }),
    signal: requestSignal,
  });
  if ((response.headers.get('content-type') || '').includes('application/json') && response.status !== 404) {
    const body = await response.json() as { result?: unknown; error?: string };
    if (!response.ok) throw new Error(body.error || 'AI 会议请求失败，请稍后重试。');
    return parseMeetingFeedback(body.result, final);
  }

  // Static deployments have no local API middleware; use the user's own configured key.
  if (!config.apiKey) throw new Error('尚未配置 DeepSeek API Key。可以打开设置，或切换为离线练习。');
  const base = new URL(config.baseUrl);
  if (base.protocol !== 'https:' || base.username || base.password) throw new Error('在线会议需要安全的 HTTPS API 地址。');
  const direct = await fetch(config.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.apiKey },
    body: JSON.stringify({ model: config.model, temperature: 0.4, response_format: { type: 'json_object' }, messages: meetingMessages(scenario, cleanTurns) }),
    signal: requestSignal,
  });
  if (!direct.ok) throw new Error('DeepSeek 会议请求失败 (HTTP ' + direct.status + ')。');
  const result = await direct.json() as { choices?: { message?: { content?: string } }[] };
  const content = result.choices?.[0]?.message?.content;
  if (!content) throw new Error('AI 返回内容为空，请重试或切换离线练习。');
  return parseMeetingFeedback(JSON.parse(content), final);
}
