import type { WordEntry } from '../types/vocabulary';
import { officeWords } from './officeWords';
import { loadReferenceWords } from './referenceWords';

export const BOOTSTRAP_ENTRY: WordEntry = {
  term: 'bandwidth',
  normalizedTerm: 'bandwidth',
  phonetic: '/ˈbændwɪdθ/',
  pos: 'n.',
  category: 'project-progress',
  generalMeaning: '（网络或信号）带宽；频带宽度',
  techMeaning: '（工程师或团队当前的）可用精力、排期余量、任务承载力',
  usages: [
    'have the bandwidth to take on... (有精力/排期接手……)',
    "lack / don't have the bandwidth (排期已满，分身乏术)",
    'free up engineering bandwidth (释放研发人力与精力)',
  ],
  usageNote:
    "跨国团队委婉拒绝临时加塞需求最地道的表达，比直接说 'I have no time' 更职业、不生硬，高频用于站会与 Slack。",
  examples: [
    {
      scenario: '项目进度与站会 (Standup & Progress)',
      en: "I don't have the bandwidth to pick up this ticket this sprint since I'm wrapping up the billing migration.",
      zh: '这周迭代我腾不出精力接这个工单了，因为我正在收尾计费系统迁移。',
    },
    {
      scenario: '代码评审与技术讨论 (Code Review & Tech)',
      en: "Do you have some bandwidth later today to review my caching PR? It's blocking staging deployment.",
      zh: '你今天晚些时候有空帮我评审一下缓存模块的 PR 吗？预发环境部署正等它合入。',
    },
    {
      scenario: '跨国异步沟通 (Slack & Email)',
      en: 'Automating our regression tests should free up significant team bandwidth next quarter.',
      zh: '把回归测试自动化之后，下季度应该能为团队释放出相当可观的研发精力。',
    },
  ],
  source: 'builtin',
};

let cachedBuiltinWords: WordEntry[] | null = null;

export async function loadBuiltinSeedWords(): Promise<WordEntry[]> {
  if (cachedBuiltinWords) return cachedBuiltinWords;
  const [professional, everyday, reference] = await Promise.all([
    import('./seedWords.json'), import('./everydayWords.json'), loadReferenceWords(),
  ]);
  const rawList = [...professional.default, ...everyday.default, ...officeWords] as WordEntry[];
  const detailed = rawList.map((entry): WordEntry => ({
    ...entry,
    normalizedTerm: (entry.normalizedTerm || entry.term).trim().toLowerCase(),
    source: 'builtin',
  }));
  const seen = new Set(detailed.map(entry => entry.normalizedTerm));
  cachedBuiltinWords = [...detailed, ...reference.filter(entry => !seen.has(entry.normalizedTerm))];
  return cachedBuiltinWords;
}
