import { describe, expect, it } from 'vitest'
import { MAP_HEIGHT, MAP_WIDTH, type GameMap } from '../map'
import { createRng, type Rng } from '../rng'
import { generateCave } from './cave'
import { generateCellar, isTouching } from './cellar'
import { generateForest } from './forest'
import { floorCells, keepLargestRegion, reachableFrom } from './region'

const SEEDS = Array.from({ length: 300 }, (_, seed) => seed)

const toRows = (map: GameMap) =>
  map.tiles.map((row) => row.map((tile) => (tile === 'wall' ? '#' : '.')).join(''))

const GENERATORS: [string, (rng: Rng) => GameMap][] = [
  ['성 지하', (rng) => generateCellar(rng).map],
  ['숲', generateForest],
  ['동굴', generateCave],
]

describe.each(GENERATORS)('%s 맵', (_, generate) => {
  const maps = SEEDS.map((seed) => generate(createRng(seed)))

  it('같은 시드면 같은 맵, 다른 시드면 다른 맵이 나온다', () => {
    expect(SEEDS.map((seed) => generate(createRng(seed)))).toEqual(maps)
    expect(new Set(maps.map((map) => toRows(map).join('\n'))).size).toBe(SEEDS.length)
  })

  it('크기가 정해진 대로이고 테두리는 모두 벽이다', () => {
    const wallRow = '#'.repeat(MAP_WIDTH)

    for (const rows of maps.map(toRows)) {
      expect(rows).toHaveLength(MAP_HEIGHT)
      expect([rows[0], rows.at(-1)]).toEqual([wallRow, wallRow])
      expect(rows.every((row) => row.length === MAP_WIDTH && /^#.*#$/.test(row))).toBe(true)
    }
  })

  it('모든 바닥이 서로 이어져 있고, 적과 아이템을 놓을 만큼 넓다', () => {
    for (const map of maps) {
      const floor = floorCells(map)

      expect(reachableFrom(map, floor[0]!)).toHaveLength(floor.length)
      expect(floor.length).toBeGreaterThan(100)
    }
  })
})

describe('generateCellar', () => {
  it('방이 5개 이상이고, 방끼리 겹치거나 붙지 않는다', () => {
    for (const seed of SEEDS) {
      const { rooms } = generateCellar(createRng(seed))

      expect(rooms.length).toBeGreaterThanOrEqual(5)
      rooms.forEach((room, i) => {
        expect(rooms.slice(i + 1).some((other) => isTouching(room, other))).toBe(false)
      })
    }
  })
})

describe('keepLargestRegion', () => {
  it('떨어져 있는 작은 바닥을 벽으로 메운다', () => {
    const tiles = Array.from({ length: MAP_HEIGHT }, (_, y) =>
      Array.from({ length: MAP_WIDTH }, (_, x) =>
        (y === 1 && x >= 1 && x <= 5) || (y === 3 && x >= 1 && x <= 2) ? 'floor' : 'wall',
      ),
    )
    const kept = keepLargestRegion({ width: MAP_WIDTH, height: MAP_HEIGHT, tiles })

    expect(floorCells(kept)).toEqual([1, 2, 3, 4, 5].map((x) => ({ x, y: 1 })))
  })
})
