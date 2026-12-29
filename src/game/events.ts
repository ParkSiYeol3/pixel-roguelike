import type { Item } from './area'
import type { EnemyKind } from './enemy'
import type { Job } from './job'
import type { Direction, Position } from './map'

/**
 * 한 번의 행동으로 일어난 일. 일어난 순서대로 GameState.events에 담긴다.
 * 화면 효과와 효과음에만 쓰고, 규칙에서는 읽지 않는다.
 */
export type GameEvent =
  | { readonly type: 'step' }
  | { readonly type: 'playerAttack'; readonly direction: Direction }
  | (Position & { readonly type: 'enemyHurt'; readonly id: number; readonly damage: number })
  | (Position & { readonly type: 'enemyDeath'; readonly kind: EnemyKind })
  /** 처형인이 적을 쓰러뜨려서, 적의 차례 없이 한 번 더 행동한다. */
  | { readonly type: 'extraTurn' }
  /** 막아 낸 공격은 damage가 0이다. */
  | {
      readonly type: 'enemyAttack'
      readonly id: number
      readonly kind: EnemyKind
      readonly damage: number
    }
  | { readonly type: 'takeItem'; readonly kind: Item['kind'] }
  | { readonly type: 'heal'; readonly amount: number }
  | { readonly type: 'clear' }
  | { readonly type: 'enterArea' }
  | { readonly type: 'promote'; readonly job: Job }
  | { readonly type: 'gameOver' }
