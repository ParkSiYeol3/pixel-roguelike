export type Tile = 'wall' | 'floor'

export type Position = { readonly x: number; readonly y: number }

export type Direction = 'up' | 'down' | 'left' | 'right'

export type GameMap = {
  readonly width: number
  readonly height: number
  /** tiles[y][x] 순서. 위에서 아래로, 왼쪽에서 오른쪽으로 읽는다. */
  readonly tiles: readonly (readonly Tile[])[]
}

const OFFSETS: Record<Direction, Position> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

/** 한 방향으로 한 칸 옆의 위치 */
export function neighborAt({ x, y }: Position, direction: Direction): Position {
  const offset = OFFSETS[direction]
  return { x: x + offset.x, y: y + offset.y }
}

/** 맵 밖은 타일이 없으므로 false가 된다. */
export function isWalkable(map: GameMap, { x, y }: Position): boolean {
  return map.tiles[y]?.[x] === 'floor'
}
