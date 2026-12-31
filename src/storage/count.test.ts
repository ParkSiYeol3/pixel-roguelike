import { describe, expect, it } from 'vitest'
import { loadCount, saveCount } from './count'

function fakeStorage(entries: readonly (readonly [string, string])[] = []) {
  const values = new Map(entries)
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
  return () => storage
}

const blockedStorage = (): Storage => {
  throw new Error('막힘')
}

describe('count', () => {
  it('이름마다 따로 저장하고, 저장된 적이 없으면 0이다', () => {
    const storage = fakeStorage()
    saveCount(storage, 'fallen', 3)

    expect(loadCount(storage, 'fallen')).toBe(3)
    expect(loadCount(storage, 'best-area')).toBe(0)
  })

  it.each(['', 'abc', '-1', '1.5'])('저장된 값이 %j이면 0으로 본다', (value) => {
    expect(loadCount(fakeStorage([['pixel-roguelike:fallen', value]]), 'fallen')).toBe(0)
  })

  it('저장소가 막혀 있어도 오류가 나지 않는다', () => {
    expect(() => saveCount(blockedStorage, 'fallen', 1)).not.toThrow()
    expect(loadCount(blockedStorage, 'fallen')).toBe(0)
  })
})
