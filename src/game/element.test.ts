import { describe, expect, it } from 'vitest'
import type { Theme } from './area'
import { BOSS_GUARD_COUNT, PLAYER_HP } from './balance'
import {
  affinityOf,
  applyAffinity,
  ELEMENTS,
  hunterOf,
  preyOf,
  type Affinity,
  type Element,
} from './element'
import type { Enemy } from './enemy'
import { parseLevel } from './level'
import type { Direction } from './map'
import { monsterAt, MONSTERS } from './monster'
import { newGame, step, type GameState, type Player } from './state'

const move = (direction: Direction) => ({ type: 'move', direction }) as const
const THEMES: readonly Theme[] = ['cellar', 'forest', 'cave']

/** 적마다 속성을 차례로 정한 상태. 체력은 적지 않으면 쓰러지지 않을 만큼 많다. */
function duel(
  rows: readonly string[],
  player: Partial<Player>,
  enemies: readonly Partial<Enemy>[],
): GameState {
  const state = parseLevel(rows)
  return {
    ...state,
    player: { ...state.player, ...player },
    enemies: state.enemies.map((enemy, i) => ({ ...enemy, hp: 20, maxHp: 20, ...enemies[i] })),
  }
}

describe('상성', () => {
  it('앞의 속성이 뒤의 속성을 이기고, 마지막은 다시 처음을 이긴다', () => {
    const chain = ELEMENTS.map(preyOf)

    expect(chain).toEqual(['fire', 'grass', 'earth', 'lightning', 'air', 'water'])
    expect(ELEMENTS.every((element) => hunterOf(preyOf(element)) === element)).toBe(true)
  })

  it('속성마다 이기는 것과 지는 것이 하나씩이고, 나머지는 그대로다', () => {
    for (const mine of ELEMENTS) {
      const results = ELEMENTS.map((other) => affinityOf(mine, other))
      expect(results.toSorted()).toEqual(['even', 'even', 'even', 'even', 'strong', 'weak'])
      expect(affinityOf(mine, mine)).toBe('even')
    }
  })

  it('속성이 없으면 누구에게나 그대로다', () => {
    expect(ELEMENTS.every((element) => affinityOf(null, element) === 'even')).toBe(true)
  })

  it.each<[Affinity, number, number]>([
    ['strong', 3, 6],
    ['even', 3, 3],
    ['weak', 3, 2],
    ['weak', 1, 1],
    ['weak', 0, 0],
  ])('%s이면 피해 %i이 %i이 된다', (affinity, before, after) => {
    expect(applyAffinity(before, affinity)).toBe(after)
  })
})

