export type PolishScenario = 'slack' | 'email' | 'code-review' | 'meeting';

export interface PolishScenarioMeta {
  id: PolishScenario;
  label: string;
  hint: string;
}

export const POLISH_SCENARIO_META: Record<PolishScenario, PolishScenarioMeta> = {
  slack: {
    id: 'slack',
    label: 'Slack 异步',
    hint: '适合跨时区日常沟通、催办与状态同步',
  },
  email: {
    id: 'email',
    label: '正式邮件',
    hint: '生成带主题建议、结论前置与得体落款的书面表达',
  },
  'code-review': {
    id: 'code-review',
    label: 'PR 评审',
    hint: '对事不对人、区分阻塞与建议的技术评审评论',
  },
  meeting: {
    id: 'meeting',
    label: '会议口语',
    hint: '自然流畅、适合口头说出口的语音会议表达',
  },
};

export interface PolishedVariant {
  tier: 'casual' | 'diplomatic' | 'formal';
  label: string;
  subject?: string;
  en: string;
  zhBackTranslation: string;
  reason: string;
}

export interface PolishResult {
  id: string;
  draft: string;
  scenario: PolishScenario;
  diagnosis: string;
  variants: PolishedVariant[];
  createdAt: number;
}
