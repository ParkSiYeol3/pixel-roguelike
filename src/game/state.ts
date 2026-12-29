// 게임 규칙. 이 폴더(src/game)에서는 Phaser를 import하지 않는다.

import { isWalkable, neighborAt, type Direction, type GameMap, type Position } from './map'

export type Action = { readonly type: 'move'; readonly direction: Direction }

export type GameState = {
  readonly map: GameMap
  readonly player: Position
}

/**
 * 다음 상태 = step(지금 상태, 행동)
 * 받은 상태는 고치지 않는다. 벽에 막히면 받은 상태를 그대로 돌려준다.
 */
export function step(state: GameState, action: Action): GameState {
  const next = neighborAt(state.player, action.direction)

  if (!isWalkable(state.map, next)) return state

  return { ...state, player: next }
}
