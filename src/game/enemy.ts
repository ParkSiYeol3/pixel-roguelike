import type { Actor } from './area'
import { enemyStats } from './balance'
import type { Aim } from './boss'
import type { Position } from './map'

/**
 * grunt: 한 턴에 한 번 행동한다. 지역마다 생김새가 다르다.
 * bat(박쥐): 한 턴에 두 번 행동한다. 그래서 두 칸 앞에 있어도 날아와서 문다.
 * ogre(외눈 거인): 한 번 행동하면 다음 턴은 쉰다. 대신 체력과 공격력이 높다.
 * boss(군주): 공격할 칸을 먼저 보여 주고, 다음 턴에 공격한 뒤 한 턴 쉰다. 벽을 부수며 곧장 다가온다.
 */
export type EnemyKind = 'grunt' | 'bat' | 'ogre' | 'boss'

export type Enemy = Actor & {
  /** 지역 안에서 겹치지 않는 번호. 화면에서 같은 적을 이어서 움직일 때 쓴다. */
  readonly id: number
  readonly kind: EnemyKind
  readonly maxHp: number
  /** 다음 차례를 쉬는지. 외눈 거인과 보스는 행동한 뒤에 쉬고, 서리의 축복에 맞은 적도 쉰다. */
  readonly isResting: boolean
  /** 보스가 다음 차례에 하겠다고 보여 준 공격. 없으면 null이다. */
  readonly aim: Aim | null
  /** 보스가 부하를 불렀는지. 한 번만 부른다. */
  readonly hasSummoned: boolean
}

export function createEnemy(id: number, kind: EnemyKind, areaNumber: number, { x, y }: Position): Enemy {
  const { hp, attack } = enemyStats(areaNumber, kind)
  return {
    id,
    kind,
    x,
    y,
    hp,
    maxHp: hp,
    attack,
    isResting: false,
    aim: null,
    hasSummoned: false,
  }
}
