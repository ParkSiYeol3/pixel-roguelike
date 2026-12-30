import { describe, expect, it } from 'vitest'
import { createArea, type Theme } from './area'
import {
  BOSS_EVERY,
  BOSS_SIGHT,
  ENEMY_SIGHT,
  enemyKinds,
  enemyStats,
  FIRST_ENEMY_COUNT,
  MAX_ENEMY_COUNT,
  POTION_COUNT,
} from './balance'
import { distanceBetween, isWalkable } from './map'
import { findPath } from './path'

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed)
const PREVIOUS: (Theme | undefined)[] = [undefined, 'cellar', 'forest', 'cave']
/** 보스가 있는 지역과 없는 지역 */
const AREA_NUMBERS = [BOSS_EVERY, BOSS_EVERY + 1]
const CASES = PREVIOUS.flatMap((previous) =>
  AREA_NUMBERS.map((areaNumber) => [previous, areaNumber] as const),
)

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

  it.each(CASES)('앞 지역이 %s인 %i번째 지역: 정해진 수만큼 겹치지 않게 놓인다', (previous, areaNumber) => {
    for (const seed of SEEDS) {
      const { map, start, exit, enemies, items } = createArea(seed, areaNumber, previous)
      const spots = [start, exit, ...enemies]
      const itemSpots = [start, exit, ...items]
      const countCells = (cells: typeof spots) => new Set(cells.map(({ x, y }) => `${x},${y}`)).size

      expect(enemies.map(({ kind }) => kind)).toEqual(enemyKinds(areaNumber))
      expect(enemies.every(({ kind, hp }) => hp === enemyStats(areaNumber, kind).hp)).toBe(true)
      expect(new Set(enemies.map(({ id }) => id)).size).toBe(enemies.length)
      // 숫돌과 상자는 바닥에 놓이지 않고, 적이 떨어뜨린다.
      expect(items.map(({ kind }) => kind)).toEqual(Array(POTION_COUNT).fill('potion'))
      expect([...spots, ...items].every((cell) => isWalkable(map, cell))).toBe(true)
      expect(countCells(spots)).toBe(spots.length)
      expect(countCells(itemSpots)).toBe(itemSpots.length)
    }
  })

  it.each(PREVIOUS)('앞 지역이 %s일 때: 적이 가장 많은 지역에도 모두 들어갈 자리가 있다', (previous) => {
    for (const seed of SEEDS) {
      expect(createArea(seed, 8, previous).enemies).toHaveLength(MAX_ENEMY_COUNT)
    }
  })

  it.each(CASES)('앞 지역이 %s인 %i번째 지역: 시작하자마자 쫓아오는 적이 없다', (previous, areaNumber) => {
    for (const seed of SEEDS) {
      const { map, start, enemies } = createArea(seed, areaNumber, previous)

      for (const enemy of enemies) {
        expect(findPath(map, enemy, start).length).toBeGreaterThan(ENEMY_SIGHT + 1)
        // 보스는 벽을 부수고 곧장 오므로 직선거리도 떨어져 있어야 한다.
        if (enemy.kind === 'boss') expect(distanceBetween(enemy, start)).toBeGreaterThan(BOSS_SIGHT)
      }
    }
  })
})

describe('enemyKinds', () => {
  it('첫 지역에는 기본 적만, 2번째부터 박쥐, 4번째부터 외눈 거인이 함께 나온다', () => {
    const kindsIn = (areaNumber: number) => new Set(enemyKinds(areaNumber))

    expect(kindsIn(1)).toEqual(new Set(['grunt']))
    expect(kindsIn(2)).toEqual(new Set(['grunt', 'bat']))
    expect(kindsIn(4)).toEqual(new Set(['grunt', 'bat', 'ogre']))
  })

  it('세 지역마다 보스 하나가 기본 적들과 함께 나온다', () => {
    const bosses = [1, 2, 3, 4, 5, 6].map(
      (n) => enemyKinds(n).filter((kind) => kind === 'boss').length,
    )

    expect(bosses).toEqual([0, 0, 1, 0, 0, 1])
    expect(new Set(enemyKinds(3))).toEqual(new Set(['boss', 'grunt']))
  })

  it('보스가 없는 지역의 적은 두 지역마다 하나씩 늘어나고, 정해진 수에서 멈춘다', () => {
    const counts = [1, 2, 4, 5, 7, 8, 10].map((n) => enemyKinds(n).length)

    expect(counts).toEqual([7, 7, 8, 9, 10, 10, 10])
    expect([counts[0], counts.at(-1)]).toEqual([FIRST_ENEMY_COUNT, MAX_ENEMY_COUNT])
  })
})

describe('enemyStats', () => {
  it('공격력은 세 지역마다 오르다가, 7번째 지역부터는 더 자주 오른다', () => {
    const attacks = [1, 2, 3, 4, 6, 7, 9, 10].map((n) => enemyStats(n, 'grunt').attack)

    expect(attacks).toEqual([1, 1, 1, 2, 2, 4, 5, 6])
    expect(enemyStats(4, 'ogre').attack).toBe(attacks[3]! + 1)
  })

  it('체력은 지역마다 오르고, 오르는 폭이 점점 커진다', () => {
    const hps = Array.from({ length: 20 }, (_, i) => enemyStats(i + 1, 'grunt').hp)
    const gains = hps.slice(1).map((hp, i) => hp - hps[i]!)

    expect(hps.slice(0, 3)).toEqual([2, 4, 8])
    expect(Math.min(...gains)).toBeGreaterThan(0)
    expect(gains.at(-1)).toBeGreaterThan(gains[0]! * 10)
  })
})
