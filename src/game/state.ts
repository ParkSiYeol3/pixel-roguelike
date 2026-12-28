// 게임 규칙. 이 폴더(src/game)에서는 Phaser를 import하지 않는다.

export type Tile = 'wall' | 'floor'

export type Position = { readonly x: number; readonly y: number }

export type Direction = 'up' | 'down' | 'left' | 'right'

export type Action = { readonly type: 'move'; readonly direction: Direction }

export type GameMap = {
  readonly width: number
  readonly height: number
  /** tiles[y][x] 순서. 위에서 아래로, 왼쪽에서 오른쪽으로 읽는다. */
  readonly tiles: readonly (readonly Tile[])[]
}

export type GameState = {
  readonly map: GameMap
  readonly player: Position
}

const OFFSETS: Record<Direction, Position> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

/** 맵 밖은 타일이 없으므로 false가 된다. */
export function isWalkable(map: GameMap, { x, y }: Position): boolean {
  return map.tiles[y]?.[x] === 'floor'
}

/**
 * 다음 상태 = step(지금 상태, 행동)
 * 받은 상태는 고치지 않는다. 벽에 막히면 받은 상태를 그대로 돌려준다.
 */
export function step(state: GameState, action: Action): GameState {
  const offset = OFFSETS[action.direction]
  const next = { x: state.player.x + offset.x, y: state.player.y + offset.y }

  if (!isWalkable(state.map, next)) return state

  return { ...state, player: next }
}
