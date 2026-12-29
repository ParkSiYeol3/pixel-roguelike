import { describe, expect, it } from 'vitest'
import { loadBestArea, updateBestArea } from './bestArea'

function fakeStorage(initial: string | null = null) {
  let value = initial
  const storage = {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next
    },
  }
  return () => storage
}

const blockedStorage = (): Storage => {
  throw new Error('막힘')
}

describe('bestArea', () => {
  it('더 멀리 갔을 때만 기록이 바뀐다', () => {
    const storage = fakeStorage()

    expect(updateBestArea(storage, 3)).toBe(3)
    expect(updateBestArea(storage, 2)).toBe(3)
    expect(loadBestArea(storage)).toBe(3)
  })

  it.each([null, '', 'abc', '-1', '1.5'])('저장된 값이 %j이면 기록이 없는 것으로 본다', (value) => {
    expect(loadBestArea(fakeStorage(value))).toBe(0)
  })

  it('저장소가 막혀 있어도 오류가 나지 않는다', () => {
    expect(loadBestArea(blockedStorage)).toBe(0)
    expect(updateBestArea(blockedStorage, 2)).toBe(2)
  })
})
