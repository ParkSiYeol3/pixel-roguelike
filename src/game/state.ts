// 게임 규칙. 이 폴더(src/game)에서는 Phaser를 import하지 않는다.

import {
  isSamePosition,
  isWalkable,
  neighborAt,
  type Direction,
  type GameMap,
  type Position,
} from './map'
import { nextStepToward } from './path'

export type Action = { readonly type: 'move'; readonly direction: Direction }

export type GameState = {
  readonly map: GameMap
  readonly player: Position
  readonly enemies: readonly Position[]
}

/**
 * 다음 상태 = step(지금 상태, 행동)
 * 받은 상태는 고치지 않는다.
 * 플레이어가 움직이면 한 턴이 지나고 적도 움직인다.
 * 벽이나 적에 막히면 턴이 지나지 않고, 받은 상태를 그대로 돌려준다.
 */
export function step(state: GameState, action: Action): GameState {
  const { map, enemies } = state
  const player = neighborAt(state.player, action.direction)

  if (!isWalkable(map, player)) return state
  if (enemies.some((enemy) => isSamePosition(enemy, player))) return state

  return { map, player, enemies: moveEnemies(map, player, enemies) }
}

/** 적을 차례로 한 칸씩 플레이어 쪽으로 옮긴다. 플레이어나 다른 적이 있는 칸에는 들어가지 않는다. */
function moveEnemies(
  map: GameMap,
  player: Position,
  enemies: readonly Position[],
): readonly Position[] {
  const moved = [...enemies]

  enemies.forEach((enemy, i) => {
    const next = nextStepToward(map, enemy, player)
    const isTaken = [player, ...moved].some((other) => isSamePosition(other, next))
    if (!isTaken) moved[i] = next
  })
  return moved
}
