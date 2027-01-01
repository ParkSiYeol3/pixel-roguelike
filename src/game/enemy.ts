import type { Actor } from './area'
import { enemyStats } from './balance'
import type { Aim } from './boss'
import type { Element } from './element'
import type { Position } from './map'
import { MONSTERS, type MonsterId } from './monster'

/**
 * 움직이는 방법. 생김새와 속성은 monster.ts에 있다.
 * grunt: 한 턴에 한 번 행동한다.
 * bat: 한 턴에 두 번 행동한다. 그래서 두 칸 앞에 있어도 날아와서 문다.
 * ogre: 한 번 행동하면 다음 턴은 쉰다. 대신 체력과 공격력이 높다.
 * boss: 공격할 칸을 먼저 보여 주고, 다음 턴에 공격한 뒤 한 턴 쉰다. 벽을 부수며 곧장 다가온다.
 */
export type EnemyKind = 'grunt' | 'bat' | 'ogre' | 'boss'

export type Enemy = Actor & {
  /** 지역 안에서 겹치지 않는 번호. 화면에서 같은 적을 이어서 움직일 때 쓴다. */
  readonly id: number
  readonly monster: MonsterId
  readonly kind: EnemyKind
  readonly element: Element
  readonly maxHp: number
  /** 다음 차례를 쉬는지. ogre와 보스는 행동한 뒤에 쉬고, 서리의 축복에 맞은 적도 쉰다. */
  readonly isResting: boolean
  /** 보스가 다음 차례에 하겠다고 보여 준 공격. 없으면 null이다. */
  readonly aim: Aim | null
  /** 보스가 부하를 불렀는지. 한 번만 부른다. */
  readonly hasSummoned: boolean
}

export function createEnemy(
  id: number,
  monster: MonsterId,
  areaNumber: number,
  { x, y }: Position,
): Enemy {
  const { kind, element } = MONSTERS[monster]
  const { hp, attack } = enemyStats(areaNumber, kind)
  return {
    id,
    monster,
    kind,
    element,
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
