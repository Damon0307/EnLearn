import type { PolishResult } from './polish';
import type { CommunicationPattern } from './phrases';
import type { EmailTemplate, UserEmailProfile } from './emails';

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
  | 'analytical-nuance'
  | 'daily-core'
  | 'daily-time'
  | 'daily-home'
  | 'daily-food'
  | 'daily-shopping'
  | 'daily-transport'
  | 'daily-social'
  | 'daily-health'
  | 'daily-feelings'
  | 'daily-money'
  | 'daily-weather'
  | 'daily-services'
  | 'daily-learning'
  | 'daily-reference-basic'
  | 'daily-reference-common'
  | 'daily-reference-extended';

// Keep the legacy type name for persisted entries and existing callers.
export const isEverydayCategory = (category: EngineeringCategory): boolean => category.startsWith('daily-');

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
  'daily-core': { id: 'daily-core', label: '核心日常词', enLabel: 'Everyday Essentials', description: '生活中最常用的动词、形容词与基本表达' },
  'daily-time': { id: 'daily-time', label: '时间与安排', enLabel: 'Time & Plans', description: '日期、频率、预约和日常计划' },
  'daily-home': { id: 'daily-home', label: '居家生活', enLabel: 'Home & Household', description: '住处、家具、家务和邻里生活' },
  'daily-food': { id: 'daily-food', label: '饮食与餐厅', enLabel: 'Food & Dining', description: '一日三餐、食材、餐厅点餐' },
  'daily-shopping': { id: 'daily-shopping', label: '购物消费', enLabel: 'Shopping', description: '挑选、价格、尺码与退换货' },
  'daily-transport': { id: 'daily-transport', label: '交通出行', enLabel: 'Transportation', description: '公交、火车、机场、问路与行李' },
  'daily-social': { id: 'daily-social', label: '人际社交', enLabel: 'Social Life', description: '亲友、邀请、道歉、对话' },
  'daily-health': { id: 'daily-health', label: '健康与就医', enLabel: 'Health & Care', description: '常见身体感受、看诊及表达需求' },
  'daily-feelings': { id: 'daily-feelings', label: '情绪与感受', enLabel: 'Feelings', description: '表达心情、压力与个人感受' },
  'daily-money': { id: 'daily-money', label: '支付与金钱', enLabel: 'Money & Payment', description: '现金、卡、预算与结账' },
  'daily-weather': { id: 'daily-weather', label: '天气与环境', enLabel: 'Weather & Outdoors', description: '天气、温度、季节和户外生活' },
  'daily-services': { id: 'daily-services', label: '旅行与生活服务', enLabel: 'Travel & Services', description: '电话、包裹、住宿、网络与设施' },
  'daily-learning': { id: 'daily-learning', label: '学习与表达', enLabel: 'Learning & Expression', description: '学习习惯、提问、解释和选择' },
  'daily-reference-basic': { id: 'daily-reference-basic', label: '通用基础速查', enLabel: 'Basic Reference', description: '基础通用词的词义与音标，可选学' },
  'daily-reference-common': { id: 'daily-reference-common', label: '高频扩展速查', enLabel: 'Common Reference', description: '通用高频扩展词的词义与音标' },
  'daily-reference-extended': { id: 'daily-reference-extended', label: '进阶扩展速查', enLabel: 'Extended Reference', description: '更丰富的通用表达与书面词汇' },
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
  detailLevel?: 'reference';
  /** AI lookup cache only; a saved-word record opts it into learning. */
  lookupOnly?: boolean;
}

/** A restored record is retained so an old sync package cannot revive an exclusion. */
export interface WordExclusion {
  normalizedTerm: string;
  excluded: boolean;
  updatedAt: number;
}

export type MasteryStatus = 'new' | 'learning' | 'mastered';

export interface SavedWordRecord {
  normalizedTerm: string;
  term: string;
  masteryStatus: MasteryStatus;
  tags: string[];
  personalNote: string;
  reviewCount: number;
  recallStreak?: number;
  lapses?: number;
  lastReviewedAt?: number;
  nextReviewAt?: number;
  favoritedAt: number;
  updatedAt: number;
}

export interface StudyStats {
  todayDate: string;
  todayReviews: number;
  streakDays: number;
  lastStudyDate: string;
  totalReviews: number;
}

export interface EnLearnSyncPackage {
  version: 1;
  exportedAt: string;
  deviceLabel?: string;
  savedWords: SavedWordRecord[];
  customEntries: WordEntry[];
  savedPhraseIds?: string[];
  masteredPhraseIds?: string[];
  savedEmailIds?: string[];
  savedPolishedItems?: PolishResult[];
  practice?: import('../utils/practiceSync').PracticeSnapshot;
  wordExclusions?: WordExclusion[];
  customPhrases?: CommunicationPattern[];
  customEmails?: EmailTemplate[];
  emailProfile?: UserEmailProfile;
  studyStats?: StudyStats;
}

export interface MergeSummary {
  addedSaved: number;
  updatedSaved: number;
  addedCustomEntries: number;
  skippedDuplicates?: number;
  addedPhrases?: number;
  addedEmails?: number;
  addedPolished?: number;
  updatedWordExclusions?: number;
  addedCustomPhrases?: number;
  addedCustomEmails?: number;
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
