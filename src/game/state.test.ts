import { describe, expect, it } from 'vitest'
import { parseLevel } from './level'
import type { Direction } from './map'
import { ENEMY_HP, ENEMY_SIGHT, isGameOver, PLAYER_HP, step, type GameState } from './state'

const move = (direction: Direction) => ({ type: 'move', direction }) as const

describe('step: 이동', () => {
  const open = parseLevel([
    '#####',
    '#...#',
    '#.@.#',
    '#...#',
    '#####',
  ])

  it.each([
    ['up', { x: 2, y: 1 }],
    ['down', { x: 2, y: 3 }],
    ['left', { x: 1, y: 2 }],
    ['right', { x: 3, y: 2 }],
  ] as const)('%s 방향으로 한 칸 움직인다', (direction, expected) => {
    expect(step(open, move(direction)).player).toMatchObject(expected)
  })

  it('받은 상태를 고치지 않고 새 상태를 돌려준다', () => {
    const next = step(open, move('right'))

    expect(next).not.toBe(open)
    expect(open.player).toMatchObject({ x: 2, y: 2 })
  })

  it('벽까지 움직인 뒤에는 더 나아가지 않는다', () => {
    const once = step(open, move('right'))
    const twice = step(once, move('right'))

    expect(twice.player).toMatchObject({ x: 3, y: 2 })
  })
})

describe('step: 막힘', () => {
  it.each(['up', 'down', 'left', 'right'] as const)(
    '%s 방향이 벽이면 받은 상태를 그대로 돌려준다',
    (direction) => {
      const closed = parseLevel(['###', '#@#', '###'])

      expect(step(closed, move(direction))).toBe(closed)
    },
  )

  it.each(['up', 'down', 'left', 'right'] as const)(
    '%s 방향이 맵 밖이면 움직이지 않는다',
    (direction) => {
      const edge = parseLevel(['@'])

      expect(step(edge, move(direction))).toBe(edge)
    },
  )
})

describe('step: 적의 이동', () => {
  it('플레이어가 한 칸 움직이면 적도 한 칸 다가온다', () => {
    const next = step(parseLevel(['e...@.']), move('right'))

    expect(next.player).toMatchObject({ x: 5, y: 0 })
    expect(next.enemies).toMatchObject([{ x: 1, y: 0 }])
  })

  it('플레이어가 벽에 막히면 적도 움직이지 않는다', () => {
    const state = parseLevel(['e..@#'])

    expect(step(state, move('right'))).toBe(state)
  })

  it('걸어서 정해진 칸 수 안일 때만 쫓아온다', () => {
    // 플레이어가 오른쪽으로 한 칸 간 뒤의 거리가 딱 ENEMY_SIGHT가 되는 맵
    const near = parseLevel([`e${'.'.repeat(ENEMY_SIGHT - 2)}@.`])
    const far = parseLevel([`e${'.'.repeat(ENEMY_SIGHT - 1)}@.`])

    expect(step(near, move('right')).enemies).toMatchObject([{ x: 1, y: 0 }])
    expect(step(far, move('right')).enemies).toMatchObject([{ x: 0, y: 0 }])
  })

  it('적끼리 같은 칸에 겹치지 않는다', () => {
    const next = step(
      parseLevel([
        'e.@.', //
        '#e##',
      ]),
      move('right'),
    )

    // 둘 다 (1, 0)으로 가려고 하지만 먼저 움직인 적만 들어간다.
    expect(next.enemies).toMatchObject([
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ])
  })
})

describe('step: 전투', () => {
  const withPlayerHp = (state: GameState, hp: number): GameState => ({
    ...state,
    player: { ...state.player, hp },
  })

  it('적 쪽으로 움직이면 자리는 그대로이고 적의 체력이 1 줄어든다', () => {
    const next = step(parseLevel(['.@e.']), move('right'))

    expect(next.player).toMatchObject({ x: 1, y: 0 })
    expect(next.enemies).toEqual([{ x: 2, y: 0, hp: ENEMY_HP - 1 }])
  })

  it('공격한 적 하나만 체력이 줄어든다', () => {
    const next = step(parseLevel(['e@e']), move('right'))

    expect(next.enemies.map((enemy) => enemy.hp)).toEqual([ENEMY_HP, ENEMY_HP - 1])
  })

  it('체력이 다 떨어진 적은 사라지고 반격하지 않는다', () => {
    let state = parseLevel(['.@e.'])
    for (let i = 0; i < ENEMY_HP; i++) state = step(state, move('right'))

    expect(state.enemies).toEqual([])
    // 마지막 공격 전까지만 맞는다.
    expect(state.player.hp).toBe(PLAYER_HP - (ENEMY_HP - 1))
  })

  it('턴이 끝날 때 바로 옆에 있는 적은 자리를 지키며 공격한다', () => {
    const next = step(parseLevel(['e.@']), move('left'))

    expect(next.player).toEqual({ x: 1, y: 0, hp: PLAYER_HP - 1 })
    expect(next.enemies).toMatchObject([{ x: 0, y: 0 }])
  })

  it('다가온 턴에는 공격하지 않는다', () => {
    const next = step(parseLevel(['e.@.']), move('right'))

    expect(next.enemies).toMatchObject([{ x: 1, y: 0 }])
    expect(next.player.hp).toBe(PLAYER_HP)
  })

  it('옆에 있는 적이 둘이면 둘 다 공격한다', () => {
    const next = step(parseLevel(['e@e']), move('right'))

    expect(next.player.hp).toBe(PLAYER_HP - 2)
  })

  it('체력은 0 아래로 내려가지 않고, 0이 되면 더 행동할 수 없다', () => {
    const dead = step(withPlayerHp(parseLevel(['.e@e']), 1), move('right'))

    expect(dead.player.hp).toBe(0)
    expect(isGameOver(dead)).toBe(true)
    expect(step(dead, move('left'))).toBe(dead)
  })
})
