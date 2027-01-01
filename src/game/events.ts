import type { Item } from './area'
import type { Blessing } from './blessing'
import type { Aim } from './boss'
import type { Affinity, Element } from './element'
import type { EnemyKind } from './enemy'
import type { Job } from './job'
import type { Direction, Position } from './map'
import type { MonsterId } from './monster'
import type { Treasure } from './treasure'

/**
 * 한 번의 행동으로 일어난 일. 일어난 순서대로 GameState.events에 담긴다.
 * 화면 효과와 효과음에 쓴다. 규칙에서는 이번 턴에 마지막으로 쓰러진 적을 찾을 때만 읽는다(combat.ts의 absorbElement).
 */
export type GameEvent =
  | { readonly type: 'step' }
  | { readonly type: 'playerAttack'; readonly direction: Direction }
  | (Position & {
      readonly type: 'enemyHurt'
      readonly id: number
      readonly damage: number
      readonly affinity: Affinity
    })
  | (Position & {
      readonly type: 'enemyDeath'
      readonly kind: EnemyKind
      readonly monster: MonsterId
      readonly element: Element
    })
  /** 쓰러진 적의 속성이 무기로 옮겨 온다. 속성이 바뀔 때만 생긴다. x와 y는 적이 쓰러진 칸이다. */
  | (Position & { readonly type: 'absorb'; readonly element: Element })
  /** 서리의 축복으로 얼어서 다음 턴을 쉰다. */
  | (Position & { readonly type: 'freeze'; readonly id: number })
  /** 사신의 축복으로 바로 쓰러진다. enemyDeath가 이어진다. */
  | (Position & { readonly type: 'reap' })
  /** 폭풍의 축복으로 번개가 떨어진다. enemyHurt가 이어진다. */
  | (Position & { readonly type: 'storm' })
  /** 폭발의 축복으로 쓰러진 적이 터진다. 다친 적마다 enemyHurt가 이어진다. */
  | (Position & { readonly type: 'explode' })
  /** 처형인이 적을 쓰러뜨려서, 적의 차례 없이 한 번 더 행동한다. */
  | { readonly type: 'extraTurn' }
  /** 막아 낸 공격은 damage가 0이다. */
  | {
      readonly type: 'enemyAttack'
      readonly id: number
      readonly monster: MonsterId
      readonly damage: number
    }
  /** 보스가 다음 턴에 공격할 칸을 보여 준다. */
  | { readonly type: 'bossAim' }
  /** 보스가 보여 준 칸을 공격한다. 플레이어가 맞으면 enemyAttack이 이어진다. */
  | (Aim & { readonly type: 'bossStrike' })
  /** 체력이 절반 아래로 내려간 보스가 부하를 부른다. cells는 부하가 나타난 칸이다. */
  | { readonly type: 'bossSummon'; readonly cells: readonly Position[] }
  /** 보스가 지나가거나 공격해서 벽이 부서진다. */
  | { readonly type: 'breakWalls'; readonly cells: readonly Position[] }
  | { readonly type: 'takeItem'; readonly kind: Item['kind'] }
  | { readonly type: 'takeTreasure'; readonly treasure: Treasure }
  /** 불사의 축복으로 쓰러질 공격을 버틴다. */
  | { readonly type: 'endure' }
  /** 부활의 지팡이로 되살아난다. */
  | { readonly type: 'revive' }
  | { readonly type: 'heal'; readonly amount: number }
  | { readonly type: 'clear' }
  | { readonly type: 'enterArea' }
  | { readonly type: 'promote'; readonly job: Job }
  | { readonly type: 'levelUp'; readonly level: number }
  | { readonly type: 'reroll' }
  | { readonly type: 'takeBlessing'; readonly blessing: Blessing }
  | { readonly type: 'gameOver' }
