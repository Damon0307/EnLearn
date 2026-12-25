import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildSyncPackage,
  clearAllLocalData,
  getAllCustomEntries,
  getAllSavedWords,
  importVocabularyData,
  saveOrUpdateWord,
} from '../storage';

describe('Home & Office PC Smart Merge Storage', () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it('merges saved words, tags, notes, mastery status, and DeepSeek custom entries across computers without data loss', async () => {
    // Home computer state
    await saveOrUpdateWord({
      normalizedTerm: 'bandwidth',
      term: 'bandwidth',
      masteryStatus: 'new',
      tags: ['DailyStandup'],
      personalNote: 'Home note: heard PM say lack bandwidth',
      reviewCount: 2,
      favoritedAt: 1000,
      updatedAt: 2000,
    });

    await saveOrUpdateWord({
      normalizedTerm: 'idempotent',
      term: 'idempotent',
      masteryStatus: 'learning',
      tags: ['技术方案'],
      personalNote: 'Retry safety',
      reviewCount: 1,
      favoritedAt: 1500,
      updatedAt: 2500,
    });

    // Incoming package exported from Office computer
    const officePackage = JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      deviceLabel: 'Office PC',
      savedWords: [
        {
          normalizedTerm: 'bandwidth',
          term: 'bandwidth',
          masteryStatus: 'mastered',
          tags: ['项目进度', 'Slack沟通'],
          personalNote: 'Office note: used in sprint planning today',
          reviewCount: 5,
          favoritedAt: 1200,
          updatedAt: 5000, // Newer than Home PC
        },
        {
          normalizedTerm: 'dogfooding',
          term: 'dogfooding',
          masteryStatus: 'new',
          tags: ['Slack沟通'],
          personalNote: 'Internal beta testing',
          reviewCount: 0,
          favoritedAt: 4000,
          updatedAt: 4000,
        },
      ],
      customEntries: [
        {
          term: 'dogfooding',
          normalizedTerm: 'dogfooding',
          phonetic: '/ˈdɔːɡfʊdɪŋ/',
          pos: 'n.',
          category: 'cross-team-comms',
          generalMeaning: '内部试用自家产品',
          techMeaning: '团队在正式发版前内部高频使用自家软件以提前发现问题',
          usages: ['internal dogfooding (内部试用)'],
          usageNote: '常用于发版前内部测试阶段',
          examples: [
            {
              scenario: '项目进度与站会 (Standup & Progress)',
              en: 'We plan to start internal dogfooding on Wednesday before rolling out to external users.',
              zh: '我们计划周三先启动内部试用，再向外部用户放量。',
            },
            {
              scenario: '代码评审与技术讨论 (Code Review & Tech)',
              en: 'Dogfooding caught an auth token refresh bug that our unit tests missed.',
              zh: '内部试用抓到了一个单元测试漏掉的鉴权令牌刷新问题。',
            },
            {
              scenario: '跨国异步沟通 (Slack & Email)',
              en: 'Thanks everyone for participating in the dogfooding session and filing feedback tickets!',
              zh: '感谢大家参与内部试用并提交反馈工单！',
            },
          ],
          source: 'deepseek',
          createdAt: 4000,
        },
      ],
    });

    const summary = await importVocabularyData(officePackage, 'merge');
    expect(summary.addedSaved).toBe(1); // dogfooding
    expect(summary.updatedSaved).toBe(1); // bandwidth
    expect(summary.addedCustomEntries).toBe(1); // dogfooding custom DeepSeek card
    expect(summary.totalSavedAfter).toBe(3); // bandwidth + idempotent + dogfooding

    const allSaved = await getAllSavedWords();
    const bandwidth = allSaved.find((w) => w.normalizedTerm === 'bandwidth')!;
    expect(bandwidth.masteryStatus).toBe('mastered');
    expect(bandwidth.reviewCount).toBe(5);
    expect(bandwidth.tags).toEqual(expect.arrayContaining(['DailyStandup', '项目进度', 'Slack沟通']));
    expect(bandwidth.personalNote).toContain('Home note');
    expect(bandwidth.personalNote).toContain('Office note');

    const custom = await getAllCustomEntries();
    expect(custom).toHaveLength(1);
    expect(custom[0].term).toBe('dogfooding');

    const exported = await buildSyncPackage('Home PC');
    expect(exported.savedWords).toHaveLength(3);
    expect(exported.customEntries).toHaveLength(1);
  });

  it('supports plain text newline/comma separated batch word import', async () => {
    const summary = await importVocabularyData('bandwidth\npush back, sanity check', 'merge');
    expect(summary.addedSaved).toBe(3);
    expect(summary.totalSavedAfter).toBe(3);
  });
});
