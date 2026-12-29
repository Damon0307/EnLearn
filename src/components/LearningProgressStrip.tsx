import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp, Flame, Target } from 'lucide-react';
import {
  CATEGORY_META,
  type EngineeringCategory,
  type SavedWordRecord,
  type StudyStats,
  type WordEntry,
} from '../types/vocabulary';
import { isWordDueForReview } from '../utils/srs';

interface LearningProgressStripProps {
  allEntries: WordEntry[];
  savedWords: SavedWordRecord[];
  totalPatterns: number;
  masteredPhraseIds: string[];
  studyStats: StudyStats;
}

const PRIORITY_CATEGORIES: EngineeringCategory[] = [
  'embedded-ui',
  'home-appliances',
  'daily-core',
  'project-progress',
];

export const LearningProgressStrip: React.FC<LearningProgressStripProps> = ({
  allEntries,
  savedWords,
  totalPatterns,
  masteredPhraseIds,
  studyStats,
}) => {
  const [showAllDomains, setShowAllDomains] = useState(false);

  const summary = useMemo(() => {
    const savedMap = new Map(savedWords.map((item) => [item.normalizedTerm, item]));
    const masteredWords = savedWords.filter((w) => w.masteryStatus === 'mastered').length;
    const dueWords = savedWords.filter((w) => isWordDueForReview(w)).length;

    const domainCounts = new Map<
      EngineeringCategory,
      { total: number; saved: number; mastered: number }
    >();

    for (const key of Object.keys(CATEGORY_META) as EngineeringCategory[]) {
      domainCounts.set(key, { total: 0, saved: 0, mastered: 0 });
    }

    for (const entry of allEntries) {
      const bucket = domainCounts.get(entry.category);
      if (!bucket) continue;
      bucket.total += 1;
      const saved = savedMap.get(entry.normalizedTerm);
      if (saved) {
        bucket.saved += 1;
        if (saved.masteryStatus === 'mastered') {
          bucket.mastered += 1;
        }
      }
    }

    const allDomains = (Object.keys(CATEGORY_META) as EngineeringCategory[])
      .map((key) => {
        const counts = domainCounts.get(key) || { total: 0, saved: 0, mastered: 0 };
        const ratio = counts.total > 0 ? Math.round((counts.saved / counts.total) * 100) : 0;
        const masteredRatio =
          counts.saved > 0 ? Math.round((counts.mastered / counts.saved) * 100) : 0;
        return {
          category: key,
          label: CATEGORY_META[key].label,
          total: counts.total,
          saved: counts.saved,
          mastered: counts.mastered,
          savedPct: ratio,
          masteredPct: masteredRatio,
        };
      })
      .filter((d) => !d.category.startsWith('daily-reference-') || d.saved > 0);

    const featuredDomains = showAllDomains
      ? allDomains
      : (() => {
          const picked = new Set<EngineeringCategory>(['embedded-ui', 'home-appliances']);
          const activeBySaved = [...allDomains]
            .filter((d) => !picked.has(d.category) && d.saved > 0)
            .sort((a, b) => b.saved - a.saved);
          for (const item of activeBySaved) {
            if (picked.size >= 4) break;
            picked.add(item.category);
          }
          for (const fallback of PRIORITY_CATEGORIES) {
            if (picked.size >= 4) break;
            picked.add(fallback);
          }
          return allDomains.filter((d) => picked.has(d.category));
        })();

    return {
      masteredWords,
      dueWords,
      featuredDomains,
      totalDomains: allDomains.length,
    };
  }, [allEntries, savedWords, showAllDomains]);

  return (
    <section className="learning-stats-card" aria-label="学习进度与领域覆盖概览">
      <div className="learning-stats-head">
        <div className="learning-stats-title">
          <BarChart3 size={16} />
          <span>学习进度与重点领域覆盖</span>
        </div>
        <button
          type="button"
          id="btn-toggle-all-domains"
          className="btn btn-sm btn-ghost"
          onClick={() => setShowAllDomains((prev) => !prev)}
        >
          <span>{showAllDomains ? '收起领域明细' : `展开全部 ${summary.totalDomains} 个专题`}</span>
          {showAllDomains ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      <div className="stats-kpi-grid">
        <div className="stats-kpi-item">
          <span className="stats-kpi-label">今日复习</span>
          <strong className="stats-kpi-value">{studyStats.todayReviews}</strong>
          <span className="stats-kpi-sub">累计复习 {studyStats.totalReviews} 次</span>
        </div>

        <div className="stats-kpi-item">
          <span className="stats-kpi-label">
            <Flame size={13} style={{ verticalAlign: '-2px', marginRight: '3px', color: 'var(--amber-accent)' }} />
            连续打卡
          </span>
          <strong className="stats-kpi-value">
            {studyStats.streakDays} <small>天</small>
          </strong>
          <span className="stats-kpi-sub">
            {studyStats.lastStudyDate ? `最近学习 ${studyStats.lastStudyDate}` : '今日刷一张卡即开启'}
          </span>
        </div>

        <div className="stats-kpi-item">
          <span className="stats-kpi-label">
            <Target size={13} style={{ verticalAlign: '-2px', marginRight: '3px', color: 'var(--sage-accent)' }} />
            生词掌握
          </span>
          <strong className="stats-kpi-value">
            {summary.masteredWords} / {savedWords.length}
          </strong>
          <span className="stats-kpi-sub">
            {summary.dueWords > 0 ? `今日到期 ${summary.dueWords} 词` : '当前无到期积压'}
          </span>
        </div>

        <div className="stats-kpi-item">
          <span className="stats-kpi-label">沟通句式掌握</span>
          <strong className="stats-kpi-value">
            {masteredPhraseIds.length} / {totalPatterns}
          </strong>
          <span className="stats-kpi-sub">闪卡情景开口练同步计入</span>
        </div>
      </div>

      <div className="stats-domain-grid">
        {summary.featuredDomains.map((d) => {
          const barWidth = d.saved > 0 ? Math.max(8, Math.min(100, d.savedPct)) : 0;
          const masteredWidth = d.total > 0 ? Math.min(100, Math.round((d.mastered / d.total) * 100)) : 0;
          return (
            <div key={d.category} className="stats-domain-item">
              <div className="stats-domain-meta">
                <span className="stats-domain-name">{d.label}</span>
                <span className="stats-domain-count">
                  已收 {d.saved}/{d.total} · 掌握 {d.mastered}
                </span>
              </div>
              <div className="stats-bar-track" aria-hidden="true">
                {barWidth > 0 && (
                  <div className="stats-bar-saved" style={{ width: `${barWidth}%` }} />
                )}
                {masteredWidth > 0 && (
                  <div className="stats-bar-mastered" style={{ width: `${masteredWidth}%` }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
