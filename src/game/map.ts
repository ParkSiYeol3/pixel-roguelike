/** rubble은 보스가 벽을 부순 자리다. 바닥처럼 걸을 수 있다. */
export type Tile = 'wall' | 'floor' | 'rubble'

export type Position = { readonly x: number; readonly y: number }

export const DIRECTIONS = ['up', 'down', 'left', 'right'] as const
export type Direction = (typeof DIRECTIONS)[number]

export type GameMap = {
  readonly width: number
  readonly height: number
  /** tiles[y][x] 순서. 위에서 아래로, 왼쪽에서 오른쪽으로 읽는다. */
  readonly tiles: readonly (readonly Tile[])[]
}

export const MAP_WIDTH = 40
export const MAP_HEIGHT = 22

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

/** 상하좌우 네 칸. 대각선은 넣지 않는다. */
export function neighborsOf(position: Position): Position[] {
  return DIRECTIONS.map((direction) => neighborAt(position, direction))
}

export function isSamePosition(a: Position, b: Position): boolean {
  return a.x === b.x && a.y === b.y
}

/** 벽이 없다고 할 때 걸어서 가는 칸 수. 실제로 걷는 칸 수는 이보다 짧을 수 없다. */
export function distanceBetween(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
}

/** 칸마다 다른 번호. Set이나 Map에서 칸을 구분할 때 쓴다. 맵 안의 칸에만 쓴다. */
export function toKey(map: GameMap, { x, y }: Position): number {
  return y * map.width + x
}

/** 맵 밖은 타일이 없으므로 false가 된다. */
export function isWalkable(map: GameMap, { x, y }: Position): boolean {
  const tile = map.tiles[y]?.[x]
  return tile === 'floor' || tile === 'rubble'
}

/** 맵의 테두리보다 안쪽인지. 테두리는 부서지지 않는다. */
export function isInside({ width, height }: GameMap, { x, y }: Position): boolean {
  return x > 0 && y > 0 && x < width - 1 && y < height - 1
}

/** 벽을 부순 새 맵 */
export function breakWalls(map: GameMap, walls: readonly Position[]): GameMap {
  const broken = new Set(walls.map((wall) => toKey(map, wall)))
  const tiles = map.tiles.map((row, y) =>
    row.map((tile, x): Tile => (broken.has(toKey(map, { x, y })) ? 'rubble' : tile)),
  )
  return { ...map, tiles }
}
