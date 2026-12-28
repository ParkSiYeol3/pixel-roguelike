import { describe, expect, it } from 'vitest'
import { createRng, randomInt } from './rng'

const take = (seed: number, count: number) => {
  const rng = createRng(seed)
  return Array.from({ length: count }, rng)
}

describe('createRng', () => {
  it('같은 시드면 같은 순서로 수가 나온다', () => {
    expect(take(7, 100)).toEqual(take(7, 100))
  })

  it('시드가 다르면 다른 수가 나온다', () => {
    expect(take(1, 5)).not.toEqual(take(2, 5))
  })

  it('0 이상 1 미만이다', () => {
    for (const value of take(7, 10_000)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('randomInt', () => {
  it('min과 max를 포함해서 그 사이의 정수만 모두 나온다', () => {
    const rng = createRng(7)
    const values = new Set(Array.from({ length: 1_000 }, () => randomInt(rng, 3, 6)))

    expect([...values].toSorted()).toEqual([3, 4, 5, 6])
  })
})
