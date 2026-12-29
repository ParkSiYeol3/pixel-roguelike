import { describe, expect, it } from 'vitest'
import { parseLevel } from './level'
import type { Direction } from './map'
import { step } from './state'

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
    expect(step(open, move(direction)).player).toEqual(expected)
  })

  it('받은 상태를 고치지 않고 새 상태를 돌려준다', () => {
    const next = step(open, move('right'))

    expect(next).not.toBe(open)
    expect(open.player).toEqual({ x: 2, y: 2 })
  })

  it('벽까지 움직인 뒤에는 더 나아가지 않는다', () => {
    const once = step(open, move('right'))
    const twice = step(once, move('right'))

    expect(twice.player).toEqual({ x: 3, y: 2 })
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
