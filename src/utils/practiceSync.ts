import { loadResults, mergeResults, parseResults, saveResults } from './skillPractice';
import { loadWordPracticeHistory, parseWordPracticeHistory, persistWordPracticeHistory } from './dailyLearning';
import { loadContrastState, parseContrastState, persistContrastState } from './contrastTraining';
import { loadScenarioReviews, parseScenarioReviews, persistScenarioReviews, type ScenarioReviews } from './scenarioReview';

export function practiceSnapshot() {
  return {
    version: 1 as const,
    skills: loadResults(),
    words: loadWordPracticeHistory(),
    scenes: loadScenarioReviews(),
    contrast: loadContrastState(),
  };
}
export type PracticeSnapshot = ReturnType<typeof practiceSnapshot>;

export function mergeReviews(local: ScenarioReviews, incoming: ScenarioReviews) {
  const result = { ...local };
  for (const [id, next] of Object.entries(incoming)) {
    const old = result[id];
    if (!old || next.lastDay > old.lastDay ||
        (next.lastDay === old.lastDay && next.attempts > old.attempts)) result[id] = next;
  }
  return result;
}

export function validatePractice(data: PracticeSnapshot) {
  const validMap = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v);
  if (data?.version !== 1 || !validMap(data.words) || !validMap(data.scenes) ||
      !validMap(data.contrast?.records) || !Array.isArray(data.contrast.paused)) {
    throw new Error('专项练习数据格式异常，导入已取消。');
  }
  const words = parseWordPracticeHistory(JSON.stringify({ version: 1, words: data.words }));
  const scenes = parseScenarioReviews(JSON.stringify({ version: 1, records: data.scenes }));
  const contrast = parseContrastState(JSON.stringify({ ...data.contrast, version: 1 }));
  if (Object.keys(words).length !== Object.keys(data.words).length ||
      Object.keys(scenes).length !== Object.keys(data.scenes).length ||
      Object.keys(contrast.records).length !== Object.keys(data.contrast.records).length ||
      contrast.paused.length !== data.contrast.paused.length) throw new Error('专项练习记录损坏，导入已取消。');
  return { version: 1 as const, skills: parseResults(data.skills ?? {}), words, scenes, contrast };
}

export function importPractice(data: PracticeSnapshot, replace: boolean) {
  const local = practiceSnapshot();
  const scenes = replace ? data.scenes : mergeReviews(local.scenes, data.scenes);
  const contrast = replace ? data.contrast : {
    records: mergeReviews(local.contrast.records, data.contrast.records),
    paused: [...new Set([...local.contrast.paused, ...data.contrast.paused])],
  };
  if (!persistWordPracticeHistory(data.words, replace) || !persistScenarioReviews(scenes) ||
      !persistContrastState(contrast) || !saveResults(replace ? data.skills : mergeResults(local.skills, data.skills))) throw new Error('部分专项进度未写入，请检查浏览器存储空间并重新导入。');
}
