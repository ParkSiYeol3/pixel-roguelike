import { describe, expect, it } from 'vitest'
import {
  CLEAR_HEAL,
  ELIXIR_HP,
  enemyStats,
  FIRST_PROMOTION_LEVEL,
  HAMMER_ATTACK,
  PLAYER_ATTACK,
  PLAYER_HP,
  REVIVE_HP,
} from './balance'
import { killsForLevel } from './growth'
import { FIRST_JOBS } from './job'
import { parseLevel } from './level'
import type { Direction } from './map'
import { choicesOf, isGameOver, step, type GameState, type Player } from './state'
import { TREASURES, type Treasure } from './treasure'

const move = (direction: Direction) => ({ type: 'move', direction }) as const
const take = (treasure: Treasure) => ({ type: 'takeTreasure', treasure }) as const
const withPlayer = (state: GameState, changes: Partial<Player>): GameState => ({
  ...state,
  player: { ...state.player, ...changes },
})

describe('step: 보물', () => {
  const opened = step(withPlayer(parseLevel(['@c..e']), { hp: 2 }), move('right'))

  it('상자를 밟으면 보물을 고를 때까지 움직일 수 없고, 고르는 동안 적은 움직이지 않는다', () => {
    expect(choicesOf(opened)).toEqual(TREASURES.map(take))
    expect(opened.items).toEqual([])
    expect(step(opened, move('right'))).toBe(opened)

    const taken = step(opened, take('hammer'))
    expect(taken.enemies).toEqual(opened.enemies)
    expect(choicesOf(taken)).toEqual([])
    expect(taken.events).toEqual([{ type: 'takeTreasure', treasure: 'hammer' }])
  })

  it('상자를 열지 않았으면 고를 수 없다', () => {
    const state = parseLevel(['@c'])

    expect(step(state, take('hammer'))).toBe(state)
  })

  it('거인의 영약: 최대 체력이 늘고 모두 회복한다', () => {
    const { player } = step(opened, take('elixir'))

    expect(player).toMatchObject({ hp: PLAYER_HP + ELIXIR_HP, maxHp: PLAYER_HP + ELIXIR_HP })
  })

  it('전쟁 망치: 공격력이 오르고, 여러 번 고르면 겹친다', () => {
    const once = step(opened, take('hammer'))
    const twice = step(withPlayer(once, { isChoosingTreasure: true }), take('hammer'))

    expect(once.player.attack).toBe(PLAYER_ATTACK + HAMMER_ATTACK)
    expect(twice.player.attack).toBe(PLAYER_ATTACK + HAMMER_ATTACK * 2)
    expect(twice.player.treasures).toEqual(['hammer', 'hammer'])
  })

  it('부활의 지팡이: 쓰러지면 정해진 체력으로 한 번 되살아난다', () => {
    const fallen = (changes: Partial<Player>) =>
      step(withPlayer(parseLevel(['.@ee']), { hp: 1, ...changes }), move('right'))

    const revived = fallen({ revives: 1 })
    expect(revived.player).toMatchObject({ hp: REVIVE_HP, revives: 0 })
    expect(isGameOver(revived)).toBe(false)
    expect(revived.events.at(-1)).toEqual({ type: 'revive' })

    expect(isGameOver(fallen({ revives: 0 }))).toBe(true)
    expect(step(opened, take('staff')).player.revives).toBe(1)
  })

  it('쓰러지면서 마지막 적을 잡아도, 되살아났으면 지역의 보상을 받는다', () => {
    const last = parseLevel(['.@e'])
    const enemies = last.enemies.map((enemy) => ({ ...enemy, hp: 2 }))
    const state = withPlayer({ ...last, enemies }, { hp: 1, job: 'knight', revives: 1 })
    const next = step(state, move('right'))

    expect(next.enemies).toEqual([])
    expect(next.player.hp).toBe(REVIVE_HP + CLEAR_HEAL)
    expect(next.items).toEqual([{ x: 2, y: 0, kind: 'whetstone' }])
  })

  it('전직할 차례와 겹치면 보물을 먼저 고른다', () => {
    const both = { ...opened, kills: killsForLevel(FIRST_PROMOTION_LEVEL) }

    expect(choicesOf(both)).toEqual(TREASURES.map(take))
    expect(choicesOf(step(both, take('staff')))).toEqual(
      FIRST_JOBS.map((job) => ({ type: 'promote', job })),
    )
  })

  it('보물과 늘어난 체력은 다음 지역에서도 이어지고, 문 위의 상자를 밟아도 고를 수 있다', () => {
    const state = parseLevel(['@>'])
    const next = step({ ...state, items: [{ ...state.exit, kind: 'chest' }] }, move('right'))

    expect(next.areaNumber).toBe(2)
    expect(choicesOf(next)).toEqual(TREASURES.map(take))
    const later = step(next, take('elixir'))
    expect(later.player).toMatchObject({ maxHp: PLAYER_HP + ELIXIR_HP, treasures: ['elixir'] })
    expect(later.enemies[0]!.hp).toBe(enemyStats(2, later.enemies[0]!.kind).hp)
  })
})
