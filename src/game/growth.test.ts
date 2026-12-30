import { describe, expect, it } from 'vitest'
import { FIRST_PROMOTION_LEVEL, SECOND_PROMOTION_LEVEL } from './balance'
import { blessingsEarned, killsForLevel, levelOf } from './growth'

describe('levelOf', () => {
  it('레벨마다 필요한 처치 수가 한 마리씩 늘어난다', () => {
    const needed = [1, 2, 3, 4, 5, 6].map(killsForLevel)

    expect(needed).toEqual([0, 3, 7, 12, 18, 25])
    for (const [i, kills] of needed.entries()) {
      expect(levelOf(kills)).toBe(i + 1)
      if (kills > 0) expect(levelOf(kills - 1)).toBe(i)
    }
  })
})

describe('blessingsEarned', () => {
  it('전직하는 두 레벨을 빼고, 레벨이 오를 때마다 하나씩 받는다', () => {
    const earned = [1, 2, 3, 4, 5, 6, 7].map((level) => blessingsEarned(killsForLevel(level)))

    expect([FIRST_PROMOTION_LEVEL, SECOND_PROMOTION_LEVEL]).toEqual([3, 5])
    expect(earned).toEqual([0, 1, 1, 2, 2, 3, 4])
  })
})
