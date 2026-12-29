import {
  isWalkable,
  MAP_HEIGHT,
  MAP_WIDTH,
  neighborsOf,
  toKey,
  type GameMap,
  type Position,
  type Tile,
} from '../map'
import type { Rng } from '../rng'

export type ReachedCell = Position & { readonly distance: number }

/** start에서 걸어서 갈 수 있는 모든 칸과 걸리는 칸 수. 가까운 칸부터 들어 있어서 마지막이 가장 먼 칸이다. */
export function reachableFrom(map: GameMap, { x, y }: Position): readonly ReachedCell[] {
  const cells: ReachedCell[] = [{ x, y, distance: 0 }]
  const seen = new Set([toKey(map, { x, y })])

  for (const cell of cells) {
    for (const next of neighborsOf(cell)) {
      if (!isWalkable(map, next) || seen.has(toKey(map, next))) continue

      seen.add(toKey(map, next))
      cells.push({ ...next, distance: cell.distance + 1 })
    }
  }
  return cells
}

export function floorCells(map: GameMap): readonly Position[] {
  return map.tiles.flatMap((row, y) =>
    row.flatMap((tile, x) => (tile === 'floor' ? [{ x, y }] : [])),
  )
}

/** 서로 이어진 바닥 중 가장 넓은 곳만 남기고 나머지는 벽으로 메운다. 갈 수 없는 바닥이 없어진다. */
export function keepLargestRegion(map: GameMap): GameMap {
  const seen = new Set<number>()
  let largest = new Set<number>()

  for (const cell of floorCells(map)) {
    if (seen.has(toKey(map, cell))) continue

    const region = new Set(reachableFrom(map, cell).map((reached) => toKey(map, reached)))
    region.forEach((key) => seen.add(key))
    if (region.size > largest.size) largest = region
  }
  return createMap((position) => (largest.has(toKey(map, position)) ? 'floor' : 'wall'))
}

/** 칸마다 타일을 정해 맵을 만든다. 테두리는 항상 벽이다. */
export function createMap(tileAt: (position: Position) => Tile): GameMap {
  const tiles = Array.from({ length: MAP_HEIGHT }, (_, y) =>
    Array.from({ length: MAP_WIDTH }, (_, x): Tile => {
      const isBorder = x === 0 || y === 0 || x === MAP_WIDTH - 1 || y === MAP_HEIGHT - 1
      return isBorder ? 'wall' : tileAt({ x, y })
    }),
  )
  return { width: MAP_WIDTH, height: MAP_HEIGHT, tiles }
}

/** 칸마다 정해진 확률로 벽을 놓는다. */
export function scatterWalls(rng: Rng, wallChance: number): GameMap {
  return createMap(() => (rng() < wallChance ? 'wall' : 'floor'))
}
