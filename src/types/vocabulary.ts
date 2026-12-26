import type { PolishResult } from './polish';

export type EngineeringCategory =
  | 'embedded-ui'
  | 'home-appliances'
  | 'project-progress'
  | 'code-review'
  | 'cross-team-comms'
  | 'system-architecture'
  | 'debugging-incident'
  | 'backend-data'
  | 'devops-cloud'
  | 'frontend-product'
  | 'engineering-verbs'
  | 'analytical-nuance';

export interface CategoryMeta {
  id: EngineeringCategory;
  label: string;
  enLabel: string;
  description: string;
}

export const CATEGORY_META: Record<EngineeringCategory, CategoryMeta> = {
  'embedded-ui': {
    id: 'embedded-ui',
    label: '嵌入式 UI 与 HMI',
    enLabel: 'Embedded UI & HMI',
    description: '帧缓冲、渲染管线、触控屏幕、Qt/LVGL、RTOS 与板级点亮调试',
  },
  'home-appliances': {
    id: 'home-appliances',
    label: '智能家电与控制',
    enLabel: 'Smart Appliances',
    description: '咖啡机、洗衣机、热泵烘干机、厨电温控、传感器与家电安规',
  },
  'project-progress': {
    id: 'project-progress',
    label: '项目进度与站会',
    enLabel: 'Standup & Progress',
    description: '敏捷排期、里程碑、阻塞项汇报与发版节奏',
  },
  'code-review': {
    id: 'code-review',
    label: '代码评审与协作',
    enLabel: 'Code Review & Git',
    description: 'PR 评审意见、重构、技术债与版本控制协作',
  },
  'cross-team-comms': {
    id: 'cross-team-comms',
    label: '跨国会议与沟通',
    enLabel: 'Meetings & Async Comms',
    description: 'Slack/邮件高频短语、需求对齐与委婉沟通',
  },
  'system-architecture': {
    id: 'system-architecture',
    label: '系统架构与分布式',
    enLabel: 'System Architecture',
    description: '高并发、可扩展性、微服务、缓存与一致性设计',
  },
  'debugging-incident': {
    id: 'debugging-incident',
    label: '排障测试与线上故障',
    enLabel: 'Debugging & Incident',
    description: 'Bug 复现、On-call 应急响应、复盘与自动化测试',
  },
  'backend-data': {
    id: 'backend-data',
    label: '后端接口与数据库',
    enLabel: 'API, Security & Data',
    description: '接口契约、鉴权加密、事务索引与数据迁移',
  },
  'devops-cloud': {
    id: 'devops-cloud',
    label: '云原生与部署运维',
    enLabel: 'DevOps & Cloud Infra',
    description: 'CI/CD 流水线、容器集群、灰度发布与监控配额',
  },
  'frontend-product': {
    id: 'frontend-product',
    label: '前端工程与产品交互',
    enLabel: 'Frontend & Product UX',
    description: '渲染性能、交互体验、设计走查与验收标准',
  },
  'engineering-verbs': {
    id: 'engineering-verbs',
    label: '研发高频核心动词',
    enLabel: 'Core Tech Verbs',
    description: '编码实现、调用解析、数据处理与方案推进动词',
  },
  'analytical-nuance': {
    id: 'analytical-nuance',
    label: '技术讨论与逻辑表达',
    enLabel: 'Nuance & Logic',
    description: '方案对比、粒度评估、边界条件与严谨语气词',
  },
};

export interface ScenarioExample {
  scenario: string;
  en: string;
  zh: string;
}

export interface WordEntry {
  term: string;
  normalizedTerm: string;
  phonetic: string;
  pos: string;
  category: EngineeringCategory;
  generalMeaning: string;
  techMeaning: string;
  usages: string[];
  usageNote: string;
  examples: ScenarioExample[];
  audioUrl?: string;
  pronunciationAlert?: string;
  source?: 'builtin' | 'deepseek' | 'custom';
  createdAt?: number;
}

export type MasteryStatus = 'new' | 'learning' | 'mastered';

export interface SavedWordRecord {
  normalizedTerm: string;
  term: string;
  masteryStatus: MasteryStatus;
  tags: string[];
  personalNote: string;
  reviewCount: number;
  lastReviewedAt?: number;
  nextReviewAt?: number;
  favoritedAt: number;
  updatedAt: number;
}

export interface EnLearnSyncPackage {
  version: 1;
  exportedAt: string;
  deviceLabel?: string;
  savedWords: SavedWordRecord[];
  customEntries: WordEntry[];
  savedPhraseIds?: string[];
  savedEmailIds?: string[];
  savedPolishedItems?: PolishResult[];
}

export interface MergeSummary {
  addedSaved: number;
  updatedSaved: number;
  addedCustomEntries: number;
  skippedDuplicates?: number;
  addedPhrases?: number;
  addedEmails?: number;
  addedPolished?: number;
  totalSavedAfter: number;
}

export const PRESET_SCENARIO_TAGS = [
  '嵌入式UI',
  '智能家电',
  '项目进度',
  'DailyStandup',
  'CodeReview',
  '技术方案',
  'Slack沟通',
  '线上排障',
  '易错发音',
] as const;
