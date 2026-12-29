import { describe, expect, it } from 'vitest'
import { parseLevel } from './level'
import { nextStepToward } from './path'

/** e에서 @까지 가는 첫 칸 */
const firstStep = (rows: string[]) => {
  const { map, player, enemies } = parseLevel(rows)
  return nextStepToward(map, enemies[0]!, player)
}

describe('nextStepToward', () => {
  it('바로 이어진 길이면 그쪽으로 한 칸 간다', () => {
    expect(firstStep(['e..@'])).toEqual({ x: 1, y: 0 })
  })

  it('벽이 막고 있으면 멀어지는 방향이라도 돌아가는 길을 고른다', () => {
    expect(
      firstStep([
        '.....', //
        '.###.',
        '.e#@.',
        '####.',
      ]),
    ).toEqual({ x: 0, y: 2 })
  })

  it('길이 둘이면 짧은 쪽을 고른다', () => {
    expect(
      firstStep([
        '......',
        '.####.',
        '.#e..@',
        '.#.###',
        '...###',
      ]),
    ).toEqual({ x: 3, y: 2 })
  })

  it('바로 옆이면 목표 칸을 돌려준다', () => {
    expect(firstStep(['e@'])).toEqual({ x: 1, y: 0 })
  })

  it('길이 없으면 제자리를 돌려준다', () => {
    expect(firstStep(['e#@'])).toEqual({ x: 0, y: 0 })
  })
})
