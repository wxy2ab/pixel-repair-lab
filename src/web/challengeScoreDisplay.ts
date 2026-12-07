import type { Locale } from '../shared/types'
import type { ChallengeGoalMetricId } from './challengeGoals'
import type { ChallengeScore, ChallengeScoreMetric } from './challengeScore'
import { tr } from './text'

export function metricLabel(id: ChallengeScoreMetric['id'], score: ChallengeScore, locale: Locale) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const multipleScenes = (score.kind === 'grid' || score.kind === 'arena') && score.total > 1
  const labels: Record<ChallengeScoreMetric['id'], string> = {
    turns: multipleScenes ? t('主场景回合', 'Main map turns') : t('回合', 'Turns'),
    score: score.kind === 'survival' ? t('击退敌机', 'Drones repelled') : score.kind === 'tower-defense' ? t('核心耐久', 'Core health') : score.kind === 'arena' && score.goal !== 'score' ? t('收集物品', 'Items collected')
      : multipleScenes ? t('主场景得分', 'Main map points') : t('得分', 'Points'),
    cases: score.kind === 'survival' ? t('完成工单', 'Contracts completed') : score.kind === 'tower-defense' ? t('守住波次', 'Waves cleared') : score.kind === 'data' ? t('通过步骤', 'Steps passed')
      : score.kind === 'model' ? t('通过样本', 'Samples passed')
      : score.kind === 'arena' || score.kind === 'grid' ? t('通过场景', 'Maps passed')
        : t('通过用例', 'Cases passed'),
    checks: t('检查次数', 'Checks'),
    instructions: t('单场最多执行指令', 'Max instructions per case'),
    rounds: t('协作轮次', 'Rounds'),
    seconds: score.kind === 'survival' ? t('生存时间（秒）', 'Time survived (seconds)') : t('用时（秒）', 'Time (seconds)'),
    cells: t('电芯', 'Energy cells'),
  }
  return labels[id]
}

export function valueOf(metric?: ChallengeScoreMetric) {
  return metric === undefined ? '—' : metric.total === undefined ? String(metric.value) : `${metric.value} / ${metric.total}`
}

export function modeOf(score: ChallengeScore, locale: Locale) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  if (score.kind === 'survival') return { easy: t('简单', 'Easy'), medium: t('中等', 'Medium'), hard: t('困难', 'Hard') }[score.mode]
  if (score.kind === 'runner' || score.kind === 'tower-defense') return score.mode === 'manual' ? t('手动', 'Manual') : 'Python'
  if (score.kind === 'arena') return score.mode === 'timed' ? t('紧张', 'Timed') : t('从容', 'Relaxed')
  if (score.kind === 'ai') {
    if (score.mode === 'mixed') return t('模拟与在线', 'Simulator and online')
    return score.mode === 'online' ? t('在线 AI', 'Online AI') : t('内置模拟', 'Simulator')
  }
}

export function goalDifference(metricId: ChallengeGoalMetricId, remaining: number, locale: Locale) {
  const [zh, en] = {
    turns: ['回合', 'turn'],
    score: ['分', 'point'],
    checks: ['次检查', 'check'],
    instructions: ['条指令', 'instruction'],
    rounds: ['轮', 'round'],
    cells: ['枚电芯', 'cell'],
  }[metricId]
  return tr(locale, `${remaining} ${zh}`, `${remaining} ${en}${remaining === 1 ? '' : 's'}`)
}
