import { describe, expect, it } from 'vitest'
import { parseLevel } from './level'
import { findPath } from './path'

/** e에서 @까지 가는 길. 보기 쉽게 [x, y]로 바꾼다. */
const pathOf = (rows: string[]) => {
  const { map, player, enemies } = parseLevel(rows)
  return findPath(map, enemies[0]!, player).map(({ x, y }) => [x, y])
}

describe('findPath', () => {
  it('다음 칸부터 목표 칸까지 차례로 돌려준다', () => {
    expect(pathOf(['e..@'])).toEqual([
      [1, 0],
      [2, 0],
      [3, 0],
    ])
  })

  it('벽이 막고 있으면 멀어지는 방향이라도 돌아가는 길을 고른다', () => {
    const path = pathOf([
      '.....', //
      '.###.',
      '.e#@.',
      '####.',
    ])

    expect(path[0]).toEqual([0, 2])
    expect(path).toHaveLength(10)
  })

  it('길이 둘이면 짧은 쪽을 고른다', () => {
    const path = pathOf([
      '......', //
      '.####.',
      '.#e..@',
      '.#.###',
      '...###',
    ])

    expect(path).toEqual([
      [3, 2],
      [4, 2],
      [5, 2],
    ])
  })

  it('바로 옆이면 목표 칸 하나만 돌려준다', () => {
    expect(pathOf(['e@'])).toEqual([[1, 0]])
  })

  it('길이 없으면 빈 배열을 돌려준다', () => {
    expect(pathOf(['e#@'])).toEqual([])
  })
})