describe('step: 속성', () => {
  it.each<[string, Element | null, number]>([
    ['이기는 속성이면 2배', 'water', 8],
    ['지는 속성이면 절반', 'grass', 2],
    ['상관없는 속성이면 그대로', 'air', 4],
    ['아직 속성이 없으면 그대로', null, 4],
  ])('때릴 때 %s', (_, element, damage) => {
    const state = duel(['.@e'], { element, attack: 4 }, [{ element: 'fire' }])

    expect(step(state, move('right')).enemies[0]!.hp).toBe(20 - damage)
  })

  it.each<[string, Element | null, number]>([
    ['내가 이기는 속성에게는 절반만 다친다', 'water', 2],
    ['내가 지는 속성에게도 더 아프지는 않다', 'grass', 4],
    ['아직 속성이 없으면 그대로 다친다', null, 4],
  ])('맞을 때 %s', (_, element, damage) => {
    const state = duel(['.@e'], { element, attack: 1 }, [{ element: 'fire', attack: 4 }])

    expect(step(state, move('right')).player.hp).toBe(PLAYER_HP - damage)
  })

  it('쓰러뜨린 적의 속성이 무기로 옮겨 오고, 다치게만 하면 그대로다', () => {
    const state = duel(['@e.'], { element: 'air', attack: 4 }, [{ element: 'fire', hp: 5 }])
    const hurt = step(state, move('right'))
    expect(hurt.player.element).toBe('air')

    const killed = step(hurt, move('right'))
    expect(killed.player.element).toBe('fire')
    expect(killed.events).toContainEqual({ type: 'absorb', element: 'fire', x: 1, y: 0 })
  })

  it('이어지는 속성의 적을 순서대로 잡으면 계속 2배로 때린다', () => {
    const state = duel(
      ['@e', 'e.'],
      { element: 'water', attack: 4 },
      [
        { element: 'fire', hp: 8, attack: 0 },
        { element: 'grass', hp: 8, attack: 0 },
      ],
    )
    const first = step(state, move('right'))
    const second = step(first, move('down'))

    expect(first.enemies).toHaveLength(1)
    expect(second.enemies).toHaveLength(0)
    expect(second.player.element).toBe('grass')
  })

  it('한 번에 여럿이 쓰러지면 마지막에 쓰러진 적의 속성을 얻는다', () => {
    const state = duel(['.e.', '@e.', '.e.'], { job: 'warrior', attack: 99 }, [
      { element: 'fire' },
      { element: 'grass' },
      { element: 'earth' },
    ])
    const next = step(state, move('right'))
    const fallen = next.events.filter((event) => event.type === 'enemyDeath')

    expect(fallen.length).toBeGreaterThan(1)
    expect(next.player.element).toBe(fallen.at(-1)!.element)
  })

  it('기사가 적의 차례에 반격으로 쓰러뜨려도 옮겨 온다', () => {
    const state = duel(['e@e'], { job: 'knight', attack: 5 }, [{ element: 'grass', hp: 5 }])
    const next = step(state, move('right'))

    expect(next.enemies).toHaveLength(1)
    expect(next.player.element).toBe('grass')
  })

  it('다음 지역으로 가도 속성은 그대로다', () => {
    const state = duel(['@>'], { element: 'lightning' }, [])

    expect(step(state, move('right'))).toMatchObject({ areaNumber: 2, player: { element: 'lightning' } })
  })

  it('폭풍의 번개는 무기와 상관없이 번개 속성이다', () => {
    const state = duel(['e.@e'], { element: 'water', attack: 4, blessings: ['storm'] }, [
      { element: 'air' },
      { element: 'grass' },
    ])

    // 번개는 공기를 이기고, 물은 풀과 상관없다.
    expect(step(state, move('right')).enemies.map(({ hp }) => hp)).toEqual([20 - 8, 20 - 4])
  })
})

describe('몬스터', () => {
  it('지역의 기본 적 셋은 앞의 속성이 뒤의 속성을 이긴다', () => {
    for (const theme of THEMES) {
      const [first, second, third] = [0, 1, 2].map(
        (n) => MONSTERS[monsterAt(theme, 'grunt', n)].element as Element,
      )
      expect([preyOf(first!), preyOf(second!)]).toEqual([second, third])
    }
  })

  it('보스마다 그 지역의 기본 적 가운데 이기는 속성이 있어서, 2배를 준비할 수 있다', () => {
    for (const theme of THEMES) {
      const grunts = [0, 1, 2].map((n) => MONSTERS[monsterAt(theme, 'grunt', n)].element)
      for (const n of [0, 1]) {
        const { element } = MONSTERS[monsterAt(theme, 'boss', n)]
        expect(grunts).toContain(hunterOf(element))
      }
    }
  })

  it('모든 몬스터가 어느 지역에든 나오고, 움직이는 방법이 맞다', () => {
    const met = new Set(
      THEMES.flatMap((theme) =>
        (['grunt', 'bat', 'ogre', 'boss'] as const).flatMap((kind) =>
          [0, 1, 2].map((n) => {
            const monster = monsterAt(theme, kind, n)
            expect(MONSTERS[monster].kind).toBe(kind)
            return monster
          }),
        ),
      ),
    )
    expect([...met].toSorted()).toEqual(Object.keys(MONSTERS).toSorted())
  })

  it('첫 지역에는 세 속성의 적이 고르게 나온다', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { enemies, player } = newGame(seed)
      const counts = new Map<Element, number>()
      enemies.forEach(({ element }) => counts.set(element, (counts.get(element) ?? 0) + 1))

      expect(player.element).toBeNull()
      expect(counts.size).toBe(3)
      expect(Math.max(...counts.values()) - Math.min(...counts.values())).toBeLessThanOrEqual(1)
      expect(enemies.length).toBeGreaterThan(BOSS_GUARD_COUNT)
    }
  })
})
