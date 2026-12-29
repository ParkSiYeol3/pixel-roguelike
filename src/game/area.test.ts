import { describe, expect, it } from 'vitest'
import { createArea, type Theme } from './area'
import { ENEMY_COUNT, ENEMY_SIGHT, enemyKinds, enemyStats, POTION_COUNT } from './balance'
import { isWalkable } from './map'
import { findPath } from './path'

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed)
const PREVIOUS: (Theme | undefined)[] = [undefined, 'cellar', 'forest', 'cave']

describe('createArea', () => {
  it('첫 지역은 성 지하이고, 그다음은 바로 앞과 다른 컨셉이 골고루 나온다', () => {
    expect(SEEDS.every((seed) => createArea(seed, 1).theme === 'cellar')).toBe(true)

    const afterForest = new Set(SEEDS.map((seed) => createArea(seed, 2, 'forest').theme))
    expect(afterForest).toEqual(new Set(['cellar', 'cave']))
  })

  it('시드와 지역 번호가 같으면 같은 지역, 번호가 다르면 다른 맵이 나온다', () => {
    for (const seed of SEEDS) {
      expect(createArea(seed, 2, 'cellar')).toEqual(createArea(seed, 2, 'cellar'))
      expect(createArea(seed, 2, 'cellar').map).not.toEqual(createArea(seed, 3, 'cellar').map)
    }
  })

  it.each(PREVIOUS)('앞 지역이 %s일 때: 정해진 수만큼 겹치지 않게 놓인다', (previous) => {
    for (const seed of SEEDS) {
      const { map, start, exit, enemies, items } = createArea(seed, 3, previous)
      const spots = [start, exit, ...enemies]
      const itemSpots = [start, exit, ...items]
      const countCells = (cells: typeof spots) => new Set(cells.map(({ x, y }) => `${x},${y}`)).size

      expect(enemies).toHaveLength(ENEMY_COUNT)
      expect(enemies.map(({ kind }) => kind)).toEqual(enemyKinds(3))
      expect(enemies.every(({ kind, hp }) => hp === enemyStats(3, kind).hp)).toBe(true)
      expect(new Set(enemies.map(({ id }) => id)).size).toBe(ENEMY_COUNT)
      // 숫돌은 바닥에 놓이지 않고, 마지막 적이 떨어뜨린다.
      expect(items.map(({ kind }) => kind)).toEqual(Array(POTION_COUNT).fill('potion'))
      expect([...spots, ...items].every((cell) => isWalkable(map, cell))).toBe(true)
      expect(countCells(spots)).toBe(spots.length)
      expect(countCells(itemSpots)).toBe(itemSpots.length)
    }
  })

  it.each(PREVIOUS)('앞 지역이 %s일 때: 시작하자마자 쫓아오는 적이 없다', (previous) => {
    for (const seed of SEEDS) {
      const { map, start, enemies } = createArea(seed, 3, previous)

      for (const enemy of enemies) {
        expect(findPath(map, enemy, start).length).toBeGreaterThan(ENEMY_SIGHT + 1)
      }
    }
  })
})

describe('enemyKinds', () => {
  it('첫 지역에는 기본 적만, 2번째부터 박쥐, 3번째부터 외눈 거인이 함께 나온다', () => {
    const kindsIn = (areaNumber: number) => new Set(enemyKinds(areaNumber))

    expect(kindsIn(1)).toEqual(new Set(['grunt']))
    expect(kindsIn(2)).toEqual(new Set(['grunt', 'bat']))
    expect(kindsIn(3)).toEqual(new Set(['grunt', 'bat', 'ogre']))
    expect([1, 2, 3, 9].every((n) => enemyKinds(n).length === ENEMY_COUNT)).toBe(true)
  })
})
