export type PhraseScenarioCategory =
  | 'standup-progress'
  | 'pushback-scope'
  | 'blocker-escalation'
  | 'code-tech-review'
  | 'meeting-facilitation'
  | 'hardware-ui-handoff'
  | 'slack-async-comms'
  | 'incident-apology';

export type CommunicationTone =
  | 'diplomatic'
  | 'collaborative'
  | 'direct'
  | 'formal'
  | 'casual';

export interface PhraseCategoryMeta {
  id: PhraseScenarioCategory;
  label: string;
  enLabel: string;
  description: string;
}

export const PHRASE_CATEGORY_META: Record<PhraseScenarioCategory, PhraseCategoryMeta> = {
  'standup-progress': {
    id: 'standup-progress',
    label: '站会汇报与进度同步',
    enLabel: 'Standup & Progress',
    description: '简明同步进展、提前预警延期风险、明确下一步与 ETA',
  },
  'pushback-scope': {
    id: 'pushback-scope',
    label: '委婉拒绝与排期博弈',
    enLabel: 'Pushback & Scope',
    description: '有理有据拒绝临时加塞、用二选一权衡替代生硬说 No',
  },
  'blocker-escalation': {
    id: 'blocker-escalation',
    label: '催办阻塞与跨组升级',
    enLabel: 'Blockers & Escalation',
    description: '礼貌推进卡点、不伤和气跟进催办、合理拉主管协同升级',
  },
  'code-tech-review': {
    id: 'code-tech-review',
    label: '代码评审与技术讨论',
    enLabel: 'Code & Tech Review',
    description: '对事不对人提修改意见、化解技术分歧、区分阻塞与小建议',
  },
  'meeting-facilitation': {
    id: 'meeting-facilitation',
    label: '语音会议插话与控场',
    enLabel: 'Meeting Facilitation',
    description: '自然接话、听不清礼貌确认、把跑偏讨论拉回正题与收尾',
  },
  'hardware-ui-handoff': {
    id: 'hardware-ui-handoff',
    label: '嵌入式 UI / 硬件 / 设计对齐',
    enLabel: 'Embedded UI & HW',
    description: '解释 RAM/Flash/功耗限制、点亮联调、家电安规与 UX 妥协',
  },
  'slack-async-comms': {
    id: 'slack-async-comms',
    label: '跨时区 Slack 与邮件沟通',
    enLabel: 'Async Slack & Email',
    description: '不让人干等的高信息密度提问、先给结论、跨时区顺畅交接',
  },
  'incident-apology': {
    id: 'incident-apology',
    label: '故障致歉与无指责复盘',
    enLabel: 'Incident & Postmortem',
    description: '冷静同步故障影响、承担责任但不甩锅、聚焦系统性防复发',
  },
};

export const TONE_META: Record<CommunicationTone, { label: string; hint: string }> = {
  diplomatic: { label: '委婉高情商', hint: '顾及对方感受，适合拒绝、催办或提异议' },
  collaborative: { label: '协作共赢', hint: '强调一起解决问题，适合跨组与评审' },
  direct: { label: '清晰直接', hint: '不绕弯子给结论，适合紧急排障与站会' },
  formal: { label: '正式书面', hint: '得体克制，适合邮件、发版通告与管理层汇报' },
  casual: { label: '日常 Slack', hint: '轻快自然，适合熟悉同事异步沟通' },
};

export interface PhraseExample {
  context: string;
  en: string;
  zh: string;
}

export interface CommunicationPattern {
  id: string;
  category: PhraseScenarioCategory;
  intent: string;
  pattern: string;
  zhSummary: string;
  tone: CommunicationTone;
  channel: string;
  avoidSaying: string;
  whyItWorks: string;
  variations: string[];
  examples: PhraseExample[];
  source?: 'builtin' | 'custom';
}
