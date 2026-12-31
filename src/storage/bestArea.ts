import { loadCount, saveCount } from './count'

const NAME = 'best-area'

type GetStorage = Parameters<typeof loadCount>[0]

/** 지금까지 가장 멀리 간 지역 번호. 기록이 없으면 0이다. */
export function loadBestArea(getStorage: GetStorage): number {
  return loadCount(getStorage, NAME)
}

/** 더 멀리 갔을 때만 저장하고, 최고 기록을 돌려준다. */
export function updateBestArea(getStorage: GetStorage, areaNumber: number): number {
  const best = loadBestArea(getStorage)
  if (areaNumber <= best) return best

  saveCount(getStorage, NAME, areaNumber)
  return areaNumber
}
