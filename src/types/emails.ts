export type EmailScenarioCategory =
  | 'status-milestone'
  | 'delay-scope'
  | 'vendor-hardware'
  | 'meeting-recap'
  | 'compliance-incident'
  | 'ooo-collaboration';

export type EmailTone = 'formal' | 'diplomatic' | 'direct' | 'collaborative';

export interface EmailCategoryMeta {
  id: EmailScenarioCategory;
  label: string;
  enLabel: string;
  description: string;
}

export const EMAIL_CATEGORY_META: Record<EmailScenarioCategory, EmailCategoryMeta> = {
  'status-milestone': {
    id: 'status-milestone',
    label: '周报与里程碑同步',
    enLabel: 'Status & Milestones',
    description: 'EVT/DVT/PVT 状态灯汇报、发版通告、提测交付与高管摘要邮件',
  },
  'delay-scope': {
    id: 'delay-scope',
    label: '延期预警与需求权衡',
    enLabel: 'Delays & Trade-offs',
    description: '提前预警风险、优雅砍需求保节点、用量化代价换取排期决策',
  },
  'vendor-hardware': {
    id: 'vendor-hardware',
    label: '屏厂 / 硬件 / 供应商沟通',
    enLabel: 'Vendor & Hardware',
    description: '催办驱动补丁与规格书、寄送样机确认、核对硬件变更与交期',
  },
  'meeting-recap': {
    id: 'meeting-recap',
    label: '会议纪要与决策留痕',
    enLabel: 'Recap & Sign-off',
    description: '跨国会议结论书面化、行动项分工、协议冻结与变更确认邮件',
  },
  'compliance-incident': {
    id: 'compliance-incident',
    label: '安规认证与故障复盘',
    enLabel: 'Compliance & Postmortem',
    description: 'UL/IEC/CE 认证对接、试产/线上故障通告、无指责复盘与防复发',
  },
  'ooo-collaboration': {
    id: 'ooo-collaboration',
    label: '休假交接与跨组协作',
    enLabel: 'OOO & Collaboration',
    description: '休假交接清单、初次跨组对接、致谢与项目阶段性收尾',
  },
};

export const EMAIL_TONE_META: Record<EmailTone, { label: string; hint: string }> = {
  formal: { label: '正式书面', hint: '结构严谨克制，适合高层、客户与认证机构' },
  diplomatic: { label: '委婉得体', hint: '顾及双方立场，适合延期预警、催办与分歧对齐' },
  direct: { label: '清晰直接', hint: '结论前置省时，适合工程协作、发版与故障通告' },
  collaborative: { label: '协作共赢', hint: '语气友善开放，适合跨组纪要、致谢与交接' },
};

export interface EmailPlaceholder {
  key: string;
  label: string;
  defaultValue: string;
}

export interface EmailAnnotation {
  segment: string;
  note: string;
}

export interface EmailTemplate {
  id: string;
  category: EmailScenarioCategory;
  title: string;
  scenarioSummary: string;
  tone: EmailTone;
  subjectTag: string;
  subjectTemplate: string;
  bodyTemplate: string;
  zhTranslation: string;
  placeholders: EmailPlaceholder[];
  avoidExample: string;
  whyItWorks: string;
  annotations: EmailAnnotation[];
  source?: 'builtin' | 'custom';
}

export interface UserEmailProfile {
  senderName: string;
  defaultProject: string;
  defaultTeam: string;
}
