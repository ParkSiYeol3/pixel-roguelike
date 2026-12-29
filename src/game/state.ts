// 게임 규칙. 이 폴더(src/game)에서는 Phaser를 import하지 않는다.

import {
  distanceBetween,
  isSamePosition,
  isWalkable,
  neighborAt,
  type Direction,
  type GameMap,
  type Position,
} from './map'
import { findPath } from './path'

export const PLAYER_HP = 10
export const ENEMY_HP = 2
const PLAYER_ATTACK = 1
const ENEMY_ATTACK = 1
/**
 * 적은 플레이어까지 걸어서 이 칸 수 안일 때만 쫓아온다.
 * 짝수여야 한다. 서로 한 칸씩 다가오므로, 짝수면 플레이어가 먼저 때리고 홀수면 적이 먼저 때리게 된다.
 */
export const ENEMY_SIGHT = 8

export type Action = { readonly type: 'move'; readonly direction: Direction }

export type Actor = Position & { readonly hp: number }

export type GameState = {
  readonly map: GameMap
  readonly player: Actor
  /** 살아 있는 적만 들어 있다. */
  readonly enemies: readonly Actor[]
}

export function isGameOver(state: GameState): boolean {
  return state.player.hp <= 0
}

/**
 * 다음 상태 = step(지금 상태, 행동)
 * 받은 상태는 고치지 않는다.
 * 가려는 칸에 적이 있으면 공격하고, 비어 있으면 움직인다. 그다음 적이 움직이거나 공격한다.
 * 벽에 막히거나 이미 쓰러졌으면 턴이 지나지 않고, 받은 상태를 그대로 돌려준다.
 */
export function step(state: GameState, action: Action): GameState {
  const { map, player, enemies } = state
  const target = neighborAt(player, action.direction)

  if (isGameOver(state) || !isWalkable(map, target)) return state

  const isAttack = enemies.some((enemy) => isSamePosition(enemy, target))
  return runEnemyTurn(
    isAttack
      ? { map, player, enemies: attackAt(enemies, target) }
      : { map, player: moveTo(player, target), enemies },
  )
}

function moveTo(actor: Actor, { x, y }: Position): Actor {
  return { ...actor, x, y }
}

/** 그 칸에 있는 적의 체력을 깎고, 체력이 다 떨어진 적은 뺀다. */
function attackAt(enemies: readonly Actor[], target: Position): readonly Actor[] {
  return enemies
    .map((enemy) =>
      isSamePosition(enemy, target) ? { ...enemy, hp: enemy.hp - PLAYER_ATTACK } : enemy,
    )
    .filter((enemy) => enemy.hp > 0)
}

/** 적이 차례로 행동한다. 바로 옆이면 공격하고, 가까우면 한 칸 다가오고, 멀면 가만히 있는다. */
function runEnemyTurn({ map, player, enemies }: GameState): GameState {
  const moved = [...enemies]
  let hp = player.hp

  enemies.forEach((enemy, i) => {
    // 확실히 먼 적은 길을 찾아 볼 필요가 없다.
    if (distanceBetween(enemy, player) > ENEMY_SIGHT) return

    const path = findPath(map, enemy, player)
    const next = path[0]

    if (!next || path.length > ENEMY_SIGHT) return
    if (path.length === 1) {
      hp = Math.max(0, hp - ENEMY_ATTACK)
      return
    }
    // 다른 적이 있는 칸에는 들어가지 않는다.
    if (moved.some((other) => isSamePosition(other, next))) return
    moved[i] = moveTo(enemy, next)
  })

  return { map, player: { ...player, hp }, enemies: moved }
}
