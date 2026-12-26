import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORY_LABELS, EVERYDAY_PATH, exportExistingWordlists } from './export-existing-words.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SEED_PATH = path.join(ROOT, 'src', 'data', 'seedWords.json');
const VALID_CATEGORIES = new Set(Object.keys(CATEGORY_LABELS));

function usageAndExit(code = 1) {
  console.error('用法: node scripts/import-vocab.mjs <path-to-new-words.json> [--dry-run]');
  process.exit(code);
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const inputFile = args.find((a) => !a.startsWith('--'));

if (!inputFile) {
  usageAndExit(1);
}

const resolvedInput = path.resolve(process.cwd(), inputFile);
if (!fs.existsSync(resolvedInput)) {
  console.error(`错误: 找不到输入文件 ${resolvedInput}`);
  process.exit(1);
}

const professional = JSON.parse(fs.readFileSync(SEED_PATH, 'utf-8'));
const everyday = JSON.parse(fs.readFileSync(EVERYDAY_PATH, 'utf-8'));
const existing = [...professional, ...everyday];
const existingKeys = new Set(existing.map((e) => String(e.normalizedTerm || e.term).trim().toLowerCase()));
const existingSentences = new Set(
  existing.flatMap((e) => (e.examples || []).map((ex) => String(ex.en || '').trim()))
);

let incoming;
try {
  incoming = JSON.parse(fs.readFileSync(resolvedInput, 'utf-8'));
} catch (err) {
  console.error(`错误: JSON 解析失败: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(incoming)) {
  console.error('错误: 输入 JSON 顶层必须是数组（WordEntry[]），请参考 docs/VOCAB_IMPORT_SPEC.md。');
  process.exit(1);
}

const errors = [];
const skippedDuplicates = [];
const seenBatchKeys = new Set();
const seenBatchSentences = new Set();
const toAdd = [];

for (let i = 0; i < incoming.length; i++) {
  const raw = incoming[i];
  if (!raw || typeof raw !== 'object') {
    errors.push(`第 ${i + 1} 项不是有效的 JSON 对象`);
    continue;
  }

  const term = String(raw.term ?? '').trim();
  const norm = String(raw.normalizedTerm ?? term).trim().toLowerCase();
  const label = term ? `[${i + 1}] ${term}` : `[${i + 1}] (空词条)`;

  if (!term || !norm) {
    errors.push(`${label}: 缺少 term`);
    continue;
  }

  if (existingKeys.has(norm) || seenBatchKeys.has(norm)) {
    skippedDuplicates.push(term);
    continue;
  }

  const entryErrors = [];
  const phonetic = String(raw.phonetic ?? '').trim();
  if (!phonetic.startsWith('/')) {
    entryErrors.push(`phonetic 必须是以 "/" 开头的标准美音 IPA（当前: "${phonetic}"）`);
  }

  const pos = String(raw.pos ?? '').trim();
  if (!pos) entryErrors.push('缺少 pos（词性）');

  const category = String(raw.category ?? '').trim();
  if (!VALID_CATEGORIES.has(category)) {
    entryErrors.push(
      `category "${category}" 无效（可选值: ${Array.from(VALID_CATEGORIES).join(', ')}）`
    );
  }

  const generalMeaning = String(raw.generalMeaning ?? '').trim();
  if (!generalMeaning) entryErrors.push('缺少 generalMeaning（通用中文释义）');

  const techMeaning = String(raw.techMeaning ?? '').trim();
  if (!techMeaning) entryErrors.push('缺少 techMeaning（场景释义；日常词可用常用含义）');

  const usages = Array.isArray(raw.usages)
    ? raw.usages.map((u) => String(u ?? '').trim()).filter(Boolean)
    : [];
  if (usages.length < 3) {
    entryErrors.push(`usages 至少需要 3 条非空搭配（当前: ${usages.length}）`);
  }

  const usageNote = String(raw.usageNote ?? '').trim();
  if (!usageNote) entryErrors.push('缺少 usageNote（语域/用法提示）');

  const rawExamples = Array.isArray(raw.examples) ? raw.examples : [];
  const cleanExamples = [];
  if (rawExamples.length < 3) {
    entryErrors.push(`examples 至少需要 3 条场景例句（当前: ${rawExamples.length}）`);
  } else {
    for (let j = 0; j < rawExamples.length; j++) {
      const ex = rawExamples[j];
      const scenario = String(ex?.scenario ?? '').trim();
      const en = String(ex?.en ?? '').trim();
      const zh = String(ex?.zh ?? '').trim();
      if (!scenario || en.length <= 10 || zh.length <= 2) {
        entryErrors.push(`examples[${j}] 不完整（scenario 必填，en > 10 字符，zh > 2 字符）`);
      } else if (existingSentences.has(en) || seenBatchSentences.has(en)) {
        entryErrors.push(`examples[${j}] 英文例句与已有词库重复: "${en.slice(0, 60)}..."`);
      } else {
        cleanExamples.push({ scenario, en, zh });
      }
    }
  }

  if (entryErrors.length > 0) {
    errors.push(`${label}: ${entryErrors.join('；')}`);
    continue;
  }

  seenBatchKeys.add(norm);
  for (const ex of cleanExamples) seenBatchSentences.add(ex.en);

  const cleanEntry = {
    term,
    normalizedTerm: norm,
    phonetic,
    pos,
    category,
    generalMeaning,
    techMeaning,
    usages,
    usageNote,
    examples: cleanExamples,
  };
  if (raw.pronunciationAlert && String(raw.pronunciationAlert).trim()) {
    cleanEntry.pronunciationAlert = String(raw.pronunciationAlert).trim();
  }
  toAdd.push(cleanEntry);
}

console.log(`校验报告 (${path.basename(resolvedInput)}):`);
console.log(`  输入条数: ${incoming.length}`);
console.log(`  跳过重复: ${skippedDuplicates.length}${skippedDuplicates.length ? ` (${skippedDuplicates.join(', ')})` : ''}`);
console.log(`  待新增有效词条: ${toAdd.length}`);
console.log(`  校验错误: ${errors.length}`);

if (errors.length > 0) {
  console.error('\n发现以下格式或质量错误，未写入内置词库:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

if (dryRun) {
  console.log('\n[--dry-run] 校验全部通过，未修改任何文件。');
  process.exit(0);
}

if (toAdd.length === 0) {
  console.log('\n没有新的非重复词条需要合并，内置词库保持不变。');
  process.exit(0);
}

const merged = [...existing, ...toAdd];
const newEveryday = toAdd.filter(entry => entry.category.startsWith('daily-'));
const newProfessional = toAdd.filter(entry => !entry.category.startsWith('daily-'));
if (newProfessional.length) fs.writeFileSync(SEED_PATH, JSON.stringify([...professional, ...newProfessional], null, 2) + '\n', 'utf-8');
if (newEveryday.length) fs.writeFileSync(EVERYDAY_PATH, JSON.stringify([...everyday, ...newEveryday], null, 2) + '\n', 'utf-8');
console.log(`\n已成功将 ${toAdd.length} 个新词条合入对应的内置词库（总词条: ${merged.length}，总例句: ${merged.reduce((s, e) => s + e.examples.length, 0)}）。`);
exportExistingWordlists();
