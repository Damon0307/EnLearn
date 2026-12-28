import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SEED_PATH = path.join(ROOT, 'src', 'data', 'seedWords.json');
export const EVERYDAY_PATH = path.join(ROOT, 'src', 'data', 'everydayWords.json');
const DOCS_DIR = path.join(ROOT, 'docs');
const TXT_OUT = path.join(DOCS_DIR, 'existing_words_index.txt');
const JSON_OUT = path.join(DOCS_DIR, 'existing_words_index.json');

export const CATEGORY_LABELS = {
  'embedded-ui': '嵌入式 UI 与 HMI',
  'home-appliances': '智能家电与控制',
  'project-progress': '项目进度与站会',
  'code-review': '代码评审与协作',
  'cross-team-comms': '跨国会议与沟通',
  'system-architecture': '系统架构与分布式',
  'debugging-incident': '排障测试与线上故障',
  'backend-data': '后端接口与数据库',
  'devops-cloud': '云原生与部署运维',
  'frontend-product': '前端工程与产品交互',
  'engineering-verbs': '研发高频核心动词',
  'analytical-nuance': '技术讨论与逻辑表达',
  'daily-core': '核心日常词',
  'daily-time': '时间与安排',
  'daily-home': '居家生活',
  'daily-food': '饮食与餐厅',
  'daily-shopping': '购物消费',
  'daily-transport': '交通出行',
  'daily-social': '人际社交',
  'daily-health': '健康与就医',
  'daily-feelings': '情绪与感受',
  'daily-money': '支付与金钱',
  'daily-weather': '天气与环境',
  'daily-services': '旅行与生活服务',
  'daily-learning': '学习与表达',
  'daily-reference-basic': '通用基础速查',
  'daily-reference-common': '高频扩展速查',
  'daily-reference-extended': '进阶扩展速查',
};

export function loadReferenceEntries() {
  const dir = path.join(ROOT, 'src', 'data', 'referenceWords');
  return fs.readdirSync(dir).filter(name => /^pack\d+\.json$/.test(name)).sort().flatMap(name =>
    JSON.parse(fs.readFileSync(path.join(dir, name), 'utf-8')).map(([group, term, phonetic, meaning, pos]) => ({
      term, normalizedTerm: term, phonetic, pos, category: 'daily-reference-' + group,
      generalMeaning: meaning, techMeaning: meaning, detailLevel: 'reference', examples: [], usages: [],
    }))
  );
}

export function exportExistingWordlists() {
  const raw = fs.readFileSync(SEED_PATH, 'utf-8');
  const detailed = [...JSON.parse(raw), ...JSON.parse(fs.readFileSync(EVERYDAY_PATH, 'utf-8'))];
  const keys = new Set(detailed.map(e => e.normalizedTerm));
  const entries = [...detailed, ...loadReferenceEntries().filter(e => !keys.has(e.normalizedTerm))];

  fs.mkdirSync(DOCS_DIR, { recursive: true });

  const dateStr = new Date().toISOString().slice(0, 10);
  const sortedNorms = Array.from(
    new Set(entries.map((e) => String(e.normalizedTerm || e.term).trim().toLowerCase()))
  ).sort((a, b) => a.localeCompare(b));

  const byCategory = new Map();
  const categoryCounts = {};
  for (const catId of Object.keys(CATEGORY_LABELS)) {
    byCategory.set(catId, []);
    categoryCounts[catId] = 0;
  }

  for (const e of entries) {
    const cat = e.category;
    if (!byCategory.has(cat)) {
      byCategory.set(cat, []);
      categoryCounts[cat] = 0;
    }
    byCategory.get(cat).push(e);
    categoryCounts[cat] += 1;
  }

  const txtLines = [
    '# EnLearn 已有全量词目清单（增量导入防重参考）',
    `# 导出日期: ${dateStr}`,
    `# 词条总数: ${sortedNorms.length}`,
    '# 使用方式: 可将下方「一、全量词目」直接发给 DeepSeek / AI 作为禁重清单，确保新生成的词条 0 重复。',
    '',
    '## 一、按字母顺序排列的全量词目（normalizedTerm，每行一词）',
    ...sortedNorms,
    '',
    '## 二、按专题分类汇总',
  ];

  for (const [catId, label] of Object.entries(CATEGORY_LABELS)) {
    const list = byCategory.get(catId) || [];
    const names = list
      .map((e) => e.term)
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    txtLines.push('');
    txtLines.push(`### ${label} (${catId}) — ${list.length} 词`);
    txtLines.push(names.join(', '));
  }

  fs.writeFileSync(TXT_OUT, txtLines.join('\n') + '\n', 'utf-8');

  const jsonPayload = {
    totalCount: entries.length,
    generatedAt: new Date().toISOString(),
    categories: categoryCounts,
    terms: [...entries]
      .sort((a, b) => a.normalizedTerm.localeCompare(b.normalizedTerm))
      .map((e) => ({
        term: e.term,
        normalizedTerm: e.normalizedTerm,
        category: e.category,
        pos: e.pos,
        techMeaning: e.techMeaning,
        ...(e.detailLevel ? { detailLevel: e.detailLevel } : {}),
      })),
  };

  fs.writeFileSync(JSON_OUT, JSON.stringify(jsonPayload, null, 2) + '\n', 'utf-8');

  console.log(`Exported ${sortedNorms.length} unique terms:`);
  console.log(`  - ${path.relative(ROOT, TXT_OUT)}`);
  console.log(`  - ${path.relative(ROOT, JSON_OUT)}`);
  for (const [catId, count] of Object.entries(categoryCounts)) {
    console.log(`    ${catId}: ${count}`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  exportExistingWordlists();
}
