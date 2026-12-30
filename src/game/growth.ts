import { FIRST_PROMOTION_LEVEL, SECOND_PROMOTION_LEVEL } from './balance'

/** 그 레벨이 되려면 모두 몇 마리를 잡아야 하는지. 3, 4, 5, 6마리로 한 마리씩 더 필요해진다. */
export function killsForLevel(level: number): number {
  return ((level - 1) * (level + 4)) / 2
}

export function levelOf(kills: number): number {
  let level = 1
  while (kills >= killsForLevel(level + 1)) level++
  return level
}

/** 그 레벨이 되면 전직하는지. 나머지 레벨에서는 축복을 고른다. */
export function isPromotionLevel(level: number): boolean {
  return level === FIRST_PROMOTION_LEVEL || level === SECOND_PROMOTION_LEVEL
}

/** 지금까지 오른 레벨로 받을 수 있는 축복의 수 */
export function blessingsEarned(kills: number): number {
  const levels = Array.from({ length: levelOf(kills) - 1 }, (_, i) => i + 2)
  return levels.filter((level) => !isPromotionLevel(level)).length
}
