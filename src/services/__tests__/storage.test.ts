import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildSyncPackage,
  enrollWordForLearning,
  saveCustomEntry,
  getSavedWord,
  clearAllLocalData,
  getAllCustomEntries,
  getAllSavedWords,
  getSavedEmailIds,
  getSavedPhraseIds,
  getSavedPolishedItems,
  getSyncMeta,
  getWordExclusions,
  setWordExcluded,
  importVocabularyData,
  markSyncExported,
  saveOrUpdateWord,
  savePolishedItem,
  shouldShowSyncReminder,
  toggleSavedEmailId,
  toggleSavedPhraseId,
} from '../storage';

describe('Home & Office PC Smart Merge Storage', () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it('enrolls lookup words only on explicit action and re-enrollment preserves prior progress', async () => {
    const entry = { term:'durian', normalizedTerm:'durian', phonetic:'', pos:'n.', category:'daily-core' as const,
      generalMeaning:'榴莲', techMeaning:'', usages:[], examples:[], usageNote:'', source:'deepseek' as const, lookupOnly:true };
    await saveCustomEntry(entry);
    expect(await getAllSavedWords()).toEqual([]);
    const packageBefore = await buildSyncPackage();
    expect(packageBefore.customEntries[0].lookupOnly).toBe(true);
    await clearAllLocalData();
    await importVocabularyData(JSON.stringify(packageBefore), 'merge');
    expect((await getAllCustomEntries())[0].lookupOnly).toBe(true);
    expect(await getAllSavedWords()).toEqual([]);
    const joined = await enrollWordForLearning(entry, ['日常词','日常词']);
    expect(joined.reviewCount).toBe(0);
    expect(joined.masteryStatus).toBe('new');
    expect(joined.nextReviewAt).toBeLessThanOrEqual(Date.now());
    expect(joined.tags).toEqual(['日常词']);
    await saveOrUpdateWord({...joined, personalNote:'keep my note', masteryStatus:'learning', reviewCount:2, nextReviewAt:100000});
    const before = await getSavedWord(entry.normalizedTerm);
    expect(await enrollWordForLearning(entry, ['new tag'])).toEqual(before);
    expect((await getAllSavedWords())).toHaveLength(1);
  });

  it('round-trips exclusions and restores, resolving stale sync packages without deleting notes', async () => {
    await saveOrUpdateWord({
      normalizedTerm: 'hello', term: 'hello', masteryStatus: 'learning', tags: [],
      personalNote: 'keep this note', reviewCount: 2, favoritedAt: 1, updatedAt: 2,
    });
    setWordExcluded(' Hello ', true, 100);
    const oldPackage = await buildSyncPackage();
    expect(oldPackage.wordExclusions).toEqual([{ normalizedTerm: 'hello', excluded: true, updatedAt: 100 }]);
    setWordExcluded('hello', false, 200);
    await importVocabularyData(JSON.stringify(oldPackage), 'merge');
    expect(getWordExclusions()[0].excluded).toBe(false);
    expect((await getAllSavedWords())[0].personalNote).toBe('keep this note');
    await importVocabularyData(JSON.stringify({ version: 1, savedWords: [], customEntries: [],
      wordExclusions: [{ normalizedTerm: 'hello', excluded: true, updatedAt: 300 }] }), 'merge');
    expect(getWordExclusions()[0].excluded).toBe(true);
    await importVocabularyData(JSON.stringify({ version: 1, savedWords: [], customEntries: [] }), 'merge');
    expect(getWordExclusions()[0].excluded).toBe(true);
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

  it('rejects incomplete rich JSON entries with fewer than 3 scenario examples', async () => {
    const invalidPack = JSON.stringify([
      {
        term: 'air purifier',
        phonetic: '/er ˈpjʊrəfaɪər/',
        pos: 'n.',
        category: 'home-appliances',
        generalMeaning: '空气净化器',
        techMeaning: '带颗粒物传感器的智能空气净化设备',
        usages: ['HEPA filter alert (滤网更换告警)', 'auto fan curve (自动风速曲线)'],
        examples: [
          {
            scenario: '项目进度与站会 (Standup & Progress)',
            en: 'I finished the PM2.5 ring animation for the air purifier display.',
            zh: '我完成了空气净化器屏幕的 PM2.5 圆环动画。',
          },
        ],
      },
    ]);

    await expect(importVocabularyData(invalidPack, 'merge')).rejects.toThrow(/至少 3 条完整场景例句/);
  });

  it('supports lexicon-only rich JSON import with duplicate skipping', async () => {
    const builtinMap = new Map([
      [
        'heat pump',
        {
          term: 'heat pump',
          normalizedTerm: 'heat pump',
          phonetic: '/hiːt pʌmp/',
          pos: 'n.',
          category: 'home-appliances' as const,
          generalMeaning: '热泵',
          techMeaning: '热泵循环系统',
          usages: ['heat pump dryer', 'defrost cycle'],
          usageNote: 'test',
          examples: [
            { scenario: 'S1', en: 'Heat pump sentence one here.', zh: '例句一' },
            { scenario: 'S2', en: 'Heat pump sentence two here.', zh: '例句二' },
            { scenario: 'S3', en: 'Heat pump sentence three here.', zh: '例句三' },
          ],
        },
      ],
    ]);

    const pack = JSON.stringify([
      {
        term: 'heat pump',
        phonetic: '/hiːt pʌmp/',
        pos: 'n.',
        category: 'home-appliances',
        generalMeaning: '热泵',
        techMeaning: '重复词条应被跳过',
        usages: ['heat pump dryer (热泵烘干机)', 'heat pump defrost (热泵化霜)'],
        examples: [
          { scenario: 'S1', en: 'Duplicate heat pump example one.', zh: '例句一' },
          { scenario: 'S2', en: 'Duplicate heat pump example two.', zh: '例句二' },
          { scenario: 'S3', en: 'Duplicate heat pump example three.', zh: '例句三' },
        ],
      },
      {
        term: 'air purifier',
        phonetic: '/er ˈpjʊrəfaɪər/',
        pos: 'n.',
        category: 'home-appliances',
        generalMeaning: '空气净化器',
        techMeaning: '配备 PM2.5 与 HEPA 滤网监测的家用空气净化设备',
        usages: [
          'HEPA filter life alert (HEPA 滤网寿命提醒)',
          'auto fan curve on air purifier (净化器自动风速曲线)',
          'night sleep mode (夜间静音睡眠模式)',
        ],
        examples: [
          {
            scenario: '项目进度与站会 (Standup & Progress)',
            en: 'I finished the PM2.5 ring animation for the air purifier display.',
            zh: '我完成了空气净化器屏幕的 PM2.5 圆环动画。',
          },
          {
            scenario: '代码评审与技术讨论 (Code Review & Tech)',
            en: 'Clamp the air purifier fan speed in sleep mode so noise stays under 24 dBA.',
            zh: '在睡眠模式下限制净化器风扇转速，让噪音保持在 24 分贝以下。',
          },
          {
            scenario: '跨国异步沟通 (Slack & Email)',
            en: 'QA asked whether the air purifier filter counter resets properly after a factory wipe.',
            zh: '测试询问空气净化器滤网寿命计数器在恢复出厂后是否能正确清零。',
          },
        ],
      },
    ]);

    const summary = await importVocabularyData(pack, 'merge', builtinMap, {
      autoBookmarkRichEntries: false,
      skipExistingEntries: true,
    });

    expect(summary.addedCustomEntries).toBe(1);
    expect(summary.skippedDuplicates).toBe(1);
    expect(summary.addedSaved).toBe(0);
    expect(summary.totalSavedAfter).toBe(0);

    const custom = await getAllCustomEntries();
    expect(custom).toHaveLength(1);
    expect(custom[0].normalizedTerm).toBe('air purifier');
  });

  it('exports and smart-merges saved communication phrase IDs across computers', async () => {
    toggleSavedPhraseId('standup-concise-three-part');
    toggleSavedPhraseId('hwui-explain-mcu-memory-budget');
    expect(getSavedPhraseIds()).toEqual([
      'standup-concise-three-part',
      'hwui-explain-mcu-memory-budget',
    ]);

    const pkg = await buildSyncPackage('Home PC');
    expect(pkg.savedPhraseIds).toEqual([
      'standup-concise-three-part',
      'hwui-explain-mcu-memory-budget',
    ]);

    const incoming = JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      deviceLabel: 'Office PC',
      savedWords: [],
      customEntries: [],
      savedPhraseIds: [
        'hwui-explain-mcu-memory-budget',
        'async-no-hello-full-context',
      ],
    });

    const summary = await importVocabularyData(incoming, 'merge');
    expect(summary.addedPhrases).toBe(1);
    expect(getSavedPhraseIds()).toEqual([
      'standup-concise-three-part',
      'hwui-explain-mcu-memory-budget',
      'async-no-hello-full-context',
    ]);
  });

  it('exports, smart-merges saved emails and polished items, and tracks unsynced export reminders', async () => {
    toggleSavedEmailId('email-status-weekly-rag');
    savePolishedItem({
      id: 'polish-local-1',
      draft: '没时间做这个',
      scenario: 'slack',
      diagnosis: '太直接',
      variants: [
        {
          tier: 'casual',
          label: '日常 Slack 轻快版',
          en: "I'm at capacity this sprint — can we pick this up next week?",
          zhBackTranslation: '这周排期满了，能下周接吗？',
          reason: '更委婉专业',
        },
      ],
      createdAt: 1000,
    });

    expect(shouldShowSyncReminder(getSyncMeta(), 2).remind).toBe(true);

    const pkg = await buildSyncPackage('Home PC');
    expect(pkg.savedEmailIds).toEqual(['email-status-weekly-rag']);
    expect(pkg.savedPolishedItems).toHaveLength(1);

    markSyncExported();
    expect(shouldShowSyncReminder(getSyncMeta(), 2).remind).toBe(false);

    const incoming = JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      deviceLabel: 'Office PC',
      savedWords: [],
      customEntries: [],
      savedEmailIds: ['email-status-weekly-rag', 'email-vendor-follow-up-gentle'],
      savedPolishedItems: [
        {
          id: 'polish-office-1',
          draft: '发给我驱动',
          scenario: 'email',
          diagnosis: '语气偏急',
          variants: [
            {
              tier: 'formal',
              label: '正式邮件书面版',
              subject: '[Tech Request] Driver patch',
              en: 'Could you please share the updated driver patch when convenient?',
              zhBackTranslation: '方便时能提供最新版驱动补丁吗？',
              reason: '语气礼貌清晰',
            },
          ],
          createdAt: 2000,
        },
      ],
    });

    const summary = await importVocabularyData(incoming, 'merge');
    expect(summary.addedEmails).toBe(1);
    expect(summary.addedPolished).toBe(1);
    expect(getSavedEmailIds()).toEqual([
      'email-status-weekly-rag',
      'email-vendor-follow-up-gentle',
    ]);
    expect(getSavedPolishedItems()).toHaveLength(2);
    expect(shouldShowSyncReminder(getSyncMeta(), 4).remind).toBe(false);
  });
});
