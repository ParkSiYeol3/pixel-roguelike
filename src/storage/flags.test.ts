import { describe, expect, it } from 'vitest'
import { loadFlag, saveFlag } from './flags'

function fakeStorage() {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
  return () => storage
}

const blockedStorage = (): Storage => {
  throw new Error('막힘')
}

describe('flags', () => {
  it('이름마다 따로 저장하고, 저장된 적이 없으면 false다', () => {
    const storage = fakeStorage()
    saveFlag(storage, 'muted', true)

    expect(loadFlag(storage, 'muted')).toBe(true)
    expect(loadFlag(storage, 'seen-bat')).toBe(false)

    saveFlag(storage, 'muted', false)
    expect(loadFlag(storage, 'muted')).toBe(false)
  })

  it('저장소가 막혀 있어도 오류가 나지 않는다', () => {
    expect(() => saveFlag(blockedStorage, 'muted', true)).not.toThrow()
    expect(loadFlag(blockedStorage, 'muted')).toBe(false)
  })
})
