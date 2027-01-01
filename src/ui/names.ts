import type { Theme } from '../game/area'

export const THEME_NAMES: Record<Theme, string> = { cellar: '성 지하', forest: '숲', cave: '동굴' }

/** 이 브라우저에서 몇 번째로 내려가는 기사인지 */
export function knightName(number: number): string {
  return number === 1 ? '첫 번째 기사' : `${number}번째 기사`
}
