import type { Actor } from './area'
import { enemyStats } from './balance'
import type { Position } from './map'

/**
 * grunt: 한 턴에 한 번 행동한다. 지역마다 생김새가 다르다.
 * bat(박쥐): 한 턴에 두 번 행동한다. 그래서 두 칸 앞에 있어도 날아와서 문다.
 * ogre(외눈 거인): 한 번 행동하면 다음 턴은 쉰다. 대신 체력과 공격력이 높다.
 */
export type EnemyKind = 'grunt' | 'bat' | 'ogre'

export type Enemy = Actor & {
  /** 지역 안에서 겹치지 않는 번호. 화면에서 같은 적을 이어서 움직일 때 쓴다. */
  readonly id: number
  readonly kind: EnemyKind
  /** 외눈 거인이 쉴 차례인지 */
  readonly isResting: boolean
}

export function createEnemy(id: number, kind: EnemyKind, areaNumber: number, { x, y }: Position): Enemy {
  return { id, kind, x, y, ...enemyStats(areaNumber, kind), isResting: false }
}
