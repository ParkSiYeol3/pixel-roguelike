import { describe, expect, it } from 'vitest'
import { newGame } from '../game/state'
import { breakWalls, type GameMap } from '../game/map'
import { createLight, findLamps, isFace, keepLamps } from './light'

/** #은 벽, .은 바닥 */
function parseMap(...rows: string[]): GameMap {
  const tiles = rows.map((row) => [...row].map((sign) => (sign === '.' ? 'floor' : 'wall')))
  return { width: rows[0]!.length, height: rows.length, tiles }
}

const brightness = (color: number) => (color >> 16) + ((color >> 8) & 255) + (color & 255)

const room = parseMap(
  '################',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '################',
)

describe('findLamps', () => {
  it('횃불은 앞면이 보이는 벽에 걸고, 서로 떨어뜨린다', () => {
    const lamps = findLamps(room, 'cellar')
    expect(lamps).toEqual([
      { x: 2, y: 0, kind: 'torch' },
      { x: 8, y: 0, kind: 'torch' },
    ])
    expect(lamps.every((lamp) => isFace(room, lamp))).toBe(true)
  })

  it('실제 맵에도 불빛이 있다', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { map, theme } = newGame(seed)
      expect(findLamps(map, theme).length).toBeGreaterThan(0)
    }
  })
})

describe('keepLamps', () => {
  it('벽이 부서지면 그 벽에 걸린 불빛만 사라지고, 햇빛은 그대로다', () => {
    const torches = findLamps(room, 'cellar')
    const broken = breakWalls(room, [torches[0]!])
    expect(keepLamps(broken, torches)).toEqual(torches.slice(1))

    const suns = findLamps(room, 'forest')
    expect(keepLamps(breakWalls(room, suns), suns)).toEqual(suns)
  })
})

describe('createLight', () => {
  const lamps = [{ x: 2, y: 0, kind: 'torch' }] as const
  const lightAt = createLight(room, 'cellar', lamps)

  it('불빛에 가까울수록 밝다', () => {
    expect(brightness(lightAt(3, 2))).toBeGreaterThan(brightness(lightAt(6, 2)))
    expect(brightness(lightAt(6, 2))).toBeGreaterThan(brightness(lightAt(12, 2)))
  })

  it('벽에 붙은 바닥은 어둡다', () => {
    expect(brightness(lightAt(12, 7))).toBeLessThan(brightness(lightAt(12, 5)))
  })

  it('벽에 걸린 불빛은 벽 뒤를 비추지 않는다', () => {
    const wall = parseMap('#####', '#...#', '#####', '#...#', '#####')
    const lit = createLight(wall, 'cellar', [{ x: 2, y: 2, kind: 'torch' }])
    const dark = createLight(wall, 'cellar', [])
    expect(lit(2, 1)).toBe(dark(2, 1))
    expect(lit(2, 3)).not.toBe(dark(2, 3))
  })

  it('색은 0xffffff를 넘지 않는다', () => {
    const many = Array.from({ length: 9 }, () => ({ x: 5, y: 2, kind: 'sun' }) as const)
    expect(createLight(room, 'forest', many)(5, 3)).toBe(0xffffff)
  })
})
