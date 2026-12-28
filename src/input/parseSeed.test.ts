import { describe, expect, it } from 'vitest'
import { parseSeed } from './parseSeed'

describe('parseSeed', () => {
  it('주소에 적힌 시드를 숫자로 읽는다', () => {
    expect(parseSeed('?seed=123')).toBe(123)
    expect(parseSeed('?seed=0')).toBe(0)
    expect(parseSeed('?seed=4294967295')).toBe(4294967295)
  })

  it.each(['', '?seed=', '?seed=abc', '?seed=-1', '?seed=1.5', '?seed=4294967296'])(
    '%j 는 시드로 쓰지 않는다',
    (search) => {
      expect(parseSeed(search)).toBeNull()
    },
  )
})
