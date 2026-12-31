import type { Theme } from '../game/area'
import type { EnemyKind } from '../game/enemy'

export const THEME_NAMES: Record<Theme, string> = { cellar: '성 지하', forest: '숲', cave: '동굴' }

/** 기본 적은 지역마다 생김새가 달라서 이름도 다르다. */
const GRUNT_NAMES: Record<Theme, string> = { cellar: '유령', forest: '거미', cave: '슬라임' }

export const BOSS_NAMES: Record<Theme, string> = {
  cellar: '지하의 군주',
  forest: '숲의 군주',
  cave: '동굴의 군주',
}

/** 이 브라우저에서 몇 번째로 내려가는 기사인지 */
export function knightName(number: number): string {
  return number === 1 ? '첫 번째 기사' : `${number}번째 기사`
}

export function enemyName(kind: EnemyKind, theme: Theme): string {
  switch (kind) {
    case 'grunt':
      return GRUNT_NAMES[theme]
    case 'bat':
      return '박쥐'
    case 'ogre':
      return '외눈 거인'
    case 'boss':
      return BOSS_NAMES[theme]
  }
}
