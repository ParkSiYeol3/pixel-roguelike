import { describe, expect, it } from 'vitest'
import { generateDungeon, isTouching, MAP_HEIGHT, MAP_WIDTH } from './dungeon'
import { newGame } from './newGame'
import { isWalkable, type GameMap, type Position } from './state'

const SEEDS = Array.from({ length: 300 }, (_, seed) => seed)

const toText = (map: GameMap) =>
  map.tiles.map((row) => row.map((tile) => (tile === 'wall' ? '#' : '.')).join('')).join('\n')

const countFloor = (map: GameMap) => map.tiles.flat().filter((tile) => tile === 'floor').length

/** 시작 칸에서 상하좌우로 걸어서 갈 수 있는 바닥 칸의 수 */
function countReachable(map: GameMap, start: Position): number {
  const seen = new Set<string>()
  const queue = [start]

  while (queue.length > 0) {
    const { x, y } = queue.pop()!
    const key = `${x},${y}`
    if (seen.has(key) || !isWalkable(map, { x, y })) continue

    seen.add(key)
    queue.push({ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 })
  }
  return seen.size
}

describe('generateDungeon', () => {
  it('같은 시드면 같은 던전이 나온다', () => {
    for (const seed of SEEDS) {
      expect(generateDungeon(seed)).toEqual(generateDungeon(seed))
    }
  })

  it('시드 300개로 만든 맵이 모두 다르다', () => {
    const maps = new Set(SEEDS.map((seed) => toText(generateDungeon(seed).map)))

    expect(maps.size).toBe(SEEDS.length)
  })

  it('맵 크기가 정해진 대로이고 테두리는 모두 벽이다', () => {
    for (const seed of SEEDS) {
      const rows = toText(generateDungeon(seed).map).split('\n')
      const wallRow = '#'.repeat(MAP_WIDTH)

      expect(rows).toHaveLength(MAP_HEIGHT)
      expect([rows[0], rows.at(-1)]).toEqual([wallRow, wallRow])
      expect(rows.every((row) => row.length === MAP_WIDTH && /^#.*#$/.test(row))).toBe(true)
    }
  })

  it('방이 5개 이상이고, 방끼리 겹치거나 붙지 않는다', () => {
    for (const seed of SEEDS) {
      const { rooms } = generateDungeon(seed)

      expect(rooms.length).toBeGreaterThanOrEqual(5)
      rooms.forEach((room, i) => {
        expect(rooms.slice(i + 1).some((other) => isTouching(room, other))).toBe(false)
      })
    }
  })
})

describe('newGame', () => {
  it('시작 위치에서 모든 바닥 칸까지 걸어갈 수 있다', () => {
    for (const seed of SEEDS) {
      const { map, player } = newGame(seed)

      expect(countReachable(map, player)).toBe(countFloor(map))
    }
  })
})
