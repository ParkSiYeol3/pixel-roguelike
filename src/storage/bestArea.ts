const KEY = 'pixel-roguelike:best-area'

/** 저장소가 막힌 브라우저에서는 localStorage를 꺼내는 것만으로 오류가 나서, 꺼내는 일도 함수로 받는다. */
type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>

/** 지금까지 가장 멀리 간 지역 번호. 기록이 없거나 값이 이상하면 0을 돌려준다. */
export function loadBestArea(getStorage: GetStorage): number {
  try {
    const value = Number(getStorage().getItem(KEY))
    return Number.isInteger(value) && value > 0 ? value : 0
  } catch {
    // 브라우저 설정으로 저장소가 막혀 있어도 게임은 할 수 있어야 한다.
    return 0
  }
}

/** 더 멀리 갔을 때만 저장하고, 최고 기록을 돌려준다. */
export function updateBestArea(getStorage: GetStorage, areaNumber: number): number {
  const best = loadBestArea(getStorage)
  if (areaNumber <= best) return best

  try {
    getStorage().setItem(KEY, String(areaNumber))
  } catch {
    // 저장하지 못해도 이번 판에서는 새 기록으로 보여 준다.
  }
  return areaNumber
}
